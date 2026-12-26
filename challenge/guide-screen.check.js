import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({
  channel: process.env.ATOM_BROWSER || "msedge",
});
try {
  for (const [width, height] of [
    [1280, 720],
    [1366, 768],
    [390, 844],
    [1920, 1080],
    [1093, 614],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      offline: true,
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(11500);
    const c = (id) => p.click("#" + id),
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    try {
      await p.goto(pathToFileURL("dist/ATOM.html").href);
      for (const m of ["V", "M"]) {
        const v = m === "V";
        if (width === 1366) {
          await c("enterLab");
          await c("case" + m);
          await c(v ? "gdPick1" : "gdPick0");
          await c("gdRead");
          await p.locator(".gdAnswers button").first().click();
          await p.waitForSelector("#gdSceneNote[data-ready=yes]", {
            timeout: 30000,
          });
          await p.waitForTimeout(400);
          await p.screenshot({
            path: "dist/guide-" + width + "-3D-" + m + ".jpg",
          });
          await c("gdMacro");
          if (v) await c("gdCompare");
          await c("gdHome");
        }
        await c("labStart");
        await p.fill(
          "#alInput",
          v
            ? "V12 第7缸，压缩比11，失火，曲轴相位30度，计算缸压"
            : "M01 每天慢7秒，起初快3秒，连续供能，过了36小时差多少",
        );
        await c("alPlan");
        await p.waitForSelector("#pxBlind");
        assert.equal(
          await p.inputValue(v ? "#pxRatio" : "#pxRate"),
          v ? "11" : "-7",
        );
        for (const manual of [true, false]) {
          await c("px" + m);
          await c("pxBlind");
          if (manual) {
            await p.selectOption("#pxPoint", v ? "10" : "3");
            await c("pxMeasure");
          } else await c("pxAuto");
          await p.waitForSelector("#pxYes");
          await p.waitForTimeout(230);
          const boxes = await p.evaluate(() =>
            ["pxSteps", "pxOutcome", "pxYes"].map((k) => {
              let el = document.getElementById(k),
                r = el.getBoundingClientRect();
              return [
                Math.round(r.y),
                Math.round(r.bottom),
                el.contains(
                  document.elementFromPoint(
                    r.left + r.width / 2,
                    r.top + r.height / 2,
                  ),
                ),
              ];
            }),
          );
          console.log(width, m, manual, boxes);
          for (const [top, bottom, ok] of boxes)
            assert.ok(top >= 0 && bottom <= height && ok);
        }
        await p.evaluate(() => (location.hash = "home"));
        await p.waitForSelector("#labStart");
      }
      assert.deepEqual(errors, []);
    } catch (e) {
      console.log(errors, (await p.locator("body").innerText()).slice(-360));
      await p.screenshot({ path: "dist/guide-screen-error.jpg" });
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
