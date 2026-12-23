// TASK-018 reproducible dial/hands check + capture. Run from repo root.
//   node watch/dial-check.js --stage=before [--baseline=b3678a1] [--bench]
//   node watch/dial-check.js --stage=after  [--baseline=b3678a1] [--bench]
//
// Measures before styling (per the task book): assembled dial/hands/case
// clearances (crystal underside vs cap top, hour vs minute, hour vs sub cap,
// tip vs markers), a 12-hour sweep at 1-minute steps plus a dense window
// around the 6 o clock sub-dial overlap and an independent full turn of the
// small seconds, layering poses (t = 0.46/0.54/0.65/0.71 and reverse), and a
// GLB readback (ridge facets, marker sidewalls, sub height, glass underside).
// Time shots freeze tick((h%12)*3600+m*60+s-36632) to cancel the product start
// offset; seconds fixed at 32. "before" sources locked to the fixed baseline
// commit. Output only to dist/task-018/{before,after}/ (git-ignored).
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
const bench = process.argv.includes("--bench");
const baseline = (
  process.argv.find((a) => a.startsWith("--baseline=")) || "--baseline=b3678a1"
).slice(11);
const outDir = `dist/task-018/${stage}`;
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
  task: "TASK-018",
  stage,
  baseline:
    stage === "before"
      ? { commit: baseline, note: `fixed commit ${baseline} (not floating HEAD)` }
      : { commit: headCommit, note: `working tree at HEAD ${headCommit}` },
  secondsFixed: 32,
};

