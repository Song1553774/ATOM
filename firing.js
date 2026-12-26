import { transferTrace } from "./transfer.js";
import * as T from "three";
import { order, state } from "./engine.js";

// Local coordinates use the actual bank transform, including the rod offset.
export function firingDisplay(scene) {
  const root = new T.Group();
  root.visible = false;
  scene.add(root);
  const transfer = transferTrace(root);
  const volume = new T.CylinderGeometry(0.59, 0.59, 1, 48);
  const ring = new T.TorusGeometry(0.62, 0.026, 8, 64);
  const slash = new T.BoxGeometry(0.078, 0.62, 0.078);
  const lights = [0, 1].map(() => {
    const light = new T.PointLight(0xff772a, 0, 2.25);
    // Keep the same light count for exterior and cutaway shaders.
    scene.add(light);
    return light;
  });
  const haloMap = new T.CanvasTexture(
    (() => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 128;
      const ctx = canvas.getContext("2d");
      const ramp = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      ramp.addColorStop(0, "#ffcf80");
      ramp.addColorStop(0.38, "#ff80256b");
      ramp.addColorStop(1, "#ff551100");
      ctx.fillStyle = ramp;
      ctx.fillRect(0, 0, 128, 128);
      return canvas;
    })(),
  );
  const chambers = order.map((n) => {
    const frame = new T.Group();
    frame.matrixAutoUpdate = false;
    root.add(frame);
    const gas = new T.Mesh(
      volume,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { phase: { value: 0 }, missing: { value: false }, thermal: { value: -1 } },
        vertexShader: `varying vec3 p;
    void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec3 p;uniform float phase; uniform bool missing; uniform float thermal;
    void main(){
      float h=p.y+.5;
      float wave=sin(19.*p.x+13.*p.z+phase*.12+sin(7.*h+phase*.07));
      float core=smoothstep(.32,.93,1.-h+.18*wave+.12*sin(p.z*21.-phase*.14+h*6.));
      float fade=1.-smoothstep(65.,174.,phase);
      vec3 heat=mix(vec3(2.7,.29,.023),vec3(6.,2.4,.39),core);
      if(thermal>=0.){
        vec3 gasColor=mix(vec3(.06,.47,.71),vec3(1.76,.65,.08),smoothstep(.0,.44,thermal));
        gasColor=mix(gasColor,vec3(3.8,.38,.045),smoothstep(.4,1.,thermal));
        gl_FragColor=vec4(gasColor*(.85+.26*core),.46+.23*core);return;
      }
      gl_FragColor=missing?vec4(.055,.17,.27,.66):vec4(heat,(.36+.50*core+.09*wave)*fade);
    }`,
      }),
    );
    frame.add(gas);
    const halo = new T.Sprite(
      new T.SpriteMaterial({
        map: haloMap,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    halo.scale.setScalar(2.52);
    frame.add(halo);
    const band = new T.Mesh(
      ring,
      new T.MeshBasicMaterial({ transparent: true, depthWrite: false }),
    );
    band.rotation.x = Math.PI / 2;
    frame.add(band);
    const cross = new T.Group();
    for (const side of [-1, 1]) {
      const bar = new T.Mesh(
        slash,
        new T.MeshBasicMaterial({
          color: 0xff5147,
          depthTest: false,
          depthWrite: false,
          transparent: true,
        }),
      );
      bar.rotation.z = (side * Math.PI) / 4;
      bar.renderOrder = 8;
      cross.add(bar);
    }
    root.add(cross);
    let force;
    function pressure(heat,top){
      if(!heat){if(force)force.visible=false;return}
      if(!force){
        force=new T.ArrowHelper(new T.Vector3(0,-1,0),new T.Vector3(),1,0xffeb9a);
        for(const obj of [force.line,force.cone]){obj.material.depthTest=false;obj.material.transparent=true;obj.renderOrder=12}
        frame.add(force);
      }
      const len=.19+.95*Math.min(1,Math.sqrt(heat.p/70));
      force.visible=true;force.position.set(0,top+len+.02,0);force.setLength(len,.13,.095);
    }
    return { n, frame, gas, band, cross, halo,pressure };
  });
  return (angle, fault, settings, camera, engine) => {
    root.visible = !!settings;
    for (const light of lights) light.intensity = 0;
    if (!settings) return;
    const { details, flywheel } = engine;
    transfer(null);
    for (const { n, frame, gas, band, cross, halo,pressure } of chambers) {
      const q = state(angle, n),
        miss = n === fault,
        power = q.phase < 180;
      frame.matrix.copy(details[n].pistonDetail.parent.parent.matrixWorld);
      frame.matrixWorldNeedsUpdate = true;
      if (!miss && settings.flow && q.phase < 60)
        transfer(frame.matrix, q, flywheel);
      const top = q.pin + 0.44;
      gas.scale.y = 3.21 - top;
      gas.position.y = top + gas.scale.y * 0.5;
      const heat=settings.heat?.n===n?settings.heat:null;
      gas.visible = settings.heat ? !!heat : settings.burn && power;
      gas.material.uniforms.thermal.value=heat?Math.max(0,Math.min(1,(heat.t-250)/1700)):-1;
      pressure(heat,top);
      gas.material.uniforms.phase.value = q.phase;
      gas.material.uniforms.missing.value = miss;
      halo.visible = gas.visible && !miss && !heat;
      halo.position.copy(gas.position);
      halo.material.opacity = 0.57 * (1 - q.phase / 180);
      band.visible = miss || (gas.visible && q.phase < 105);
      band.position.y = top - 0.04;
      band.material.color.set(miss ? 0xff4433 : 0xffaa45);
      band.material.opacity = miss ? (power ? 1 : 0.57) : 1 - q.phase / 105;
      band.material.depthTest = !miss;
      band.renderOrder = miss ? 6 : 1;
      cross.visible = miss;
      if (miss) {
        cross.position.set(0, gas.position.y, 0).applyMatrix4(frame.matrix);
        cross.quaternion.copy(camera.quaternion);
        cross.scale.setScalar(power ? 1.08 : 0.66);
      } else if (gas.visible && !heat && q.phase < 120) {
        const light = lights[Math.floor(q.phase / 60)];
        light.position.set(0, top + 0.24, 0).applyMatrix4(frame.matrix);
        light.intensity = 3.4 * (1 - q.phase / 120);
      }
    }
  };
}
