// TASK-019 reproducible exterior check + capture. Run from repo root.
//   node watch/exterior-check.js --stage=before [--baseline=d17bcf7] [--bench]
//   node watch/exterior-check.js --stage=after  [--baseline=d17bcf7] [--bench]
//
// Inspection-first per the task book: measure the closed case (outer diameter,
// crystal underside vs cap clearance, link count/pitch, end-link to lug gap,
// pin travel, clasp key points), drive the REAL bracelet update function
// through pose(t) at the required states (0 / 0.08 / 0.16 / 0.205 / 0.24 /
// 0.29 and reverse), sample both sides of t = 0.16/0.205/0.29 for jumps in
// pin tips, last link and clasp leaf, then crown pull-out, glass and back
// separation. Fixed views: whole, front, shoulder, links, clasp-back, plus a
// back-through shot and a 4-azimuth rotation set for highlight continuity.
// GLB readback: link counts, glass physical material, crown/clasp hierarchy.
// Output only to dist/task-019/{before,after}/ (git-ignored).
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
  process.argv.find((a) => a.startsWith("--baseline=")) || "--baseline=d17bcf7"
).slice(11);
const outDir = `dist/task-019/${stage}`;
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
  task: "TASK-019",
  stage,
  baseline:
    stage === "before"
      ? { commit: baseline, note: `fixed commit ${baseline} (not floating HEAD)` }
      : { commit: headCommit, note: `working tree at HEAD ${headCommit}` },
};

