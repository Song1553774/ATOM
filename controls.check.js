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
        const values = await s.evaluate((e, r) => {
          e.value = String(r * Number(e.max));
          e.dispatchEvent(new Event("input", { bubbles: true }));
          return [
            parseFloat(getComputedStyle(e).getPropertyValue("--progress")),
            parseFloat(
              getComputedStyle(e.parentNode).getPropertyValue("--sweep"),
            ),
          ];
        }, ratio);
        assert.ok(
          Math.abs(values[0] - ratio * 100) < 1.5 &&
            Math.abs(values[1] - ratio * 240) < 4,
          JSON.stringify({ values, key, ratio }),
        );
      }
      await page.evaluate(() => (location.hash = "home"));
      await page.waitForSelector("#enterLab");
    }
    for (const model of ["v12", "m01"]) {
      await page.evaluate((k) => (location.hash = "show-" + k), model);
      const explore = page.locator("#explore");
      await explore.waitFor();
      await page.waitForFunction(
        (model) =>
          document.getElementById("explore").getAttribute("href") ===
          "#" + model,
        model,
      );
      assert.deepEqual(
        await page.locator(".detail .actions > *").evaluateAll((items) =>
          items.map((item) => [
            item.id,
            item.textContent.trim(),
            getComputedStyle(item).clipPath !== "none",
            getComputedStyle(item.querySelector(".arrow")).transform !== "none",
          ]),
        ),
        [
          ["explore", "自由探索", true, false],
          ["begin", "开始实验", false, true],
        ],
        model + " detail action order, cut corner and angled arrow",
      );
      for (const [w, h] of width === 390
        ? [
            [320, 568],
            [390, 844],
            [844, 390],
          ]
        : [
            [1366, 768],
            [1024, 650],
          ]) {
        await page.setViewportSize({ width: w, height: h });
        const check = await explore.evaluate(async (e) => {
          await new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          );
          const button = document.querySelector("#begin");
          const r = e.getBoundingClientRect(),
            begin = button.getBoundingClientRect();
          return {
            height: Math.min(r.height, begin.height),
            start: r.left,
            end: begin.right,
            bottom: Math.max(r.bottom, begin.bottom),
            padding: Math.min(
              parseFloat(getComputedStyle(e).paddingLeft),
              parseFloat(getComputedStyle(button).paddingLeft),
            ),
            gap: begin.left - r.right,
          };
        });
        assert.ok(
          check.padding >= 7 &&
            check.height >= 43.8 &&
            check.start >= 0 &&
            check.end <= w + 1 &&
            check.bottom <= h + 1 &&
            check.gap > 0,
          JSON.stringify({ model, w, h, check }),
        );
      }
    }
    assert.deepEqual(errors, []);
    console.log("Mechanical controls passed", width);
    await page.close();
  }
} finally {
  await browser.close();
}
