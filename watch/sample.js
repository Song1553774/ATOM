// TASK-016 sample parts. Every builder is a self-contained local variant:
// default paths in parts.js/calibre.js are untouched, sample geometry carries
// unique (uncached) keys so batch() never applies it to other parts.
import * as T from "three";
import { m } from "./studio.js";
import { ring, group, plate, shape, mesh, wheel, tau, spokeShape } from "./parts.js";

// ① Slot-head screw: keep the original shaft, body, unscrew anchor and initial
// angle (same rotation formula as parts.screw). The dark raised bar is replaced
// by a real geometric groove: a holed cap with beveled mouth over a solid dark
// bottom, so straight-on the slot reads as an opening and oblique shows the
// side walls and floor.
function slotCapGeometry(R, W, L, thick, b) {
  const s = new T.Shape();
  s.absarc(0, 0, R, 0, tau, false);
  const hole = new T.Path();
  const hl = L / 2,
    hw = W / 2;
  hole.moveTo(-hl, -hw);
  hole.lineTo(hl, -hw);
  hole.lineTo(hl, hw);
  hole.lineTo(-hl, hw);
  hole.closePath();
  s.holes.push(hole);
  return new T.ExtrudeGeometry(s, {
    depth: thick - 2 * b,
    curveSegments: 20,
    bevelEnabled: b > 0,
    bevelSegments: 2,
    bevelSize: b,
    bevelThickness: b,
  }).translate(0, 0, b);
}
export function slotScrew(p, x, y, z, r = 0.59) {
  const g = group(p, x, y, z);
  ring(g, m.ink, r * 1.19, 0, 0, 0.07);
  ring(g, m.edge, r * 1.1, r, 0.04, 0.075);
  ring(g, m.blue, r, 0, 0.08, 0.145, 0.04);
  const Rc = r * 0.88,
    W = Math.max(0.12, r * 0.26),
    L = Math.min(r * 1.55, Rc * 1.72);
  // Solid slot bottom (dark floor, 槽底留实体).
  ring(g, m.ink, Rc, 0, 0.15, 0.024, 0.01);
  // Holed cap: real walls + beveled mouth.
  mesh(g, slotCapGeometry(Rc, W, L, 0.055, 0.014), m.smoke, 0, 0, 0.158);
  g.rotation.z = x * 0.35 + y * 0.25;
  g.userData.sample = "slot";
  return g;
}

// ② Jewel and chaton for the escape-wheel bridge bearing: gold bezel, ruby
// jewel (non-metal dielectric, no emission), concentric bore and a steel pivot
// standing through the hole. The chaton rides with the bridge; the pivot rides
// with the escape arbor (train[4]) so it never detaches from the wheel during
// disassembly. Its local z is chosen so the tip stays inside the bore at the
// assembled pose (pivot world z - axle world z = 1.545).
export function jewelBearing(p, axle, x, y, z, r = 0.74) {
  const g = group(p, x, y, z);
  ring(g, m.gold, r * 1.24, r * 0.86, 0.015, 0.15, 0.025);
  ring(g, m.ink, r * 0.34, 0, 0.055, 0.02);
  ring(g, m.rubyV, r * 0.86, r * 0.34, 0.105, 0.13, 0.035);
  ring(g, m.edge, r * 0.34, r * 0.24, 0.175, 0.028, 0.006);
  const pivot = ring(
    axle,
    m.turn,
    r * 0.19,
    0,
    z - axle.position.z + 0.185,
    0.05,
    0.01,
  );
  pivot.userData.sample = "pivot";
  g.userData.sample = "jewel";
  return g;
}

// ③ Lined bridge: single body plate (no overlapping bright cover). Wide low
// contrast bands on the top, fine brushed walls, polished chamfer along the
// true outline via the plateW finish. Mounting face and z stay unchanged.
export function linedBridge(p, a) {
  const meshP = plate(p, m.plateW, shape(a), 1.49, 0.78, 0.045);
  meshP.userData.sample = "bridge";
  return meshP;
}

// ④ Escape-wheel spoke finish: identical teeth, phase and working thickness
// (same wheel() path), with a raised spoke step for light/dark facets, a
// chamfered hub boss and a dedicated circular-satin rim material.
export function giltEscapeWheel(p, r, n, z) {
  wheel(p, r, n, z, false, true, m.gilt, m.giltRim, (p2, { z: wz, inner, outer, face }) => {
    // Raised step restricted to spokes/hub: a spoke-only disc (no teeth) keeps
    // the toothed band outline and its z bounds [z-0.155, z+0.155] untouched.
    plate(p2, face, spokeShape(inner, outer), wz + 0.155, 0.02, 0.007);
    ring(p2, m.giltHub, inner * 0.86, 0, wz + 0.17, 0.08, 0.028);
  });
}