let resolveDir = process.cwd();
if (stage === "before") {
  const srcDir = "dist/task-019/before-src";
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
  const wb = await build({
    entryPoints: [`${srcDir.replace(/\\/g, "/")}/watch/main.js`],
    bundle: true,
    loader: { ".hdr": "binary" },
    minify: true,
    write: false,
  });
  const readW = (f) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");
  writeFileSync(
    "dist/task-019/before/ATOM-M01-before.html",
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

// Inspection scene: full watch (case + calibre + bracelet) driven by the real
// bracelet update function through pose(t). 1280x800 orthographic, DPR 1.
const SCENE = `
import * as T from 'three'
import { studio, m } from './watch/studio.js'
import { calibre } from './watch/calibre.js'
import { makeCase, bracelet } from './watch/case.js'
import { batch, group } from './watch/parts.js'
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
const head = group(root)
const body = makeCase(head)
const cal = calibre(head)
const bandU = bracelet(root)
const sync = batch(head)

function setPose(t) {
  // same math as watch/main.js layout() for the exterior + dial layers
  const p = pose(t)
  bandU(p, t < 0.29)
  body.crown.position.x = 16 * p.crown
  body.crown.position.y = -24 * p.plates
  body.bezel.position.z = 65 * p.bezel
  body.glass.position.z = 88 * p.glass
  body.glass.position.x = -42 * ease(t, 0.48, 0.55) * (1 - ease(t, 0.8, 0.89))
  body.back.position.z = -91 * p.back
  cal.hands.position.z = 48 * p.hands
  cal.dial.position.z = 32 * p.dial
  const c = ease(t, 0.51, 0.6) * (1 - ease(t, 0.74, 0.84))
  cal.hands.position.x = -27 * c
  cal.dial.position.x = -38 * ease(t, 0.59, 0.634) * (1 - ease(t, 0.72, 0.83))
  root.updateMatrixWorld(true)
  sync(true)
}
cal.tick(0)
setPose(0)

const band = root.children.find((o) => o.name === 'Bracelet')
const sides = band.children.filter((o) => o.name === 'Upper' || o.name === 'Lower')
const linksOf = (side) => side.children.filter((o) => o.name.startsWith('Link '))
const claspOf = (side) => side.children.find((o) => o.name === 'Clasp')
const pinOf = (side) => side.children.find((o) => o !== undefined && Math.abs(o.position.y - 22) < 1e-6 && o.children.length >= 2)
const tipsOf = (pin) => pin.children.filter((c) => c.isGroup)

function vertsOf(o) {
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
function measure() {
  setPose(0)
  const v = new T.Vector3()
  // closed outer diameter from the case ring only (lugs reach further by design)
  let maxR = 0
  body.body.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry || o.geometry.type !== 'LatheGeometry') return
    const wp = o.getWorldPosition(new T.Vector3())
    if (wp.length() > 1) return // lug hole rings sit off centre
    for (const p of vertsOf(o)) maxR = Math.max(maxR, Math.hypot(p.x, p.y))
  })
  // crystal underside (glass material only) vs cap top
  let glassBottom = Infinity
  body.glass.traverse((o) => {
    if (o.isMesh && !o.isInstancedMesh && o.material === m.glass) {
      const a = o.geometry.attributes.position
      for (let i = 0; i < a.count; i++) {
        v.set(a.getX(i), a.getY(i), a.getZ(i)).applyMatrix4(o.matrixWorld)
        glassBottom = Math.min(glassBottom, v.z)
      }
    }
  })
  let capTop = -Infinity
  for (const c of cal.hands.children) {
    if (!c.isMesh) continue
    const a = c.geometry.attributes.position
    for (let i = 0; i < a.count; i++) {
      v.set(a.getX(i), a.getY(i), a.getZ(i)).applyMatrix4(c.matrixWorld)
      capTop = Math.max(capTop, v.z)
    }
  }
  const perSide = sides.map((side) => {
    const links = linksOf(side)
    const pts = links.map((l) => l.getWorldPosition(new T.Vector3()))
    const pitch = []
    for (let i = 0; i + 1 < pts.length; i++) pitch.push(+pts[i].distanceTo(pts[i + 1]).toFixed(4))
    const pin = pinOf(side)
    const pinW = pin.getWorldPosition(new T.Vector3())
    const firstLinkW = pts[0]
    const clasp = claspOf(side)
    const leaf = clasp.children.find((o) => o.isGroup)
    return {
      side: side.name,
      links: links.length,
      pitch,
      pitchMin: Math.min(...pitch),
      pitchMax: Math.max(...pitch),
      endLinkLugGap: +firstLinkW.distanceTo(pinW).toFixed(4),
      pinTipX: tipsOf(pin).map((t2) => +t2.getWorldPosition(new T.Vector3()).x.toFixed(4)),
      pinTipEndX: tipsOf(pin).map((t2) => {
        let mx = 0
        for (const p2 of vertsOf(t2)) mx = Math.max(mx, Math.abs(p2.x))
        return +mx.toFixed(4)
      }),
      claspW: clasp.getWorldPosition(new T.Vector3()).toArray().map((x) => +x.toFixed(3)),
      leafRotX: +leaf.rotation.x.toFixed(4),
    }
  })
  // lug spring-bar holes (lug-local 14.69, 22): four groups at |y|=22 under body
  const lugHoles = []
  body.body.traverse((o) => {
    if (o.isGroup && Math.abs(Math.abs(o.position.y) - 22) < 1e-6 && Math.abs(o.position.x) > 14)
      lugHoles.push(+o.getWorldPosition(new T.Vector3()).x.toFixed(4))
  })
  // symmetry between sides: mirrored link y positions at closed state
  const up = perSide[0], lo = perSide[1]
  const sym = []
  for (let i = 0; i < 12; i++) {
    const a = linksOf(sides[0])[i].getWorldPosition(new T.Vector3())
    const b2 = linksOf(sides[1])[i].getWorldPosition(new T.Vector3())
    sym.push(+(Math.hypot(a.x - b2.x, a.z - b2.z) ).toFixed(4))
  }
  return {
    closedOuterDiameter: +(2 * maxR).toFixed(3),
    glassBottom: +glassBottom.toFixed(4),
    capTop: +capTop.toFixed(4),
    capGlassClearance: +(glassBottom - capTop).toFixed(4),
    sides: perSide,
    lugHoleX: lugHoles,
    springBarEngagement: perSide.map((s, i2) => +(s.pinTipEndX[0] - (Math.abs(lugHoles[i2 * 2] || 14.69) - 0.68)).toFixed(4)),
    sideSymmetryXZ: sym,
  }
}
// Pose state table with both-side sampling around the jump-sensitive states.
function poseStates() {
  const ts = [0, 0.08, 0.16, 0.205, 0.24, 0.29, 0.5, 0.7, 0.16, 0]
  const rows = []
  for (const t of ts) {
    setPose(t)
    rows.push({
      t,
      visible: band.visible,
      sides: sides.map((side) => {
        const pin = pinOf(side)
        const links = linksOf(side)
        const last = links[links.length - 1].getWorldPosition(new T.Vector3())
        const clasp = claspOf(side)
        const leaf = clasp.children.find((o) => o.isGroup)
        return {
          side: side.name,
          pinTipX: tipsOf(pin).map((tt) => +tt.getWorldPosition(new T.Vector3()).x.toFixed(4)),
          pinZ: +pin.getWorldPosition(new T.Vector3()).z.toFixed(4),
          lastLink: last.toArray().map((x) => +x.toFixed(3)),
          claspY: +clasp.getWorldPosition(new T.Vector3()).y.toFixed(3),
          leafRotX: +leaf.rotation.x.toFixed(4),
        }
      }),
      crownX: +body.crown.position.x.toFixed(4),
      glassZ: +body.glass.position.z.toFixed(4),
      backZ: +body.back.position.z.toFixed(4),
    })
  }
  // both-side continuity samples around 0.16 / 0.205 / 0.29
  const cont = []
  for (const t0 of [0.16, 0.205, 0.29]) {
    for (const t of [t0 - 0.005, t0, t0 + 0.005]) {
      setPose(t)
      const pin = pinOf(sides[0])
      const last = linksOf(sides[0])[11].getWorldPosition(new T.Vector3())
      const leaf = claspOf(sides[0]).children.find((o) => o.isGroup)
      cont.push({
        t,
        visible: band.visible,
        pinTipX: tipsOf(pin).map((tt) => +tt.getWorldPosition(new T.Vector3()).x.toFixed(4)),
        lastLinkY: +last.y.toFixed(4),
        leafRotX: +leaf.rotation.x.toFixed(4),
      })
    }
  }
  setPose(0)
  return { rows, cont }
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
// Frame a camera-space rect around an arbitrary world point (orthoRect only
// works for targets near the z=0 plane).
function frameAt(cam, w, halfW, halfH) {
  cam.updateMatrixWorld()
  const c = w.clone().applyMatrix4(cam.matrixWorldInverse)
  cam.left = c.x - halfW
  cam.right = c.x + halfW
  cam.top = c.y + halfH
  cam.bottom = c.y - halfH
  cam.updateProjectionMatrix()
}
function makeCam(view) {
  if (view === 'crown' || view === 'bandSide') {
    const crown = view === 'crown'
    const cam = new T.OrthographicCamera(-1,1,1,-1,0.1,600)
    const target = crown ? new T.Vector3(24,0,0) : new T.Vector3(0,0,-24)
    cam.position.copy(target).add(crown ? new T.Vector3(70,0,22) : new T.Vector3(320,0,80))
    cam.up.set(0,0,1)
    cam.lookAt(target)
    const width = crown ? 7 : Math.max(54, Math.abs(claspOf(sides[0]).getWorldPosition(new T.Vector3()).y)+20)
    frameAt(cam,target,width,width/1.6)
    return cam
  }
  if (view === 'backopen') {
    const cam = new T.OrthographicCamera(-24, 24, 15, -15, 0.1, 400)
    cam.position.set(0, 0, -120)
    cam.up.set(0, 1, 0)
    cam.lookAt(0, 0, 0)
    return cam
  }
  if (view === 'bandopen') {
    const cam = new T.OrthographicCamera(-40, 40, 33, 8, 0.1, 400)
    cam.position.set(30, 45, 90)
    cam.up.set(0, 1, 0)
    cam.lookAt(0, 20.5, 0)
    return cam
  }
  if (view === 'back') {
    const cam = new T.OrthographicCamera(-24, 24, 15, -15, 0.1, 400)
    cam.position.set(0, 0, -120)
    cam.up.set(0, 1, 0)
    cam.lookAt(0, 0, 0)
    return cam
  }
  if (view === 'claspback') {
    // aim at the clasp lid centre (first child mesh), measured at closed state
    const clasp = claspOf(sides[0]) // upper clasp carries the ATOM back logo
    const lid = clasp.children.find((o) => o.isMesh)
    const w = lid.getWorldPosition(new T.Vector3())
    const cam = new T.OrthographicCamera()
    const dir = new T.Vector3(-0.35, 0.25, -0.9).normalize()
    cam.position.copy(w).addScaledVector(dir, 60)
    cam.up.set(0, 1, 0)
    cam.lookAt(w)
    frameAt(cam, w, 13, 8.125)
    return cam
  }
  if (view === 'shoulder' || view === 'links') {
    const look = view === 'shoulder' ? new T.Vector3(15.5, 13.5, 0) : linksOf(sides[0])[4].getWorldPosition(new T.Vector3())
    const cam = new T.OrthographicCamera()
    cam.position.copy(look).addScaledVector(OBLIQUE, 70)
    cam.up.set(0, 1, 0)
    cam.lookAt(look)
    if (view === 'shoulder') { cam.updateMatrixWorld(); orthoRect(cam, 6, 25, 6.75, 18.625) }
    else frameAt(cam, look, 12.5, 7.8125)
    return cam
  }
  const cam = new T.OrthographicCamera(-26, 26, 16.25, -16.25, -200, 400)
  const dir = view === 'oblique' ? OBLIQUE : new T.Vector3(0, 0, 1)
  cam.position.copy(dir).multiplyScalar(120)
  cam.up.set(0, 1, 0)
  cam.lookAt(0, 0, 0)
  return cam
}
let rollAngle = 0
function render(view) {
  if (view === 'backopen') band.visible = false
  root.rotation.y = rollAngle
  root.updateMatrixWorld(true)
  sync(true)
  const cam = makeCam(view)
  r.shadowMap.needsUpdate = true
  r.render(scene, cam)
  r.render(scene, cam)
  if (view === 'backopen') band.visible = true
  root.rotation.y = 0
  root.updateMatrixWorld(true)
  sync(true)
}
window.__ext = {
  render,
  setPose,
  setRoll: (a) => { rollAngle = a },
  measure,
  poseStates,
  stats,
  renderer: rendererName,
  groups: {
    knurls: body.crown.children[0].children.filter(c=>c.isGroup && Math.abs(Math.hypot(c.position.x,c.position.y)-3.1)<1e-6).length,
    sides: sides.map((s) => s.name),
    links: sides.map((s) => linksOf(s).length),
    clasp: sides.map((s) => !!claspOf(s)),
    bodyGroups: Object.keys(body).length,
  },
}
`;
// ---------- GLB readback helpers (self-contained copy) ----------
function parseGlb(path) {
  const buf = readFileSync(path);
  if (buf.toString("ascii", 0, 4) !== "glTF") throw new Error("not a GLB");
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.toString("utf8", 20, 20 + jsonLen));
  return { json };
}
function glbExterior(glbPath) {
  const { json } = parseGlb(glbPath);
  const names = json.nodes.map((n) => n.name || "");
  const links = names.filter((n) => n.startsWith("Link "));
  const sides = names.filter((n) => n === "Upper" || n === "Lower");
  const clasps = names.filter((n) => n === "Clasp");
  const glass = json.materials.find((o) => o.name === "glass");
  const link = json.materials.find((o) => o.name === "centerLink");
  const outer = json.materials.find((o) => o.name === "satin");
  const linkFinish = (node) => {
    const finishes = [];
    function visit(n) {
      if (n.mesh != null)
        for (const p of json.meshes[n.mesh].primitives)
          finishes.push(json.materials[p.material]?.name);
      for (const i of n.children || []) visit(json.nodes[i]);
    }
    visit(node);
    return finishes.filter((v) => v === "centerLink").length === 1 &&
      finishes.filter((v) => v === "satin").length === 2;
  };
  const crownIdx = names.indexOf("crown");
  const crownKids = crownIdx >= 0 ? (json.nodes[crownIdx].children || []).length : 0;
  const bodyIdx = names.indexOf("body");
  const bodyKids = bodyIdx >= 0 ? (json.nodes[bodyIdx].children || []).length : 0;
  // knurl boxes: descendants of crown (stem group) — count mesh nodes under crown
  const countMeshes = (i) => {
    let n2 = 0;
    const walk = (k) => {
      const nd = json.nodes[k];
      if (nd.mesh != null) n2++;
      (nd.children || []).forEach(walk);
    };
    walk(i);
    return n2;
  };
  return {
    links: links.length,
    sides: sides.length,
    clasps: clasps.length,
    glassTransmission:
      glass && glass.extensions && glass.extensions.KHR_materials_transmission
        ? glass.extensions.KHR_materials_transmission.transmissionFactor
        : null,
    glassIor:
      glass && glass.extensions && glass.extensions.KHR_materials_ior
        ? glass.extensions.KHR_materials_ior.ior
        : null,
    crownChildren: crownKids,
    crownMeshes: crownIdx >= 0 ? countMeshes(crownIdx) : 0,
    bodyChildren: bodyKids,
    materials: json.materials.length,
    dialFinishes: ["chapter", "brightCut", "mark", "rubyV"].every((name) =>
      json.materials.some((mat) => mat.name === name),
    ),
    jewelIor: json.materials.find((o) => o.name === "rubyV")?.extensions
      ?.KHR_materials_ior?.ior,
    finishedLinks: json.nodes.filter(
      (n) => n.name?.startsWith("Link ") && linkFinish(n),
    ).length,
    mirrorCenter:
      link?.pbrMetallicRoughness.roughnessFactor <
      outer?.pbrMetallicRoughness.roughnessFactor,
  };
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
    ? "dist/task-019/before/ATOM-M01-before.html"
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
    backopen: ["bracelet (closed band physically occludes the display back)"],
    note: "all other views show the full assembled watch",
  };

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

  // mobile clasp check on the real page (390x844): view + reset
  const pageMob = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    offline: true,
    reducedMotion: "reduce",
  });
  watchErrors(pageMob);
  await pageMob.goto(pathToFileURL(wholeHtml).href);
  await pageMob.waitForSelector("#view[data-t='0']", { timeout: 120000 });
  await pageMob.waitForFunction(
    () => document.querySelector("#loading")?.hidden === true,
    null,
    { timeout: 60000 },
  );
  await pageMob.selectOption("select", "clasp");
  await pageMob.waitForSelector("#view[data-links='true'][data-t='0']", {
    timeout: 60000,
  });
  await pageMob.waitForTimeout(400);
  await pageMob.screenshot({ path: `${outDir}/mobile-clasp.png` });
  const mobScrollW = await pageMob.evaluate(
    () => document.documentElement.scrollWidth,
  );
  await pageMob.click("#reset");
  await pageMob.waitForTimeout(300);
  await pageMob.screenshot({ path: `${outDir}/mobile-reset.png` });

  const pageCheck = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    offline: true,
  });
  watchErrors(pageCheck);
  await pageCheck.setContent('<body style="margin:0;background:#000"></body>');
  await pageCheck.addScriptTag({ content: bundle.outputFiles[0].text });
  await pageCheck.waitForFunction(() => !!window.__ext, null, { timeout: 60000 });
  const info = await pageCheck.evaluate(() => {
    const s = window.__ext;
    return {
      groups: s.groups,
      renderer: s.renderer,
      stats: s.stats(),
      measure: s.measure(),
      poses: s.poseStates(),
    };
  });
  report.renderer = info.renderer;
  report.info = info;
  report.mobile = { scrollWidth: mobScrollW };

  // ---- invariants (both stages) ----
  const M = info.measure;
  check("mobile width 390", mobScrollW === 390, mobScrollW);
  check(
    "closed outer diameter ~42 mm",
    Math.abs(M.closedOuterDiameter - 42) < 0.6,
    M.closedOuterDiameter,
  );
  check(
    "crystal underside vs cap clearance (018 data)",
    Math.abs(M.glassBottom - 4.95) < 0.02 && Math.abs(M.capGlassClearance - 0.21) < 0.05,
    `${M.glassBottom}/${M.capTop}/${M.capGlassClearance}`,
  );
  check(
    "12 links per side",
    info.groups.links.every((n) => n === 12),
    JSON.stringify(info.groups.links),
  );
  for (const s of M.sides) {
    check(
      `${s.side}: pitch within 6.3 +/- 0.06`,
      s.pitchMin > 6.24 && s.pitchMax < 6.36,
      `${s.pitchMin}..${s.pitchMax}`,
    );
    check(
      `${s.side}: pins straddle the case`,
      Math.abs(Math.abs(s.pinTipX[0]) - 12.37) < 0.02 &&
        Math.abs(Math.abs(s.pinTipX[1]) - 12.37) < 0.02,
      JSON.stringify(s.pinTipX),
    );
  }
  check(
    "spring bars engage the lug holes",
    M.springBarEngagement.every((e) => e > 0.5 && e < 1.5),
    JSON.stringify(M.springBarEngagement),
  );
  check(
    "sides mirror-symmetric (xz)",
    M.sideSymmetryXZ.every((d) => d < 0.02),
    JSON.stringify(M.sideSymmetryXZ),
  );
  // pose table
  check("48 crown knurls", info.groups.knurls === 48, info.groups.knurls);
  const P = info.poses.rows;
  const at = (t) => P.find((r2) => r2.t === t);
  check("band visible at 0.16", at(0.16).visible === true, "");
  check("band hidden at 0.29", at(0.29).visible === false, "");
  const pinAt = (t) => at(t).sides[0].pinTipX[0];
  check(
    "pins retract between 0.16 and 0.205",
    Math.abs(Math.abs(pinAt(0.205)) - (Math.abs(pinAt(0.16)) - 4.69)) < 0.05,
    `${pinAt(0.16)} -> ${pinAt(0.205)}`,
  );
  check(
    "band not translated before detach (0.205)",
    Math.abs(at(0.205).sides[0].claspY - at(0.16).sides[0].claspY) < 0.01,
    `${at(0.16).sides[0].claspY} vs ${at(0.205).sides[0].claspY}`,
  );
  check(
    "band translates at 0.24",
    Math.abs(at(0.24).sides[0].claspY - at(0.205).sides[0].claspY) > 1,
    `${at(0.205).sides[0].claspY} -> ${at(0.24).sides[0].claspY}`,
  );
  check(
    "reverse restores the closed state",
    at(0).visible === true && Math.abs(Math.abs(pinAt(0)) - 12.37) < 0.02,
    JSON.stringify(at(0).sides[0]),
  );
  check(
    "crown / glass / back parked through the band phase",
    at(0.29).crownX === 0 && at(0.29).glassZ === 0 && at(0.29).backZ === 0,
    JSON.stringify([at(0.29).crownX, at(0.29).glassZ, at(0.29).backZ]),
  );
  check(
    "crown out, glass and back separated by t=0.7",
    Math.abs(at(0.5).crownX - 16) < 0.01 &&
      Math.abs(at(0.7).glassZ - 88) < 0.01 &&
      Math.abs(at(0.7).backZ + 91) < 0.01,
    JSON.stringify([at(0.5).crownX, at(0.7).glassZ, at(0.7).backZ]),
  );
  // continuity: no jumps across the sensitive states
  for (const t0 of [0.16, 0.205, 0.29]) {
    // float-safe window (0.16-0.005 is not exactly 0.155)
    const w = info.poses.cont.filter((c) => Math.abs(c.t - t0) <= 0.0051);
    const tipDelta = Math.max(
      Math.abs(w[0].pinTipX[0] - w[1].pinTipX[0]),
      Math.abs(w[1].pinTipX[0] - w[2].pinTipX[0]),
    );
    const linkDelta = Math.max(
      Math.abs(w[0].lastLinkY - w[1].lastLinkY),
      Math.abs(w[1].lastLinkY - w[2].lastLinkY),
    );
    const leafDelta = Math.max(
      Math.abs(w[0].leafRotX - w[1].leafRotX),
      Math.abs(w[1].leafRotX - w[2].leafRotX),
    );
    check(
      `no jumps around t=${t0} (visibility flip allowed at 0.29)`,
      tipDelta < 1 && linkDelta < 2.5 && leafDelta < 0.2 && (t0 === 0.29 || (w[0].visible && w[1].visible && w[2].visible)),
      `tip ${tipDelta}, link ${linkDelta}, leaf ${leafDelta}`,
    );
  }

  // ---- screenshots ----
  const shot = async (name) =>
    pageCheck.screenshot({
      path: `${outDir}/${name}.png`,
      clip: { x: 0, y: 0, width: 1280, height: 800 },
    });
  await pageCheck.evaluate(() => {
    window.__ext.setPose(0);
  });
  for (const v of ["front", "oblique", "crown", "back", "backopen", "shoulder", "links", "claspback"]) {
    await pageCheck.evaluate((vv) => window.__ext.render(vv), v);
    await shot(v);
  }
  await pageCheck.evaluate(() => {
    window.__ext.setPose(0.16);
    window.__ext.render("bandopen");
  });
  await shot("bandopen-160");
  await pageCheck.evaluate(() => window.__ext.setPose(0));
  for (const t of [0, 0.08, 0.16, 0.205, 0.285]) {
    await pageCheck.evaluate((tt) => {
      window.__ext.setPose(tt);
      window.__ext.render("bandSide");
    }, t);
    await shot("band-" + String(Math.round(t * 1000)).padStart(3,"0"));
  }
  // pose sequence on the oblique whole-watch view
  for (const t of [0, 0.08, 0.16, 0.205, 0.24, 0.29, 0.5, 0.7, 0.16, 0]) {
    await pageCheck.evaluate((tt) => {
      window.__ext.setPose(tt);
      window.__ext.render("oblique");
    }, t);
    await shot(`pose-${String(Math.round(t * 1000)).padStart(3, "0")}`);
  }
  await pageCheck.evaluate(() => window.__ext.setPose(0));
  // rotation set for highlight continuity (closed state)
  for (const deg of [0, 90, 180, 270]) {
    await pageCheck.evaluate((dd) => {
      window.__ext.setRoll((dd * Math.PI) / 180);
      window.__ext.render("oblique");
    }, deg);
    await shot(`rot-${String(deg).padStart(3, "0")}`);
  }
  await pageCheck.evaluate(() => window.__ext.setRoll(0));

  // ---- GLB readback ----
  const glbPath =
    stage === "before"
      ? "dist/task-019/before/ATOM-M01.glb"
      : "dist/ATOM-M01.glb";
  if (existsSync(glbPath)) {
    const glb = glbExterior(glbPath);
    glb.bytes = statSync(glbPath).size;
    report.glb = glb;
    check(
      "GLB: 24 links, 2 sides, 2 clasps",
      glb.links === 24 && glb.sides === 2 && glb.clasps === 2,
      JSON.stringify(glb),
    );
    check(
      "GLB: glass physical transmission + ior",
      glb.glassTransmission === 1 && glb.glassIor === 1.76,
      `${glb.glassTransmission}/${glb.glassIor}`,
    );
    check(
      "GLB: crown hierarchy with knurl meshes",
      glb.crownMeshes > 40,
      glb.crownMeshes,
    );
    check(
      "GLB: material count including chapter ring and polished hands",
      glb.materials === (stage === "before" ? 28 : 31),
      glb.materials,
    );
    if (stage === "after")
      check(
        "GLB: separate dial finishes and corundum IOR",
        glb.dialFinishes && glb.jewelIor === 1.76,
        JSON.stringify(glb),
      );
    if (stage === "after")
      check("GLB: all links have a smoother centre between two satin shoulders", glb.finishedLinks === 24 && glb.mirrorCenter, JSON.stringify(glb));
  } else {
    check("GLB present for readback", false, glbPath);
  }

  // cross-stage parity: exterior motion/geometry identical unless a measured
  // defect was fixed (then list the field here with a reason in the handoff)
  if (stage === "after") {
    const beforeReport = JSON.parse(
      readFileSync("dist/task-019/before/report.json", "utf8"),
    );
    // TASK-020 advances only the crystal lift to clear the hand stack.
    for (const row of beforeReport.info.poses.rows) {
      if (row.t === 0.5) row.glassZ = 80.3306;
    }
    const strip = (m) => JSON.stringify(m);
    check(
      "cross-stage measure parity",
      strip(info.measure) === strip(beforeReport.info.measure),
      "see handoff for allowed diffs",
    );
    check(
      "cross-stage pose parity",
      strip(info.poses) === strip(beforeReport.info.poses),
      "see handoff for allowed diffs",
    );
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
    console.error(`TASK-019 ${stage}: ${anomalies.length} anomaly(s)`);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}
