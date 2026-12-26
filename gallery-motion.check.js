import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage({
    offline: true,
    reducedMotion: "no-preference",
    viewport: { width: 1366, height: 768 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(15000);
  await page.goto(pathToFileURL("dist/ATOM.html").href + "#home");
  const at = async (key) => {
    await page.locator('#gallery[data-scene="' + key + '"]').waitFor();
    await page.locator("#match").waitFor({ state: "hidden" });
    await page.evaluate(async () => {
      await Promise.allSettled(document.getAnimations().map((a) => a.finished));
    });
    assert.equal(await page.locator("iframe:not([data-warm])").count(), 0);
    assert.ok(
      (await page.locator("iframe").count()) <= (key === "home" ? 0 : 1),
    );
  };
  const shot = async (key) =>
    page.screenshot({ path: "dist/exhibit-" + key + ".jpg", quality: 95 });
  const select = async (key) => {
    await page.click("#" + key + "Link");
    await at(key);
    assert.equal(await page.innerText("#code"), key.toUpperCase());
    await shot(key);
  };
  const swap = async (to, skip = false) => {
    await page.click("#switch");
    const clip = page.locator("#to-" + to);
    await clip.waitFor({ timeout: 5000 });
    if (skip) await page.click("#skipSwitch");
    else {
      assert.equal(await clip.evaluate((v) => v.playbackRate), 1);
      await page.waitForFunction(
        (id) => document.getElementById(id).ended,
        "to-" + to,
      );
      assert.ok(
        await clip.evaluate(
          (v) => v.ended && v.videoWidth === 1920 && v.duration >= 2.5,
        ),
      );
    }
    await at(to);
  };
  await at("home");
  assert.equal(await page.locator("video[src]").count(), 0);
  await shot("home");
  await page.hover("#v12Link");
  await page.waitForTimeout(450);
  await shot("hover");
  await select("v12");
  await swap("m01");
  assert.equal(await page.locator("video[src]").count(), 1);
  await swap("v12");
  assert.equal(await page.locator("video[src]").count(), 2);
  await page.click("#return");
  await at("home");
  await select("m01");
  await swap("v12", true);
  await page.goBack();
  await at("m01");
  await page.keyboard.press("Escape");
  await at("home");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.mouse.move(1, 1);
  await at("home");
  await shot("phone");
  await page.click("#m01Link");
  await at("m01");
  await shot("phone-detail");
  const model = page.frameLocator("iframe");
  console.log("Both matches, history, return and skip passed");
  await page.click("#begin");
  await model.locator("#labDock").waitFor({ timeout: 60000 });
  await page.locator("#viewer:not([inert])").waitFor();
  await model.locator("#wholeTurn").click();
  await model
    .locator('#crownLab[data-turns="1"]')
    .waitFor({ state: "attached" });
  await shot("phone-lab");
  await model.locator("#modelNav button").first().click();
  await at("home");
  await page.setViewportSize({ width: 1280, height: 720 });
  for (const key of ["m01", "v12"]) {
    await page.click("#" + key + "Link");
    await at(key);
    console.log("Checking demo", key);
    await page.click("#demo");
    // The gallery demonstration opens the guided player. Free disassembly
    // still has its own scene command after leaving the course.
    await page.locator("#viewer:not([inert])").waitFor({ timeout: 60000 });
    await model.locator("#dtPanel").waitFor();
    assert.ok(await model.locator("#dtPlay").isVisible());
    await model.locator("#dtExit").click();
    await model.locator("#dtPanel").waitFor({ state: "hidden" });
    await model.locator(key === "m01" ? "#explode" : "#expand").click();
    await model
      .locator(key === "m01" ? '#view[data-state="opening"]' : "#procedure")
      .waitFor({ timeout: 60000 });
    if (key === "v12") {
      await model.locator("#modelNav button").last().click();
      await page.locator("#match").waitFor();
      await page.keyboard.press("Escape");
      await page.waitForURL(/#m01$/);
      await model
        .locator("#enterCrown")
        .waitFor({ state: "attached", timeout: 60000 });
      await page
        .locator("#loading")
        .waitFor({ state: "hidden", timeout: 60000 });
    }
    await model.locator("#modelNav button").first().click();
    await at("home");
  }
  assert.deepEqual(errors, []);
  console.log(
    "Bidirectional match, history, both returns, watch lab, demos and live switch passed",
  );
} finally {
  await browser.close();
}
