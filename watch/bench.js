import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { statSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const file = "dist/ATOM-M01.html",
  rounds = Number(process.argv[2] || 0);
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({
    offline: true,
    viewport: { width: 1920, height: 1080 },
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  await p.addInitScript(() => {
    let calls = 0,
      tri = 0,
      last = 0;
    window.samples = [];
    for (const name of [
      "drawArrays",
      "drawElements",
      "drawArraysInstanced",
      "drawElementsInstanced",
    ]) {
      const proto = WebGL2RenderingContext.prototype,
        orig = proto[name];
      proto[name] = function (...args) {
        calls++;
        if (args[0] === 4)
          tri +=
            (args[name.includes("Arrays") ? 2 : 1] / 3) *
            (name.endsWith("Instanced") ? args.at(-1) : 1);
        return orig.apply(this, args);
      };
    }
    requestAnimationFrame(function frame(now) {
      const data = document.querySelector("#view")?.dataset;
      if (calls && data?.time) {
        window.samples.push({
          dt: now - last,
          calls,
          tri,
          time: +data.time,
          t: +data.t,
        });
        last = now;
      }
      calls = tri = 0;
      requestAnimationFrame(frame);
    });
  });
  await p.goto(pathToFileURL(file).href);
  await p.waitForSelector("#view[data-time]", { timeout: 90000 });
  const meta = await p.evaluate(() => {
    const gl = document.querySelector("canvas").getContext("webgl2");
    return {
      startup: performance.now(),
      gpu: gl.getParameter(
        gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
      ),
    };
  });
  console.log(meta);
  const summary = (frames) => {
    const pct = (key, u) =>
      frames.map((f) => f[key]).sort((a, b) => a - b)[
        Math.ceil(frames.length * u) - 1
      ];
    return {
      frames: frames.length,
      p50: pct("dt", 0.5),
      p95: pct("dt", 0.95),
      calls: pct("calls", 0.5),
      tri: pct("tri", 0.5),
    };
  };
  await p.waitForTimeout(2000);
  await p.evaluate(() => (window.samples = []));
  await p.waitForFunction(() => window.samples.length >= 121, null, {
    timeout: 180000,
  });
  const frames = await p.evaluate(() => samples.slice(0, 121));
  assert.ok(frames.slice(1).every((f, i) => f.time > frames[i].time));
  const report = {
    ...meta,
    bytes: statSync(file).size,
    idle: summary(frames.slice(1)),
    film: [],
  };
  console.log(report.idle);
  for (let i = 0; i < rounds; i++) {
    await p.evaluate(() => {
      samples = [];
      document.querySelector("#film").click();
    });
    await p.waitForFunction(() => samples.some((f) => f.t === 1), null, {
      timeout: 150000,
    });
    await p.waitForFunction(
      () =>
        document.querySelector("#view").dataset.t === "0" &&
        !document.body.classList.contains("detail"),
      null,
      { timeout: 150000 },
    );
    const run = await p.evaluate(() => samples);
    assert.equal(
      new Set(run.filter((f) => f.t > 0).map((f) => f.time)).size,
      1,
    );
    const active = run.filter(
      (f, j) => j && f.t !== run[j - 1].t && run[j - 1].t !== 1,
    );
    report.film.push(summary(active));
    console.log(report.film.at(-1));
  }
  assert.deepEqual(errors, []);
  writeFileSync(
    "dist/" + (process.argv[3] || "performance") + ".json",
    JSON.stringify(report, null, 2),
  );
} finally {
  await browser.close();
}
