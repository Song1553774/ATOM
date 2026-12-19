import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import * as T from "three";

// Axes: X along the crank, Y along the cylinder. Dimensions share the engine's model units.
export function turned(profile, segments = 64) {
  return new T.LatheGeometry(
    profile.map(([r, h]) => new T.Vector2(r, h)),
    segments,
  );
}

function outline(shape, depth, bevel) {
  const g = new T.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: 24,
  }).translate(0, 0, -depth / 2);
  // Smooth the turned edges but keep the broad machined faces exactly planar.
  const smooth = toCreasedNormals(g, Math.PI / 5);
  const { position, normal } = smooth.attributes;
  for (let i = 0; i < position.count; i++) {
    const z = position.getZ(i);
    if (Math.abs(z) >= depth / 2 + bevel - 1e-6)
      normal.setXYZ(i, 0, 0, Math.sign(z));
  }
  return smooth;
}

function bore(face, x, y, r) {
  const hole = new T.Path();
  hole.absarc(x, y, r, 0, Math.PI * 2, true);
  face.holes.push(hole);
}

// A hollow skirt and three turned ring lands, with the groove roots under the rings.
export function skirt() {
  const profile = [
    [0, 0.092],
    [0.494, 0.092],
    [0.524, 0.063],
    [0.524, -0.282],
    [0.539, -0.306],
    [0.578, -0.306],
    [0.597, -0.282],
    [0.6, 0.088],
  ];
  for (const y of [0.136, 0.229, 0.322]) {
    profile.push(
      [0.6, y - 0.031],
      [0.595, y - 0.026],
      [0.565, y - 0.026],
      [0.565, y + 0.026],
      [0.595, y + 0.026],
      [0.6, y + 0.031],
    );
  }
  profile.push(
    [0.6, 0.397],
    [0.594, 0.42],
    [0.581, 0.434],
    [0.561, 0.438],
    [0.514, 0.438],
    [0.501, 0.429],
    [0.501, 0.38],
    [0, 0.38],
  );
  return turned(profile, 80);
}
export function crown() {
  const face = new T.Shape();
  face.absarc(0, 0, 0.499, 0, Math.PI * 2, false);
  for (const sign of [-1, 1]) bore(face, 0, 0.246 * sign, 0.197);
  return outline(face, 0.041, 0.005).rotateX(-Math.PI / 2);
}

// The eccentric nose is continuous with the base circle; the contact flank has a ground edge.
export function lobe() {
  const face = new T.Shape();
  for (let k = 0; k <= 72; k++) {
    const t = (k * Math.PI) / 36,
      r = 0.159 + 0.159 * Math.pow((1 + Math.cos(t)) * 0.5, 4);
    const x = r * Math.sin(t),
      y = -r * Math.cos(t);
    if (k === 0) face.moveTo(x, y);
    else face.lineTo(x, y);
  }
  face.closePath();
  return outline(face, 0.193, 0.009).rotateY(Math.PI / 2);
}

export function web() {
  const face = new T.Shape();
  face.moveTo(-0.232, 0.67);
  face.bezierCurveTo(-0.23, 0.974, 0.23, 0.974, 0.232, 0.67);
  face.lineTo(0.268, 0.022);
  face.bezierCurveTo(0.28, -0.17, 0.52, -0.36, 0.576, -0.694);
  face.quadraticCurveTo(0, -1.165, -0.576, -0.694);
  face.bezierCurveTo(-0.52, -0.36, -0.28, -0.17, -0.268, 0.022);
  face.closePath();
  bore(face, 0, -0.488, 0.094);
  return outline(face, 0.183, 0.019).rotateY(Math.PI / 2);
}

export function wheelFace(radius, count) {
  const face = new T.Shape();
  face.absarc(0, 0, radius * 0.896, 0, Math.PI * 2, false);
  for (let i = 0; i < count; i++) {
    const a = (i * 2 * Math.PI) / count;
    bore(
      face,
      -Math.sin(a) * radius * 0.675,
      Math.cos(a) * radius * 0.675,
      radius * 0.14,
    );
  }
  return outline(face, 0.057, 0.009).rotateY(Math.PI / 2);
}

// Concentric tool marks modulate roughness only, preserving the alloy's base color.
export function toolMarks() {
  const n = 512,
    data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const r = Math.hypot((i % n) - n / 2, Math.floor(i / n) - n / 2);
    const v = 178 + 36 * Math.sin(r * 1.82) + 12 * Math.sin(r * 0.32);
    data.set([v, v, v, 255], 4 * i);
  }
  const tex = new T.DataTexture(data, n, n);
  tex.offset.set(0.5, 0.5);
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = tex.needsUpdate = true;
  return tex;
}

// Outer common tangents join the circular wrap regions in the Z/Y plane.
export const idlerZ = 1.43;
export function beltLoop() {
  const pulleys = [
    [0, 0, 0.88],
    [idlerZ, 1.64, 0.47],
    [1.96, 3.39, 0.74],
    [-1.96, 3.39, 0.74],
    [-idlerZ, 1.64, 0.47],
  ];
  const edges = pulleys.map(([z, y, r], i) => {
    const [nz, ny, nr] = pulleys[(i + 1) % pulleys.length];
    return (
      Math.atan2(ny - y, nz - z) -
      Math.PI / 2 +
      Math.asin((r - nr) / Math.hypot(ny - y, nz - z))
    );
  });
  function path(track, margin) {
    pulleys.forEach(([z, y, r], i) => {
      const start = edges[(i + edges.length - 1) % edges.length];
      let end = edges[i];
      if (end < start) end += Math.PI * 2;
      track.absarc(z, y, r + margin, start, end, false);
    });
    track.closePath();
    return track;
  }
  const section = path(new T.Shape(), 0.068);
  section.holes.push(path(new T.Path(), 0.012));
  return outline(section, 0.247, 0.005).rotateY(-Math.PI / 2);
}
