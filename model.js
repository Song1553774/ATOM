import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { state, colors, rad, L, R } from "./engine.js";
const metal = (color, roughness = 0.26, metalness = 0.86) =>
  new T.MeshStandardMaterial({ color, roughness, metalness });
const steel = metal(0xc1ccd4),
  dark = metal(0x374458),
  black = metal(0x171e28, 0.4),
  brass = metal(0xf4af59),
  alloy = metal(0xe4eff8, 0.3, 0.72);
const glass = new T.MeshBasicMaterial({
  color: 0x93dfff,
  transparent: true,
  opacity: 0.085,
  depthWrite: false,
});
function add(p, obj, x = 0, y = 0, z = 0) {
  p.add(obj);
  obj.position.set(x, y, z);
  return obj;
}
const group = (p, ...xyz) => add(p, new T.Group(), ...xyz);
const mesh = (p, g, m, ...xyz) => add(p, new T.Mesh(g, m), ...xyz);
const cyl = (p, m, r, h, x, y, z, n = 48) =>
  mesh(p, new T.CylinderGeometry(r, r, h, n), m, x, y, z);
function shaft(...args) {
  let o = cyl(...args);
  o.rotation.z = Math.PI / 2;
  return o;
}
const block = (p, m, w, h, d, x, y, z) =>
  mesh(p, new RoundedBoxGeometry(w, h, d, 2, 0.045), m, x, y, z);