let resolveDir = process.cwd();
if (stage === "before") {
  const srcDir = "dist/task-018/before-src";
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
  // Real before product page built from locked baseline sources.
  const wb = await build({
    entryPoints: [`${srcDir.replace(/\\/g, "/")}/watch/main.js`],
    bundle: true,
    loader: { ".hdr": "binary" },
    minify: true,
    write: false,
  });
  const readW = (f) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");
  writeFileSync(
    "dist/task-018/before/ATOM-M01-before.html",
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
  resolveDir = srcDir;
}

// Inspection scene: full calibre + case (glass needed for the cap clearance),
// no bracelet. Orthographic 1280x800, DPR 1, front is +Z, oblique ~35 deg.
// Runs against baseline sources for stage=before and the working tree for
// stage=after using only stable exports (calibre/makeCase/batch/pose/ease).
const SCENE = `
import * as T from 'three'
import { studio, m } from './watch/studio.js'
import { calibre } from './watch/calibre.js'
import { makeCase } from './watch/case.js'
import { batch, ring, box, group } from './watch/parts.js'
import { pose, ease } from './watch/motion.js'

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
const body = makeCase(root)
const cal = calibre(root)
const sync = batch(root)

// Relief wordmark trial (check-only overlay, never part of the product):
// block letters A T O M as shallow raised metal, same footprint as the print.
const relief = group(cal.dial, 0, 12.98, 2.87)
relief.visible = false
{
  const bar = (x, y, w, h, rz) => {
    const o = box(relief, m.edge, x, y, 0.02, w, h, 0.05, 0.008)
    if (rz) o.rotation.z = rz
  }
  const lx = -3.47 // left edge of the A T O M band (total ~9.26 wide, 4 slots)
  // A
  bar(lx - 0.32, 0, 0.22, 1.7, 0.21)
  bar(lx + 0.32, 0, 0.22, 1.7, -0.21)
  bar(lx, -0.18, 0.62, 0.2, 0)
  // T
  bar(lx + 2.31, 0.72, 1.35, 0.24, 0)
  bar(lx + 2.31, -0.06, 0.22, 1.6, 0)
  // O (flattened ring)
  const o = ring(relief, m.edge, 0.72, 0.47, 0.02, 0.05, 0.012)
  o.position.x = lx + 4.62
  o.scale.y = 1.22
  // M
  bar(lx + 6.24, 0, 0.22, 1.7, 0)
  bar(lx + 7.62, 0, 0.22, 1.7, 0)
  bar(lx + 6.62, 0.18, 0.2, 1.25, -0.3)
  bar(lx + 7.24, 0.18, 0.2, 1.25, 0.3)
}
// Dial print texts (transparent planes) for the wordmark comparison.
const dialTexts = []
cal.dial.traverse((o) => {
  if (o.isMesh && o.geometry && o.geometry.type === 'PlaneGeometry') dialTexts.push(o)
})

cal.tick(0)
root.updateMatrixWorld(true)
sync(true)

// Identify the hand groups by their assembly offsets (stable interface).
let hourG = null, minuteG = null, smallG = null
for (const c of cal.hands.children) {
  if (!c.isGroup) continue
  if (Math.abs(c.position.z - 3.61) < 1e-6) hourG = c
  else if (Math.abs(c.position.z - 4.05) < 1e-6) minuteG = c
  else if (Math.abs(c.position.z - 3.14) < 1e-6 && Math.abs(c.position.y + 10) < 1e-6) smallG = c
}
function verts(o) {
  const out = []
  o.updateWorldMatrix(true, false)
  o.traverse((mm) => {
    if (!mm.isMesh || mm.isInstancedMesh || !mm.geometry) return
    const a = mm.geometry.attributes.position
    for (let i = 0; i < a.count; i++)
      out.push(new T.Vector3(a.getX(i), a.getY(i), a.getZ(i)).applyMatrix4(mm.matrixWorld))
  })
  return out
}
const zMax = (vs) => Math.max(...vs.map((v) => v.z))
const zMin = (vs) => Math.min(...vs.map((v) => v.z))
// Sub-dial and cap references.
const subG = cal.dial.children.find((c) => c.isGroup && Math.abs(c.position.y + 10) < 1e-6)
function capTop() {
  let top = -Infinity
  for (const c of smallG.children) {
    if (!c.isMesh) continue
    c.geometry.computeBoundingSphere()
    if (c.geometry.boundingSphere.radius > 1) continue // skip the blade
    top = Math.max(top, zMax(verts(c)))
  }
  return top
}
function setTime(h, m2, s) {
  cal.tick(((h % 12) * 3600 + m2 * 60 + s) - 36632)
  root.updateMatrixWorld(true)
  sync(true)
}
const ray = new T.Raycaster()
function coversCap() {
  // vertical ray through the small-seconds axis: does the hour hand cover it?
  ray.set(new T.Vector3(0, -10, 6), new T.Vector3(0, 0, -1))
  return ray.intersectObject(hourG, true).length > 0
}
function measure() {
  setTime(10, 10, 32)
  // crystal only: the smoke gasket ring under the rim is not glass
  let glassBottom = Infinity
  body.glass.traverse((o) => {
    if (o.isMesh && !o.isInstancedMesh && o.material === m.glass)
      glassBottom = Math.min(glassBottom, zMin(verts(o)))
  })
  const handsTop = zMax(verts(cal.hands))
  const hourTop = zMax(verts(hourG))
  const hourBottom = zMin(verts(hourG))
  const minuteTop = zMax(verts(minuteG))
  const minuteBottom = zMin(verts(minuteG))
  const capT = capTop()
  // hour markers: dial children on the r=16.37 ring
  let markerTop = -Infinity, markerInner = Infinity
  for (const c of cal.dial.children) {
    if (!c.isGroup) continue
    const rr = Math.hypot(c.position.x, c.position.y)
    if (Math.abs(rr - 16.37) > 0.01) continue
    for (const mm of c.children) {
      if (!mm.isMesh) continue
      const vs = verts(mm)
      markerTop = Math.max(markerTop, zMax(vs))
      for (const v of vs) {
        const rxy = Math.hypot(v.x, v.y)
        if (rxy < markerInner) markerInner = rxy
      }
    }
  }
  // minute tip reach
  const tipRadius = Math.max(...verts(minuteG).map(v => Math.hypot(v.x,v.y)))
  const subV = subG ? verts(subG) : []
  const subBottom = subV.length ? zMin(subV) : null
  const subTop = subV.length ? zMax(subV) : null
  let smallBottom = null, smallTipR = null
  if (smallG) {
    smallBottom = zMin(verts(smallG.children[0])) // blade box first
    smallTipR = Math.max(...verts(smallG.children[0]).map(v => Math.hypot(v.x,v.y+10)))
  }
  return {
    glassBottom: +glassBottom.toFixed(4),
    handsTop: +handsTop.toFixed(4),
    handsGlassClearance: +(glassBottom - handsTop).toFixed(4),
    hourTop: +hourTop.toFixed(4),
    hourBottom: +hourBottom.toFixed(4),
    minuteTop: +minuteTop.toFixed(4),
    minuteBottom: +minuteBottom.toFixed(4),
    hourMinuteGap: +(minuteBottom - hourTop).toFixed(4),
    capTop: +capT.toFixed(4),
    hourCapGap: +(hourBottom - capT).toFixed(4),
    markerTop: +markerTop.toFixed(4),
    markerInner: +markerInner.toFixed(4),
    minuteTipRadius: +tipRadius.toFixed(4),
    tipMarkerRadialGap: +(markerInner - tipRadius).toFixed(4),
    tipMarkerVerticalGap: +(minuteBottom - markerTop).toFixed(4),
    subBottom: subBottom === null ? null : +subBottom.toFixed(4),
    subTop: subTop === null ? null : +subTop.toFixed(4),
    subBridgeGap: subBottom === null ? null : +(subBottom - 1.9335).toFixed(4),
    smallBladeBottom: smallBottom === null ? null : +smallBottom.toFixed(4),
    smallSubGap: smallBottom === null || subTop === null ? null : +(smallBottom - subTop).toFixed(4),
    smallTipRadius: smallTipR,
    ridgeHands: [hourG, minuteG].map((g) => {
      let best = null
      for (const c of g.children) {
        if (!c.isMesh || !c.geometry) continue
        const a = c.geometry.attributes.position
        let lo = Infinity, hi = -Infinity
        for (let i = 0; i < a.count; i++) { const z = a.getZ(i); if (z < lo) lo = z; if (z > hi) hi = z }
        if (!best || hi - lo > best.span) {
          let mx = 0
          for (let i = 0; i < a.count; i++) if (a.getZ(i) > hi - 0.012) mx = Math.max(mx, Math.abs(a.getX(i)))
          best = { span: hi - lo, maxAbsX: mx }
        }
      }
      return best !== null && best.span > 0.1 && best.maxAbsX < 0.2
    }),
    handMeshCounts: [hourG, minuteG].map((g) => g.children.filter((c) => c.isMesh).length),
  }
}
function sweep() {
  // 12-hour sweep at 1-minute steps; dense 15 s window around the 6 o clock
  // sub-cap overlap; independent full turn of the small seconds.
  const hourBottomCapGap = []
  for (let mstep = 0; mstep < 720; mstep++) {
    const hh = Math.floor(mstep / 60), mm = mstep % 60
    setTime(hh, mm, 0)
    if (coversCap()) hourBottomCapGap.push({ t: hh + ':' + String(mm).padStart(2, '0') })
  }
  const dense = []
  for (let s = 5 * 3600 + 30 * 60; s <= 6 * 3600 + 30 * 60; s += 15) {
    const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60
    setTime(hh, mm, ss)
    if (coversCap()) dense.push(hh + ':' + String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0'))
  }
  // small seconds full turn (independent of minute sampling)
  const smallGaps = []
  const meas = measure()
  for (let s = 0; s < 60; s++) {
    setTime(10, 10, s)
    smallGaps.push(zMin(verts(smallG.children[0])) - zMax(verts(subG)))
  }
  setTime(10, 10, 32)
  return {
    stepMinutes: 1,
    denseStepSeconds: 15,
    hourCoversCapCount: hourBottomCapGap.length,
    hourCoversCapFirst: hourBottomCapGap[0] ? hourBottomCapGap[0].t : null,
    hourCoversCapLast: hourBottomCapGap.length ? hourBottomCapGap[hourBottomCapGap.length - 1].t : null,
    denseOverlapCount: dense.length,
    denseFirst: dense[0] || null,
    denseLast: dense[dense.length - 1] || null,
    minHourCapGap: meas.hourCapGap,
    minSmallSubGap: +Math.min(...smallGaps).toFixed(4),
    smallGapConst: smallGaps.every((g) => Math.abs(g - smallGaps[0]) < 1e-6),
  }
}
function layoutDial(t) {
  // same dial/hands math as watch/main.js layout()
  const p = pose(t)
  cal.hands.position.z = 48 * p.hands
  cal.dial.position.z = 32 * p.dial
  const c = ease(t, 0.51, 0.6) * (1 - ease(t, 0.74, 0.84))
  cal.hands.position.x = -27 * c
  cal.dial.position.x = -38 * ease(t, 0.59, 0.634) * (1 - ease(t, 0.72, 0.83))
  root.updateMatrixWorld(true)
  sync(true)
}
function layerStates() {
  const ts = [0, 0.46, 0.54, 0.65, 0.71, 0.4, 0]
  const v = new T.Vector3()
  const rows = []
  for (const t of ts) {
    layoutDial(t)
    cal.dial.getWorldPosition(v)
    const dz = v.z, dx = v.x
    cal.hands.getWorldPosition(v)
    const hz = v.z, hx = v.x
    // dial texts must follow the dial (no leftovers / free-floating print)
    const textZ = dialTexts.map((o) => {
      o.getWorldPosition(v)
      return +(v.z - dz).toFixed(4)
    })
    rows.push({ t, dialX: +dx.toFixed(4), dialZ: +dz.toFixed(4), handsX: +hx.toFixed(4), handsZ: +hz.toFixed(4), textRelZ: textZ, bridgesZ: cal.bridges.position.z })
  }
  layoutDial(0)
  return rows
}
function stats() {
  let meshes = 0, tris = 0
  root.traverse((o) => {
    if (!o.isMesh) return
    meshes++
    const g = o.geometry
    if (!g) return
    const n = o.isInstancedMesh ? o.count : 1
    if (g.index) tris += (g.index.count / 3) * n
    else if (g.attributes.position) tris += (g.attributes.position.count / 3) * n
  })
  return { meshes, tris: Math.round(tris) }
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
  if (view === 'capside') {
    // ortho top/bottom are offsets from the view axis, not world z
    const cam = new T.OrthographicCamera(-2.4, 2.4, 2.0, -2.0, 0.1, 300)
    cam.position.set(90, 0, 4.4)
    cam.up.set(0, 0, 1)
    cam.lookAt(0, 0, 4.4)
    return cam
  }
  if (view === 'layers') {
    // screen x maps to world -z: leave room for hands at z=48 (left side)
    const cam = new T.OrthographicCamera(-58, 28, 26, -18, 0.1, 500)
    cam.position.set(150, 10, 14)
    cam.up.set(0, 1, 0)
    cam.lookAt(0, -2, 14)
    return cam
  }
  const cam = new T.OrthographicCamera(-20, 20, 12.5, -12.5, -160, 320)
  const dir = view.startsWith('oblique') ? OBLIQUE : new T.Vector3(0, 0, 1)
  let look = new T.Vector3(0, 0, 0)
  if (view === 'dialmacro' || view === 'wordmark' || view === 'relief') look.set(0, 14.125, 0)
  else if (view === 'submacro') look.set(0, -10, 0)
  cam.position.copy(look).addScaledVector(dir, 90)
  cam.up.set(0, 1, 0)
  cam.lookAt(look)
  if (view === 'dialmacro' || view === 'wordmark' || view === 'relief') orthoRect(cam, -7, 7, 9.75, 18.5)
  else if (view === 'submacro') orthoRect(cam, -6, 6, -13.75, -6.25)
  else orthoRect(cam, -20, 20, -12.5, 12.5)
  return cam
}
function render(view) {
  // macro geometry views hide the crystal to avoid reflections (recorded);
  // time-reading and section views keep it.
  const hideGlass = view === 'dialmacro' || view === 'submacro' || view === 'wordmark' || view === 'relief'
  body.glass.visible = !hideGlass
  // capside is a section: hide the case wall/crown so the cap and hand stack
  // are visible (recorded in the report)
  const hideCase = view === 'capside'
  if (hideCase) {
    body.body.visible = false
    body.bezel.visible = false
    body.crown.visible = false
    cal.dial.visible = false
    cal.base.visible = false
    cal.bridges.visible = false
  }
  relief.visible = view === 'relief'
  for (const t of dialTexts) t.visible = view !== 'relief'
  const cam = makeCam(view)
  r.shadowMap.needsUpdate = true
  r.render(scene, cam)
  r.render(scene, cam)
  body.glass.visible = true
  if (hideCase) {
    body.body.visible = true
    body.bezel.visible = true
    body.crown.visible = true
    cal.dial.visible = true
    cal.base.visible = true
    cal.bridges.visible = true
  }
  relief.visible = false
  for (const t of dialTexts) t.visible = true
}
window.__dial = {
  render,
  setTime,
  setPose: layoutDial,
  measure,
  sweep,
  layerStates,
  stats,
  renderer: rendererName,
  reliefLetters: true,
  indices: cal.dial.children.filter(c => c.isGroup && Math.abs(Math.hypot(c.position.x,c.position.y)-16.37)<0.01)
    .map(c => ({noon:c.position.y>16.36, facets:c.children.filter(o=>o.geometry?.type==="ExtrudeGeometry").length})),
  minuteTicks: cal.dial.children.filter(c => c.isGroup && Math.abs(Math.hypot(c.position.x,c.position.y)-17.83)<0.01).length,
  groups: { hour: !!hourG, minute: !!minuteG, small: !!smallG, sub: !!subG, dialTexts: dialTexts.length },
}
`;
// ---------- GLB readback helpers (self-contained copy) ----------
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
  const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
  const xx = qx * x2, xy = qx * y2, xz = qx * z2,
    yy = qy * y2, yz = qy * z2, zz = qz * z2,
    wx = qw * x2, wy = qw * y2, wz = qw * z2;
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
      for (let k = 0; k < 4; k++) o[col * 4 + row] += a[k * 4 + row] * b[col * 4 + k];
  return o;
}
function glbDial(glbPath) {
  const { json, bin } = parseGlb(glbPath);
  const parents = new Array(json.nodes.length).fill(-1);
  json.nodes.forEach((n, i) => (n.children || []).forEach((c) => (parents[c] = i)));
  const cache = new Map();
  const world = (i) => {
    if (cache.has(i)) return cache.get(i);
    const n = json.nodes[i];
    const local = n.matrix ? n.matrix : matFromTRS(n);
    const w = parents[i] < 0 ? local : matMul(world(parents[i]), local);
    cache.set(i, w);
    return w;
  };
  const nodeByName = (name) => json.nodes.findIndex((n) => n.name === name);
  // the exporter writes decomposed matrices: read local translation from either form
  const trOf = (n) =>
    n.translation || (n.matrix ? [n.matrix[12], n.matrix[13], n.matrix[14]] : [0, 0, 0]);
  const handsIdx = nodeByName("hands");
  const dialIdx = nodeByName("dial");
  const glassIdx = nodeByName("glass");
  const out = { found: { hands: handsIdx >= 0, dial: dialIdx >= 0, glass: glassIdx >= 0 } };
  const meshZExtents = (nodeIdx) => {
    // collect mesh primitives under a node (one level of group children)
    const rows = [];
    const walk = (i) => {
      const n = json.nodes[i];
      if (n.mesh != null)
        for (const p of json.meshes[n.mesh].primitives) {
          const acc = json.accessors[p.attributes.POSITION];
          rows.push({
            node: i,
            verts: acc.count,
            zmin: +acc.min[2].toFixed(4),
            zmax: +acc.max[2].toFixed(4),
            ymin: +acc.min[1].toFixed(3),
            ymax: +acc.max[1].toFixed(3),
            mat: p.material == null ? "" : json.materials[p.material].name,
          });
        }
      (n.children || []).forEach(walk);
    };
    walk(nodeIdx);
    return rows;
  };
  if (handsIdx >= 0) {
    // hour/minute groups: children of hands with translation z 3.61 / 4.05
    out.hands = {};
    for (const ci of json.nodes[handsIdx].children || []) {
      const n = json.nodes[ci];
      const tr = trOf(n);
      const tz = tr[2];
      const ty = tr[1];
      let key = null;
      if (Math.abs(tz - 3.61) < 1e-3) key = "hour";
      else if (Math.abs(tz - 4.05) < 1e-3) key = "minute";
      else if (Math.abs(tz - 3.14) < 1e-3 && Math.abs(ty + 10) < 1e-3) key = "small";
      if (!key) continue;
      const meshes = meshZExtents(ci);
      // ridge proof: among the vertices nearest the local top of the tallest
      // mesh, all sit close to the hand axis (x ~ 0)
      let ridge = null;
      let best = null;
      for (const ci2 of json.nodes[ci].children || []) {
        const mn = json.nodes[ci2];
        if (mn.mesh == null) continue;
        for (const p of json.meshes[mn.mesh].primitives) {
          const acc = json.accessors[p.attributes.POSITION];
          if (!best || acc.max[2] - acc.min[2] > best.span) {
            const pos = readAccessor(json, bin, p.attributes.POSITION);
            const top = acc.max[2];
            let maxAbsX = 0,
              topCount = 0;
            for (let i = 0; i < acc.count; i++) {
              if (pos[i * 3 + 2] > top - 0.012) {
                topCount++;
                maxAbsX = Math.max(maxAbsX, Math.abs(pos[i * 3]));
              }
            }
            best = { span: acc.max[2] - acc.min[2], topCount, maxAbsX: +maxAbsX.toFixed(3) };
          }
        }
      }
      ridge = best;
      out.hands[key] = { meshes: meshes.length, ridge };
    }
  }
  if (dialIdx >= 0) {
    const rows = meshZExtents(dialIdx);
    out.dial = { meshes: rows.length };
    // sub-dial group: child of dial with translation y=-10
    const subIdx = (json.nodes[dialIdx].children || []).find((ci) => {
      const t = trOf(json.nodes[ci]);
      return Math.abs(t[1] + 10) < 1e-3;
    });
    out.dial.subZ = subIdx == null ? null : trOf(json.nodes[subIdx])[2];
    // hour markers: children of dial on the r=16.37 ring
    let markers = 0,
      markerVerts = [];
    for (const ci of json.nodes[dialIdx].children || []) {
      const t = trOf(json.nodes[ci]);
      if (Math.abs(Math.hypot(t[0], t[1]) - 16.37) > 0.01) continue;
      markers++;
      for (const mi of json.nodes[ci].children || []) {
        const mn = json.nodes[mi];
        if (mn.mesh == null) continue;
        for (const p of json.meshes[mn.mesh].primitives)
          markerVerts.push(json.accessors[p.attributes.POSITION].count);
      }
    }
    out.dial.markers = markers;
    out.dial.markerVerts = markerVerts;
    // wordmark print planes still present
    out.dial.textPlanes = rows.filter((r) => r.mat === "" || r.verts === 4).length;
  }
  if (glassIdx >= 0) {
    let minZ = Infinity;
    for (const ci of json.nodes[glassIdx].children || []) {
      const n = json.nodes[ci];
      if (n.mesh == null) continue;
      const w = world(ci);
      for (const p of json.meshes[n.mesh].primitives) {
        if (p.material == null || json.materials[p.material].name !== "glass") continue;
        const acc = json.accessors[p.attributes.POSITION];
        // world z of the lowest local vertex (metres)
        const z = w[2] * acc.min[0] + w[6] * acc.min[1] + w[10] * acc.min[2] + w[14];
        minZ = Math.min(minZ, z);
      }
    }
    out.glassBottomWorld = +minZ.toFixed(6);
  }
  return out;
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
    ? "dist/task-018/before/ATOM-M01-before.html"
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
  report.hiddenPerView = {
    "dialmacro/submacro/wordmark/relief": ["glass"],
    capside: ["case body", "bezel", "crown", "dial", "base", "bridges"],
    note: "time-reading views keep the crystal; relief is a check-only overlay",
  };

  // Real product page, default startup state (whole watch, time 10:10:32).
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

  const pageCheck = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    offline: true,
  });
  watchErrors(pageCheck);
  await pageCheck.setContent('<body style="margin:0;background:#000"></body>');
  await pageCheck.addScriptTag({ content: bundle.outputFiles[0].text });
  await pageCheck.waitForFunction(() => !!window.__dial, null, { timeout: 60000 });
  const info = await pageCheck.evaluate(() => {
    const s = window.__dial;
    return {
      groups: s.groups, indices: s.indices, minuteTicks: s.minuteTicks,
      renderer: s.renderer,
      stats: s.stats(),
      measure: s.measure(),
      sweep: s.sweep(),
      layers: s.layerStates(),
    };
  });
  report.renderer = info.renderer;
  report.info = info;

  // ---- invariants ----
  check(
    "hand groups identified",
    info.groups.hour && info.groups.minute && info.groups.small && info.groups.sub,
    JSON.stringify(info.groups),
  );
  const easeJs = (x, a, b) => {
    let t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  for (const row of info.layers) {
    const p = {
      hands: easeJs(row.t, 0.46, 0.65),
      dial: easeJs(row.t, 0.54, 0.71),
    };
    const cx = easeJs(row.t, 0.51, 0.6) * (1 - easeJs(row.t, 0.74, 0.84));
    const dxc = -38 * easeJs(row.t, 0.59, 0.634) * (1 - easeJs(row.t, 0.72, 0.83));
    check(
      `layering formulas t=${row.t}`,
      Math.abs(row.dialZ - 32 * p.dial) < 1e-3 &&
        Math.abs(row.handsZ - 48 * p.hands) < 1e-3 &&
        Math.abs(row.handsX - -27 * cx) < 1e-3 &&
        Math.abs(row.dialX - dxc) < 1e-3 &&
        row.textRelZ.every((z) => Math.abs(z - 2.87) < 1e-3) &&
        row.bridgesZ === 0,
      JSON.stringify(row),
    );
  }
  const M = info.measure;
  check("crystal underside ~4.95", Math.abs(M.glassBottom - 4.95) < 0.02, M.glassBottom);
  check("cap top below crystal", M.handsGlassClearance > 0.1, M.handsGlassClearance);
  check("hour/minute vertically separated", M.hourMinuteGap > 0.05, M.hourMinuteGap);
  check("hour clears sub cap", M.hourCapGap > 0.05, M.hourCapGap);
  check("minute tip clears markers", M.tipMarkerRadialGap > 0.1 && M.tipMarkerVerticalGap > 0.1, `${M.tipMarkerRadialGap}/${M.tipMarkerVerticalGap}`);
  check("small seconds clears sub-dial", M.smallSubGap > 0.1, M.smallSubGap);
  check("sub stays above bridges", M.subBridgeGap > 0.02, M.subBridgeGap);
  check(
    "sweep found the 6 o clock overlap window",
    info.sweep.hourCoversCapCount > 0 && info.sweep.denseOverlapCount > 0,
    JSON.stringify(info.sweep),
  );
  check("small-seconds gap over full turn", info.sweep.smallGapConst && info.sweep.minSmallSubGap > 0.1, JSON.stringify(info.sweep));

  if (stage === "before") {
    check(
      "before: flat layered hands (no ridge geometry)",
      M.ridgeHands.every((x) => x === false),
      JSON.stringify(M.ridgeHands),
    );
  } else {
    check("60 minute ticks and twin noon marker", info.minuteTicks === 60 &&
      info.indices.length === 12 && info.indices.filter(i=>i.noon).length === 1 &&
      info.indices.every(i=>i.facets === (i.noon ? 2 : 1)), JSON.stringify(info.indices));
    check(
      "after: ridge geometry on hour and minute hands",
      M.ridgeHands.every((x) => x === true),
      JSON.stringify(M.ridgeHands),
    );
    const beforeReport = JSON.parse(
      readFileSync("dist/task-018/before/report.json", "utf8"),
    );
    const B = beforeReport.info.measure;
    check(
      "no new interference vs baseline",
      // 0.01 mm tolerance absorbs vertex-sampling differences between
      // RoundedBox and Extrude outlines; anything larger is a real change
      M.handsGlassClearance >= B.handsGlassClearance - 0.01 &&
        M.hourMinuteGap >= B.hourMinuteGap - 0.01 &&
        M.hourCapGap >= B.hourCapGap - 0.01 &&
        M.tipMarkerRadialGap >= B.tipMarkerRadialGap - 0.01 &&
        M.smallSubGap >= B.smallSubGap - 0.01,
      `glass ${B.handsGlassClearance}->${M.handsGlassClearance}, h/m ${B.hourMinuteGap}->${M.hourMinuteGap}, cap ${B.hourCapGap}->${M.hourCapGap}`,
    );
    check(
      "hand pivots unchanged (z 3.61 / 4.05)",
      info.groups.hour && info.groups.minute,
      JSON.stringify(info.groups),
    );
  }

  // ---- screenshots ----
  const timeShots = [
    ["1010", 10, 10],
    ["1200", 12, 0],
    ["1215", 12, 15],
    ["0630", 6, 30],
    ["0945", 9, 45],
  ];
  for (const [tag, h, m2] of timeShots)
    for (const cam of ["front", "oblique"]) {
      await pageCheck.evaluate(
        ([hh, mm, vv]) => {
          window.__dial.setTime(hh, mm, 32);
          window.__dial.render(vv);
        },
        [h, m2, cam],
      );
      await pageCheck.screenshot({
        path: `${outDir}/${cam}-${tag}.png`,
        clip: { x: 0, y: 0, width: 1280, height: 800 },
      });
    }
  for (const t of [0.46, 0.54, 0.65, 0.71]) {
    await pageCheck.evaluate((tt) => {
      window.__dial.setTime(10, 10, 32);
      window.__dial.setPose(tt);
      window.__dial.render("layers");
    }, t);
    await pageCheck.screenshot({
      path: `${outDir}/layers-${String(t * 1000).padStart(3, "0")}.png`,
      clip: { x: 0, y: 0, width: 1280, height: 800 },
    });
  }
  await pageCheck.evaluate(() => {
    window.__dial.setPose(0);
    window.__dial.setTime(10, 10, 32);
  });
  for (const v of ["capside", "dialmacro", "submacro", "wordmark", "relief"]) {
    await pageCheck.evaluate((vv) => window.__dial.render(vv), v);
    await pageCheck.screenshot({
      path: `${outDir}/${v}.png`,
      clip: { x: 0, y: 0, width: 1280, height: 800 },
    });
  }

  // ---- GLB readback ----
  const glbPath =
    stage === "before"
      ? "dist/task-018/before/ATOM-M01.glb"
      : "dist/ATOM-M01.glb";
  if (existsSync(glbPath)) {
    const glb = glbDial(glbPath);
    glb.bytes = statSync(glbPath).size;
    report.glb = glb;
    check("GLB: hands/dial/glass groups present", glb.found.hands && glb.found.dial && glb.found.glass, JSON.stringify(glb.found));
    check(
      "GLB: glass underside 4.95 mm",
      Math.abs(glb.glassBottomWorld - 0.00495) < 0.00005,
      glb.glassBottomWorld,
    );
    check("GLB: 12 hour markers", glb.dial.markers === 12, glb.dial.markers);
    if (stage === "after") {
      check(
        "GLB: ridge line on the hand axis (hour + minute)",
        glb.hands.hour.ridge &&
          glb.hands.hour.ridge.maxAbsX < 0.2 &&
          glb.hands.minute.ridge &&
          glb.hands.minute.ridge.maxAbsX < 0.2,
        JSON.stringify(glb.hands),
      );
      const beforeReport = JSON.parse(
        readFileSync("dist/task-018/before/report.json", "utf8"),
      );
      check(
        "GLB: baseline hands had no on-axis-only ridge",
        beforeReport.glb.hands.hour.ridge.maxAbsX > 0.2,
        JSON.stringify(beforeReport.glb.hands.hour.ridge),
      );
    }
  } else {
    check("GLB present for readback", false, glbPath);
  }

  if (bench) {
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
    console.error(`TASK-018 ${stage}: ${anomalies.length} anomaly(s)`);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}