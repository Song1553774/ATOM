// TASK-016 sample parts + TASK-017 movement-wide variants. Every builder is a
// self-contained local variant: default paths in parts.js/calibre.js are
// untouched, and new TASK-017 pieces carry `userData.craft` markers instead of
// the TASK-016 `userData.sample` markers, so the original sample-check fixed
// assertions keep passing. Sample geometry keeps unique (uncached) keys so
// batch() never applies it to other parts.
import * as T from "three";
import { m } from "./studio.js";
import {
  ring,
  group,
  plate,
  shape,
  mesh,
  wheel,
  tau,
  piercedRuby,
} from "./parts.js";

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
export function slotScrew(p, x, y, z, r = 0.59, { mark = true } = {}) {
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
  if (mark) g.userData.sample = "slot";
  else g.userData.craft = "slot";
  return g;
}

// ② Jewel and chaton for a bridge bearing: gold bezel, ruby jewel (non-metal
// dielectric, no emission), concentric bore and a steel pivot standing through
// the hole. The chaton rides with the bridge; the pivot rides with its arbor
// so it never detaches from the wheel during disassembly.
// Pivot modes:
//  - "sample" (TASK-016 default): short tip, world z offset 1.545 (the
//    arbor-end gap of the original sample is deferred to TASK-020).
//  - "arbor": sized to the actual arbor end — overlaps the arbor top
//    (world z 1.315 for every train rotor) by 0.06 and stops inside the bore
//    (world z + 0.18), so there is no floating gap and no coplanar contact.
//  - "none": no pivot (centre wheel, where the existing hand arbor pipe
//    already occupies the bore — reuse it, avoid a double pivot).
export function jewelBearing(
  p,
  axle,
  x,
  y,
  z,
  r = 0.74,
  { mark = true, pivot = "sample" } = {},
) {
  const g = group(p, x, y, z);
  // The centre carries the wider hand pipe. Keep every insert annular.
  const bore = pivot === "none" ? 0.49 : r * 0.24;
  const lip = bore + 0.074;
  const foot = mark ? 0.12 : 0.07;
  ring(g, m.gold, r * 1.24, r * 0.86, (0.09 - foot) / 2, 0.09 + foot, 0.025);
  ring(g, m.ink, lip, bore, 0.055, 0.02);
  piercedRuby(g, r * 0.86, lip, 0.105, 0.13);
  ring(g, m.edge, lip, bore, 0.175, 0.028, 0.006);
  if (pivot !== "none" && axle) {
    if (pivot === "arbor") {
      const top = z - axle.position.z + 0.18;
      const bottom = 1.315 - 0.06 - axle.position.z;
      const pv = ring(
        axle,
        m.turn,
        r * 0.19,
        0,
        (top + bottom) / 2,
        top - bottom,
        0.01,
      );
      pv.userData.craft = "pivot";
    } else {
      const pivotTip = ring(
        axle,
        m.turn,
        r * 0.19,
        0,
        z - axle.position.z + 0.185,
        0.05,
        0.01,
      );
      pivotTip.userData.sample = "pivot";
    }
  }
  if (mark) g.userData.sample = "jewel";
  else g.userData.craft = "jewel";
  g.watchPart = "jewel";
  return g;
}

// ③ Lined bridge (TASK-016 sample): single body plate (no overlapping bright
// cover). Wide low-contrast bands on the top, fine brushed walls, polished
// chamfer along the true outline via the plateW finish.
function bridgeShape(a, { x, y }, radius) {
  const outline = shape(a);
  const bore = new T.Path();
  bore.absarc(x, y, radius, 0, tau, true);
  outline.holes.push(bore);
  return outline;
}
export function linedBridge(p, a, axis) {
  const meshP = plate(p, m.plateW, bridgeShape(a, axis, 0.49), 1.49, 0.78, 0.045);
  meshP.userData.sample = "bridge";
  return meshP;
}

// ③ TASK-017: same finish promoted to the other three bridges, keeping the
// original two-layer profile — smoke base (mounting face z=1.49, h=0.78) plus
// the thin top skin (z=1.881, h=0.105) — so the bearing and screw seats at
// z=1.99 stay grounded (deleting the skin would leave them floating 0.08 mm).
// The wide low-contrast grain and the narrow polished edge live on the skin;
// the base walls keep their fine vertical brushing (m.smoke).
export function linedBridgePair(p, a, axis) {
  // ExtrudeGeometry bevels narrow the hole by up to 0.13 mm.
  const sh = bridgeShape(a, axis, 0.64);
  plate(p, m.smoke, sh, 1.49, 0.78, 0.13);
  const top = plate(p, m.plateW, sh, 1.881, 0.105, 0.026);
  top.userData.craft = "bridge";
  return top;
}

// ④ Gilt wheel face: keep the original tooth profile, phase, pitch, spoke
// cutouts and the 0.310 mm working thickness; only the face material (gilt),
// the satin circumferential rim and a small hub disc inside the solid hub
// area change. No full cover discs: the hub stays within the spoke cutouts'
// inner edge so the openings remain unobstructed.
function giltFace(p, r, n, z, escape, markHub) {
  const face = wheel(p, r, n, z, false, escape, m.gilt, m.giltRim, (parent, {
    inner,
  }) => {
    const hub = ring(parent, m.giltHub, inner * 0.86, 0, z + 0.17, 0.08, 0.028);
    if (markHub) hub.userData.craft = "hub";
  });
  return face;
}
export function giltEscapeWheel(p, r, n, z) {
  giltFace(p, r, n, z, true, false);
}
export function giltWheel(p, r, n, z) {
  const face = giltFace(p, r, n, z, false, true);
  if (face) face.userData.craft = "gilt";
  return face;
}
