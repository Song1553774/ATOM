import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { copyCylinder } from "./comparison.js";
import { R, rad } from "./engine.js";
import { lessonPose } from "./stroke.js";

// Fixed diagnostic section, using the selected bank's real pistons, rods,
// valve gear and transforms. Only the cut walls, crank web and gas are didactic.
export function createStrokeScene(renderer, studio, move) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-4, 4, 4.75, -1.25, 0.1, 30);
  camera.position.z = 10;
  const key = new T.DirectionalLight(0xfff3e1, 2.3),
    edge = new T.DirectionalLight(0xafd5ff, 3.1);
  key.position.set(3, 7, 5);
  edge.position.set(-3, 1, -3);
  const lamp = new T.PointLight(0xff7533, 0, 2.4);
  lamp.position.set(0, 3.05, 0.61);
  scene.add(key, edge, lamp, new T.HemisphereLight(0xd7ebff, 0x655048, 1.15));
  const metal = (color, roughness = 0.29) =>
    new T.MeshStandardMaterial({ metalness: 0.87, color, roughness });
  const steel = metal(0xa9b2c0),
    gun = metal(0x434f62),
    lip = metal(0xd3dce6, 0.18),
    brass = metal(0xe19755, 0.23);
  const dark = metal(0x171d25, 0.55);
  const basic = (color) => new T.MeshBasicMaterial({ color, toneMapped: false });
  const air = basic(0x54e5da),
    waste = basic(0xc2a4ff),
    fire = basic(0xffdfa0);
  const add = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const box = (root, mat, x, y, z, w, h, d, r = 0.025) =>
    add(root, new RoundedBoxGeometry(w, h, d, 2, r), mat, x, y, z);
  const disk = (root, mat, x, y, z, r, d) => {
    const o = add(root, new T.CylinderGeometry(r, r, d, 64), mat, x, y, z);
    o.rotation.x = Math.PI / 2;
    return o;
  };
  const ring = (root, mat, x, y, z, r, t) =>
    add(root, new T.TorusGeometry(r, t, 10, 88), mat, x, y, z);
  const crank = new T.Group(),
    parts = new T.Group(),
    valveGear = new T.Group();
  scene.add(crank, parts, valveGear);
  parts.rotation.y = Math.PI / 2;
  // Cut cylinder bore and cooling fins.
  box(scene, dark, 0, 2.12, -0.68, 1.45, 2.25, 0.1);
  const streams = [];
  for (const side of [-1, 1]) {
    box(scene, gun, side * 0.756, 2.17, 0, 0.185, 2.22, 0.5);
    box(scene, steel, side * 0.676, 2.15, 0.05, 0.064, 2.15, 0.67);
    box(scene, lip, side * 0.676, 2.15, 0.39, 0.048, 2.15, 0.018, 0.008);
    for (let i = 0; i < 7; i++)
      box(scene, steel, side * 0.832, 3.13 - i * 0.123, 0.08, 0.232, 0.045, 0.42, 0.008);
    box(scene, steel, side * 0.612, 3.26, 0.05, 0.235, 0.081, 0.55);
    box(scene, gun, side * 0.348, 3.33, -0.27, 0.48, 0.1, 0.12);
    box(scene, gun, side * 0.706, 3.514, -0.16, 0.22, 0.065, 0.34);
    disk(scene, brass, side * 0.3, 4.04, 0.14, 0.102, 0.09);
    disk(scene, gun, side * 0.3, 4.04, 0.19, 0.055, 0.03);
    // Sectioned passages. Colour shows the route, arrows only move while open.
    const path = new T.CatmullRomCurve3([
      new T.Vector3(side * 1.26, 3.7, -0.18),
      new T.Vector3(side * 0.84, 3.7, -0.18),
      new T.Vector3(side * 0.555, 3.57, -0.18),
      new T.Vector3(side * 0.46, 3.34, -0.18),
      new T.Vector3(side * 0.44, 3.17, -0.18),
    ]);
    const hue = side < 0 ? 0x54e5da : 0xc2a4ff;
    const glow = new T.MeshBasicMaterial({
      color: hue,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });
    add(scene, new T.TubeGeometry(path, 32, 0.095, 16, false), glow);
    for (const dy of [-0.107, 0.107]) {
      const rail = path.clone();
      rail.points.forEach((pt, i) => {
        pt.y += dy * (1 - i / 4);
        pt.x += side * dy * (i / 4);
        pt.z = -0.1;
      });
      add(scene, new T.TubeGeometry(rail, 28, 0.016, 8, false), steel);
    }
    for (let i = 0; i < 3; i++) {
      const cone = add(scene, new T.ConeGeometry(0.048, 0.108, 12), side < 0 ? air : waste);
      streams.push({ cone, side, path, i, glow });
    }
  }
  box(scene, steel, 0, 3.26, 0.04, 0.183, 0.083, 0.53);
  box(scene, brass, 0, 3.398, 0, 0.133, 0.219, 0.16);
  box(scene, lip, 0, 3.542, 0, 0.082, 0.13, 0.12);
  ring(scene, gun, 0, 0, -0.52, 0.933, 0.034);
  ring(scene, steel, 0, 0, -0.56, 0.994, 0.012);
  box(crank, steel, 0, 0.19, -0.34, 0.506, 1.37, 0.266, 0.11);
  disk(crank, gun, 0, -0.417, -0.31, 0.443, 0.29);
  disk(crank, steel, 0, -0.417, -0.151, 0.348, 0.03);
  disk(crank, gun, 0, 0, 0.04, 0.254, 0.62);
  disk(crank, steel, 0, 0, 0.36, 0.212, 0.048);
  disk(crank, dark, 0, 0, 0.394, 0.125, 0.039);
  ring(crank, lip, 0, 0, 0.423, 0.138, 0.013);
  disk(crank, brass, 0, R, 0, 0.186, 0.58);
  disk(crank, gun, 0, R, 0.316, 0.107, 0.053);
  ring(crank, brass, 0, R, 0.346, 0.11, 0.012);
  const gasMaterial = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: { t: { value: 0 }, tone: { value: new T.Color() }, burn: { value: 0 } },
    vertexShader:
      "varying vec2 p; void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 p;uniform vec3 tone;uniform float t,burn;
   void main(){
     float r=length((p-vec2(.5,.96))*vec2(1.25,.84));
     float edge=sin(p.x*3.14159);
     float wisps=sin(18.*p.x+5.*sin(p.y*5.-t*4.)+t*15.);
     float hot=burn*max(0.,1.-r+.06*wisps);
     vec3 c=mix(tone,vec3(1.,.80,.26),hot);
     gl_FragColor=vec4(c,(.22+.25*edge+.035*wisps)+hot*.5);
     #include <colorspace_fragment>
   }`,
  });
  const gas = add(scene, new T.PlaneGeometry(1.284, 1), gasMaterial, 0, 0, -0.05);
  const arrows = [];
  for (const x of [-0.27, 0, 0.27]) {
    const force = new T.Group();
    scene.add(force);
    box(force, fire, 0, 0.164, 0, 0.025, 0.235, 0.025);
    add(force, new T.ConeGeometry(0.059, 0.097, 16), fire).rotation.z = Math.PI;
    arrows.push({ x, force });
  }
  const inverse = new T.Matrix4(),
    yAxis = new T.Vector3(0, 1, 0),
    dir = new T.Vector3();
  let source, copies, syncValves;
  function attach(n) {
    const d = move.details[n],
      unit = d.pistonDetail.parent.parent;
    if (source === unit) return;
    source = unit;
    copies = copyCylinder(unit, [{ parts }]);
    valveGear.clear();
    syncValves = [];
    for (const bank of d.valves) {
      const side = bank.intake ? -1 : 1;
      for (const name of ["valve", "cam", "retainer", "coil", "locks"]) {
        const original = bank[name],
          mesh = original.clone();
        const joint = new T.Group();
        joint.position.x = side * 0.3;
        joint.rotation.y = ((n <= 6 ? -1 : 1) * Math.PI) / 2;
        joint.add(mesh);
        valveGear.add(joint);
        syncValves.push(() => {
          mesh.position.set(0, original.position.y + (name === "cam" ? 4.04 : 0), 0);
          mesh.rotation.copy(original.rotation);
          mesh.scale.copy(original.scale);
        });
      }
    }
  }
  const draw = (pose, n, aspect, minWidth = 4.84) => {
    attach(n);
    inverse.copy(source.matrixWorld).invert();
    for (const { o, twins } of copies) twins[0].matrix.multiplyMatrices(inverse, o.matrixWorld);
    for (const sync of syncValves) sync();
    scene.environment = studio.environment;
    scene.environmentRotation.copy(studio.environmentRotation);
    scene.environmentIntensity = 0.92;
    const { phase, pin, power, stage } = pose,
      t = (phase % 180) / 180;
    crank.rotation.z = -phase * rad;
    const gap = Math.max(0.04, 3.22 - pin - 0.44);
    gas.position.y = 3.22 - gap / 2;
    gas.scale.y = gap;
    const u = gasMaterial.uniforms;
    u.t.value = t;
    u.burn.value = power ? 1 - 0.6 * t : 0;
    u.tone.value.setHex([0xff601a, 0xb18bf6, 0x43dbce, 0x62a5ff][stage]);
    lamp.intensity = power ? 2.6 * (1 - t) * Math.min(1, t * 30 + 0.45) : 0;
    for (const { force, x } of arrows) {
      force.visible = power && gap > 0.21 && t < 0.98;
      force.position.set(x, pin + 0.56, 0.42);
      force.scale.setScalar(Math.min(1, gap * 1.32));
    }
    for (const { cone, path, i, side, glow } of streams) {
      const lift = side < 0 ? pose.intake : pose.exhaust;
      glow.opacity = 0.08 + lift * 1.29;
      cone.visible = lift > 0.003;
      if (!cone.visible) continue;
      let v = (t * 2 + i / 3) % 1;
      if (side > 0) v = 1 - v;
      path.getPointAt(v, cone.position);
      cone.position.z = 0.27;
      path.getTangentAt(v, dir).multiplyScalar(-side);
      cone.quaternion.setFromUnitVectors(yAxis, dir);
    }
    const height = Math.max(5.95, minWidth / aspect);
    camera.left = (-aspect * height) / 2;
    camera.right = -camera.left;
    camera.top = 1.68 + height / 2;
    camera.bottom = 1.68 - height / 2;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    return height;
  };

  // Two half-width views at the same piston height. Restore the engine pose
  // before the host reads it again (lab telemetry, replay, or leaving the lesson).
  const viewport = new T.Vector4(),
    clip = new T.Vector4();
  draw.compare = (paused, n) => {
    renderer.getViewport(viewport);
    renderer.getScissor(clip);
    const enabled = renderer.getScissorTest();
    const half = viewport.z / 2,
      h = viewport.w,
      footer = Math.min(66, h * 0.135);
    try {
      renderer.setScissorTest(true);
      for (const [i, name] of ["进气", "做功"].entries()) {
        const p = lessonPose(n, name, 0.5);
        move(p.angle, 0, n, true);
        renderer.setScissor(half * i, 0, half, h);
        renderer.setViewport(half * i, footer, half, h - footer);
        draw(p, n, half / (h - footer), 3.05);
      }
    } finally {
      renderer.setViewport(viewport);
      renderer.setScissor(clip);
      renderer.setScissorTest(enabled);
      move(paused.angle, 0, n, true);
    }
  };
  return draw;
}
