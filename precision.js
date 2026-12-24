import {
  mergeGeometries,
  toCreasedNormals,
} from "three/addons/utils/BufferGeometryUtils.js";
import * as T from "three";

// Axes: X along the crank, Y along the cylinder. Dimensions share the engine's model units.
export function turned(profile, segments = 64) {
  return new T.LatheGeometry(
    profile.map(([r, h]) => new T.Vector2(r, h)),
    segments,
  );
}

// Two crossed wire layers, seated in the retaining lip at the throat.
// Merge the curved wires once, then instance that mesh in all twelve stacks.
export function intakeScreen() {
  const wires = [];
  for (const side of [-1, 1]) {
    for (let i = -8; i <= 8; i++) {
      const v = i * 0.031,
        half = Math.sqrt(0.269 ** 2 - v * v);
      const points = [-1, 0, 1].map((k) => {
        const u = k * half;
        const height = side * 0.0046 + 0.28 * (half * half - u * u);
        return new T.Vector3(u, height, v);
      });
      const wire = new T.TubeGeometry(
        new T.CatmullRomCurve3(points),
        6,
        0.0045,
        6,
      );
      wires.push(wire.rotateY((side * Math.PI) / 4));
    }
  }
  const screen = mergeGeometries(wires);
  screen.name = "intake-screen";
  return screen;
}

