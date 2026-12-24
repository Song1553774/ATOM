import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
// Isolated browser per run. Sample in the page without screenshots or polling
// across the debugging connection during the camera move. These intervals
// measure animation callbacks, not physical display presentation.
const base = pathToFileURL(process.argv[2] || "dist/ATOM.html").href;
for (const mode of process.argv.length > 3
  ? process.argv.slice(3)
  : ["intro", "cold", "quick", "warm"]) {
  const b = await chromium.launch({ channel: "msedge" });
  try {
    const p = await b.newPage({
      offline: true,
      viewport: { width: 1366, height: 768 },
      reducedMotion: "no-preference",
    });
    const errors = [];
    p.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text().slice(-600));
    });
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    p.setDefaultTimeout(60000);
    await p.addInitScript((mode) => {
      if (top !== window) return;
      const stats = (window.stats = {});
      const now = () => Math.round(performance.now());
      const times = (window.times = []);
      let prev = 0;
      function loop() {
        const t = now(),
          v = document.querySelector("#viewer");
        const child = v?.querySelector("iframe"),
          doc = child?.contentDocument;
        if (v && document.querySelector("#begin")?.onclick) {
          stats.interactive ??= t;
          // Click on the very first available animation callback, including
          // while the offline video payload is still being parsed.
          if (mode === "cold" && stats.click === undefined) {
            stats.mountedBeforeClick = !!child;
            stats.click = now();
            document.querySelector("#begin").click();
          }
        }
        if (mode === "quick" && stats.interactive && !stats.selected) {
          document.querySelector("#v12Link").click();
          stats.selected = now();
          // Include input delay if model construction holds the main thread.
          stats.intent = stats.selected + 650;
          setTimeout(() => {
            stats.click = now();
            document.querySelector("#begin").click();
          }, 650);
        }
        if (document.querySelector("#intro video")?.currentTime > 0)
          stats.playing ??= t;
        if (child) stats.mount ??= t;
        if (
          doc?.querySelector("#error[hidden]") &&
          child.dataset.loaded !== undefined
        )
          stats.warmed ??= t;
        if (v?.classList.contains("crossing")) {
          stats.visible ??= t;
          stats.startQuality ??=
            doc.querySelector("#stage canvas")?.dataset.quality;
          times.push({
            t,
            gap: prev ? t - prev : 0,
            section: Math.round(
              100 * Number(doc.querySelector("#stage")?.dataset.section),
            ),
          });
          prev = t;
        }
        if (child && !v.inert) {
          stats.end = t;
          stats.quality = doc.querySelector("#stage canvas")?.dataset.quality;
          return;
        }
        requestAnimationFrame(loop);
      }
      requestAnimationFrame(loop);
    }, mode);
    await p.goto(
      base + (mode === "intro" ? "" : mode === "quick" ? "#home" : "#show-v12"),
      {
        waitUntil: "commit",
      },
    );
    if (mode === "intro") {
      await p.waitForSelector("#caseV");assert.equal(await p.isVisible("#intro"),false);await p.click("#replay");
      await p.waitForFunction(() => window.stats?.playing);
      assert.deepEqual(
        await p
          .locator("#intro video")
          .evaluate((v) => [v.videoWidth, v.videoHeight]),
        [1920, 1080],
      );
    } else {
      await p.waitForFunction(() => window.stats?.interactive);
      if (mode === "warm") {
        await p.waitForFunction(() => stats.warmed);
        await p.waitForTimeout(650);
        await p.evaluate(() => {
          stats.click = Math.round(performance.now());
          document.querySelector("#begin").click();
        });
      }
      await p.waitForFunction(() => stats.end, null, { polling: 100 });
      if (mode === "cold")
        assert.ok(
          !(await p.evaluate(() => stats.warmed || stats.mountedBeforeClick)),
          "cold path must skip prewarm",
        );
      assert.equal(await p.evaluate(() => stats.startQuality), "fine");
      assert.equal(await p.evaluate(() => stats.quality), "fine");
      assert.ok(
        await p.evaluate(() => times.length >= 2),
        "expected an animated handoff",
      );
      assert.equal(
        await p
          .frameLocator("iframe")
          .locator("#stage")
          .getAttribute("data-section"),
        "1",
      );
    }
    console.log(
      mode,
      await p.evaluate(() => {
        const gaps = times
          .slice(1)
          .map((o) => o.gap)
          .sort((a, b) => a - b);
        return {
          ...stats,
          firstPaint: performance.getEntriesByType("paint")[0]?.startTime,
          ...(times.length
            ? {
                clickToScene: stats.visible - stats.click,
                ...(stats.intent
                  ? { intentToScene: stats.visible - stats.intent }
                  : {}),
                clickToControls: stats.end - stats.click,
                move: stats.end - stats.visible,
                frames: times.length,
                p95: gaps[Math.floor(gaps.length * 0.95)],
                max: gaps.at(-1),
                stalls: times.filter((o) => o.gap > 50).slice(0, 8),
              }
            : {}),
        };
      }),
    );
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
}
