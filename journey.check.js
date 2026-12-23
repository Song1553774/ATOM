// Real WebGL hand-offs. Check the first-frame gate and the reverse path,
// including the case in which the selected model has been warmed already.
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({
    offline: true,
    viewport: { width: 1366, height: 768 },
  });
  p.setDefaultTimeout(60000);
  const errors = [];
  p.on("framenavigated", (frame) => {
    if (frame === p.mainFrame()) console.log(frame.url().split("#").at(-1));
  });
  p.on("pageerror", (e) => {
    console.error(e.stack);
    errors.push(e.message);
  });
  p.on("console", (e) => {
    if (e.type() === "error") {
      console.log(e.text().slice(-650));
      errors.push(e.text().slice(-650));
    }
  });
  const base = pathToFileURL("dist/ATOM.html").href;
  const shot = (name) =>
    p.screenshot({ path: "dist/travel-" + name + ".jpg", quality: 94 });
  async function checkSizes(key) {
    for (const [width, height] of [
      [810, 765],
      [390, 844],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(420);
      await shot(key + "-" + width);
      const detail = f.getByRole("button", { name: "详情", exact: true });
      assert.ok(
        await detail.evaluate((e) => {
          const rect = e.getBoundingClientRect();
          return e.contains(
            document.elementFromPoint(
              rect.x + rect.width / 2,
              rect.y + rect.height / 2,
            ),
          );
        }),
        "detail return must be reachable at " + width,
      );
    }
    await p.setViewportSize({ width: 1366, height: 768 });
    await p.waitForTimeout(410);
  }
  const f = p.frameLocator("#viewer iframe");
  const view = p.locator("#viewer:not([inert])");
  for (const key of ["v12", "m01"]) {
    await p.goto(base + "#show-" + key);
    const name = key === "v12" ? "#stage canvas" : "#view";
    await p
      .locator("iframe[data-warm][data-loaded]")
      .waitFor({ state: "attached" });
    await f
      .locator(key === "v12" ? "#error[hidden]" : "#loading[hidden]")
      .waitFor({ state: "attached" });
    assert.equal(await p.locator("iframe").count(), 1);
    const simulation = () =>
      key === "m01"
        ? f.locator("#view").getAttribute("data-time")
        : f.locator("#angle").inputValue();
    const before = await simulation();
    assert.ok(before);
    await p.waitForTimeout(500);
    assert.equal(await simulation(), before, "no simulation behind detail");
    await p.click("#explore");
    await f
      .locator("body[data-travel=in]")
      .waitFor({ state: "attached", timeout: 60000 });
    await p.locator("#viewer.crossing").waitFor();
    await shot(key + "-handoff");
    await view.waitFor();
    const quality = await f.locator(name).getAttribute("data-quality");
    assert.ok(["fine", "balanced", "eco"].includes(quality));
    console.log(key, quality);
    await shot(key + "-free");
    const stats = await f.locator(name).evaluate(async (canvas) => {
      const start = performance.now();
      let n = 0;
      while (performance.now() - start < 3200) {
        await new Promise(requestAnimationFrame);
        n++;
      }
      return {
        rAF: Math.round((n * 1000) / (performance.now() - start)),
        quality: canvas.dataset.quality,
      };
    });
    console.log(key, "free", stats);
    assert.notEqual(await simulation(), before);

    await checkSizes(key + "-free");
    await f.getByRole("button", { name: "详情", exact: true }).click();
    await f.locator("body[data-travel=out]").waitFor({ state: "attached" });
    await p.locator("#viewer[hidden]").waitFor({ state: "attached" });
    console.log("returned");
    await p.locator("#begin").click();
    await f
      .locator("body[data-travel=in]")
      .waitFor({ state: "attached", timeout: 20000 });
    await p.locator("#viewer.crossing").waitFor();
    const start = Date.now();
    await p.waitForTimeout(730);
    await shot(key + "-cut");
    await view.waitFor();
    console.log(key, "lab visible to controls", Date.now() - start, "ms");
    if (key === "v12") {
      await f.locator("#stage[data-section='1']").waitFor();
      assert.equal(
        await p.evaluate(
          () =>
            document.querySelector("iframe").contentWindow.ATOMLab.read()
              .failed,
        ),
        false,
      );
    } else {
      await f.locator("#labDock").waitFor();
      await f.locator("#wholeTurn").click();
      await f
        .locator('#crownLab[data-turns="1"]')
        .waitFor({ state: "attached" });
    }
    await shot(key + "-lab");
    if (key === "m01")
      assert.equal(await f.locator("#view").getAttribute("data-highlight"), "");
    await checkSizes(key + "-lab");
    await p.goBack();
    await f.locator("body[data-travel=out]").waitFor({ state: "attached" });
    await p.locator("#viewer[hidden]").waitFor({ state: "attached" });
    await p.locator("#return").click();
    await p.waitForURL(base + "#home");
    assert.equal(await p.locator("iframe").count(), 0);
  }
  assert.deepEqual(errors, []);
  console.log("both journeys passed");
} finally {
  await browser.close();
}
