import { encodeReflectance } from "./lighting.js";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { cutMetal } from "./finish.js";
import { beltLoop, idlerZ } from "./precision.js";
import {
  turned,
  intakeScreen,
  ringGap,
  splitRing,
  skirt,
  piercedSkirt,
  crown,
  lobe,
  web,
  wheelFace,
  connectingRod,
  journal,
} from "./precision.js";
import {
  phase,
  jointPose,
  pitch,
  shank,
  lastStep,
  layout,
} from "./assembly.js";
import parts from "./assets/machined.json" with { type: "json" };
import { chamber } from "./combustion.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { state, bankAngle, rad, L, R, order } from "./engine.js";
const metal = (color, roughness = 0.3, metalness = 0.88) =>
  new T.MeshStandardMaterial({ color, roughness, metalness });
const ground = metal(0xc6c8ca, 0.205, 0.985),
  forged = metal(0x787c80, 0.325, 0.945),
  nitride = metal(0x3d4249, 0.245, 0.92),
  satin = metal(0xb3b5b6, 0.335, 0.97),
  machinedFace = cutMetal("crown", 0xabb0b5, 0.277, 0.46),
  barrel = cutMetal("skirt", 0xa9aeb3, 0.279, 0.44),
  burnished = cutMetal("grind", 0xc0c4c6, 0.192, 0.44),
  beam = cutMetal("beam", 0xa7b1bd, 0.276, 0.43),
  pulleyFace = cutMetal("pulley", 0x738396, 0.275, 0.52),
  cheek = cutMetal("cheek", 0x8c99a9, 0.294, 0.45),
  coverRail = cutMetal("rail", 0x959fad, 0.315, 0.47);
const rodGeometry = connectingRod(L);
const springSteel = metal(0x85888c, 0.225, 0.96);
const steel = metal(0xbac1c6),
  dark = metal(0x44494f),
  black = metal(0x0a0d11, 0.44, 0.48),
  brass = metal(0xd39549),
  alloy = metal(0xc4c9cc, 0.23, 0.98),
  cast = metal(0x666866, 0.42, 0.93),
  magnesium = metal(0x918c81, 0.34, 0.97),
  bronze = new T.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.94,
    roughness: 0.3,
    vertexColors: true,
  });
// Apply once engine() has installed its grain maps. Film and export use the base finish.
export function interactiveFinish() {
  bronze.color.setRGB(1.86, 1.1, 0.63);
  bronze.roughness = 0.243;
  alloy.roughness = 0.207;
  steel.roughness = 0.239;
  magnesium.roughness = 0.302;
}
const cache = new Map();
function geo(key, create) {
  if (!cache.has(key)) cache.set(key, create());
  return cache.get(key);
}
function machined(parent, name, material, ...position) {
  const geometry = geo(name, () => {
    const g = new T.BufferGeometry();
    for (const key of ["position", "normal", "uv"])
      g.setAttribute(
        key,
        new T.Float32BufferAttribute(parts[name][key], key === "uv" ? 2 : 3),
      );
    g.setIndex(parts[name].index);
    return g;
  });
  return mesh(parent, geometry, material, ...position);
}
function add(p, o, x = 0, y = 0, z = 0) {
  p.add(o);
  o.position.set(x, y, z);
  return o;
}
const group = (p, ...xyz) => add(p, new T.Group(), ...xyz);
const mesh = (p, g, m, ...xyz) => add(p, new T.Mesh(g, m), ...xyz);
const cyl = (p, m, r, h, x, y, z, n = 32) =>
  mesh(
    p,
    geo("c" + n, () => new T.CylinderGeometry(1, 1, 1, n)),
    m,
    x,
    y,
    z,
  );
function tube(p, m, r, h, x, y, z, n) {
  let o = cyl(p, m, r, h, x, y, z, n);
  o.scale.set(r, h, r);
  return o;
}
function shaft(...args) {
  let o = tube(...args);
  o.rotation.z = Math.PI / 2;
  return o;
}
function box(p, m, w, h, d, ...xyz) {
  const key = [w, h, d].join();
  return mesh(
    p,
    geo(
      key,
      () =>
        new RoundedBoxGeometry(
          w,
          h,
          d,
          1,
          Math.min(0.105, w / 4, h / 4, d / 4),
        ),
    ),
    m,
    ...xyz,
  );
}
function ring(p, m, r, t, x, y, z, axis = false) {
  const o = mesh(
    p,
    geo("r" + [r, t], () => new T.TorusGeometry(r, t, 8, 48)),
    m,
    x,
    y,
    z,
  );
  if (axis) o.rotation.y = Math.PI / 2;
  else o.rotation.x = Math.PI / 2;
  return o;
}
function pipe(p, m, r, points) {
  const line = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)));
  return mesh(p, new T.TubeGeometry(line, 36, r, 16), m);
}
function weldBead() {
  const g = new T.TorusGeometry(0.207, 0.016, 10, 240),
    pos = g.attributes.position;
  const color = [];
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getY(i), pos.getX(i));
    const z = pos.getZ(i),
      ridge = 0.5 + 0.5 * Math.cos(a * 46 + z * 93 + Math.sin(a * 7) * 0.55);
    const r =
      Math.hypot(pos.getX(i), pos.getY(i)) +
      0.006 * ridge +
      0.0018 * Math.sin(a * 13);
    pos.setXYZ(
      i,
      r * Math.cos(a),
      r * Math.sin(a),
      z * (0.93 + 0.19 * Math.sin(a * 3)),
    );
    color.push(0.48 + 0.26 * ridge, 0.39 + 0.23 * ridge, 0.36 + 0.21 * ridge);
  }
  g.setAttribute("color", new T.Float32BufferAttribute(color, 3));
  g.computeVertexNormals();
  return g;
}
const weldFinish = new T.MeshStandardMaterial({
  metalness: 0.88,
  roughness: 0.38,
  vertexColors: true,
});

