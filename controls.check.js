import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const url = pathToFileURL(
  process.env.ATOM_SWITCH_FILE || "dist/ATOM.html",
).href;
const browser = await chromium.launch({
  channel: process.env.ATOM_BROWSER || "msedge",
});
try {
  for (const width of [1366, 390]) {
    const errors = [];
    const page = await browser.newPage({
      offline: true,
      reducedMotion: "reduce",
      viewport: { width, height: width === 390 ? 844 : 768 },
    });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    await page.goto(url + "#home");
    for (const [source, other, caption] of [
      ["enterLab", "leaveLab", "进入实验室"],
      ["leaveLab", "enterLab", "返回展厅"],
    ]) {
      const a = page.locator("#" + source);
      await a.waitFor();
      assert.equal(
        await a.locator(".lever i").count(),
        1,
        "machined selector handle",
      );
      assert.equal(await a.getAttribute("aria-label"), caption);
      const rail = await a.locator(".lever").boundingBox(),
        handle = await a.locator(".lever i").boundingBox();
      assert.equal(
        handle.x + handle.width / 2 > rail.x + rail.width / 2,
        source === "leaveLab",
      );
      await a.focus();
      await page.keyboard.press("Enter");
      await page.locator("#" + other).waitFor();
      assert.ok(await page.locator("#" + other + ":focus").count());
      assert.equal(
        await page
          .locator("#" + other + " .lever i")
          .evaluate((e) => e.getAnimations().length),
        0,
      );
    }
    for (const [key, slider, tool] of [
      ["v12", "angle", "ask"],
      ["m01", "progress", "guide"],
    ]) {
      await page.evaluate((k) => (location.hash = k), key);
      await page.waitForSelector(
        "#viewer:not([inert]) > iframe:not([data-warm])",
      );
      const f = page.frameLocator("#viewer > iframe");
      await f.locator("#modelNav").waitFor();
      const s = f.locator("#" + slider);
      await s.waitFor();
      const meter = f.locator(".readout .hand");
      assert.equal(await meter.count(), 1);
      if (width > 1000)
        assert.match(
          await f
            .locator("#" + tool)
            .evaluate((e) => getComputedStyle(e, "::before").maskImage),
          /svg/,
        );
      for (const ratio of [0.25, 0.75]) {
        await s.evaluate((e, r) => {
          e.value = String(r * Number(e.max));
          e.dispatchEvent(new Event("input", { bubbles: true }));
        }, ratio);
        await page.waitForTimeout(190);
        const values = await s.evaluate((e) => [
          parseFloat(getComputedStyle(e).getPropertyValue("--progress")),
          parseFloat(
            getComputedStyle(e.parentNode).getPropertyValue("--sweep"),
          ),
        ]);
        assert.ok(
          Math.abs(values[0] - ratio * 100) < 1.5 &&
            Math.abs(values[1] - ratio * 240) < 4,
          JSON.stringify({ values, key, ratio }),
        );
      }
      await page.evaluate(() => (location.hash = "home"));
      await page.waitForSelector("#enterLab");
    }
    assert.deepEqual(errors, []);
    console.log("Mechanical controls passed", width);
    await page.close();
  }
} finally {
  await browser.close();
}