function ring(p, m, r, t, x, y, z, axis = false) {
  let o = mesh(p, new T.TorusGeometry(r, t, 8, 64), m, x, y, z);
  if (axis) o.rotation.y = Math.PI / 2;
  else o.rotation.x = Math.PI / 2;
  return o;
}
export function engine(scene) {
  const base = group(scene),
    crank = group(base),
    head = group(base),
    sleeves = group(base);
  const fly = group(crank, 3.39),
    pulley = group(crank, -3.36);
  shaft(fly, dark, 1.33, 0.27, 0, 0, 0);
  shaft(fly, steel, 1.17, 0.32, 0, 0, 0);
  shaft(fly, dark, 0.94, 0.34, 0, 0, 0);
  shaft(fly, steel, 0.48, 0.43, 0, 0, 0);
  ring(fly, alloy, 1.25, 0.04, 0.15, 0, 0, true);
  for (let i = 0; i < 72; i++) {
    let a = (i * Math.PI) / 36;
    block(
      fly,
      steel,
      0.24,
      0.125,
      0.082,
      0,
      1.36 * Math.cos(a),
      1.36 * Math.sin(a),
    ).rotation.x = a;
  }
  for (let i = 0; i < 10; i++) {
    let a = (i * Math.PI) / 5;
    shaft(fly, black, 0.135, 0.36, 0, 0.73 * Math.cos(a), 0.73 * Math.sin(a));
    shaft(
      fly,
      brass,
      0.063,
      0.48,
      0,
      0.35 * Math.cos(a),
      0.35 * Math.sin(a),
      6,
    );
  }
  shaft(pulley, black, 0.67, 0.46, 0, 0, 0);
  for (let i = -2; i <= 2; i++)
    shaft(pulley, steel, 0.69, 0.035, i * 0.1, 0, 0);
  shaft(pulley, steel, 0.27, 0.62, 0, 0, 0);
  shaft(pulley, brass, 0.155, 0.69, 0, 0, 0, 6);
  for (let i = -2; i <= 2; i++)
    shaft(crank, steel, 0.235, 0.85, i * 1.55, 0, 0);
  const cams = [-0.29, 0.29].map((z) => {
    const cam = group(head, 0, 4.06, z);
    shaft(cam, steel, 0.095, 6.5, 0, 0, 0);
    shaft(cam, dark, 0.272, 0.14, -3.23, 0, 0);
    shaft(cam, brass, 0.13, 0.2, -3.23, 0, 0, 6);
    for (let i = -2; i <= 2; i++) {
      let x = i * 1.55;
      shaft(cam, brass, 0.14, 0.19, x, 0, 0);
      block(head, dark, 0.16, 0.74, 0.22, x, 3.61, z);
    }
    return cam;
  });
  const parts = Array.from({ length: 4 }, (_, i) => {
    const x = (i - 1.5) * 1.55,
      s = i === 0 || i === 3 ? 1 : -1;
    const unit = group(base, x);
    unit.userData.n = i + 1;
    const piston = group(unit),
      rod = group(unit);
    const liner = group(sleeves, x);
    liner.userData.n = i + 1;
    cyl(liner, glass, 0.68, 2.23, 0, 2.13, 0);
    for (let y of [1.02, 3.22]) ring(liner, steel, 0.66, 0.035, 0, y, 0);
    for (let y of [1.08, 3.15]) ring(liner, dark, 0.66, 0.018, 0, y, 0);
    cyl(piston, alloy, 0.603, 0.74, 0, 0.055, 0);
    for (let y of [0.18, 0.27, 0.36]) cyl(piston, black, 0.61, 0.044, 0, y, 0);
    cyl(piston, steel, 0.615, 0.05, 0, 0.415, 0);
    cyl(piston, dark, 0.5, 0.012, 0, 0.442, 0);
    shaft(piston, dark, 0.145, 1.225, 0, 0, 0);
    shaft(piston, steel, 0.107, 1.24, 0, 0, 0);
    const gas = cyl(
      unit,
      new T.MeshBasicMaterial({
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      }),
      0.59,
      1,
      0,
      0,
      0,
    );
    block(rod, steel, 0.22, L, 0.23, 0, L / 2, 0);
    for (let k of [-1, 1])
      block(rod, dark, 0.025, L - 0.52, 0.115, 0.11 * k, L / 2, 0);
    shaft(rod, alloy, 0.313, 0.36, 0, 0, 0);
    shaft(rod, brass, 0.238, 0.38, 0, 0, 0);
    shaft(crank, steel, 0.19, 0.87, x, s * R, 0);
    for (let k of [-1, 1]) {
      const web = group(crank, x + k * 0.34);
      block(web, dark, 0.215, 1.46, 0.49, 0, s * 0.08, 0);
      shaft(web, dark, 0.25, 0.218, 0, s * R, 0);
      shaft(web, dark, 0.44, 0.22, 0, -s * 0.51, 0);
      shaft(web, steel, 0.105, 0.226, 0, -s * 0.57, 0, 6);
    }
    const valves = cams.map((cam, j) => {
      const valve = group(head, x, 0, j ? 0.29 : -0.29);
      cyl(valve, steel, 0.208, 0.05, 0, 3.23, 0);
      cyl(valve, steel, 0.037, 0.68, 0, 3.56, 0);
      cyl(valve, alloy, 0.126, 0.046, 0, 3.87, 0);
      const spring = new T.CatmullRomCurve3(
        Array.from(
          { length: 81 },
          (_, k) =>
            new T.Vector3(
              0.091 * Math.cos(k * 0.47),
              k / 80,
              0.091 * Math.sin(k * 0.47),
            ),
        ),
      );
      const coil = mesh(
        head,
        new T.TubeGeometry(spring, 80, 0.016, 6),
        brass,
        x,
        3.36,
        j ? 0.29 : -0.29,
      );
      const lobe = group(cam, x);
      shaft(lobe, dark, 0.18, 0.22, 0, 0, 0);
      shaft(lobe, steel, 0.122, 0.214, 0, -0.218, 0);
      block(lobe, steel, 0.21, 0.205, 0.243, 0, -0.12, 0);
      return { valve, lobe, coil };
    });
    return (angle, e, selected) => {
      const q = state(angle, i + 1);
      piston.position.y = q.pin + e * 1.23;
      piston.children[0].material = selected === i + 1 ? brass : alloy;
      rod.position.set(0, q.y, q.z);
      rod.rotation.x = Math.atan2(-q.z, q.pin - q.y);
      gas.visible = e < 0.05;
      gas.scale.y = 3.2 - q.pin - 0.44;
      gas.position.y = 3.2 - gas.scale.y / 2;
      gas.material.color.set(colors[q.stage]);
      gas.material.opacity = q.phase < 60 ? 0.8 : 0.38;
      valves.forEach(({ valve, lobe, coil }, j) => {
        const lift = j ? q.intake : q.exhaust;
        valve.position.y = -lift;
        coil.scale.y = 0.49 - lift;
        lobe.rotation.x = ((q.phase - (j ? 450 : 270)) * rad) / 2;
      });
    };
  });
  return (angle, e, selected) => {
    crank.rotation.x = angle * rad;
    head.position.y = e * 2.38;
    sleeves.position.z = -e * 2.2;
    fly.position.x = 3.39 + e * 1.14;
    pulley.position.x = -3.36 - e;
    parts.forEach((fn) => fn(angle, e, selected));
  };
}
