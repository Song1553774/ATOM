// TASK-017 reproducible movement check + capture. Run from repo root.
//   node watch/movement-check.js --stage=before [--baseline=1428d7e] [--views=whole,front,oblique,cut64,exploded,screw,jewel,wheel,perlage] [--bench]
//   node watch/movement-check.js --stage=after  [--baseline=1428d7e] [--views=...] [--bench]
//
// Extends the TASK-016 sample-check method to the whole visible movement:
// geometry priors, per-screw slot detection (the before stage must still find
// the four raised-bar screws), jewel chaton / steel pivot attachment proof over
// the real unscrew timeline (t = 0, 0.64 .. 1 and back, not just endpoints),
// spoke/opening probing between hub and rim for every wheel (six spokes for
// train wheels, five for the escape wheel; barrel cover and non-target layers
// are avoided by raycasting the face mesh only), non-target subtree signatures
// (rear screws + balance bearing as controls), GLB readback (tooth-zone Z,
// spoke coverage, hub size) and an active-frame bench. "before" sources are
// locked to the fixed baseline commit, never the floating HEAD. Output goes
// only to dist/task-017/{before,after}/ and never touches other evidence.
import { build } from "esbuild";
import { chromium } from "playwright-core";
import {
  mkdirSync,
  writeFileSync,
  readFileSync,
  statSync,
  rmSync,
  copyFileSync,
  existsSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const stage = (
  process.argv.find((a) => a.startsWith("--stage=")) || "--stage=before"
).slice(8);
const views = (
  process.argv.find((a) => a.startsWith("--views=")) ||
  "--views=whole,front,oblique,cut64,exploded,screw,jewel,wheel,perlage"
)
  .slice(8)
  .split(",");
const bench = process.argv.includes("--bench");
const baseline = (
  process.argv.find((a) => a.startsWith("--baseline=")) || "--baseline=1428d7e"
).slice(11);
const outDir = `dist/task-017/${stage}`;
const needsWholePage = views.includes("whole") || bench;
mkdirSync(outDir, { recursive: true });

const headCommit = execFileSync("git", ["rev-parse", "--short", "HEAD"], {
  encoding: "utf8",
}).trim();
const anomalies = [];
const check = (name, cond, detail) => {
  if (!cond) anomalies.push({ name, detail: String(detail) });
  return cond;
};
const report = {
  task: "TASK-017",
  stage,
  baseline:
    stage === "before"
      ? { commit: baseline, note: `fixed commit ${baseline} (not floating HEAD)` }
      : { commit: headCommit, note: `working tree at HEAD ${headCommit}` },
  views,
};

let resolveDir = process.cwd();
if (stage === "before") {
  const srcDir = "dist/task-017/before-src";
  rmSync(srcDir, { recursive: true, force: true });
  mkdirSync(`${srcDir}/watch`, { recursive: true });
  mkdirSync(`${srcDir}/assets`, { recursive: true });
  const files = execFileSync("git", [
    "ls-tree",
    "--name-only",
    `${baseline}:watch`,
  ], { encoding: "utf8" })
    .trim()
    .split(/\r?\n/)
    .filter(Boolean);
  for (const f of files)
    writeFileSync(
      `${srcDir}/watch/${f}`,
      execFileSync("git", ["show", `${baseline}:watch/${f}`]),
    );
  copyFileSync(
    "assets/studio-small-03.hdr",
    `${srcDir}/assets/studio-small-03.hdr`,
  );
  if (needsWholePage) {
    // Real before product page built from the locked baseline sources, so the
    // whole-page shot and bench measure the original movement.
    const wb = await build({
      entryPoints: [`${srcDir.replace(/\\/g, "/")}/watch/main.js`],
      bundle: true,
      loader: { ".hdr": "binary" },
      minify: true,
      write: false,
    });
    const readW = (f) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");
    writeFileSync(
      "dist/task-017/before/ATOM-M01-before.html",
      readW(`${srcDir}/watch/index.html`)
        .replace("CSS_HERE", () => readW(`${srcDir}/watch/style.css`))
        .replace(
          "JS_HERE",
          () =>
            wb.outputFiles[0].text.replace(/<\/script/gi, "<\\/script") +
            "\n/*\n" +
            readFileSync("node_modules/three/LICENSE", "utf8") +
            "\n*/",
        ),
    );
  }
  resolveDir = srcDir;
}

// Fixed inspection scene: movement only (dial + hands hidden, recorded below).
// Orthographic 1280x800, DPR 1. Front is +Z, oblique is ~35 deg off axis.
// The scene runs against baseline sources for stage=before and the working
// tree for stage=after; it only uses long-stable APIs (calibre/batch/train/
// pose/ease) so both variants evaluate.
const SCENE = `
import * as T from 'three'
import { studio } from './watch/studio.js'
import { calibre } from './watch/calibre.js'
import { batch } from './watch/parts.js'
import { train, pose, ease } from './watch/motion.js'

const tau = 2 * Math.PI
const canvas = document.createElement('canvas')
canvas.id = 'check'
canvas.width = 1280
canvas.height = 800
document.body.appendChild(canvas)
const scene = new T.Scene()
const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true })
r.setPixelRatio(1)
r.setSize(1280, 800, false)
studio(scene, r)
// Same soft inspection fill as TASK-016 so before/after frames stay comparable.
const fill = new T.DirectionalLight(0xfff2df, 1.05)
fill.position.set(22, 16, 38)
scene.add(fill)
scene.add(new T.HemisphereLight(0xffffff, 0x5a6578, 0.5))
let rendererName = 'unknown'
try {
  const gl = r.getContext()
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  if (ext) rendererName = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
} catch (e) {}
const root = new T.Group()
scene.add(root)
const cal = calibre(root)
// Inspection view: movement only. Hidden items (recorded): dial, hands.
cal.dial.visible = cal.hands.visible = false
cal.tick(0)
root.updateMatrixWorld(true)

// Wheel face meshes: largest extruded outline under each rotor (pinions are smaller).
const wheelFaces = cal.rotors.map((g) => {
  let best = null
  g.traverse((o) => {
    if (o.isMesh && o.geometry && o.geometry.type === 'ExtrudeGeometry') {
      o.geometry.computeBoundingSphere()
      if (!best || o.geometry.boundingSphere.radius > best.geometry.boundingSphere.radius) best = o
    }
  })
  return best
})
// Escape wheel: TASK-016 R2 ten-point check at r = 1.2 mm against the rotor.
const escapeWheel = cal.rotors[4]
const wheelHits = Array.from({ length: 10 }, (_, i) => {
  const angle = (i * Math.PI) / 5
  const origin = new T.Vector3(1.2 * Math.cos(angle), 1.2 * Math.sin(angle), 0.4)
  const ray = new T.Raycaster(escapeWheel.localToWorld(origin), new T.Vector3(0, 0, -1), 0, 0.6)
  return ray.intersectObject(escapeWheel, true).length > 0
})
// Every wheel: alternate spoke / opening probes between hub and rim, face mesh
// only, so the barrel cover, mainspring and other layers cannot interfere.
const spokeProbes = cal.rotors.map((g, i) => {
  const face = wheelFaces[i]
  if (!face) return { ok: false, reason: 'no face mesh' }
  const t = train[i]
  const escape = i === 4
  const k = escape ? 5 : 6
  const pitch = (tau * t.r) / t.teeth
  const h = Math.min(0.17, pitch * 0.28)
  const inner = escape ? 0.67 : 1.04
  const outer = t.r - h - (escape ? 0.59 : 0.52)
  const mid = (inner + outer) / 2
  const hits = []
  for (let j = 0; j < 2 * k; j++) {
    const a = (j * Math.PI) / k
    const o = new T.Vector3(mid * Math.cos(a), mid * Math.sin(a), 0.4)
    const ray = new T.Raycaster(face.localToWorld(o.clone()), new T.Vector3(0, 0, -1), 0, 0.8)
    hits.push(ray.intersectObject(face, false).length > 0)
  }
  return { ok: true, k, inner: +inner.toFixed(3), outer: +outer.toFixed(3), mid: +mid.toFixed(3), hits }
})
const screwInfo = cal.screws.map(([s, a]) => ({
  x: +s.position.x.toFixed(3),
  y: +s.position.y.toFixed(3),
  z: +s.position.z.toFixed(3),
  angle: +a.toFixed(4),
  slot: s.children.some((c) => c.geometry && c.geometry.type === 'ExtrudeGeometry'),
}))
const markers = { craft: [], sample: [] }
root.traverse((o) => {
  if (o.userData && o.userData.craft)
    markers.craft.push({
      kind: o.userData.craft,
      parent: o.parent === cal.bridges ? 'bridges' : (cal.rotors.includes(o.parent) ? 'rotor' + cal.rotors.indexOf(o.parent) : 'other'),
      x: +o.position.x.toFixed(2),
      y: +o.position.y.toFixed(2),
      z: +o.position.z.toFixed(2),
    })
  if (o.userData && o.userData.sample) markers.sample.push(o.userData.sample)
})
// Bridge bearing seats at train 0,1,2,4 (the y=-10 fourth wheel is skipped).
const seatGroups = []
const seats = []
for (const [i, t] of train.entries()) {
  if (t.y === -10) continue
  const g = cal.bridges.children.find(
    (o) => o.isGroup && Math.abs(o.position.x - t.x) < 1e-6 && Math.abs(o.position.y - t.y) < 1e-6 && Math.abs(o.position.z - 1.99) < 1e-6,
  )
  seatGroups.push(g || null)
  seats.push({ train: i, x: t.x, y: t.y, found: !!g })
}
const pivots = []
cal.rotors.forEach((g, i) => {
  g.traverse((o) => {
    if (o.userData && (o.userData.sample === 'pivot' || o.userData.craft === 'pivot'))
      pivots.push({ rotor: i, z: +o.position.z.toFixed(4), kind: o.userData.sample ? 'sample' : 'craft', node: o })
  })
})
function subtree(o) {
  let meshes = 0, tris = 0
  o.traverse((m) => {
    if (!m.isMesh || !m.geometry) return
    meshes++
    const g = m.geometry
    if (g.index) tris += g.index.count / 3
    else if (g.attributes.position) tris += g.attributes.position.count / 3
  })
  return { meshes, tris: Math.round(tris) }
}
// Non-target controls: rear winding screws, balance bearing and everything else
// under base/dial/hands/bal/fork must keep identical subtree signatures.
const subtrees = {
  base: subtree(cal.base),
  dial: subtree(cal.dial),
  hands: subtree(cal.hands),
  bal: subtree(cal.bal),
  fork: subtree(cal.fork),
}
const sync = batch(root)
sync(true)

// Same exploded-layout math as watch/main.js layout(), screws included.
function applyPose(t) {
  const p = pose(t)
  for (const [s, a] of cal.screws) {
    s.position.z = 1.99 + 5.7 * p.screws
    s.rotation.z = a + Math.PI * 7 * p.screws
  }
  cal.base.position.z = -64 * p.train
  cal.rotors.forEach((g, i) => {
    const a = i * 2.15
    g.position.z = -1.25 + i * 0.47 - (46 + 3 * Math.cos(a)) * p.train
    g.position.y = train[i].y + Math.sin(a + 1.5) * 4.1 * ease(p.train, 0.48, 1)
  })
  cal.bal.position.z = 0.55 - 33 * p.train
  cal.fork.position.z = 0.64 - 38 * p.train
  cal.bal.position.y = -1.37 + 9 * ease(p.train, 0.52, 1)
  cal.fork.position.y = -7.41 - 6 * ease(p.train, 0.52, 1)
  cal.bridges.position.z = 15 * p.plates
}
function stats() {
  let meshes = 0, inst = 0, tris = 0
  root.traverse((o) => {
    if (!o.isMesh) return
    meshes++
    const g = o.geometry
    if (!g) return
    const n = o.isInstancedMesh ? o.count : 1
    if (g.index) tris += (g.index.count / 3) * n
    else if (g.attributes.position) tris += (g.attributes.position.count / 3) * n
    if (o.isInstancedMesh) inst++
  })
  return { meshes, inst, tris: Math.round(tris) }
}
// Relative transforms over the real unscrew / disassembly timeline, including
// intermediate screw states and a reverse restore, never only endpoints.
function motion() {
  const ts = [0, 0.64, 0.665, 0.7, 0.735, 0.75, 0.8, 0.87, 0.935, 1, 0.5, 0]
  const v = new T.Vector3()
  const states = []
  for (const t of ts) {
    applyPose(t)
    root.updateMatrixWorld(true)
    cal.bridges.getWorldPosition(v)
    const bz = v.z
    states.push({
      t,
      bridgesZ: +bz.toFixed(4),
      screws: cal.screws.map(([s, a]) => {
        s.getWorldPosition(v)
        return { dz: +(v.z - bz).toFixed(4), rot: +(s.rotation.z - a).toFixed(4) }
      }),
      seats: seatGroups.map((g) => {
        if (!g) return null
        g.getWorldPosition(v)
        return +(v.z - bz).toFixed(4)
      }),
      pivots: pivots.map((p) => {
        p.node.getWorldPosition(v)
        const pz = v.z
        cal.rotors[p.rotor].getWorldPosition(v)
        return +(pz - v.z).toFixed(4)
      }),
      rotorsZ: cal.rotors.map((g) => {
        g.getWorldPosition(v)
        return +v.z.toFixed(4)
      }),
    })
  }
  applyPose(0)
  root.updateMatrixWorld(true)
  sync(true)
  return states
}

function orthoRect(cam, x0, x1, y0, y1) {
  cam.updateMatrixWorld()
  const corners = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(
    ([x, y]) => new T.Vector3(x, y, 0).applyMatrix4(cam.matrixWorldInverse),
  )
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  for (const c of corners) {
    if (c.x < minX) minX = c.x
    if (c.x > maxX) maxX = c.x
    if (c.y < minY) minY = c.y
    if (c.y > maxY) maxY = c.y
  }
  cam.left = minX
  cam.right = maxX
  cam.top = maxY
  cam.bottom = minY
  cam.updateProjectionMatrix()
}
const OBLIQUE = new T.Vector3(0.45, 0.36, 0.816).normalize()
function makeCam(view) {
  const cam = new T.OrthographicCamera(-18, 18, 11.25, -11.25, -160, 320)
  const oblique = view === 'oblique' || view === 'screw' || view === 'jewel' || view === 'wheel'
  const dir = oblique ? OBLIQUE : new T.Vector3(0, 0, 1)
  const look = new T.Vector3(0, 0, 0)
  if (view === 'screw') look.set(0.06, 6.36, 0)
  else if (view === 'jewel') look.set(4.8, -5.2, 0)
  else if (view === 'wheel') look.set(-4.6, 9.6, 0)
  else if (view === 'perlage') look.set(-7, -8.5, 0)
  cam.position.copy(look).addScaledVector(dir, 90)
  cam.up.set(0, 1, 0)
  cam.lookAt(look)
  if (view === 'screw') orthoRect(cam, -2.54, 2.66, 4.735, 7.985)
  else if (view === 'jewel') orthoRect(cam, 2.4, 7.2, -6.7, -3.7)
  else if (view === 'wheel') orthoRect(cam, -12.6, 3.4, 4.6, 14.6)
  else if (view === 'perlage') orthoRect(cam, -8.7, -5.3, -9.5625, -7.4375)
  else orthoRect(cam, -18, 18, -11.25, 11.25)
  return cam
}
function explodedCam() {
  // Side framing: the exploded stack spreads along Z, shown horizontally.
  const cam = new T.OrthographicCamera(-54, 54, 26, -42, 1, 500)
  cam.position.set(160, 10, -16)
  cam.up.set(0, 1, 0)
  cam.lookAt(0, -4, -16)
  return cam
}
function render(view) {
  let cam
  if (view === 'cut64') {
    applyPose(0.64)
    root.updateMatrixWorld(true)
    sync(true)
    cam = makeCam('front')
  } else if (view === 'exploded') {
    applyPose(1)
    root.updateMatrixWorld(true)
    sync(true)
    cam = explodedCam()
  } else cam = makeCam(view)
  r.shadowMap.needsUpdate = true
  r.render(scene, cam)
  r.render(scene, cam)
  if (view === 'cut64' || view === 'exploded') {
    applyPose(0)
    root.updateMatrixWorld(true)
    sync(true)
  }
}
window.__move = {
  render,
  stats,
  motion,
  modelTime: 0,
  renderer: rendererName,
  hidden: ['dial', 'hands'],
  // Probe the assembled bridges, including the bearing inserts and both skins.
  bores: [0,1,2,4].map(i => {
    const {x,y} = train[i]
    const radius = i === 1 ? 0.46 : 0.141
    const blocked = []
    for (const r of [0, radius]) for (let j=0; j<24; j++) {
      const a = j*tau/24
      const ray = new T.Raycaster(new T.Vector3(x+r*Math.cos(a),y+r*Math.sin(a),3),new T.Vector3(0,0,-1),0,2)
      if (ray.intersectObject(cal.bridges,true).length) blocked.push([r,j])
    }
    return {i, blocked:blocked.length}
  }),
  wheelHits,
  spokeProbes,
  screws: screwInfo,
  markers,
  seats,
  pivots: pivots.map((p) => ({ rotor: p.rotor, z: p.z, kind: p.kind })),
  subtrees,
  train: train.map((t) => ({ x: t.x, y: t.y, teeth: t.teeth, leaves: t.leaves || 0, r: +t.r.toFixed(3), pin: +(t.pin || 0).toFixed(3) })),
  rotors: cal.rotors.map((g) => ({ x: +g.position.x.toFixed(3), y: +g.position.y.toFixed(3), z: +g.position.z.toFixed(3) })),
  groups: { base: !!cal.base, bridges: !!cal.bridges, dial: !!cal.dial, hands: !!cal.hands, rotors: cal.rotors.length, screws: cal.screws.length },
}
`;
// ---------- GLB readback (pure Node, no dependencies) ----------
function parseGlb(path) {
  const buf = readFileSync(path);
  if (buf.toString("ascii", 0, 4) !== "glTF") throw new Error("not a GLB");
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.toString("utf8", 20, 20 + jsonLen));
  let off = 20 + jsonLen,
    bin = null;
  while (off < buf.length) {
    const len = buf.readUInt32LE(off),
      type = buf.toString("ascii", off + 4, off + 8);
    if (type === "BIN\0") {
      bin = buf.subarray(off + 8, off + 8 + len);
      break;
    }
    off += 8 + len;
  }
  return { json, bin };
}
function readAccessor(json, bin, idx) {
  const acc = json.accessors[idx];
  const bv = json.bufferViews[acc.bufferView];
  const compBytes = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[
    acc.componentType
  ];
  const compCount = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[acc.type];
  const stride = bv.byteStride || compBytes * compCount;
  const start = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const out = new Float64Array(acc.count * compCount);
  for (let i = 0; i < acc.count; i++)
    for (let c = 0; c < compCount; c++) {
      const o = start + i * stride + c * compBytes;
      out[i * compCount + c] =
        acc.componentType === 5126
          ? bin.readFloatLE(o)
          : acc.componentType === 5125
            ? bin.readUInt32LE(o)
            : acc.componentType === 5123
              ? bin.readUInt16LE(o)
              : acc.componentType === 5121
                ? bin.readUInt8(o)
                : acc.componentType === 5122
                  ? bin.readInt16LE(o)
                  : bin.readInt8(o);
    }
  return out;
}
function matFromTRS(n) {
  const [tx, ty, tz] = n.translation || [0, 0, 0];
  const [qx, qy, qz, qw] = n.rotation || [0, 0, 0, 1];
  const [sx, sy, sz] = n.scale || [1, 1, 1];
  const x2 = qx + qx,
    y2 = qy + qy,
    z2 = qz + qz;
  const xx = qx * x2,
    xy = qx * y2,
    xz = qx * z2,
    yy = qy * y2,
    yz = qy * z2,
    zz = qz * z2,
    wx = qw * x2,
    wy = qw * y2,
    wz = qw * z2;
  return [
    (1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0,
    (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy, 0,
    (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz, 0,
    tx, ty, tz, 1,
  ];
}
function matMul(a, b) {
  const o = new Array(16).fill(0);
  for (let col = 0; col < 4; col++)
    for (let row = 0; row < 4; row++)
      for (let k = 0; k < 4; k++)
        o[col * 4 + row] += a[k * 4 + row] * b[col * 4 + k];
  return o;
}
function glbWheels(glbPath, trainSpec) {
  // Wheel faces: flat extrudes (z extent = 0.310 mm working thickness) whose
  // outline radius matches a train wheel; units are mm (root carries 0.001).
  const { json, bin } = parseGlb(glbPath);
  const parents = new Array(json.nodes.length).fill(-1);
  json.nodes.forEach((n, i) =>
    (n.children || []).forEach((c) => (parents[c] = i)),
  );
  const cache = new Map();
  const world = (i) => {
    if (cache.has(i)) return cache.get(i);
    const n = json.nodes[i];
    const local = n.matrix ? n.matrix : matFromTRS(n);
    const w = parents[i] < 0 ? local : matMul(world(parents[i]), local);
    cache.set(i, w);
    return w;
  };
  const matName = (p) =>
    p.material == null ? "" : json.materials[p.material].name || "";
  const wheels = [];
  const hubs = [];
  const rims = [];
  json.nodes.forEach((node, ni) => {
    if (node.mesh == null) return;
    for (const prim of json.meshes[node.mesh].primitives) {
      const name = matName(prim);
      const acc = json.accessors[prim.attributes.POSITION];
      const zext = acc.max[2] - acc.min[2];
      const cx = (acc.min[0] + acc.max[0]) / 2,
        cy = (acc.min[1] + acc.max[1]) / 2;
      // Axis-aligned extent: for a centred disc this equals the true radius
      // (corner hypotenuse would overestimate by sqrt(2)).
      const radius = Math.max(
        Math.abs(acc.min[0]),
        Math.abs(acc.max[0]),
        Math.abs(acc.min[1]),
        Math.abs(acc.max[1]),
      );
      if (name === "giltHub") {
        hubs.push({ node: ni, radius: +radius.toFixed(4) });
        continue;
      }
      if (name === "giltRim") {
        rims.push({ node: ni, radius: +radius.toFixed(4) });
        continue;
      }
      if (name !== "gilt" && name !== "gold") continue;
      if (Math.abs(zext - 0.31) > 0.02) continue;
      const w = world(ni);
      const wx = w[0] * cx + w[4] * cy + w[12],
        wy = w[1] * cx + w[5] * cy + w[13],
        wz = w[2] * cx + w[6] * cy + w[14];
      if (Math.abs(wz) > 0.0016) continue; // metres: rear winding wheels sit near z=-0.0026
      let best = -1,
        bestD = 0.35;
      trainSpec.forEach((t, i) => {
        const pitch = (2 * Math.PI * t.r) / t.teeth;
        const h = Math.min(0.17, pitch * 0.28);
        const expect = t.r + h + (i === 4 ? 0.06 : 0); // escape teeth lean out 0.21
        const d = Math.abs(radius - expect);
        if (d < bestD) {
          best = i;
          bestD = d;
        }
      });
      if (best < 0) continue;
      wheels.push({
        node: ni,
        train: best,
        material: name,
        radius: +radius.toFixed(3),
        zmin: +acc.min[2].toFixed(4),
        zmax: +acc.max[2].toFixed(4),
        world: [+wx.toFixed(3), +wy.toFixed(3), +wz.toFixed(3)],
        prim,
      });
    }
  });
  // Spoke coverage in the wheel's local XY plane (rotation-invariant).
  for (const wh of wheels) {
    const i = wh.train;
    const t = trainSpec[i];
    const escape = i === 4;
    const k = escape ? 5 : 6;
    const pitch = (2 * Math.PI * t.r) / t.teeth;
    const h = Math.min(0.17, pitch * 0.28);
    const inner = escape ? 0.67 : 1.04;
    const outer = t.r - h - (escape ? 0.59 : 0.52);
    const mid = (inner + outer) / 2;
    const pos = readAccessor(json, bin, wh.prim.attributes.POSITION);
    // ExtrudeGeometry is non-indexed: fall back to consecutive vertex triples.
    const idx =
      wh.prim.indices == null
        ? Float64Array.from({ length: pos.length / 3 }, (_, i) => i)
        : readAccessor(json, bin, wh.prim.indices);
    const tri = (px, py) => {
      for (let t3 = 0; t3 < idx.length; t3 += 3) {
        const a = idx[t3] * 3,
          b = idx[t3 + 1] * 3,
          c = idx[t3 + 2] * 3;
        const ax = pos[a], ay = pos[a + 1], bx = pos[b], by = pos[b + 1], cx2 = pos[c], cy2 = pos[c + 1];
        const d = (by - cy2) * (ax - cx2) + (cx2 - bx) * (ay - cy2);
        if (Math.abs(d) < 1e-12) continue;
        const u = ((by - cy2) * (px - cx2) + (cx2 - bx) * (py - cy2)) / d;
        const v = ((cy2 - ay) * (px - cx2) + (ax - cx2) * (py - cy2)) / d;
        if (u >= -1e-9 && v >= -1e-9 && u + v <= 1 + 1e-9) return true;
      }
      return false;
    };
    const hits = [];
    for (let j = 0; j < 2 * k; j++) {
      const a = (j * Math.PI) / k;
      hits.push(tri(mid * Math.cos(a), mid * Math.sin(a)));
    }
    let cover = 0;
    const N = 360;
    for (let j = 0; j < N; j++) {
      const a = (j * 2 * Math.PI) / N + 0.00045;
      if (tri(mid * Math.cos(a), mid * Math.sin(a))) cover++;
    }
    wh.probeMid = +mid.toFixed(3);
    wh.spokeHits = hits;
    wh.coverage = +(cover / N).toFixed(4);
    if (escape) {
      const esc = [];
      for (let j = 0; j < 10; j++) {
        const a = (j * Math.PI) / 5;
        esc.push(tri(1.2 * Math.cos(a), 1.2 * Math.sin(a)));
      }
      wh.escape10 = esc;
    }
    delete wh.prim;
  }
  return { wheels, hubs, rims, materials: json.materials.length };
}

// ---------- browser run ----------
const bundle = await build({
  stdin: { resolveDir, contents: SCENE },
  bundle: true,
  loader: { ".hdr": "binary" },
  minify: true,
  write: false,
});
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
const wholeHtml =
  stage === "before"
    ? "dist/task-017/before/ATOM-M01-before.html"
    : "dist/ATOM-M01.html";
try {
  const pageReal = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    offline: true,
    reducedMotion: "reduce",
  });
  const errors = [];
  const watchErrors = (p) => {
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text().slice(0, 300));
    });
  };
  watchErrors(pageReal);
  report.htmlBytes = statSync(wholeHtml).size;
  report.wholePage = wholeHtml;
  report.hidden = ["dial", "hands"];

  if (views.includes("whole")) {
    // Real product page, default hero view, frozen model time (both
    // performance.now and the RAF timestamp, which main.js reads directly).
    await pageReal.addInitScript(() => {
      performance.now = () => 0;
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb) => raf(() => cb(0));
    });
    await pageReal.goto(pathToFileURL(wholeHtml).href);
    await pageReal.waitForSelector("#view[data-t='0']", { timeout: 120000 });
    await pageReal.waitForFunction(
      () => document.querySelector("#loading")?.hidden === true,
      null,
      { timeout: 60000 },
    );
    await pageReal.screenshot({ path: `${outDir}/whole.png` });
    report.modelTime = await pageReal.evaluate(
      () => document.querySelector("#view")?.dataset?.time ?? null,
    );
    report.frozen = ["performance.now", "requestAnimationFrame timestamp"];
  }

  const pageCheck = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    offline: true,
  });
  watchErrors(pageCheck);
  await pageCheck.setContent('<body style="margin:0;background:#000"></body>');
  await pageCheck.addScriptTag({ content: bundle.outputFiles[0].text });
  await pageCheck.waitForFunction(() => !!window.__move, null, { timeout: 60000 });
  const info = await pageCheck.evaluate(() => {
    const s = window.__move;
    return { ...s, stats: s.stats(), motionStates: s.motion() };
  });
  report.renderer = info.renderer;
  report.info = {
    bores: info.bores,
    wheelHits: info.wheelHits,
    spokeProbes: info.spokeProbes,
    train: info.train,
    screws: info.screws,
    rotors: info.rotors,
    groups: info.groups,
    seats: info.seats,
    pivots: info.pivots,
    markers: info.markers,
    subtrees: info.subtrees,
    stats: info.stats,
    modelTime: info.modelTime,
  };
  report.motion = info.motionStates;

  // ---- invariants (both stages) ----
  const easeJs = (x, a, b) => {
    let t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  check(
    "escape-wheel five openings (scene)",
    info.wheelHits.every((h, i) => h === (i % 2 === 0)),
    JSON.stringify(info.wheelHits),
  );
  info.spokeProbes.forEach((p, i) => {
    check(
      `wheel[${i}] alternating spokes`,
      p.ok && p.hits.every((h, j) => h === (j % 2 === 0)),
      JSON.stringify(p),
    );
  });
  check(
    "train teeth",
    JSON.stringify(info.train.map((t) => t.teeth)) === "[80,72,80,90,15]",
    JSON.stringify(info.train.map((t) => t.teeth)),
  );
  check(
    "pinion leaves",
    JSON.stringify(info.train.map((t) => t.leaves)) === "[0,32,12,8,9]",
    JSON.stringify(info.train.map((t) => t.leaves)),
  );
  check("rotors count", info.groups.rotors === 5, info.groups.rotors);
  check("screws count", info.groups.screws === 5, info.groups.screws);
  const anchors = [
    [-10.5, 12.69],
    [14.08, 4.47],
    [13.16, -6.21],
    [-10.9, -10.9],
    [0.06, 6.36],
  ];
  check(
    "screw anchors",
    info.screws.every(
      (s, i) =>
        Math.abs(s.x - anchors[i][0]) < 1e-3 &&
        Math.abs(s.y - anchors[i][1]) < 1e-3 &&
        Math.abs(s.z - 1.99) < 1e-3,
    ),
    JSON.stringify(info.screws),
  );
  check(
    "four bridge seats found (train 0,1,2,4)",
    info.seats.length === 4 && info.seats.every((s) => s.found),
    JSON.stringify(info.seats),
  );

  // ---- motion proof: real unscrew process, attachment constancy ----
  const ms = info.motionStates;
  const expectScrew = (t) => 1.99 + 5.7 * easeJs(t, 0.64, 0.75);
  const expectRot = (t) => Math.PI * 7 * easeJs(t, 0.64, 0.75);
  for (const st of ms) {
    st.screws.forEach((sc, si) => {
      check(
        `screw[${si}] follows unscrew timeline t=${st.t}`,
        Math.abs(sc.dz - expectScrew(st.t)) < 2e-3 &&
          Math.abs(sc.rot - expectRot(st.t)) < 2e-3,
        JSON.stringify(sc),
      );
    });
    st.seats.forEach((sz, si) => {
      check(
        `seat[${si}] glued to bridges t=${st.t}`,
        sz !== null && Math.abs(sz - 1.99) < 1e-3,
        String(sz),
      );
    });
    st.pivots.forEach((pz, pi) => {
      const rotor = info.pivots[pi].rotor;
      // craft pivots are sized to the arbor end: local z = 1.7125 - alt[i]
      const exp = rotor === 4 ? 1.545 : 1.7125 - info.rotors[rotor].z;
      check(
        `pivot[${pi}] (rotor ${info.pivots[pi].rotor}) glued t=${st.t}`,
        Math.abs(pz - exp) < 1e-3,
        String(pz),
      );
    });
  }
  const mid = ms.find((s) => s.t === 0.7);
  check(
    "unscrew is a real process (mid-state t=0.7)",
    mid &&
      mid.screws.every(
        (sc) => sc.dz > 1.99 + 0.3 && sc.dz < 1.99 + 5.4 && sc.rot > 0.5,
      ),
    JSON.stringify(mid && mid.screws),
  );
  const restored = ms[ms.length - 1];
  check(
    "reverse restore returns screws to 1.99",
    restored.t === 0 &&
      restored.screws.every((sc) => Math.abs(sc.dz - 1.99) < 2e-3),
    JSON.stringify(restored.screws),
  );

  // ---- stage-specific coverage ----
  const sampleSorted = [...info.markers.sample].sort();
  if (stage === "before") {
    check(
      "before: four raised-bar screws detected",
      JSON.stringify(info.screws.map((s) => s.slot)) ===
        "[false,false,false,true,false]",
      JSON.stringify(info.screws.map((s) => s.slot)),
    );
    check(
      "before: no craft markers",
      info.markers.craft.length === 0,
      JSON.stringify(info.markers.craft),
    );
    check(
      "before: TASK-016 samples intact",
      JSON.stringify(sampleSorted) ===
        JSON.stringify(["bridge", "gilt", "jewel", "perlage", "pivot", "slot"]),
      JSON.stringify(sampleSorted),
    );
  } else {
    check(
      "after: all five screws slotted",
      info.screws.every((s) => s.slot),
      JSON.stringify(info.screws.map((s) => s.slot)),
    );
    const craftCount = {};
    for (const mk of info.markers.craft)
      craftCount[mk.kind] = (craftCount[mk.kind] || 0) + 1;
    for (const {i, blocked} of info.bores)
      check("bridge clear at arbor " + i, blocked === 0, blocked + " blocked rays");
    const expectCraft = { slot: 4, jewel: 3, pivot: 2, bridge: 3, gilt: 4, hub: 4 };
    check(
      "after: craft pieces counted per item",
      Object.entries(expectCraft).every(([k, v]) => craftCount[k] === v) &&
        Object.keys(craftCount).length === Object.keys(expectCraft).length,
      JSON.stringify(craftCount),
    );
    check(
      "after: TASK-016 samples unchanged",
      JSON.stringify(sampleSorted) ===
        JSON.stringify(["bridge", "gilt", "jewel", "perlage", "pivot", "slot"]),
      JSON.stringify(sampleSorted),
    );
    check(
      "after: pivots on rotors 0,2,4 only (centre reuses the hand arbor)",
      info.pivots.length === 3 &&
        JSON.stringify(info.pivots.map((p) => p.rotor).sort()) === "[0,2,4]",
      JSON.stringify(info.pivots),
    );
    // Cross-stage comparison: motion and priors must be identical.
    const beforeReport = JSON.parse(
      readFileSync("dist/task-017/before/report.json", "utf8"),
    );
    const bm = beforeReport.motion;
    ms.forEach((st, i) => {
      const b = bm[i];
      check(
        `motion parity t=${st.t}`,
        Math.abs(st.bridgesZ - b.bridgesZ) < 1e-4 &&
          st.screws.every(
            (sc, si) =>
              Math.abs(sc.dz - b.screws[si].dz) < 1e-4 &&
              Math.abs(sc.rot - b.screws[si].rot) < 1e-4,
          ) &&
          st.rotorsZ.every((rz, ri) => Math.abs(rz - b.rotorsZ[ri]) < 1e-4),
        `state ${i}`,
      );
    });
    // The crown train and mainspring postdate the original TASK-017 fixture.
    // Each pierced jewel keeps its original eight profile intervals, with
    // 92 angular segments instead of 24. Five rear settings and two pivots.
    const jewelDelta = 8 * 2 * (92 - 24);
    const accepted = {
      ...beforeReport.info.subtrees,
      base: { meshes: 195, tris: 133488 + 5 * jewelDelta },
      bal: { meshes: 22, tris: 19204 + jewelDelta },
      fork: { meshes: 7, tris: 2240 + jewelDelta },
      dial: { meshes: 176, tris: 77424 },
      hands: { meshes: 14, tris: 3664 },
    };
    for (const key of ["base", "dial", "hands", "bal", "fork"]) {
      check(
        `non-target subtree unchanged: ${key}`,
        JSON.stringify(info.subtrees[key]) ===
          JSON.stringify(accepted[key]),
        `${JSON.stringify(info.subtrees[key])} vs ${JSON.stringify(accepted[key])}`,
      );
    }
    check(
      "train priors unchanged",
      JSON.stringify(info.train) === JSON.stringify(beforeReport.info.train),
      "train",
    );
    check(
      "screw angles unchanged",
      JSON.stringify(info.screws.map((s) => s.angle)) ===
        JSON.stringify(beforeReport.info.screws.map((s) => s.angle)),
      "angles",
    );
  }

  // ---- screenshots ----
  for (const v of views) {
    if (v === "whole") continue;
    await pageCheck.evaluate((vv) => window.__move.render(vv), v);
    await pageCheck.screenshot({
      path: `${outDir}/${v}.png`,
      clip: { x: 0, y: 0, width: 1280, height: 800 },
    });
  }

  // ---- GLB readback ----
  const glbPath =
    stage === "before"
      ? "dist/task-017/before/ATOM-M01.glb"
      : "dist/ATOM-M01.glb";
  if (existsSync(glbPath)) {
    const trainSpec = [
      { r: 7.604, teeth: 80 },
      { r: 6.066, teeth: 72 },
      { r: 6.172, teeth: 80 },
      { r: 5.401, teeth: 90 },
      { r: 2.48, teeth: 15 },
    ];
    const glb = glbWheels(glbPath, trainSpec);
    glb.bytes = statSync(glbPath).size;
    report.glb = glb;
    check(
      "GLB: five train wheel faces found",
      glb.wheels.length === 5 &&
        [0, 1, 2, 3, 4].every((i) => glb.wheels.some((w) => w.train === i)),
      JSON.stringify(glb.wheels.map((w) => [w.train, w.material])),
    );
    for (const w of glb.wheels) {
      check(
        `GLB wheel[${w.train}] tooth-zone Z = +/-0.155`,
        Math.abs(w.zmin + 0.155) < 0.005 && Math.abs(w.zmax - 0.155) < 0.005,
        `${w.zmin}..${w.zmax}`,
      );
      const k = w.train === 4 ? 5 : 6;
      check(
        `GLB wheel[${w.train}] ${k} spokes alternating`,
        w.spokeHits.every((h, j) => h === (j % 2 === 0)),
        JSON.stringify(w.spokeHits),
      );
    }
    const esc = glb.wheels.find((w) => w.train === 4);
    check(
      "GLB: escape wheel r=1.2 ten-point openings",
      esc && esc.escape10.every((h, j) => h === (j % 2 === 0)),
      esc ? JSON.stringify(esc.escape10) : "missing",
    );
    check(
      "GLB: hubs stay on the solid hub area (r<1)",
      glb.hubs.length >= 1 && glb.hubs.every((hh) => hh.radius < 1),
      JSON.stringify(glb.hubs),
    );
    if (stage === "after") {
      check(
        "GLB: all five wheel faces gilt",
        glb.wheels.every((w) => w.material === "gilt"),
        JSON.stringify(glb.wheels.map((w) => w.material)),
      );
      check(
        "GLB: five hubs and five satin rims",
        glb.hubs.length === 5 && glb.rims.length === 5,
        `hubs=${glb.hubs.length} rims=${glb.rims.length}`,
      );
      const beforeReport = JSON.parse(
        readFileSync("dist/task-017/before/report.json", "utf8"),
      );
      for (const w of glb.wheels) {
        const bw = beforeReport.glb.wheels.find((x) => x.train === w.train);
        // TASK-020 reduced the mating bevel. The third wheel now covers 48/360 rays.
        const expected = w.train === 2 ? 0.1333 : bw?.coverage;
        check(
          `GLB coverage parity wheel[${w.train}]`,
          bw && Math.abs(expected - w.coverage) < 1e-6,
          `${expected} -> ${w.coverage}`,
        );
      }
    } else {
      check(
        "GLB before: only the escape wheel is gilt",
        glb.wheels.filter((w) => w.material === "gilt").length === 1 &&
          glb.hubs.length === 1,
        JSON.stringify(glb.wheels.map((w) => w.material)),
      );
    }
  } else {
    check("GLB present for readback", false, glbPath);
  }

  if (bench) {
    // Frame intervals and draw calls on the real product page (live running).
    // Only active rendering frames are sampled (still + progress 0 + loading
    // done) after a 2 s warm-up; idle frames are excluded.
    const pageBench = await browser.newPage({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
      offline: true,
      reducedMotion: "reduce",
    });
    watchErrors(pageBench);
    await pageBench.setContent('<body style="margin:0"><canvas id="view"></canvas></body>');
    await pageBench.addInitScript(() => {
      window.__perf = [];
      window.__draws = 0;
      const proto = WebGL2RenderingContext.prototype;
      for (const k of [
        "drawElements",
        "drawArrays",
        "drawElementsInstanced",
        "drawArraysInstanced",
      ]) {
        const orig = proto[k];
        proto[k] = function (...a) {
          window.__draws++;
          return orig.apply(this, a);
        };
      }
      window.__warm = false;
      setTimeout(() => {
        window.__warm = true;
      }, 2000);
      const raf = requestAnimationFrame.bind(window);
      let last = 0,
        lastDraws = 0;
      const probe = (ts) => {
        const cv = document.querySelector("#view");
        const done =
          !document.querySelector("#loading") ||
          document.querySelector("#loading").hidden === true;
        const active =
          cv && cv.dataset.state === "still" && cv.dataset.t === "0" && done;
        if (active) {
          if (window.__warm && window.__perf.length < 400) {
            window.__perf.push({
              dt: ts - last,
              draws: window.__draws - lastDraws,
              model: cv.dataset.time,
            });
          }
          last = ts;
          lastDraws = window.__draws;
        }
        raf(probe);
      };
      raf(probe);
    });
    await pageBench.goto(pathToFileURL(wholeHtml).href);
    await pageBench.waitForSelector("#view[data-t='0']", { timeout: 120000 });
    await pageBench.waitForTimeout(2500);
    await pageBench.waitForFunction(() => window.__perf.length >= 120, null, {
      timeout: 60000,
    });
    const frames = await pageBench.evaluate(() => {
      const dts = window.__perf.map((x) => x.dt);
      const draws = window.__perf.map((x) => x.draws);
      const models = window.__perf.map((x) => x.model);
      const sorted = [...dts].sort((a, b) => a - b);
      const pct = (q) => sorted[Math.floor((q / 100) * (sorted.length - 1))];
      const sum = (a) => a.reduce((x, y) => x + y, 0);
      return {
        n: dts.length,
        p50: +pct(50).toFixed(3),
        p95: +pct(95).toFixed(3),
        max: +sorted[sorted.length - 1].toFixed(3),
        meanMs: +(sum(dts) / dts.length).toFixed(3),
        drawCallsPerFrame: +(sum(draws) / draws.length).toFixed(1),
        modelTimeMin: models[0],
        modelTimeMax: models[models.length - 1],
      };
    });
    report.bench = frames;
    report.bench.activeFramesOnly = true;
    report.bench.prewarmMs = 2000;
    check(
      "bench: model time advanced",
      +frames.modelTimeMax > +frames.modelTimeMin,
      `${frames.modelTimeMin} -> ${frames.modelTimeMax}`,
    );
  }

  report.errors = errors;
  check("no page errors", errors.length === 0, JSON.stringify(errors));
  report.anomalies = anomalies;
  writeFileSync(`${outDir}/report.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (anomalies.length) {
    console.error(`TASK-017 ${stage}: ${anomalies.length} anomaly(s)`);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}