function threadedBolt(
  parent,
  x,
  y,
  z,
  r,
  joints,
  start,
  end,
  travel,
  side = 0,
) {
  const fastener = group(parent, x, y, z);
  fastener.userData.part = "bolt";
  if (side) fastener.rotation.x = (side * Math.PI) / 2;
  const screw = group(fastener);
  socketScrew(screw, 0, 0, 0, r);
  tube(screw, steel, r * 0.46, shank, 0, -shank / 2, 0, 16);
  const thread = geo("thread", () => {
    const curve = new T.CatmullRomCurve3(
      Array.from(
        { length: 97 },
        (_, i) =>
          new T.Vector3(
            0.043 * Math.cos((i * Math.PI) / 6),
            -shank + 0.007 + (i * pitch) / 12,
            -0.043 * Math.sin((i * Math.PI) / 6),
          ),
      ),
    );
    return new T.TubeGeometry(curve, 96, 0.007, 4);
  });
  mesh(screw, thread, dark).scale.set(r / 0.1, 1, r / 0.1);
  const bore = geo("boltBore", () => {
    const shape = new T.Shape(),
      hole = new T.Path();
    shape.absarc(0, 0, 0.85, 0, 2 * Math.PI, false);
    hole.absarc(0, 0, 0.56, 0, 2 * Math.PI, true);
    shape.holes.push(hole);
    return new T.ExtrudeGeometry(shape, {
      depth: 0.015,
      bevelEnabled: false,
    }).rotateX(-Math.PI / 2);
  });
  const seat = mesh(fastener, bore, black, 0, -0.015 - r * 0.085, 0);
  seat.scale.set(r, 1, r);
  seat.userData.part = "seat";
  // Recessed counterbore around the guide, with a dark bottom for contact shadow.
  const boss = mesh(seat, bore, cast, 0, -0.09, 0);
  boss.scale.set(1, 6, 1);
  tube(seat, black, 0.56, 0.003, 0, -0.065, 0);

  box(screw, brass, 0.032, 0.006, 0.012, r * 0.72, r * 0.71, 0);
  let owner = parent;
  while (!["loom", "header", "head", "cover"].includes(owner.userData.part))
    owner = owner.parent;
  const key =
    owner.userData.part === "header" ? "exhaust" : owner.userData.part;
  const joint = { key, start, end, travel, screw, fastener };
  joints.push(joint);
  fastener.userData.joint = joint;
  return fastener;
}
function socketScrew(parent, x, y, z, r) {
  const g = geo("socketHead", () => {
    const shape = new T.Shape(),
      hole = new T.Path();
    shape.absarc(0, 0, 1, 0, Math.PI * 2, false);
    for (let j = 0; j <= 6; j++) {
      const a = (-j * Math.PI) / 3;
      j
        ? hole.lineTo(0.48 * Math.cos(a), 0.48 * Math.sin(a))
        : hole.moveTo(0.48, 0);
    }
    shape.holes.push(hole);
    return new T.ExtrudeGeometry(shape, {
      depth: 0.56,
      bevelSize: 0.045,
      bevelThickness: 0.045,
      bevelSegments: 2,
      curveSegments: 12,
    }).rotateX(-Math.PI / 2);
  });
  tube(parent, dark, r * 1.2, r * 0.17, x, y, z);
  mesh(parent, g, steel, x, y + r * 0.09, z).scale.setScalar(r);
  tube(parent, black, r * 0.49, r * 0.07, x, y + r * 0.13, z, 6);
}
function exhaustHeader(parent, points) {
  const curve = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)));
  const geometry = new T.TubeGeometry(curve, 112, 0.206, 28);
  const welds = [0.13, 0.34, 0.69, 0.91];
  const shades = [0x665450, 0x857068, 0x98806b, 0x907560, 0x806d63].map(
    (x) => new T.Color(x),
  );
  const colors = [];
  const temper = new T.Color(0x615e83);
  for (let row = 0; row <= geometry.parameters.tubularSegments; row++) {
    const t = row / geometry.parameters.tubularSegments,
      index = Math.min(3, Math.floor(t * 4));
    const shade = shades[index].clone().lerp(shades[index + 1], t * 4 - index);
    // A restrained heat tint follows each welded joint around the pipe.
    const distance =
      Math.min(...welds.map((at) => Math.abs(at - t))) * curve.getLength();
    shade.lerp(temper, 0.68 * Math.exp(-(((distance - 0.064) / 0.056) ** 2)));
    for (let side = 0; side <= geometry.parameters.radialSegments; side++)
      colors.push(shade.r, shade.g, shade.b);
  }
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  mesh(parent, geometry, bronze);
  for (const fraction of welds) {
    const p = curve.getPointAt(fraction),
      weld = mesh(parent, geo("weld", weldBead), weldFinish, p.x, p.y, p.z);
    weld.quaternion.setFromUnitVectors(
      new T.Vector3(0, 0, 1),
      curve.getTangentAt(fraction),
    );
  }
}
function braidedLead(parent, points) {
  const line = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  mesh(parent, new T.TubeGeometry(line, 28, 0.047, 12), black);
  const steps = 88,
    frames = line.computeFrenetFrames(steps, false);
  for (const direction of [-1, 1]) {
    const path = [];
    for (let j = 0; j <= steps; j++) {
      const u = j / steps,
        a = u * 2 * Math.PI * 7 * direction;
      path.push(
        line
          .getPointAt(u)
          .addScaledVector(frames.normals[j], 0.045 * Math.cos(a))
          .addScaledVector(frames.binormals[j], 0.045 * Math.sin(a)),
      );
    }
    mesh(
      parent,
      new T.TubeGeometry(new T.CatmullRomCurve3(path), steps, 0.006, 4),
      dark,
    );
  }
  for (const u of [0.12, 0.18, 0.84, 0.9]) {
    const p = line.getPointAt(u),
      boot = tube(parent, black, 0.061, 0.03, p.x, p.y, p.z);
    boot.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      line.getTangentAt(u),
    );
  }
}
// Ferrules and clamps share the centreline tangent of the formed tube.
function plumbing(parent, material, radius, points, clamps) {
  parent = group(parent);
  parent.userData.part = material === black ? "hose" : "oil";
  const route = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  mesh(parent, new T.TubeGeometry(route, 56, radius, 16), material);
  function collar(t, finish, width, size, sides = 24) {
    const at = route.getPointAt(t);
    const fitting = tube(
      parent,
      finish,
      radius * size,
      width,
      at.x,
      at.y,
      at.z,
      sides,
    );
    fitting.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      route.getTangentAt(t),
    );
  }
  for (const t of clamps) {
    collar(t, steel, 0.092, 1.21);
    collar(t, black, 0.045, 1.24);
  }
  for (const dir of [1, -1]) {
    const end = dir === 1 ? 0 : 1;
    const byDistance = (d) => end + (dir * d) / route.getLength();
    collar(byDistance(0.07), brass, 0.14, 1.54, 6);
    collar(byDistance(0.18), steel, 0.085, 1.31);
    collar(byDistance(0.28), dark, 0.15, 1.18);
    collar(byDistance(0.36), alloy, 0.028, 1.2);
  }
}
function wheel(p, x, y, z, r, count) {
  const w = group(p, x, y, z);
  const rim = geo("wheelRim" + r, () => {
    const profile = [
      [r * 0.81, -0.169],
      [r * 0.81, 0.179],
      [r * 0.826, 0.207],
      [r * 0.892, 0.213],
      [r * 0.925, 0.204],
      [r * 0.97, 0.202],
      [r, 0.184],
    ];
    for (let i = 2; i >= -2; i--) {
      let x = i * 0.069;
      profile.push(
        [r, x + 0.023],
        [r + 0.008, x + 0.013],
        [r + 0.008, x - 0.013],
        [r, x - 0.023],
        [r - 0.036, x - 0.031],
        [r - 0.036, x - 0.038],
      );
    }
    profile.push([r - 0.04, -0.184], [r * 0.83, -0.184], [r * 0.81, -0.169]);
    return turned(profile.reverse(), 80).rotateZ(-Math.PI / 2);
  });
  mesh(w, rim, forged);
  mesh(
    w,
    geo("wheelWindows" + [r, count], () => wheelFace(r, count)),
    pulleyFace,
    0.127,
    0,
    0,
  );
  for (const [r1, m, x] of [
    [0.961, ground, 0.202],
    [0.848, ground, 0.211],
    [0.464, forged, 0.211],
  ]) {
    ring(w, m, r1 * r, 0.009, x, 0, 0, true);
  }
  for (const [size, m, d, h] of [
    [0.46, forged, 0.175, 0.09],
    [0.31, ground, 0.216, 0.065],
    [0.255, nitride, 0.25, 0.028],
    [0.17, steel, 0.263, 0.038],
  ]) {
    shaft(w, m, r * size, h, d, 0, 0, 64);
  }
  for (let i = 0; i < count; i++) {
    // Turned land around each punched window, seated on the front chamfer.
    const angle = (i * Math.PI * 2) / count;
    ring(
      w,
      ground,
      0.14 * r + 0.003,
      0.0045,
      0.164,
      0.675 * r * Math.cos(angle),
      0.675 * r * Math.sin(angle),
      true,
    );
    const a = ((i + 0.5) * Math.PI * 2) / count;
    const y = r * 0.385 * Math.cos(a),
      z = r * 0.385 * Math.sin(a);
    shaft(w, ground, r * 0.057, 0.029, 0.224, y, z, 16);
    shaft(w, black, r * 0.032, 0.014, 0.237, y, z, 6);
  }
  shaft(w, forged, r * 0.129, 0.073, 0.293, 0, 0, 6);
  shaft(w, black, r * 0.065, 0.016, 0.327, 0, 0, 6);
  return w;
}
// Submit a single draw per shared geometry and finish. Keep logical groups for picking.
function batch(root, scene) {
  const map = new Map();
  const live = new Set(),
    animatedRoots = [];
  const carriers = new Set(["crank", "fly", "drive", "head"]);
  root.traverse((o) => {
    if (live.has(o.parent)) live.add(o);
    else if (carriers.has(o.userData.part) || o.userData.animated) {
      live.add(o);
      animatedRoots.push(o);
    }
    if (o.isMesh) {
      const key = o.geometry.id + "-" + o.material.id;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(o);
    }
  });
  const sets = [...map.values()].map((list) => {
    const first = list[0],
      o = new T.InstancedMesh(first.geometry, first.material, list.length);
    encodeReflectance(first.material);
    o.frustumCulled = false;
    o.castShadow = o.receiveShadow =
      first.material.isMeshStandardMaterial === true;
    o.userData.source = [];
    scene.add(o);
    return { list, o, animated: list.some((part) => live.has(part)) };
  });
  function visible(g) {
    return !g || (g.visible && visible(g.parent));
  }
  return (angleOnly) => {
    // At fixed assembly progress, the parent transforms and visibility of the
    // parked assemblies are unchanged. Mixed batches still upload together.
    if (angleOnly)
      for (const part of animatedRoots) part.updateMatrixWorld(true);
    else root.updateMatrixWorld();
    for (const { list, o, animated } of sets) {
      if (angleOnly && !animated) continue;
      o.count = 0;
      for (const part of list)
        if (visible(part)) {
          o.userData.source[o.count] = part;
          o.setMatrixAt(o.count++, part.matrixWorld);
        }
      o.visible = o.count > 0;
      o.instanceMatrix.needsUpdate = true;
      o.boundingSphere = null;
    }
  };
}
// Split shells stay concentric with their journals until release.
function bearing(parent, inner, outer, width, upper) {
  for (const [r, R, m] of [
    [inner, inner + 0.026, brass],
    [inner + 0.026, outer, steel],
  ]) {
    const arc = geo("bearing" + [r, R, width, upper], () => {
      const shape = new T.Shape();
      shape.absarc(0, 0, R, 0, Math.PI, false);
      shape.absarc(0, 0, r, Math.PI, 0, true);
      shape.closePath();
      const g = new T.ExtrudeGeometry(shape, {
        depth: width,
        bevelThickness: 0.005,
        bevelSize: 0.004,
        bevelSegments: 2,
        curveSegments: 48,
      });
      return toCreasedNormals(g, Math.PI / 6)
        .translate(0, 0, -width / 2)
        .rotateY(Math.PI / 2)
        .rotateX(upper ? 0 : Math.PI);
    });
    mesh(parent, arc, m);
  }
}
export function engine(scene, prepareFinishes) {
  // Micro-grain on the painted magnesium covers
  const data = new Uint8Array(256 * 256 * 4);
  let seed = 79;
  for (let i = 0; i < data.length; i += 4) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    data[i] = data[i + 2] = seed >>> 24;
    data[i + 1] = 120 + (seed >>> 25);
    data[i + 3] = 255;
  }
  const grain = new T.DataTexture(data, 256, 256);
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.repeat.set(4, 1);
  grain.generateMipmaps = true;
  grain.minFilter = T.LinearMipmapLinearFilter;
  grain.magFilter = T.LinearFilter;
  grain.needsUpdate = true;
  forged.bumpMap = grain;
  forged.bumpScale = 0.0009;
  cast.bumpMap = grain;
  cast.bumpScale = 0.0026;
  const brushed = grain.clone();
  brushed.repeat.set(0.18, 12);
  brushed.needsUpdate = true;
  steel.roughnessMap = brushed;
  steel.roughness = 0.39;
  alloy.roughnessMap = brushed;
  alloy.roughness = 0.32;
  magnesium.bumpMap = grain;
  magnesium.bumpScale = 0.0016;
  magnesium.roughnessMap = brushed;
  magnesium.roughness = 0.5;
  bronze.roughnessMap = brushed;
  bronze.roughness = 0.43;
  dark.side = T.DoubleSide;
  // At this point all map/vertex flags are final. The interactive renderer
  // can queue the exact metal programs while we machine and batch the parts.
  if (prepareFinishes) {
    const finishes = [
      ground, forged, nitride, satin, machinedFace, barrel, burnished, beam,
      pulleyFace, cheek, coverRail, springSteel, steel, dark, black, brass,
      alloy, cast, magnesium, bronze, weldFinish,
    ];
    for (const mat of finishes) encodeReflectance(mat);
    prepareFinishes(finishes);
  }
  const root = new T.Group(),
    crank = group(root),
    shell = group(root),
    fly = group(root, -5.08),
    drive = group(root);
  const paths = [],
    details = [];
  const track = (stage, part, base) => paths.push({ stage, part, base });
  const motions = [],
    joints = [];
  let pose, section;
  crank.userData.part = "crank";
  shell.userData.part = "case";
  fly.userData.part = "fly";
  drive.userData.part = "drive";
  const xAt = (i) => (2.5 - i) * 1.58;
  for (let i = 0; i <= 6; i++) {
    let x = xAt(i) + 0.79;
    mesh(
      crank,
      geo("mainJournal", () =>
        turned(
          [
            [0, -0.36],
            [0.227, -0.36],
            [0.24, -0.348],
            [0.24, -0.186],
            [0.237, -0.181],
            [0.237, -0.17],
            [0.24, -0.165],
            [0.24, 0.165],
            [0.237, 0.17],
            [0.237, 0.181],
            [0.24, 0.186],
            [0.24, 0.348],
            [0.227, 0.36],
            [0, 0.36],
          ],
          64,
        ).rotateZ(-Math.PI / 2),
      ),
      burnished,
      x,
      0,
      0,
    );

    const saddle = group(root, x);
    saddle.userData.part = "mainCap";
    bearing(saddle, 0.25, 0.41, 0.31, false);
    const bolts = group(saddle);
    for (const d of [-1, 1]) {
      box(saddle, cast, 0.32, 0.26, 0.22, 0, -0.14, d * 0.408);
      tube(bolts, steel, 0.051, 0.36, 0, -0.12, d * 0.416);
      tube(bolts, dark, 0.088, 0.091, 0, -0.31, d * 0.416, 6);
    }
    track(15, saddle, group(root, x));
    motions.push((a, e, cut) => {
      saddle.visible = section < 1;
      bolts.position.y = -0.46 * pose.mainBolts;
      saddle.position.y = -2.26 * pose.mains - pose.lower;
      saddle.position.z = -2.95 * pose.mains * pose.mains;
    });
    if (i === 6) break;
    const arm = group(crank, xAt(i));
    arm.rotation.x = -order.indexOf(i + 1) * 60 * rad;
    shaft(arm, steel, 0.195, 1.1, 0, R, 0);
    for (let sign of [-1, 1]) {
      let offset = sign * 0.49;
      mesh(arm, geo("crankWeb", web), cheek, offset, 0, 0);
      shaft(arm, ground, 0.246, 0.228, offset, R, 0);
      ring(arm, ground, 0.115, 0.009, offset + sign * 0.108, -0.488, 0, true);
      for (const d of [-1, 1])
        shaft(
          arm,
          nitride,
          0.053,
          0.012,
          offset + sign * 0.111,
          -0.716,
          d * 0.214,
          16,
        );
    }
  }
  track(16, crank, group(root));
  track(10, fly, group(root, -5.08));
  shaft(fly, cast, 1.49, 0.33, 0, 0, 0, 80);
  shaft(fly, dark, 1.24, 0.38, 0, 0, 0, 80);
  for (let i = 0; i < 84; i++) {
    const a = (i * Math.PI) / 42;
    box(
      fly,
      steel,
      0.29,
      0.1,
      0.065,
      0,
      1.51 * Math.cos(a),
      1.51 * Math.sin(a),
    ).rotation.x = a;
  }
  box(shell, cast, 9.75, 1.78, 2.36, 0, 0.02, 0);
  box(shell, black, 9.69, 0.13, 2.44, 0, -0.9, 0);
  box(shell, dark, 9.58, 0.54, 2.18, 0, -1.22, 0);
  for (let i = -4; i <= 4; i++)
    box(shell, cast, 9.45, 0.1, 0.08, 0, -1.5, i * 0.22);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 24; i++) {
      const x = 4.6 - i * 0.4;
      box(shell, dark, 0.088, 1.55, 0.19, x, 0, s * 1.17);
      tube(shell, steel, 0.072, 0.1, x, -0.76, s * 1.22, 6);
    }
  }

  for (const side of [-1, 1]) {
    // Oil galleries and return pipes attach to the crankcase during separation.
    for (const lane of [0, 1]) {
      const y = -0.57 + lane * 0.245;
      const z = side * (1.47 + lane * 0.1);
      plumbing(
        shell,
        lane ? steel : dark,
        0.078,
        [
          [-4.35, y + 0.35, side * 1.1],
          [-4.35, y + 0.35, z],
          [-3.86, y, z],
          [3.44, y, z],
          [4.07, y + 0.09, z],
          [4.41, y + 0.46, z],
          [4.41, y + 0.46, side * 1.1],
        ],
        [0.21, 0.5, 0.78],
      );
    }
    for (const x of [-3.04, 0, 3.04]) {
      box(shell, cast, 0.21, 0.61, 0.48, x, -0.44, side * 1.35);
      box(shell, steel, 0.103, 0.61, 0.07, x, -0.44, side * 1.67);
      for (const y of [-0.71, -0.18])
        tube(shell, dark, 0.065, 0.12, x, y, side * 1.72, 6).rotation.x =
          Math.PI / 2;
    }
    // Front coolant union with a flexible elbow and bolted mounting flange.
    const z = side * 1.96;
    box(shell, cast, 0.61, 0.76, 0.63, 4.44, 0.29, side * 1.37);
    shaft(shell, dark, 0.32, 0.25, 4.67, 0.34, side * 1.42);
    plumbing(
      shell,
      black,
      0.128,
      [
        [4.62, 0.37, side * 1.36],
        [4.61, 0.38, z],
        [4.12, 0.49, z],
        [3.2, 0.54, z],
        [2.62, 0.61, side * 1.86],
        [2.49, 0.42, side * 1.08],
      ],
      [0.24, 0.66],
    );
  }
  const plate = machined(shell, "timing", cast, 4.97, 0, 0);
  plate.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
  // Reinforcement webs and a recessed service plug inside the belt path.
  shaft(shell, cast, 0.327, 0.05, 5.056, 1.53, 0, 56);
  shaft(shell, nitride, 0.261, 0.018, 5.082, 1.53, 0, 56);
  ring(shell, ground, 0.266, 0.012, 5.086, 1.53, 0, true);
  shaft(shell, pulleyFace, 0.219, 0.022, 5.091, 1.53, 0, 56);
  shaft(shell, black, 0.086, 0.012, 5.099, 1.53, 0, 6);
  for (const side of [-1, 1]) {
    for (const direction of [-1, 1]) {
      const web = box(
        shell,
        magnesium,
        0.069,
        0.095,
        0.92,
        5.05,
        1.53 + direction * 0.286,
        side * 0.68,
      );
      web.rotation.x = -side * direction * 0.405;
    }
    for (let j = 0; j < 8; j++) {
      const y = 0.28 + j * 0.39,
        z = side * (0.84 + y * 0.49);
      shaft(shell, dark, 0.103, 0.084, 5.046, y, z, 24);
      shaft(shell, steel, 0.075, 0.11, 5.055, y, z, 6);
    }
    const brace = box(shell, dark, 0.07, 2.69, 0.092, 5.04, 1.92, side * 1.18);
    brace.rotation.x = side * 0.51;
  }
  const main = wheel(drive, 5.24, 0, 0, 0.88, 8);
  main.userData.part = "pulley";
  for (const s of [-1, 1]) {
    const bank = group(root),
      b = s < 0 ? 1 : 7;
    bank.rotation.x = bankAngle(b);
    const offset = s * 0.195;
    const cover = group(bank, offset),
      block = group(bank, offset),
      head = group(bank, offset),
      ex = group(bank, offset),
      inlet = group(bank, offset);

    const loom = group(bank, offset),
      casting = group(head);
    loom.userData.part = "loom";
    for (const [part, name] of [
      [block, "block"],
      [cover, "cover"],
      [head, "head"],
      [inlet, "inlet"],
      [ex, "header"],
    ])
      part.userData.part = name;
    for (let j = 0; j < 7; j++) {
      const start = 6.08 + Math.min(j, 6 - j) * 0.05;
      threadedBolt(
        casting,
        (j - 3) * 1.5,
        3.72,
        s * 0.76,
        0.092,
        joints,
        start,
        start + 0.24,
        0.76,
      );
    }
    const deck = geo("bored", () => {
      const shape = new T.Shape();
      shape.moveTo(-4.76, -0.815);
      shape.lineTo(4.76, -0.815);
      shape.lineTo(4.76, 0.815);
      shape.lineTo(-4.76, 0.815);
      shape.closePath();
      for (let i = 0; i < 6; i++) {
        const bore = new T.Path();
        bore.absarc(xAt(i), 0, 0.666, 0, Math.PI * 2, true);
        shape.holes.push(bore);
      }
      return new T.ExtrudeGeometry(shape, {
        depth: 2.21,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
        bevelSegments: 2,
        curveSegments: 20,
      });
    });
    mesh(block, deck, cast, 0, 0.95, 0).rotation.x = -Math.PI / 2;
    for (let i = 0; i < 6; i++) {
      const x = xAt(i);
      ring(block, alloy, 0.65, 0.03, x, 3.185, 0);
      // Recessed core plugs between the casting ribs. Their seats travel
      // with the block, including during section and separation.
      const boss = group(block, x, 1.84, s * 0.827);
      boss.rotation.x = (s * Math.PI) / 2;
      mesh(
        boss,
        geo("coreSeat", () =>
          turned(
            [
              [0.15, 0],
              [0.228, 0],
              [0.224, 0.027],
              [0.206, 0.054],
              [0.195, 0.06],
              [0.164, 0.06],
              [0.155, 0.049],
              [0.15, 0],
            ],
            40,
          ),
        ),
        cast,
      );
      tube(boss, nitride, 0.158, 0.039, 0, 0.023, 0, 40);
      ring(boss, ground, 0.142, 0.008, 0, 0.043, 0);
      tube(boss, magnesium, 0.132, 0.008, 0, 0.045, 0, 40);
      mesh(
        block,
        geo(
          "lining",
          () => new T.CylinderGeometry(0.637, 0.637, 2.25, 48, 1, true),
        ),
        dark,
        x,
        2.06,
        0,
      );
      for (let k of [-1, 1]) {
        tube(block, steel, 0.063, 0.065, x + k * 0.69, 3.2, s * 0.67, 6);
        tube(block, black, 0.04, 0.071, x + k * 0.69, 3.2, s * 0.67, 6);
      }
    }
    for (let y of [1.01, 2.94, 3.15])
      for (let k of [-1, 1])
        box(block, dark, 9.65, 0.112, 0.12, 0, y, k * 0.832);
    // Counterbored deck: spring seats stay in the head as the coils lift away.
    const seatDeck = geo("headDeck", () => {
      const face = new T.Shape();
      face.moveTo(-4.865, -0.98);
      face.lineTo(4.865, -0.98);
      face.lineTo(4.865, 0.98);
      face.lineTo(-4.865, 0.98);
      face.closePath();
      for (let i = 0; i < 6; i++)
        for (const z of [-0.3, 0.3]) {
          const hole = new T.Path();
          hole.absarc(xAt(i), z, 0.174, 0, Math.PI * 2, true);
          face.holes.push(hole);
        }
      return new T.ExtrudeGeometry(face, {
        depth: 0.35,
        bevelSize: 0.009,
        bevelThickness: 0.009,
        bevelSegments: 2,
        curveSegments: 16,
      }).rotateX(-Math.PI / 2);
    });
    mesh(casting, seatDeck, steel, 0, 3.315, 0);
    box(casting, cast, 9.73, 0.128, 1.96, 0, 3.249, 0);
    for (let i = 0; i < 6; i++)
      for (const z of [-0.3, 0.3]) {
        tube(casting, dark, 0.17, 0.016, xAt(i), 3.315, z);
        ring(casting, alloy, 0.175, 0.011, xAt(i), 3.671, z);
        tube(casting, brass, 0.066, 0.146, xAt(i), 3.39, z);
      }
    box(cover, black, 9.82, 0.13, 2.05, 0, 3.73, 0);
    machined(cover, "housing", magnesium, 0, 4.105, 0);
    for (let k of [-1, 1]) {
      machined(cover, "rail", coverRail, 0, 4.45, k * 0.64);
      for (let j = -1; j <= 1; j++)
        box(
          cover,
          j === 0 ? brass : alloy,
          9.45,
          0.037,
          j === 0 ? 0.032 : 0.048,
          0,
          4.57,
          k * 0.65 + j * 0.146,
        );
    }
    box(cover, black, 9.49, 0.045, 0.56, 0, 4.46, 0);
    shaft(loom, steel, 0.085, 9.3, 0, 4.62, s * 0.6);
    for (let end of [-1, 1]) {
      shaft(loom, brass, 0.13, 0.19, end * 4.62, 4.62, s * 0.6, 6);
      pipe(loom, black, 0.075, [
        [end * 4.73, 4.62, s * 0.6],
        [end * 4.91, 4.58, s * 0.6],
        [end * 4.97, 4.27, s * 0.41],
        [end * 4.96, 4.05, 0],
      ]);
    }
    for (let k = 0; k <= 12; k++) {
      const x = 4.62 - k * 0.77;
      const delay = 0.18 + Math.min(k, 12 - k) * 0.04 + (k > 6 ? 0.03 : 0);
      threadedBolt(
        cover,
        x,
        4.56,
        s * 0.91,
        0.081,
        joints,
        4 + delay,
        4.53 + delay,
        0.82,
      );
      shaft(casting, dark, 0.08, 0.08, 4.89, 3.5, (k - 6) * 0.14, 6);
      box(block, dark, 0.084, 1.86, 0.14, x, 2, s * 0.83);
    }
    for (let k = 0; k < 5; k++)
      box(
        casting,
        k === 2 ? alloy : dark,
        9.48,
        0.045,
        0.05,
        0,
        3.28 + 0.075 * k,
        s * 0.984,
      );

    const shafts = {};
    for (const j of [-1, 1]) {
      const axle = (shafts[j] = group(head, 0, 4.04, j * 0.3));
      axle.userData.part = "cam";
      shaft(axle, forged, 0.102, 9.54, 0, 0, 0, 48);
      for (const d of [-1, 1]) {
        shaft(axle, nitride, 0.117, 0.052, d * 4.791, 0, 0, 48);
        shaft(axle, steel, 0.081, 0.014, d * 4.82, 0, 0, 32);
        shaft(axle, black, 0.044, 0.015, d * 4.826, 0, 0, 6);
      }
      const caps = group(head, 0, 4.04, j * 0.3);
      caps.userData.part = "camCap";
      for (let k = 0; k <= 6; k++) {
        const x = xAt(k) + 0.79;
        mesh(axle, geo("journal", journal), burnished, x);
        const cap = group(caps, x);
        bearing(cap, 0.131, 0.185, 0.16, true);
        const bed = group(casting, x, 4.04, j * 0.3);
        bearing(bed, 0.131, 0.185, 0.16, false);
        box(bed, cast, 0.178, 0.22, 0.252, 0, -0.27, 0);
        for (const d of [-1, 1]) {
          box(bed, cast, 0.164, 0.26, 0.068, 0, -0.13, d * 0.162);
          tube(bed, black, 0.024, 0.005, 0, 0, d * 0.16);
        }
        for (const d of [-1, 1])
          tube(cap, dark, 0.043, 0.065, 0, 0.13, d * 0.141, 6);
      }
      track(8, axle, group(head, 0, 4.04, j * 0.3));
      motions.push((a, e, cut) => {
        caps.visible = section < 1;
        caps.position.y = 4.04 + 2.42 * pose.camCaps + pose.upper;
        axle.position.y = 4.04 + 1.6 * pose.cams;
        axle.position.z = j * (0.3 + 0.43 * pose.cams);
      });
    }

    // The feed rail and six short branches travel with their inlet bank.
    shaft(inlet, cast, 0.107, 9.35, 0, 4.03, -s * 1.84);
    for (const sign of [-1, 1]) {
      shaft(inlet, brass, 0.148, 0.19, sign * 4.63, 4.03, -s * 1.84, 6);
      plumbing(
        inlet,
        black,
        0.07,
        [
          [sign * 4.7, 4.03, -s * 1.84],
          [sign * 4.94, 3.98, -s * 1.84],
          [sign * 4.92, 3.57, -s * 1.65],
          [sign * 4.5, 3.51, -s * 1.35],
          [sign * 3.95, 3.51, -s * 1.32],
        ],
        [],
      );
    }
    for (let i = 0; i < 6; i++) {
      const x = xAt(i);
      tube(inlet, steel, 0.133, 0.45, x, 3.82, -s * 1.82);
      tube(inlet, brass, 0.15, 0.083, x, 3.94, -s * 1.82, 6);
      box(inlet, dark, 0.27, 0.2, 0.42, x, 3.66, -s * 1.63);
      box(inlet, cast, 0.17, 0.12, 0.33, x, 4.02, -s * 1.7);
    }
    const gear = wheel(drive, 5.21, 3.39, s * 1.96, 0.74, 8),
      idler = wheel(drive, 5.2, 1.64, s * idlerZ, 0.47, 6);
    gear.userData.part = "pulley";
    idler.userData.part = "idler";
    if (s === 1) {
      const belt = mesh(drive, geo("driveLoop", beltLoop), black, 5.21, 0, 0);
      belt.userData.part = "belt";
      motions.push(() => {
        belt.position.x = 5.21 + 0.82 * pose.belt;
      });
    }

    motions.push((a, e, cut) => {
      gear.rotation.x = (a * rad) / 2;
      idler.rotation.x = a * rad * (0.88 / 0.47);
      loom.visible =
        block.visible =
        cover.visible =
        inlet.visible =
        ex.visible =
          section < 1;
      const p = pose;
      casting.visible = section < 1;
      casting.position.y = p.upper;
      block.position.y = -p.lower;
      idler.position.z = s * (idlerZ - 0.23 * p.tension);
      loom.position.y = 0.33 * p.unplug + 2.08 * p.loom + p.outer;
      loom.position.z = s * (0.18 * p.loom + 2.84 * p.loom);
      // Park finished subassemblies at the ends of the bench outside the work area.
      head.position.x = offset + s * 13 * p.stow;
      ex.position.x = offset + s * 14 * p.stow;
      head.position.z = s * 4.05 * p.park;
      cover.position.y = p.cover * 3.36 + p.park * 2.75 + p.outer;
      head.position.y = p.head * 2.35;
      inlet.position.y = p.intake * 4.4 + p.outer;
      ex.position.z = s * (p.exhaust * 3.3 + p.outer);
    });
    for (let i = 0; i < 6; i++) {
      const x = xAt(i),
        n = b + i;
      const cap = group(cover, x);
      const plug = group(loom, x);
      plug.userData.n = n;
      const latch = box(plug, steel, 0.15, 0.03, 0.14, 0, 4.67, s * 0.2);
      motions.push((a, e) => {
        latch.position.y = 4.67 + 0.06 * pose.latch;
      });
      box(plug, black, 0.34, 0.135, 0.19, 0, 4.59, s * 0.19);
      braidedLead(plug, [
        [0, 4.59, s * 0.19],
        [0.12, 4.7, s * 0.34],
        [0.26, 4.7, s * 0.42],
        [0.39, 4.61, s * 0.56],
      ]);
      box(plug, steel, 0.18, 0.065, 0.23, 0.56, 4.615, s * 0.48);
      threadedBolt(
        plug,
        0.56,
        4.69,
        s * 0.36,
        0.114,
        joints,
        i * 0.016,
        0.36 + i * 0.016,
        0.48,
      );
      for (let end of [-1, 1])
        tube(cap, dark, 0.053, 0.043, end * 0.32, 4.59, s * 0.67, 6);
      cap.userData.n = n;
      cap.userData.part = "coil";
      tube(cap, cast, 0.218, 0.065, 0, 4.505, 0);
      tube(cap, black, 0.174, 0.077, 0, 4.52, 0, 8);
      ring(cap, brass, 0.134, 0.014, 0, 4.56, 0);
      const bell = group(inlet, x, 0, -s * 1.44);
      bell.userData.n = n;
      bell.userData.part = "bell";
      machined(bell, "trumpet", alloy);
      mesh(bell, geo("screen", intakeScreen), forged, 0, 4.793, 0);
      ring(bell, ground, 0.271, 0.013, 0, 4.797, 0);
      ring(bell, ground, 0.32, 0.007, 0, 4.695, 0);
      ring(bell, nitride, 0.316, 0.006, 0, 4.665, 0);
      ring(bell, brass, 0.315, 0.018, 0, 4.57, 0);
      for (let k of [-1, 1]) {
        threadedBolt(
          ex,
          x + k * 0.55,
          3.44,
          s * 1.13,
          0.09,
          joints,
          2 + i * 0.026,
          2.36 + i * 0.026,
          0.66,
          s,
        );
      }
      for (let k of [-1, 1])
        box(cover, black, 0.066, 0.18, 0.076, x + k * 0.625, 4.01, s * 1.009);
      box(cover, dark, 1.13, 0.175, 0.047, x, 4.055, s * 1.005);
      for (let j = -4; j <= 4; j++)
        box(
          cover,
          black,
          0.067,
          0.14,
          0.054,
          x + j * 0.11,
          4.055,
          s * 1.01,
        ).rotation.z = 0.3;

      for (let y of [3.89, 4.34, 4.48]) ring(bell, dark, 0.33, 0.042, 0, y, 0);
      pipe(inlet, cast, 0.28, [
        [x, 3.4, -s * 0.76],
        [x, 3.43, -s * 1.28],
        [x, 3.75, -s * 1.44],
      ]);
      const h = group(ex, x);
      h.userData.n = n;
      h.userData.part = "runner";
      const groupForPipe = group(ex);
      groupForPipe.userData.n = n;
      groupForPipe.userData.part = "runner";
      const k = i % 3;
      const end = xAt(i - k + 2) - 0.47;
      box(h, dark, 1.34, 0.48, 0.16, 0, 3.435, s * 1.04);
      exhaustHeader(groupForPipe, [
        [x, 3.42, s * 1.04],
        [x, 3.42, s * 1.47],
        [x - 0.13, 3.18, s * (1.94 + 0.16 * k)],
        [x - 0.32, 2.44, s * (2.18 + 0.2 * k)],
        [x - 0.55, 1.76, s * (2.13 + 0.22 * k)],
        [end + 0.14, 0.91 + k * 0.43, s * 2.27],
        [end - 0.38, 0.91 + k * 0.43, s * 2.27],
      ]);
      for (const d of [1.19, 1.31])
        tube(h, steel, 0.247, 0.064, 0, 3.42, s * d).rotation.x = Math.PI / 2;
      if (k === 2) {
        shaft(ex, dark, 0.65, 1.03, end - 0.85, 1.34, s * 2.27);
        for (let j = 0; j < 3; j++)
          shaft(ex, steel, 0.67, 0.049, end - 0.48 - j * 0.36, 1.34, s * 2.27);
      }

      const unit = group(bank, x + offset);
      unit.userData.n = n;
      unit.userData.animated = true;
      const piston = group(unit),
        rod = group(unit);
      piston.userData.part = "piston";
      rod.userData.part = "rod";

      mesh(piston, geo("turnedSkirt", skirt), barrel);
      mesh(piston, geo("openSkirt", piercedSkirt), barrel);
      mesh(
        piston,
        geo("skirtLip", () =>
          turned(
            [
              [0.524, -0.281],
              [0.524, -0.282],
              [0.539, -0.306],
              [0.578, -0.306],
              [0.6, -0.282],
              [0.6, -0.281],
              [0.524, -0.281],
            ],
            96,
          ),
        ),
        satin,
      );
      mesh(piston, geo("pocketCrown", crown), machinedFace, 0, 0.402, 0);
      for (const sign of [-1, 1]) {
        mesh(
          piston,
          geo("valvePocket", () =>
            turned(
              [
                [0, 0],
                [0.195, 0],
                [0.195, 0.011],
                [0.191, 0.017],
                [0.181, 0.018],
                [0.172, 0.009],
                [0.153, 0.005],
                [0, 0.005],
              ],
              64,
            ),
          ),
          forged,
          0,
          0.381,
          sign * 0.246,
        );
      }
      for (const [index, y] of [0.136, 0.229, 0.322].entries()) {
        // Clock the end gaps 120 degrees apart. Each highlight stops at its gap.
        const band = group(piston, 0, y, 0);
        band.rotation.y = 0.41 + (index * 2 * Math.PI) / 3;
        mesh(band, geo("pistonRing", splitRing), nitride);
        mesh(
          band,
          geo(
            "ringLip",
            () =>
              new T.TorusGeometry(0.609, 0.0035, 6, 96, 2 * Math.PI - ringGap),
          ),
          ground,
          0,
          0.012,
          0,
        ).rotation.set(Math.PI / 2, 0, Math.PI / 2 + ringGap / 2);
      }
      for (const end of [-1, 1]) {
        const boss = mesh(
          piston,
          geo("pinBoss", () =>
            turned(
              [
                [0.104, -0.372],
                [0.151, -0.372],
                [0.168, -0.356],
                [0.168, -0.087],
                [0.15, -0.064],
                [0.122, -0.012],
                [0.118, 0],
                [0.104, 0],
                [0.104, -0.372],
              ],
              56,
            ).rotateZ(-Math.PI / 2),
          ),
          forged,
          0.598 * end,
          0,
          0,
        );
        if (end < 0) boss.rotation.y = Math.PI;
        ring(piston, steel, 0.132, 0.014, end * 0.6, 0, 0, true);
      }

      const wrist = group(unit),
        clips = group(unit),
        big = group(unit),
        capBolts = group(big);
      wrist.userData.part = "pin";
      clips.userData.part = "circlip";
      big.userData.part = "rodCap";

      mesh(
        wrist,
        geo("hollowPin", () =>
          turned([
            [0.06, -0.608],
            [0.066, -0.615],
            [0.095, -0.615],
            [0.101, -0.609],
            [0.101, 0.609],
            [0.095, 0.615],
            [0.066, 0.615],
            [0.06, 0.608],
            [0.06, -0.608],
          ]).rotateZ(-Math.PI / 2),
        ),
        burnished,
      );
      for (const d of [-1, 1]) {
        ring(clips, springSteel, 0.114, 0.012, d * 0.62, 0, 0, true);
        // Keep the parting faces seated; the lower lip follows the removable cap.
        box(big, forged, 0.27, 0.14, 0.115, 0, -0.076, d * 0.298);
        box(big, nitride, 0.246, 0.006, 0.109, 0, -0.003, d * 0.298);
        tube(capBolts, steel, 0.028, 0.28, 0, -0.049, d * 0.3);
        tube(capBolts, dark, 0.054, 0.06, 0, -0.179, d * 0.3, 6);
      }
      bearing(big, 0.198, 0.308, 0.315, false);
      const home = group(unit),
        journal = group(unit);
      track(11, big, journal);
      track(12, piston, home);
      track(13, wrist, piston);
      track(14, rod, group(piston, 0, -L));
      const marker = ring(
        piston,
        new T.MeshBasicMaterial({ color: 0xf5a360 }),
        0.616,
        0.009,
        0,
        0.39,
        0,
      );
      const halo = ring(cap, marker.material, 0.244, 0.036, 0, 4.58, 0);
      const rim = ring(bell, marker.material, 0.513, 0.021, 0, 5.261, 0);
      const gas = tube(unit, chamber(), 0.59, 1, 0, 0, 0);

      mesh(rod, rodGeometry.web, beam);
      for (const side of [-1, 1]) {
        mesh(rod, rodGeometry.lip, beam).rotation.y = side < 0 ? Math.PI : 0;
        box(rod, forged, 0.271, 0.132, 0.115, 0, 0.066, side * 0.298);
        ring(rod, ground, 0.036, 0.006, 0, 0.131, side * 0.298);
        tube(rod, nitride, 0.029, 0.006, 0, 0.132, side * 0.298, 28);
      }
      bearing(rod, 0.198, 0.308, 0.315, true);

      mesh(
        rod,
        geo("smallEye", () =>
          turned([
            [0.121, -0.109],
            [0.169, -0.109],
            [0.182, -0.097],
            [0.182, 0.097],
            [0.169, 0.109],
            [0.121, 0.109],
            [0.121, -0.109],
          ]).rotateZ(-Math.PI / 2),
        ),
        forged,
        0,
        L,
        0,
      );
      mesh(
        rod,
        geo("eyeBush", () =>
          turned([
            [0.102, -0.115],
            [0.121, -0.115],
            [0.125, -0.11],
            [0.125, 0.11],
            [0.121, 0.115],
            [0.102, 0.115],
            [0.102, -0.115],
          ]).rotateZ(-Math.PI / 2),
        ),
        ground,
        0,
        L,
        0,
      );
      for (const side of [-1, 1]) {
        ring(rod, satin, 0.148, 0.004, side * 0.11, L, 0, true);
        tube(capBolts, ground, 0.068, 0.015, 0, -0.153, side * 0.3, 32);
        tube(capBolts, black, 0.024, 0.008, 0, -0.21, side * 0.3, 6);
      }
      const valves = [-1, 1].map((j) => {
        const valve = group(head, x, 0, j * 0.3);
        valve.userData.n = n;
        valve.userData.part = j !== s ? "intakeValve" : "exhaustValve";
        mesh(
          valve,
          geo("tulip", () =>
            turned([
              [0, -0.02],
              [0.19, -0.02],
              [0.213, -0.01],
              [0.213, 0.012],
              [0.196, 0.028],
              [0.126, 0.044],
              [0.077, 0.07],
              [0.05, 0.105],
              [0.043, 0.141],
              [0, 0.141],
            ]),
          ),
          satin,
          0,
          3.235,
          0,
        );
        tube(valve, alloy, 0.043, 0.63, 0, 3.555, 0);
        const retainer = group(head, x, 3.85, j * 0.3);
        retainer.userData.part = "retainer";
        tube(retainer, nitride, 0.127, 0.043, 0, 0, 0);
        ring(retainer, ground, 0.119, 0.009, 0, 0.018, 0);
        const locks = group(head, x, 3.89, j * 0.3);
        locks.userData.part = "keepers";
        for (const d of [-1, 1])
          box(locks, alloy, 0.043, 0.049, 0.074, d * 0.029, 0, 0);
        const seat = group(head, x, 3.32, j * 0.3);
        seat.userData.part = "springSeat";
        tube(seat, nitride, 0.142, 0.026, 0, 0, 0, 40);
        ring(seat, ground, 0.133, 0.008, 0, 0.009, 0);
        tube(seat, forged, 0.065, 0.095, 0, 0.035, 0);
        const coil = mesh(
          head,
          geo("coil", () => {
            const curve = new T.CatmullRomCurve3(
              Array.from(
                { length: 73 },
                (_, k) =>
                  new T.Vector3(
                    0.097 * Math.cos(k * 0.52),
                    k / 72,
                    0.098 * Math.sin(k * 0.52),
                  ),
              ),
            );
            return new T.TubeGeometry(curve, 128, 0.018, 10);
          }),
          springSteel,
          x,
          3.32,
          j * 0.3,
        );
        const cam = group(shafts[j], x);
        track(9, coil, group(head, x, 3.32, j * 0.3));
        mesh(cam, geo("camLobe", lobe), burnished);
        for (const side of [-1, 1]) {
          shaft(cam, nitride, 0.139, 0.033, side * 0.117, 0, 0, 48);
          ring(cam, satin, 0.116, 0.007, side * 0.143, 0, 0, true);
        }
        coil.userData.n = n;
        coil.userData.part = "spring";
        if (j === s)
          details[n] = {
            pistonDetail: group(piston, 0, 0.117),
            rodDetail: group(rod, 0, 0.74),
            camDetail: cam,
          };
        return { cam, valve, coil, locks, retainer, intake: j !== s };
      });
      details[n].valves = valves;
      motions.push((a, e, cut, selected, fault, overview) => {
        const q = state(a, n);
        unit.visible = section > 0 || e > 0;

        const p = pose,
          tilt = Math.atan2(-q.z, q.pin - q.y);
        home.position.y = q.pin;
        journal.position.set(0, q.y, q.z);
        big.rotation.x = tilt;
        big.position.set(
          0,
          q.y - 1.67 * p.rodCaps * Math.cos(tilt),
          q.z - 1.67 * p.rodCaps * Math.sin(tilt) - 2.03 * p.rodCaps ** 3,
        );
        capBolts.position.y = -0.37 * p.rodBolts;
        // Keep the small-end eye coincident with its pin as the rod straightens.
        const pull = phase(e, 11 + 0.024 * i, 11.84 + 0.024 * i);
        const height = T.MathUtils.lerp(q.pin, 6.12 + (i % 2) * 0.97, pull);
        // Offset adjacent pairs only once both big ends have cleared the deck.
        const lane = (i % 2 ? 1 : -1) * 0.34 * phase(e, 11.87, 12.09);
        piston.position.set(0, height, lane);
        wrist.position.set(1.39 * p.pin, height, lane);
        clips.position.set(0, height, lane);
        clips.children.forEach((c, k) =>
          c.position.set(
            (k ? 1 : -1) * (0.62 + 0.12 * p.clips),
            0,
            0.37 * p.clips ** 2,
          ),
        );
        rod.rotation.x = tilt * (1 - T.MathUtils.smootherstep(pull, 0, 0.46));
        rod.position.set(
          0,
          height - L * Math.cos(rod.rotation.x) - 0.94 * p.split,
          lane - L * Math.sin(rod.rotation.x),
        );

        rim.visible =
          marker.visible =
          halo.visible =
            !overview && selected === n && e * lastStep < 7;
        gas.visible =
          !overview && cut && fault !== n && selected === n && q.phase < 105;
        gas.scale.y = 3.21 - q.pin - 0.44;
        gas.position.y = 3.21 - gas.scale.y / 2;
        gas.material.uniforms.phase.value = q.phase;

        if (selected === n) anchor = cut ? marker : rim;
        for (const { cam, valve, coil, locks, retainer, intake } of valves) {
          const lift = (intake ? q.intake : q.exhaust) * (1 - p.cams);
          cam.rotation.x = ((q.phase - (intake ? 450 : 270)) * rad) / 2;
          valve.position.y = -lift;

          coil.scale.y = 0.51 - lift - 0.105 * p.compress + 0.08 * p.retainers;
          coil.position.y = 3.32 + 0.91 * p.springs;
          retainer.position.y =
            3.85 - lift - 0.105 * p.compress + 1.17 * p.retainers;
          locks.position.y = 3.89 - lift + 1.4 * p.keepers;
          locks.children.forEach(
            (o, k) =>
              (o.position.x = (k ? 1 : -1) * (0.029 + 0.17 * p.keepers)),
          );
        }
      });
    }
  }
  let anchor;
  const update = batch(root, scene);
  let lastE, lastSelected, lastCut, lastFault, lastSection;
  const move = (
    a,
    e,
    selected,
    cut = false,
    fault = 0,
    overview = false,
    reveal = Number(cut),
  ) => {
    section = reveal;
    shell.visible = section < 1;
    const locks = {};
    for (const j of joints) {
      const state = jointPose(e * lastStep, j);
      j.screw.rotation.y = state.turns * 2 * Math.PI;
      j.screw.position.y = state.lift;
      if (!state.clear) locks[j.key] = true;
      j.state = state;
    }
    const p = (pose = layout(e, locks));
    // Stagger the outer fittings, head castings and lower case in bank space.
    // Always evaluate from the assembled pose so a reversal cannot accumulate drift.
    p.outer = 17 * T.MathUtils.smootherstep(section, 0, 0.86);
    p.upper = 16 * T.MathUtils.smootherstep(section, 0.15, 1);
    p.lower = 15 * T.MathUtils.smootherstep(section, 0.08, 1);
    shell.position.set(0, -3 * p.base - p.lower, -6 * p.base ** 3);
    crank.position.y = -2.51 * p.crank;
    fly.position.x = -5.08 - 2.4 * p.fly;
    fly.rotation.x = (a - 30) * rad;
    drive.position.x = p.drive * 2.21;
    crank.rotation.x = main.rotation.x = (a - 30) * rad;
    for (const fn of motions) fn(a, e, cut, selected, fault, overview);
    update(
      e === lastE &&
        section === lastSection &&
        selected === lastSelected &&
        cut === lastCut &&
        fault === lastFault,
    );
    lastSection = section;
    lastFault = fault;
    lastE = e;
    lastSelected = selected;
    lastCut = cut;
    return anchor;
  };
  move.root = root;
  move.joints = joints;
  move.paths = paths;
  move.details = details;
  move.flywheel = fly;
  return move;
}
