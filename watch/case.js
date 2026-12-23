import { m } from "./studio.js";
import {
  group,
  mesh,
  box,
  lathe,
  ring,
  shape,
  plate,
  radial,
  text,
  screw,
  tau,
  batch,
} from "./parts.js";
import { chain } from "./motion.js";
import * as T from "three";

function lug(parent, side, end) {
  // Taper and drop towards the first pivot. Small separate polished shoulder.
  const g = group(parent);
  g.scale.set(side, end, 1);
  const outline = [
    [10.54, 12.5],
    [16.42, 12.5],
    [15.25, 17.15],
    [14.55, 22.97],
    [14.12, 24.1],
    [10.54, 24.1],
  ];
  for (const [mat, z, h, b] of [
    [m.satin, -0.52, 5.29, 0.28],
    [m.edge, 2.26, 0.32, 0.1],
    [m.satin, 2.49, 0.16, 0.058],
  ]) {
    const o = plate(g, mat, shape(outline), z, h, b);
    const a = o.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const t = Math.max(0, (a.getY(i) - 12.5) / 11.6);
      a.setZ(i, a.getZ(i) * (1 - 0.32 * t * t) - 2.13 * t * t);
    }
    // Pin the broad top normals to the curvature rather than the fan triangulation.
    const normal = o.geometry.attributes.normal;
    for (let i = 0; i < a.count; i++) {
      if (Math.abs(normal.getZ(i)) < 0.98) continue;
      const slope =
        (Math.max(0, (a.getY(i) - 12.5) / 11.6) * (2.13 + 0.32 * z) * 2) / 11.6;
      const v = new T.Vector3(0, slope, 1)
        .normalize()
        .multiplyScalar(Math.sign(normal.getZ(i)));
      normal.setXYZ(i, v.x, v.y, v.z);
    }
  }
  const hole = group(g, 14.69, 22, -1.9);
  hole.rotation.y = Math.PI / 2;
  ring(hole, m.ink, 0.68, 0, 0, 0.14);
  ring(hole, m.edge, 0.66, 0.51, 0.079, 0.08);
}
export function makeCase(root) {
  const body = group(root),
    crown = group(root, 0, 0, 0),
    back = group(root),
    bezel = group(root),
    glass = group(root);
  for (const a of [-1, 1]) for (const b of [-1, 1]) lug(body, a, b);
  // Hold the tangent of the brushed case wall up to the polished shoulders.
  lathe(body, m.body, [
    [18.6,-2.43],[19.04,-2.87],[20.56,-2.87],[20.935,-2.495],
    [21,-2.43],[21,-2.34],[21,2.34],[21,2.43],
    [20.935,2.495],[20.56,2.87],[19.04,2.87],[18.6,2.43],[18.6,-2.43],
  ],0,256);
  ring(body, m.edge, 20.96, 20.3, 2.57, 0.47, 0.147);
  ring(body, m.edge, 20.96, 20.3, -2.55, 0.43, 0.14);
  ring(body, m.ink, 20.57, 18.65, 2.963, 0.22, 0.06);
  ring(body, m.dark, 18.62, 18.31, 0, 5.29, 0.04);
  ring(bezel, m.edge, 20.68, 18.59, 3.58, 1.01, 0.21);
  lathe(bezel, m.turn, [
    [18.68, 4],
    [20.43, 4],
    [20.31, 4.28],
    [20.27, 4.337],
    [19.9, 4.863],
    [19.86, 4.92],
    [19.73, 5.06],
    [18.68, 5.06],
    [18.68, 4],
  ], 0, 256);
  ring(bezel, m.edge, 19.93, 18.71, 5.06, 0.23, 0.087);
  ring(bezel, m.ink, 18.72, 18.51, 4.43, 1.43, 0.08);
  // Roll the shoulder into the dome without widening the gasket seat.
  const shoulder = Array.from({ length: 9 }, (_, i) => {
    const a = (i * Math.PI) / 18;
    return [18.22 + 0.26 * Math.cos(a), 0.14 + 0.26 * Math.sin(a)];
  });
  const dome = Array.from({ length: 41 }, (_, i) => {
    const t = 1 - i / 40;
    return [18.22 * t, 0.4 + 0.36 * (1 - t * t)];
  });
  lathe(
    glass,
    m.glass,
    [
      [0, -0.4],
      [18.32, -0.4],
      [18.48, -0.24],
      ...shoulder,
      ...dome,
    ],
    5.35,
    256,
  );
  ring(glass, m.smoke, 18.51, 18.4, 5.26, 0.69, 0.047);
  ring(back, m.ink, 20.22, 17.65, -3.01, 0.36, 0.05);
  ring(back, m.turn, 20.34, 16.48, -3.98, 1.65, 0.285);
  ring(back, m.edge, 19.91, 16.7, -4.97, 0.56, 0.19);
  ring(back, m.satin, 19.41, 16.88, -5.48, 0.54, 0.1);
  ring(back, m.glass, 16.9, 0, -5.21, 0.88, 0.04);
  radial(
    back,
    8,
    18.2,
    -5.74,
    (g) => {
      g.rotation.x = Math.PI;
      screw(g, 0, 0, 0, 0.52);
    },
    Math.PI / 8,
  );
  const mark = group(back, 0, 18.11, -5.76);
  mark.rotation.y = Math.PI;
  text(mark, "A T O M", 0, 0, 0, 6.4, 1.05, "#33373a");
  const stem = group(crown);
  stem.rotation.y = Math.PI / 2;
  ring(stem, m.turn, 0.5, 0, 17, 11);
  ring(stem, m.ink, 2.2, 0, 21.23, 1.01, 0.1);
  ring(stem, m.edge, 3, 0, 21.89, 0.4, 0.12);
  ring(stem, m.smoke, 3.09, 0, 23.12, 2.12, 0.19);
  radial(stem, 48, 3.1, 23.13, (g) =>
    box(g, m.satin, 0, 0, 0, 0.268, 0.44, 1.98, 0.095),
  );
  ring(stem, m.edge, 3.12, 0, 24.22, 0.4, 0.13);
  ring(stem, m.dark, 2.69, 0, 24.44, 0.105);
  ring(stem, m.turn, 2.37, 0, 24.52, 0.14);
  text(stem, "A", 0, 0, 24.61, 3.6, 3.5, "#262a31").rotation.z = Math.PI / 2;
  return { body, crown, back, bezel, glass };
}
function segment(link, x, w, l, h, mat, shift) {
  // Slight barrel crown on every link prevents one flat reflection over the band.
  const o = box(link, mat, x, shift, 0, w, l, h, 0.37);
  if (!o.geometry.userData.camber) {
    const a = o.geometry.attributes.position;
    for (let i = 0; i < a.count; i++)
      a.setZ(i, a.getZ(i) - 0.031 * a.getY(i) ** 2);
    const ns = o.geometry.attributes.normal,
      normal = new T.Vector3();
    for (let j = 0; j < a.count; j++) {
      normal.fromBufferAttribute(ns, j);
      normal.y += 0.042 * a.getY(j) * normal.z;
      normal.x += 0.012 * a.getX(j) * normal.z;
      normal.normalize();
      ns.setXYZ(j, normal.x, normal.y, normal.z);
    }
    o.geometry.userData.camber = true;
  }
}
export function bracelet(root) {
  const band = group(root),
    sides = [];
  band.name = "Bracelet";
  for (const sign of [1, -1]) {
    const side = group(band);
    side.name = sign > 0 ? "Upper" : "Lower";
    side.rotation.z = sign === 1 ? 0 : Math.PI;
    const pin = group(side, 0, 22, -1.9);
    pin.watchPart = "pin";
    pin.rotation.y = Math.PI / 2;
    ring(pin, m.smoke, 0.68, 0, 0, 20.3);
    const tips = [-1, 1].map((s) => {
      const tip = group(pin);
      ring(tip, m.edge, 0.395, 0, 0, 5.1);
      ring(tip, m.turn, 0.54, 0, s * 1.92, 0.3);
      return tip;
    });
    const links = [];
    for (let i = 0; i < 12; i++) {
      const g = group(side),
        w = 20.65 - Math.min(i, 7) * 0.38,
        mid = w * 0.418,
        outer = (w - mid) / 2 - 0.115;
      g.name = "Link " + (i + 1);
      links.push(g);
      for (const s of [1, -1]) {
        segment(g, (s * (w - outer)) / 2, outer, 5.99, 2.96, m.satin, 3.15);
        box(
          g,
          m.edge,
          s * (mid / 2 + 0.195),
          3.14,
          1.21,
          0.237,
          5.42,
          0.36,
          0.11,
        );
        const stud = group(g, (s * w) / 2, 1.48, -0.15);
        stud.rotation.y = (s * Math.PI) / 2;
        ring(stud, m.ink, 0.54, 0, 0.003, 0.043);
        ring(stud, m.smoke, 0.37, 0, 0.041, 0.079);
      }
      const central = group(g, 0, 0, 0.1);
      segment(
        central,
        0,
        mid - 0.3,
        6.02,
        3.26,
        m.centerLink,
        i === 0 ? 2.43 : 1.92,
      );
      for (const s of [-1, 1])
        box(
          g,
          m.edge,
          s * (mid / 2 - 0.3),
          i === 0 ? 2.43 : 1.92,
          1.55,
          0.21,
          5.6,
          0.23,
          0.062,
        );
      const rod = group(g, 0, 6.3, -0.19);
      rod.rotation.y = Math.PI / 2;
      ring(rod, m.body, 0.73, 0, 0, w - 1.17);
    }
    const clasp = group(side),
      leaf = group(clasp, 0, 0.51, -0.96);
    clasp.name = "Clasp";
    const lid = box(clasp, m.buckle, 0, 7.38, 0.12, 18.24, 14.67, 2.67, 0.49);
    // Slight crown in the finish across the width. Keep shared box normals intact.
    lid.geometry = lid.geometry.clone();
    const { normal, position } = lid.geometry.attributes;
    const v = new T.Vector3();
    for (let i = 0; i < normal.count; i++) {
      v.fromBufferAttribute(normal, i);
      if (v.z <= 0) continue;
      v.x += position.getX(i) * 0.017 * v.z;
      v.normalize();
      normal.setXYZ(i, v.x, v.y, v.z);
    }
    for (const x of [-1, 1]) {
      box(clasp, m.edge, x * 8.42, 7.38, 1.41, 0.32, 13.47, 0.113, 0.04);
      box(clasp, m.smoke, x * 5.84, 7.38, 1.44, 0.19, 13.95, 0.052, 0.02);
    }
    box(clasp, m.edge, 0, 7.38, -1.22, 17.92, 14.54, 0.42, 0.17);
    box(leaf, m.smoke, 0, 6.84, -1.1, 14.31, 13.35, 1.01, 0.38);
    for (const s of [-1, 1]) {
      box(clasp, m.turn, s * 9.32, 10.08, -0.39, 0.96, 4.65, 1.72, 0.24);
      box(leaf, m.ink, s * 5.54, 6.42, -1.62, 0.27, 9, 0.064);
    }
    if (sign === 1)
      text(clasp, "A T O M", 0, 8.4, 1.47, 11, 2.51, "#343940").rotation.z =
        Math.PI;
    sides.push({ side, pin, tips, links, clasp, leaf });
  }
  const sync = batch(band);
  return (p, visible) => {
    band.visible = visible;
    const path = chain(p.open);
    for (const { side, pin, tips, links, clasp, leaf } of sides) {
      side.position.y = (side.rotation.z ? -1 : 1) * p.detach * 110;
      tips.forEach(
        (t, i) => (t.position.z = (i ? 1 : -1) * (12.37 - 4.69 * p.pin)),
      );

      pin.position.z = -1.9 - 7 * p.detach;
      leaf.rotation.x = -1.1 * p.open;
      links.concat(clasp).forEach((o, i) => {
        const { y, z, angle } = path[i];
        o.position.set(0, y, z);
        o.rotation.x = angle;
      });
    }
    sync(true);
  };
}