// A narrow, open end gap separates the working ends of each piston ring.
export const ringGap = 0.034;
export function splitRing() {
  const profile = [
    [0.567, -0.018],
    [0.605, -0.018],
    [0.61, -0.014],
    [0.611, -0.01],
    [0.611, 0.009],
    [0.61, 0.013],
    [0.605, 0.018],
    [0.567, 0.018],
    [0.567, -0.018],
  ].map(([x, y]) => new T.Vector2(x, y));
  const gap = ringGap;
  const band = new T.LatheGeometry(profile, 96, gap / 2, Math.PI * 2 - gap);
  const face = new T.ShapeGeometry(new T.Shape(profile));
  // ShapeGeometry lives in XY. Face both caps into the gap.
  const ends = [-1, 1].map((sign) => {
    const cap = face.clone();
    if (sign < 0) {
      const data = cap.index.array;
      for (let i = 0; i < data.length; i += 3)
        [data[i], data[i + 1]] = [data[i + 1], data[i]];
      cap.computeVertexNormals();
    }
    return cap.rotateY(-Math.PI / 2 + (sign * gap) / 2);
  });
  const ring = mergeGeometries([band, ...ends]);
  ring.name = "split-ring";
  return ring;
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
    [0, 0.215],
    [0.47, 0.215],
    [0.524, 0.18],
    [0.524, 0.104],
  ];
  profile.push([0.599, 0.104]);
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
// Lower skirt. Each half is parameterised by longitude, split above and
// below the same X-axis bore. Connecting those boundaries makes a real throat.
export function piercedSkirt() {
  const positions = [],
    normals = [],
    uv = [],
    indices = [];
  const inner = 0.524,
    outer = 0.6,
    r = 0.104;
  function vertex(v, n) {
    positions.push(...v);
    normals.push(...n);
    uv.push(v[2], v[1]);
  }
  function strip(samples, A, B, reverse) {
    let idx = positions.length / 3;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      vertex(...A(s));
      vertex(...B(s));
      if (i) {
        const a = idx - 2,
          b = idx - 1,
          c = idx,
          d = idx + 1;
        indices.push(...(reverse ? [a, c, b, c, d, b] : [a, b, c, c, b, d]));
      }
      idx += 2;
    }
  }
  for (const sign of [-1, 1]) {
    for (const radius of [inner, outer]) {
      const mid = Math.asin(r / radius);
      const angles = [];
      for (let i = 0; i < 26; i++)
        angles.push(-Math.PI / 2 + ((Math.PI / 2 - mid) * i) / 26);
      for (let i = 0; i <= 36; i++)
        angles.push(Math.asin((-r * Math.cos((i * Math.PI) / 36)) / radius));
      for (let i = 1; i <= 26; i++)
        angles.push(mid + ((Math.PI / 2 - mid) * i) / 26);
      function surface(a, height) {
        const x = sign * Math.cos(a),
          z = Math.sin(a),
          s = radius === inner ? -1 : 1;
        return [
          [radius * x, height, radius * z],
          [x * s, 0, z * s],
        ];
      }
      const edge = (a) =>
        Math.sqrt(Math.max(0, r * r - (radius * Math.sin(a)) ** 2));
      const flip = (radius === inner) !== sign < 0;
      strip(
        angles,
        (a) => surface(a, -0.282),
        (a) => surface(a, -edge(a)),
        flip,
      );
      strip(
        angles,
        (a) => surface(a, edge(a)),
        (a) => surface(a, 0.105),
        flip,
      );
    }
    const rim = Array.from({ length: 73 }, (_, i) => (i * Math.PI) / 36);
    function wall(t, radius) {
      const y = Math.sin(t),
        z = -Math.cos(t);
      return [
        [sign * Math.sqrt(radius * radius - r * r * z * z), y * r, z * r],
        [0, -y, -z],
      ];
    }
    strip(
      rim,
      (t) => wall(t, inner),
      (t) => wall(t, outer),
      sign < 0,
    );
  }
  const g = new T.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  return g;
}
export function crown() {
  const face = new T.Shape();
  face.absarc(0, 0, 0.495, 0, Math.PI * 2, false);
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

// Ground bearing lands, with narrow undercuts beside the polished journal.
export function journal() {
  return turned(
    [
      [0.098, -0.123],
      [0.107, -0.123],
      [0.111, -0.114],
      [0.111, -0.108],
      [0.121, -0.106],
      [0.126, -0.099],
      [0.126, -0.012],
      [0.121, -0.008],
      [0.121, 0.008],
      [0.126, 0.012],
      [0.126, 0.099],
      [0.121, 0.106],
      [0.111, 0.108],
      [0.111, 0.114],
      [0.107, 0.123],
      [0.098, 0.123],
    ],
    64,
  ).rotateZ(-Math.PI / 2);
}

// The web flares into both eyes. Its edge flanges share the same tapered outline.
export function connectingRod(length) {
  const face = new T.Shape();
  face.moveTo(-0.226, 0.2);
  face.bezierCurveTo(-0.123, 0.36, -0.112, 0.44, -0.103, 0.6);
  face.lineTo(-0.078, length - 0.36);
  face.quadraticCurveTo(-0.076, length - 0.199, -0.132, length - 0.112);
  face.lineTo(0.132, length - 0.112);
  face.quadraticCurveTo(0.076, length - 0.199, 0.078, length - 0.36);
  face.lineTo(0.103, 0.6);
  face.bezierCurveTo(0.112, 0.44, 0.123, 0.36, 0.226, 0.2);
  face.quadraticCurveTo(0, 0.348, -0.226, 0.2);
  const lip = new T.Shape();
  lip.moveTo(0.226, 0.2);
  lip.bezierCurveTo(0.123, 0.36, 0.112, 0.44, 0.103, 0.6);
  lip.lineTo(0.078, length - 0.36);
  lip.quadraticCurveTo(0.076, length - 0.199, 0.132, length - 0.112);
  lip.lineTo(0.094, length - 0.112);
  lip.quadraticCurveTo(0.04, length - 0.199, 0.04, length - 0.36);
  lip.lineTo(0.062, 0.6);
  lip.bezierCurveTo(0.072, 0.44, 0.087, 0.32, 0.178, 0.217);
  lip.closePath();
  return {
    web: outline(face, 0.079, 0.011).rotateY(Math.PI / 2),
    lip: outline(lip, 0.188, 0.009).rotateY(Math.PI / 2),
  };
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
