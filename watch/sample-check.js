// TASK-016 reproducible check + capture. Run from repo root.
//   node watch/sample-check.js --stage before [--views whole,front,oblique,closeup,perlage] [--bench] [--baseline a228055]
//   node watch/sample-check.js --stage after  [--views whole,front,oblique,closeup,perlage] [--bench]
// Builds a fixed-camera movement inspection scene (same entry before/after),
// records geometry priors + a world-space attachment proof, captures whole
// (real page) / front / oblique / closeup / perlage PNGs, and asserts
// invariants. "Before" is locked to a fixed baseline commit (default a228055),
// never the floating HEAD, so re-runs cannot silently change the baseline.
// Screenshot model time is frozen via performance.now AND the
// requestAnimationFrame timestamp (main.js reads the RAF timestamp directly).
// Bench samples only active rendering frames after a warm-up and counts draw
// calls. No product code is mutated by this script.
import { build } from "esbuild";
import { chromium } from "playwright-core";
import {
  mkdirSync,
  writeFileSync,
  readFileSync,
  statSync,
  rmSync,
  copyFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const stage = (
  process.argv.find((a) => a.startsWith("--stage=")) || "--stage=before"
).slice(8);
const views = (
  process.argv.find((a) => a.startsWith("--views=")) ||
  "--views=whole,front,oblique,closeup,perlage"
)
  .slice(8)
  .split(",");
const bench = process.argv.includes("--bench");
const baseline = (
  process.argv.find((a) => a.startsWith("--baseline=")) || "--baseline=a228055"
).slice(11);
const outDir = `dist/task-016/${stage}`;
const needsWholePage = views.includes("whole") || bench;
mkdirSync(outDir, { recursive: true });

let resolveDir = process.cwd();
const headCommit = execFileSync("git", ["rev-parse", "--short", "HEAD"], {
  encoding: "utf8",
})
  .trim();
const report = {
  stage,
  baseline:
    stage === "before"
      ? { commit: baseline, note: `fixed commit ${baseline} (not floating HEAD)` }
      : { commit: headCommit, note: `working tree at HEAD ${headCommit} + R1 changes` },
  views,
};
if (stage === "before") {
  const srcDir = "dist/task-016/before-src";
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
// Orthographic 1280x800, DPR 1, spanning x = -15..+2 around y = -10 (mm) for
// the wide views; closeup frames the sample cluster, perlage a tight crop of
// the plate texture. Aspect ratio 16:10 matches the viewport (uniform scale).
const SCENE = `
import * as T from 'three'
import { studio } from './watch/studio.js'
import { calibre } from './watch/calibre.js'
import { batch } from './watch/parts.js'
import { train, pose, ease } from './watch/motion.js'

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
// Probe alternating spokes and openings outside the hub before batching.
const escapeWheel = cal.rotors[4]
escapeWheel.updateWorldMatrix(true, true)
const wheelHits = Array.from({ length: 10 }, (_, i) => {
  const angle = i * Math.PI / 5
  const origin = new T.Vector3(1.2 * Math.cos(angle), 1.2 * Math.sin(angle), 0.4)
  const ray = new T.Raycaster(escapeWheel.localToWorld(origin), new T.Vector3(0, 0, -1), 0, 0.6)
  return ray.intersectObject(escapeWheel, true).length > 0
})
const sync = batch(root)
cal.tick(0)
sync(true)

// Same exploded-layout math as watch/main.js layout(), applied on demand so the
// world-space attachment proof can step through the four states.
function applyPose(t) {
  const p = pose(t)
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

// ② Attachment proof: at assembled / plates-separated / fully-expanded /
// restored poses, the steel pivot must stay glued to the escape arbor
// (world z offset 1.545) and the chaton to the bridge (world z offset 1.99).
function worldProof() {
  const find = (sample) => {
    let out = null
    root.traverse((o) => {
      if (!out && o.userData && o.userData.sample === sample) out = o
    })
    return out
  }
  const pivot = find('pivot')
  const jewel = find('jewel')
  if (!pivot || !jewel) return { available: false }
  const v = new T.Vector3()
  const states = []
  for (const t of [0, 0.87, 1, 0]) {
    applyPose(t)
    root.updateMatrixWorld(true)
    pivot.getWorldPosition(v)
    const pivotZ = v.z
    cal.rotors[4].getWorldPosition(v)
    const axleZ = v.z
    jewel.getWorldPosition(v)
    const jewelZ = v.z
    cal.bridges.getWorldPosition(v)
    const bridgesZ = v.z
    states.push({
      t,
      pivotZ: +pivotZ.toFixed(4),
      axleZ: +axleZ.toFixed(4),
      jewelZ: +jewelZ.toFixed(4),
      bridgesZ: +bridgesZ.toFixed(4),
      pivotMinusAxle: +(pivotZ - axleZ).toFixed(4),
      jewelMinusBridges: +(jewelZ - bridgesZ).toFixed(4),
    })
  }
  applyPose(0)
  root.updateMatrixWorld(true)
  return {
    available: true,
    pivotParentIsArbor: pivot.parent === cal.rotors[4],
    expected: { pivotMinusAxle: 1.545, jewelMinusBridges: 1.99 },
    states,
  }
}

const target = new T.Vector3(-7, -10, 0)
const macroTarget = new T.Vector3(-7, -8.5, 0)
function orthoRect(cam, x0, x1, y0, y1) {
  // Frame a world-space rectangle on the z=0 plane by projecting its corners
  // through matrixWorldInverse (an off-center camera otherwise pushes the
  // whole movement outside the frustum).
  cam.updateMatrixWorld()
  const corners = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(
    ([x, y]) => new T.Vector3(x, y, 0).applyMatrix4(cam.matrixWorldInverse),
  )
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
}
const makeCam = (view) => {
  const cam = new T.OrthographicCamera(-15, 2, -4.6875, -15.3125, -60, 120)
  if (view === 'front') {
    cam.position.set(-7, -10, 60)
  } else if (view === 'closeup' || view === 'perlage') {
    cam.position.set(-7, -8.5, 60)
  } else {
    cam.position.copy(target).addScaledVector(new T.Vector3(0.45, 0.36, 0.816).normalize(), 60)
  }
  const look = view === 'closeup' || view === 'perlage' ? macroTarget : target
  cam.up.set(0, 1, 0)
  cam.lookAt(look)
  if (view === 'closeup') orthoRect(cam, -13.4, -0.6, -12.5, -4.5)
  else if (view === 'perlage') orthoRect(cam, -8.7, -5.3, -9.5625, -7.4375)
  else orthoRect(cam, -15, 2, -15.3125, -4.6875)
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
  wheelHits,
  world: worldProof,
  modelTime: 0,
  train: train.map((t) => ({ x: t.x, y: t.y, teeth: t.teeth, leaves: t.leaves || 0, r: +t.r.toFixed(3) })),
  screws: cal.screws.map(([s, a]) => ({ x: +s.position.x.toFixed(3), y: +s.position.y.toFixed(3), z: +s.position.z.toFixed(3), angle: +a.toFixed(4) })),
  rotors: cal.rotors.map((g) => ({ x: +g.position.x.toFixed(3), y: +g.position.y.toFixed(3), z: +g.position.z.toFixed(3) })),
  groups: { base: !!cal.base, bridges: !!cal.bridges, dial: !!cal.dial, hands: !!cal.hands, rotors: cal.rotors.length, screws: cal.screws.length },
  hidden: ['dial', 'hands'],
  probe: () => {
    const found = []
    root.traverse((o) => {
      if (o.userData && o.userData.sample)
        found.push({
          sample: o.userData.sample,
          x: +o.position.x.toFixed(2),
          y: +o.position.y.toFixed(2),
          z: +o.position.z.toFixed(2),
        })
    })
    const s4 = cal.screws[3][0]
    const screwExtrude = s4.children.some(
      (c) => c.geometry && c.geometry.type === "ExtrudeGeometry",
    )
    return { found, screwExtrude }
  },
}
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
const wholeHtml =
  stage === "before"
    ? "dist/task-016/before/ATOM-M01-before.html"
    : "dist/ATOM-M01.html";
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
    // Real product page, default hero view, frozen model time. main.js reads
    // the RAF timestamp directly, so both performance.now and the RAF ts are
    // frozen to lock time = 0 for before/after parity.
    await pageReal.addInitScript(() => {
      performance.now = () => 0;
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb) => raf((ts) => cb(0));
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

  if (views.some((v) => ["front", "oblique", "closeup", "perlage"].includes(v))) {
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
      return { ...s, stats: s.stats(), probe: s.probe(), world: s.world() };
    });
    report.info = {
      wheelHits: info.wheelHits,
      train: info.train,
      screws: info.screws,
      rotors: info.rotors,
      groups: info.groups,
      stats: info.stats,
      probe: info.probe,
      modelTime: info.modelTime,
    };
    report.worldProof = info.world.available ? info.world : null;
    // Invariants (both stages).
    assert.deepEqual(
      info.wheelHits,
      Array.from({ length: 10 }, (_, i) => i % 2 === 0),
      "escape wheel must retain five spokes and five open gaps",
    );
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
    const samples = info.probe.found
      .map((f) => f.sample)
      .filter((s) => s !== "pivot")
      .sort();
    if (stage === "after") {
      assert.deepEqual(samples, ["bridge", "gilt", "jewel", "perlage", "slot"]);
      assert.equal(info.probe.screwExtrude, true, "slot cap must be real geometry");
      assert.ok(
        info.probe.found.some((f) => f.sample === "pivot"),
        "pivot marker must exist",
      );
      assert.equal(info.world.available, true, "world proof markers must exist");
      assert.equal(info.world.pivotParentIsArbor, true, "pivot must be a child of rotors[4]");
      for (const st of info.world.states) {
        assert.ok(
          Math.abs(st.pivotMinusAxle - info.world.expected.pivotMinusAxle) < 1e-3,
          `pivot must follow the arbor at t=${st.t}`,
        );
        assert.ok(
          Math.abs(st.jewelMinusBridges - info.world.expected.jewelMinusBridges) < 1e-3,
          `jewel must follow the bridges at t=${st.t}`,
        );
      }
    } else {
      assert.deepEqual(samples, [], "baseline must have no sample markers");
      assert.equal(info.probe.screwExtrude, false, "baseline screw has no extruded slot");
    }
    for (const v of ["front", "oblique", "closeup", "perlage"]) {
      if (views.includes(v)) {
        await pageCheck.evaluate((vv) => window.__sample.render(vv), v);
        await pageCheck.screenshot({
          path: `${outDir}/${v}.png`,
          clip: { x: 0, y: 0, width: 1280, height: 800 },
        });
      }
    }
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
          cv &&
          cv.dataset.state === "still" &&
          cv.dataset.t === "0" &&
          done;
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
    await pageBench.waitForFunction(
      () => window.__perf.length >= 120,
      null,
      { timeout: 60000 },
    );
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
        drawCallsPerSecond: +(sum(draws) * 1000 / sum(dts)).toFixed(0),
        modelTimeMin: models[0],
        modelTimeMax: models[models.length - 1],
      };
    });
    report.bench = frames;
    report.bench.activeFramesOnly = true;
    report.bench.prewarmMs = 2000;
  }
  report.errors = errors;
  assert.deepEqual(errors, []);
  writeFileSync(`${outDir}/report.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
