import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

export function obsidian(scene) {
  const source = Reflector.ReflectorShader;
  const shader = {
    ...source,
    uniforms: { ...source.uniforms, gain: { value: 1 } },
    fragmentShader:
      "uniform float gain;\n" +
      source.fragmentShader.replace(
        /vec4 base = texture2DProj[\s\S]*?gl_FragColor = .*?;/,
        `
 vec2 uv=vUv.xy/vUv.w;
 float spread=.005+.009*smoothstep(.35,.95,abs(uv.y-.5)*2.);
 vec3 radiance=vec3(0.);
 for(int i=-4;i<=4;i++){
 float y=float(i);
 radiance+=textureLod(tDiffuse,uv+vec2(0.,y*spread),1.5+abs(y)*.22).rgb*(5.-abs(y))*.04;
 }
 float pool=exp(-6.*dot(uv-.5,uv-.5));
 gl_FragColor=vec4(vec3(.002,.003,.005)+pool*vec3(.003,.008,.016)+min(radiance,vec3(2.5))*vec3(1.38,1.04,.81)*mix(.027,.115,pool)*gain,1.);
 `,
      ),
  };
  const floor = new Reflector(new T.CircleGeometry(85, 96), {
    textureWidth: 512,
    textureHeight: 288,
    multisample: 0,
    shader,
  });
  const reflection = floor.getRenderTarget().texture;
  reflection.generateMipmaps = true;
  reflection.minFilter = T.LinearMipmapLinearFilter;
  floor.rotation.x = -Math.PI / 2;
  // A soft floor reflection tolerates a lower cadence when the eye is fixed.
  // Never reuse a projection across camera changes, resize or teardown.
  const drawReflection = floor.onBeforeRender;
  let previousTime = -Infinity,
    previousHeight,
    previousState;
  const previousCamera = new T.Matrix4(),
    previousProjection = new T.Matrix4();
  let interval = 60;
  let time = 0,
    state = "";
  floor.onBeforeRender = function (renderer, scene, camera, ...args) {
    if (interval === Infinity && previousState !== undefined) return;
    if (
      previousState === state &&
      previousHeight === this.position.y &&
      time - previousTime < interval &&
      time >= previousTime &&
      camera.matrixWorld.equals(previousCamera) &&
      camera.projectionMatrix.equals(previousProjection)
    )
      return;
    previousTime = time;
    previousHeight = this.position.y;
    previousState = state;
    previousCamera.copy(camera.matrixWorld);
    previousProjection.copy(camera.projectionMatrix);
    drawReflection.call(this, renderer, scene, camera, ...args);
  };
  function prepare(t, signature, quality = 2, cut = 0) {
    interval = quality === 0 || cut === 1 ? Infinity : quality === 1 ? 120 : 60;
    floor.material.uniforms.gain.value = quality === 0 ? 0 : 1 - cut;

    time = t;
    state = signature;
  }
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext("2d");
  ctx.scale(2, 1);
  const grad = ctx.createRadialGradient(256, 285, 0, 256, 285, 283);
  grad.addColorStop(0, "#315778");
  grad.addColorStop(0.63, "#152739");
  grad.addColorStop(1, "#03060a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const sky = new T.CanvasTexture(c);
  sky.colorSpace = T.SRGBColorSpace;
  const sweep = new T.SpotLight(0xd5eaff, 42, 29, 0.41, 0.88, 2);
  sweep.position.set(4, 10, 4);
  scene.add(floor, sweep, sweep.target);
  return { floor, sky, sweep, prepare };
}
