import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const targets = process.argv.slice(2);
if (!targets.length) targets.push("file");
const browser = await chromium.launch({ channel: "msedge" });
try {
  for (const target of targets) {
    assert.ok(["file", "server", "throttle", "load"].includes(target));
    // A second browser runs the V12 scene while video is playing.
    const load =
      target === "load" ? await chromium.launch({ channel: "msedge" }) : null;
    try {
      if (load) {
        const engine = await load.newPage({
          offline: true,
          viewport: { width: 1366, height: 768 },
        });
        await engine.goto(pathToFileURL("dist/ATOM-V12.html").href);
        await engine.waitForSelector("#error", { state: "hidden" });
        await engine.waitForTimeout(1500);
      }
      const page = await browser.newPage({
        viewport: { width: 1920, height: 1080 },
        offline: target !== "server",
        reducedMotion: "no-preference",
      });
      if (target === "throttle") {
        const cdp = await page.context().newCDPSession(page);
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      }
      await page.addInitScript(() => {
        window.drops = [];
        let prev = 0;
        function record() {
          const v = document.querySelector("#intro video");
          if (v) {
            const n = v.getVideoPlaybackQuality().droppedVideoFrames;
            if (n > prev)
              window.drops.push([v.currentTime.toFixed(3), n - prev]);
            prev = n;
          }
          requestAnimationFrame(record);
        }
        record();
      });
      await page.goto(
        target !== "server"
          ? pathToFileURL("dist/ATOM.html").href
          : "http://127.0.0.1:4173/atom",
      );
      assert.equal(await page.isVisible("#intro"),true);
      await page.waitForFunction(
        () =>
          document.querySelector("video").ended &&
          !document.querySelector("#intro").open,
        null,
        { timeout: 30000 },
      );
      const stats = await page.evaluate(() => {
        const v = document.querySelector("video"),
          q = v.getVideoPlaybackQuality();
        return {
          duration: v.duration,
          width: v.videoWidth,
          height: v.videoHeight,
          total: q.totalVideoFrames,
          dropped: q.droppedVideoFrames,
          events: window.drops,
        };
      });
      console.log(target, JSON.stringify(stats));
      assert.ok(Math.abs(stats.duration - 17) < 0.05);
      assert.equal(stats.total, 510);
      assert.deepEqual([stats.width, stats.height], [1920, 1080]);
      if (stats.dropped) process.exitCode = 1;
      await page.close();
    } finally {
      await load?.close();
    }
  }
} finally {
  await browser.close();
}
