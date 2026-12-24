import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { ConvexGeometry } from "three/addons/geometries/ConvexGeometry.js";
import { m } from "./studio.js";
export const tau = 2 * Math.PI;
const cache = new Map();
function shared(key, fn) {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
}
export function group(p, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  p.add(g);
  return g;
}
export function mesh(p, geo, mat, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo, mat);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = !mat.transparent && !mat.transmission;
  p.add(o);
  return o;
}
export function box(p, mat, x, y, z, w, h, d, b = 0.04) {
  return mesh(
    p,
    shared(["box", w, h, d, b].join(), () =>
      b ? new RoundedBoxGeometry(w, h, d, 2, b) : new T.BoxGeometry(w, h, d),
    ),
    mat,
    x,
    y,
    z,
  );
}
export function lathe(p, mat, points, z = 0, n = 144) {
  return mesh(
    p,
    shared(["turn", n, ...points].join(), () =>
      new T.LatheGeometry(
        points.map((v) => new T.Vector2(...v)),
        n,
      ).rotateX(Math.PI / 2),
    ),
    mat,
    0,
    0,
    z,
  );
}
export function ring(p, mat, R, r, z, h, b = 0.025, x = 0, y = 0) {
  b = Math.min(b, h * 0.43, (R - r) * 0.39);
  const t = h / 2;
  const o = lathe(
    p,
    mat,
    [
      [r, -t + b],
      [r + b, -t],
      [R - b, -t],
      [R, -t + b],
      [R, t - b],
      [R - b, t],
      [r + b, t],
      [r, t - b],
      [r, -t + b],
    ],
    z,
    R > 12 ? 192 : R > 3 ? 92 : R > 1 ? 56 : 24,
  );
  o.position.x = x;
  o.position.y = y;
  return o;
}
export function shape(pts) {
  return new T.Shape(pts.map((v) => new T.Vector2(...v)));
}
export function plate(p, mat, s, z, h, b = 0.05, key, inset = 0) {
  const fn = () =>
    new T.ExtrudeGeometry(s, {
      depth: h - 2 * b,
      curveSegments: 20,
      bevelSegments: 2,
      bevelEnabled: b > 0,
      bevelSize: b + inset,
      bevelOffset: -inset,
      bevelThickness: b,
    }).translate(0, 0, b - h / 2);
  return mesh(p, key ? shared(key, fn) : fn(), mat, 0, 0, z);
}
export function radial(p, n, R, z, fn, offset = 0) {
  for (let i = 0; i < n; i++) {
    const a = offset + (i * tau) / n,
      g = group(p, Math.sin(a) * R, Math.cos(a) * R, z);
    g.rotation.z = -a;
    fn(g, i);
  }
}
export function tube(p, mat, pts, r, n = 48) {
  const path = new T.CatmullRomCurve3(pts.map((v) => new T.Vector3(...v)));
  return mesh(p, new T.TubeGeometry(path, n, r, 6, false), mat);
}
export function screw(p, x, y, z, r = 0.59) {
  const g = group(p, x, y, z);
  ring(g, m.ink, r * 1.19, 0, 0, 0.07);
  ring(g, m.edge, r * 1.1, r, 0.04, 0.075);
  ring(g, m.blue, r, 0, 0.08, 0.145, 0.04);
  ring(g, m.smoke, r * 0.86, 0, 0.157, 0.026);
  box(g, m.ink, 0, 0, 0.175, 1.76 * r, 0.26 * r, 0.035, 0.012);
  g.rotation.z = x * 0.35 + y * 0.25;
  return g;
}
// Raised polished rim and a shallow oil sink around the through bore.
export function piercedRuby(p, outer, bore, z, height) {
  const t = height / 2,
    w = outer - bore;
  const stone = lathe(
    p,
    m.rubyV,
    [
      [bore, -0.57 * t],
      [bore + 0.14 * w, -t],
      [outer - 0.14 * w, -t],
      [outer, -0.5 * t],
      [outer, 0.52 * t],
      [outer - 0.16 * w, 0.94 * t],
      [bore + 0.31 * w, t],
      [bore, 0.51 * t],
      [bore, -0.57 * t],
    ],
    z,
    92,
  );
  if (stone.geometry.userData.radialUV) return stone;
  stone.geometry.userData.radialUV = true;
  const { position, uv } = stone.geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const r = Math.hypot(position.getX(i), position.getY(i));
    uv.setY(i, T.MathUtils.clamp((r - bore) / w, 0, 1));
  }
  return stone;
}
export function bearing(p, x, y, z, r = 0.68) {
  const g = group(p, x, y, z);
  ring(g, m.ink, r * 1.24, 0, 0.015, 0.086);
  ring(g, m.gold, r * 1.1, r * 0.72, 0.09, 0.16);
  piercedRuby(g, r * 0.77, 0.16, 0.14, 0.2);
  ring(g, m.edge, 0.17, 0, 0.19, 0.14);
  return g;
}
export function wheel(p, r, n, z, pinion = false, escape = false, mat, rim, dress) {
  const face = mat || (pinion ? m.turn : m.gold),
    pts = [];
  const pitch = (tau * r) / n,
    h = Math.min(0.17, pitch * 0.28);
  // Reserve radial clearance for the two bevels on the mating train teeth.
  const mating = !escape && (pinion || mat === m.gilt);
  const tip = mating ? h - 0.05 : h;
  for (let i = 0; i < n; i++)
    for (const [f, dr] of escape
      ? [
          [0, -0.36],
          [0.15, 0.19],
          [0.29, 0.21],
          [0.74, -0.37],
        ]
      : [
          [0, -h],
          [0.17, -h],
          [0.34, tip],
          [0.63, tip],
          [0.825, -h],
        ]) {
      const a = ((i + f - 0.485) * tau) / n;
      pts.push([(r + dr) * Math.cos(a), (r + dr) * Math.sin(a)]);
    }
  const s = shape(pts);
  let inner = 1.04,
    outer = r - h - 0.52;
  if (!pinion) {
    const k = escape ? 5 : 6;
    outer = r - h - (escape ? 0.59 : 0.52);
    inner = escape ? 0.67 : 1.04;
    for (let i = 0; i < k; i++) {
      const a = (tau * i) / k,
        b = a + tau / k,
        cut = new T.Path();
      cut.absarc(0, 0, outer, a + 0.22 / outer, b - 0.22 / outer, false);
      cut.absarc(0, 0, inner, b - 0.23 / inner, a + 0.23 / inner, true);
      cut.closePath();
      s.holes.push(cut);
    }
    ring(p, rim || m.pale, outer + 0.12, outer + 0.035, z + 0.155, 0.026, 0.008);
  }
  // Cut the wider polished land into the face. At the working flank,
  // bevelSize + bevelOffset still equals the original tooth allowance.
  const faceMesh = plate(p, face, s, z, 0.31, mating ? 0.006 : 0.018, undefined, pinion ? 0 : .022);
  if (dress) dress(p, { s, z, inner, outer, face });
  return faceMesh;
}
// Dauphine-style faceted prism (TASK-018): convex hull of a flat outline plus
// a raised centre-ridge line given as [y, height] stations. Flat facets, light
// slopes sharing one ridge, closed root and tip. Geometry is intentionally
// uncached so batch() never merges it with other parts.
export function ridgePrism(p, mat, outline, z, ridge) {
  const pts = outline.map(([x, y]) => new T.Vector3(x, y, 0));
  for (const [y, h] of ridge) pts.push(new T.Vector3(0, y, h));
  return mesh(p, new ConvexGeometry(pts), mat, 0, 0, z);
}
// Crisp single-facet chamfered block (TASK-018 hour markers): the bevelled
// sidewalls catch a narrow highlight while the top stays flat.
export function facet(p, mat, x, y, z, w, l, h, chamfer) {
  const s = shape([
    [-w / 2, -l / 2],
    [w / 2, -l / 2],
    [w / 2, l / 2],
    [-w / 2, l / 2],
  ]);
  return mesh(
    p,
    new T.ExtrudeGeometry(s, {
      depth: h - 2 * chamfer,
      curveSegments: 4,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelSize: chamfer,
      bevelThickness: chamfer,
    }).translate(0, 0, chamfer - h / 2),
    mat,
    x,
    y,
    z,
  );
}
export function text(p, txt, x, y, z, w, h, color = "#f0eee3") {
  const c = document.createElement("canvas");
  // Match the print aspect ratio, including the nearly square crown seal.
  c.width = Math.round(192 * w / h);
  c.height = 192;
  const ctx = c.getContext("2d");
  ctx.fillStyle = color;
  ctx.font = "600 140px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(txt, c.width / 2, 100, c.width * 0.973);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return mesh(
    p,
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    x,
    y,
    z,
  );
}
// Keep individual anchors for animation, consolidate identical geometry/material pairs.
export function batch(root) {
  const lists = new Map();
  root.traverse((o) => {
    if (!o.isMesh || o.material.transparent) return;
    const key = o.geometry.id + ":" + o.material.id + ":" + (o.crownLayer ?? "");
    if (!lists.has(key)) lists.set(key, []);
    lists.get(key).push(o);
  });
  const jobs = [];
  for (const items of lists.values()) {
    if (items.length < 2) continue;
    const o = new T.InstancedMesh(
      items[0].geometry,
      items[0].material,
      items.length,
    );
    o.castShadow = o.receiveShadow = true;
    o.crownLayer = items[0].crownLayer;
    o.frustumCulled = false;
    root.add(o);
    for (const i of items) i.visible = false;
    const dynamic = items.some((i) => {
      for (let n = i; n; n = n.parent) if (n.userData.moving) return true;
      return false;
    });
    jobs.push({ o, items, dynamic });
  }
  return (all) => {
    root.updateMatrixWorld();
    const inv = new T.Matrix4().copy(root.matrixWorld).invert(),
      tmp = new T.Matrix4();
    for (const { o, items, dynamic } of jobs) {
      if (!all && !dynamic) continue;
      items.forEach((i, k) =>
        o.setMatrixAt(k, tmp.multiplyMatrices(inv, i.matrixWorld)),
      );
      o.instanceMatrix.needsUpdate = true;
    }
  };
}
