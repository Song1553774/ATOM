import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const online = process.argv.includes("--server");
const base = online
  ? "http://127.0.0.1:4173/atom"
  : pathToFileURL("dist/ATOM.html").href;
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({
    offline: !online,
    viewport: { width: 1366, height: 768 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(60000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  p.on("request", (r) => {
    if (
      /^https?:/.test(r.url()) &&
      (!online ||
        !r.url().startsWith("http://127.0.0.1:4173/") ||
        r.method() !== "GET")
    )
      errors.push(r.url());
  });
  await p.goto(base);
  assert.equal(await p.locator("#intro").isVisible(), false);
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.reload();
  assert.equal(await p.isVisible("#intro"),false);
  await p.click("#replay");
  const clip = p.locator("#intro video");
  await p.waitForFunction(
    () => document.querySelector("video").currentTime > 0.08,
    null,
    { timeout: 12000 },
  );
  assert.equal(
    await clip.evaluate(
      (v) => v.muted && v.videoWidth === 1920 && v.videoHeight === 1080,
    ),
    true,
  );
  await p.click("#sound");
  assert.equal(await clip.evaluate((v) => v.muted), false);
  await p.click("#skip");
  assert.equal(await clip.evaluate((v) => v.paused), true);
  await p.click("#replay");
  await p.keyboard.press("Escape");
  await p.locator("#intro").waitFor({ state: "hidden" });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.click("#replay");
  await clip.evaluate((v) => {
    v.currentTime = v.duration - 0.4;
  });
  await p.locator("#intro").waitFor({ state: "hidden", timeout: 5000 });
  await p.setViewportSize({ width: 1366, height: 768 });
  await p.emulateMedia({ reducedMotion: "reduce" });
  const shot = async (name) => {
    if (!online) await p.screenshot({ path: "dist/gallery-" + name + ".png" });
  };
  const f = p.frameLocator("#viewer iframe");
  async function ready(key) {
    await p.waitForURL(base + "#" + key);
    await f.locator("#modelNav").waitFor();
    await p.locator("#loading").waitFor({ state: "hidden" });
    assert.equal(await p.locator("#viewer iframe").count(), 1);
    if (!online)
      assert.equal(
        await f
          .locator("html")
          .evaluate(
            (e) =>
              e.hasAttribute("data-deepseek") ||
              e.hasAttribute("data-watch-online"),
          ),
        false,
      );
    console.log(
      key,
      await f
        .locator("html")
        .evaluate((e) => [
          e.hasAttribute("data-deepseek"),
          e.hasAttribute("data-watch-online"),
        ]),
    );
  }
  await p.waitForFunction(() =>
    Array.from(document.images).every((i) => i.naturalWidth),
  );
  await shot("home");
  if (await p.locator("#full").isVisible()) {
    await p.click("#full");
    await p.waitForFunction(() => !!document.fullscreenElement);
    await p.click("#full");
    await p.waitForFunction(() => !document.fullscreenElement);
  }
  await p.click("#v12Link");
  await p.click("#begin");
  await ready("v12");
  await f.locator("#labPanel").waitFor();
  await f.locator("#failed").click();
  await f.locator("#motionComparison").waitFor();
  assert.deepEqual(await f.locator("#motionComparison tbody td").allTextContents(),
    ["60°", "0%", "0%", "150°", "58.6%", "58.6%"]);
  assert.equal(await f.locator("#comparisonDock .compareRow button").count(), 24);
  await shot("lab");
  await f.locator("#openPlot").click();
  await f.locator("#chartsFold[open] .uplot").waitFor();
  await f.locator("#lab").click();
  await f.locator("#expand").click();
  await f.locator("#jump").selectOption("7");
  await f.locator("#advanceStep").waitFor();
  await f.locator("#reset").click();
  await p.waitForTimeout(1400);
  await shot("disassembly");
  await f.locator("#advanceStep").click();
  await f.locator("#modelNav button").first().click();
  await p.click("#v12Link");
  await p.click("#explore");
  await ready("v12");
  await f.locator("#cut").click();
  await f.locator("body.sectioned").waitFor();
  await shot("v12");
  await f.locator("#modelNav button").last().click();
  await ready("m01");
  await f.locator("#powerPath").click();
  await f.locator("#powerPath.active").waitFor();
  assert.equal(await f.locator("#camera").inputValue(), "power");
  await f.locator("#cut").click();
  await f.locator('#view[data-t="0.64"]').waitFor();
  await f.locator("#guide").click();
  if (!online) {
    await f.locator("#query").fill("摆轮有什么用？");
    await f.locator("#send").click();
    await f.locator("#answer:not(:empty)").waitFor();
    await shot("tutor");
  }
  await f.locator("#dismiss").click();
  await f.locator("#explode").click();
  await f.locator('#view[data-t="1"]').waitFor();
  await shot("m01");
  await f.locator("#modelNav button").first().click();
  await p.waitForURL(base + "#home");
  await p.locator("#gallery").waitFor();
  assert.equal(await p.locator("iframe").count(), 0);
  await p.goBack();
  await ready("m01");
  await p.goForward();
  await p.locator("#gallery").waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("mobile");
  await p.click("#m01Link");
  await p.click("#explore");
  await ready("m01");
  await shot("mobile-watch");
  await f.locator("#guide").click();
  await f.locator("#guidePanel").waitFor();
  if (!online) {
    await f.locator("#query").fill("拆到70%并高亮夹板");
    await f.locator("#send").click();
    await f.locator('#view[data-highlight="bridges"][data-t="0.7"]').waitFor();
    await f.locator("#stopGuide").click();
  } else await f.locator("#dismiss").click();
  await f.locator("#modelNav button").last().click();
  await ready("v12");
  await shot("mobile-engine");
  await f.locator("#modelNav button").first().click();
  await p.locator("#gallery").waitFor();
  assert.deepEqual(errors, []);
  console.log(online ? "server" : "offline", "gallery passed");
} finally {
  await browser.close();
}
