// TASK-016 reproducible check + capture. Run from repo root.
//   node watch/sample-check.js --stage before [--views whole,front,oblique] [--bench] [--probe]
// Builds a fixed-camera movement inspection scene (same entry before/after),
// records geometry priors, captures whole (real page) / front / oblique PNGs,
// and asserts invariants. No product code is mutated by this script.
import { build } from "esbuild";
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync, readFileSync, statSync, rmSync, copyFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const stage = (process.argv.find((a) => a.startsWith("--stage=")) || "--stage=before").slice(8);
const views = (process.argv.find((a) => a.startsWith("--views=")) || "--views=whole,front,oblique")
  .slice(8)
  .split(",");
const bench = process.argv.includes("--bench");
const outDir = `dist/task-016/${stage}`;
const needsWholePage = views.includes("whole") || bench;
mkdirSync(outDir, { recursive: true });

// Baseline ("before") uses the pre-TASK-016 sources from git HEAD so the
// capture really shows the original movement. "After" uses the working tree.
let resolveDir = process.cwd();
const report = { stage, baseline: stage === "before" ? "git HEAD watch/*" : "working tree" };
if (stage === "before") {
  const srcDir = "dist/task-016/before-src";
  rmSync(srcDir, { recursive: true, force: true });
  mkdirSync(`${srcDir}/watch`, { recursive: true });
  mkdirSync(`${srcDir}/assets`, { recursive: true });
  const files = execFileSync("git", ["ls-tree", "--name-only", "HEAD:watch"], { encoding: "utf8" })
    .trim()
    .split(/\r?\n/)
    .filter(Boolean);
  for (const f of files) writeFileSync(`${srcDir}/watch/${f}`, execFileSync("git", ["show", `HEAD:watch/${f}`]));
  copyFileSync("assets/studio-small-03.hdr", `${srcDir}/assets/studio-small-03.hdr`);
  if (needsWholePage) {
    // Real before product page: build main.js from the HEAD sources so the
    // whole-page shot and bench measure the original movement, not the after
    // bundle. Product code/build.js are untouched.
    const wb = await build({
      entryPoints: [`${srcDir.replace(/\\/g, "/")}/watch/main.js`],
      bundle: true,
      loader: { ".hdr": "binary" },
      minify: true,
      write: false,
    });
    const readW = (f) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");
    writeFileSync(
      "dist/task-016/before/ATOM-M01-before.html",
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
// Orthographic 1280x800, DPR 1, spanning x = -15..+2 around y = -10 (mm).
const SCENE = `
import * as T from 'three'
import { studio } from './watch/studio.js'
import { calibre } from './watch/calibre.js'
import { batch } from './watch/parts.js'
import { train } from './watch/motion.js'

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
// TASK-016 inspection fill: the stock sun leaves the sample cluster (lower-left
// plate) in shadow, so this soft fill brings the refinements out of the dark
// for the before/after comparison frames. Product page and lighting are untouched.
const fill = new T.DirectionalLight(0xfff2df, 1.05)
fill.position.set(22, 16, 38)
scene.add(fill)
scene.add(new T.HemisphereLight(0xffffff, 0x5a6578, 0.5))
const root = new T.Group()
scene.add(root)
const cal = calibre(root)
// Inspection view: movement only. Hidden items (recorded): dial, hands.
cal.dial.visible = cal.hands.visible = false
const sync = batch(root)
cal.tick(0)
sync(true)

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

const target = new T.Vector3(-7, -10, 0)
const makeCam = (view) => {
  const cam = new T.OrthographicCamera(-15, 2, -4.6875, -15.3125, -60, 120)
  if (view === 'front') {
    cam.position.set(-7, -10, 60)
  } else {
    cam.position.copy(target).addScaledVector(new T.Vector3(0.45, 0.36, 0.816).normalize(), 60)
  }
  cam.up.set(0, 1, 0)
  cam.lookAt(target)
  // Ortho bounds are in camera space; frame the world-space rectangle
  // x in [-15, 2], y in [-15.3125, -4.6875] on the z=0 plane by projecting
  // its corners through matrixWorldInverse (an off-center camera otherwise
  // pushes the whole movement outside the frustum).
  cam.updateMatrixWorld()
  const corners = [
    [-15, -15.3125],
    [2, -15.3125],
    [-15, -4.6875],
    [2, -4.6875],
  ].map(([x, y]) => new T.Vector3(x, y, 0).applyMatrix4(cam.matrixWorldInverse))
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity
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
  return cam
}
let cam = makeCam('front')
function render(view) {
  cam = makeCam(view)
  r.shadowMap.needsUpdate = true
  r.render(scene, cam)
  r.render(scene, cam)
}
window.__sample = {
  render,
  stats,
  train: train.map((t) => ({ x: t.x, y: t.y, teeth: t.teeth, leaves: t.leaves || 0, r: +t.r.toFixed(3) })),
  screws: cal.screws.map(([s, a]) => ({ x: +s.position.x.toFixed(3), y: +s.position.y.toFixed(3), z: +s.position.z.toFixed(3), angle: +a.toFixed(4) })),
  rotors: cal.rotors.map((g) => ({ x: +g.position.x.toFixed(3), y: +g.position.y.toFixed(3), z: +g.position.z.toFixed(3) })),
  groups: { base: !!cal.base, bridges: !!cal.bridges, dial: !!cal.dial, hands: !!cal.hands, rotors: cal.rotors.length, screws: cal.screws.length },
  hidden: ['dial', 'hands'],
  probe: () => {
    const found = [];
    root.traverse((o) => {
      if (o.userData && o.userData.sample)
        found.push({
          sample: o.userData.sample,
          x: +o.position.x.toFixed(2),
          y: +o.position.y.toFixed(2),
          z: +o.position.z.toFixed(2),
        });
    });
    const s4 = cal.screws[3][0];
    const screwExtrude = s4.children.some(
      (c) => c.geometry && c.geometry.type === "ExtrudeGeometry",
    );
    return { found, screwExtrude };
  },
};
`;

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
const wholeHtml = stage === "before" ? "dist/task-016/before/ATOM-M01-before.html" : "dist/ATOM-M01.html";
function htmlBytes() {
  try {
    return statSync(wholeHtml).size;
  } catch {
    return null;
  }
}
report.htmlBytes = htmlBytes();
report.hidden = ["dial", "hands"];
report.wholePage = wholeHtml;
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

  if (views.includes("whole")) {
    // Real product page, frozen clock, default hero view.
    await pageReal.addInitScript(() => {
      let now = 0;
      performance.now = () => now;
    });
    await pageReal.goto(pathToFileURL(wholeHtml).href);
    await pageReal.waitForSelector("#view[data-t='0']", { timeout: 120000 });
    await pageReal.waitForFunction(
      () => document.querySelector("#loading")?.hidden === true,
      null,
      { timeout: 60000 },
    );
    await pageReal.screenshot({ path: `${outDir}/whole.png` });
  }

  if (views.includes("front") || views.includes("oblique")) {
    const pageCheck = await browser.newPage({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
      offline: true,
    });
    watchErrors(pageCheck);
    await pageCheck.setContent('<body style="margin:0;background:#000"></body>');
    await pageCheck.addScriptTag({ content: bundle.outputFiles[0].text });
    await pageCheck.waitForFunction(() => !!window.__sample, null, { timeout: 60000 });
    const info = await pageCheck.evaluate(() => {
      const s = window.__sample;
      return { ...s, stats: s.stats(), probe: s.probe() };
    });
    report.info = {
      train: info.train,
      screws: info.screws,
      rotors: info.rotors,
      groups: info.groups,
      stats: info.stats,
      probe: info.probe,
    };
    // Invariants (both stages).
    assert.equal(info.groups.rotors, 5);
    assert.equal(info.groups.screws, 5);
    assert.deepEqual(
      info.train.map((t) => t.teeth),
      [80, 72, 80, 90, 15],
    );
    assert.ok(
      info.screws.some((s) => Math.abs(s.x + 10.9) < 1e-3 && Math.abs(s.y + 10.9) < 1e-3 && Math.abs(s.z - 1.99) < 1e-3),
    );
    assert.ok(
      info.rotors.some((g) => Math.abs(g.x + 5.9) < 1e-3 && Math.abs(g.y + 10.7) < 1e-3),
    );
    const samples = info.probe.found.map((f) => f.sample).sort();
    if (stage === "after") {
      assert.deepEqual(samples, ["bridge", "gilt", "jewel", "perlage", "slot"]);
      assert.equal(info.probe.screwExtrude, true, "slot cap must be real geometry");
    } else {
      assert.deepEqual(samples, [], "baseline must have no sample markers");
      assert.equal(info.probe.screwExtrude, false, "baseline screw has no extruded slot");
    }
    if (views.includes("front")) {
      await pageCheck.evaluate(() => window.__sample.render("front"));
      await pageCheck.screenshot({ path: `${outDir}/front.png`, clip: { x: 0, y: 0, width: 1280, height: 800 } });
    }
    if (views.includes("oblique")) {
      await pageCheck.evaluate(() => window.__sample.render("oblique"));
      await pageCheck.screenshot({ path: `${outDir}/oblique.png`, clip: { x: 0, y: 0, width: 1280, height: 800 } });
    }
  }

  if (bench) {
    // Frame intervals on the real product page (live running).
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
      const origRAF = requestAnimationFrame.bind(window);
      let last = performance.now();
      const probe = (t) => {
        window.__perf.push({ t, dt: t - last });
        last = t;
        if (window.__perf.length < 400) origRAF(probe);
      };
      origRAF(probe);
    });
    await pageBench.goto(pathToFileURL(wholeHtml).href);
    await pageBench.waitForSelector("#view[data-t='0']", { timeout: 120000 });
    await pageBench.waitForTimeout(2000);
    const frames = await pageBench.evaluate(() => {
      const dts = window.__perf.slice(2).map((x) => x.dt);
      const sorted = [...dts].sort((a, b) => a - b);
      const pct = (q) => sorted[Math.floor((q / 100) * (sorted.length - 1))];
      return { n: dts.length, p50: +pct(50).toFixed(3), p95: +pct(95).toFixed(3), max: +sorted[sorted.length - 1].toFixed(3) };
    });
    report.bench = frames;
  }
  report.errors = errors;
  assert.deepEqual(errors, []);
  writeFileSync(`${outDir}/report.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
