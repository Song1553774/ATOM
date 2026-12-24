import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { cycle, lessonPose } from "./stroke.js";

const b = await chromium.launch({ channel: "msedge" });
const dest = "dist/ATOM-Strokes";
mkdirSync(dest, { recursive: true });
try {
  const p = await b.newPage({ viewport: { width: 1672, height: 941 }, offline: true });
  p.setDefaultTimeout(14000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 200));
  });
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  await p.goto(pathToFileURL(process.argv[2] ?? "dist/ATOM.html").href + "#v12");
  await p.locator("#viewer:not([inert])").waitFor({ timeout: 60000 });
  const f = p.frameLocator("iframe"),
    q = (s) => f.locator(s);
  const guide = q("#strokeGuide"),
    tabs = q("#sgTabs button"),
    labels = q("#sgMarks g");
  const slider = q("#sgScrub input"),
    angle = q("#angle");
  const seek = async (v) => {
    await slider.evaluate((el, v) => {
      el.value = v;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, v);
    await p.waitForTimeout(130);
  };
  const shot = async (name) => {
    await p.mouse.move(4, 4);
    await p.waitForTimeout(450);
    await p.screenshot({ path: dest + "/" + name + ".png" });
  };
  const fit = async () => {
    const clipped = await guide.evaluate((el) => {
      const visible = [
        ...el.querySelectorAll("button,#sgCard,#sgRow,#sgBeats li[data-state=current]"),
        ...document.querySelectorAll("#sgMarks text"),
      ].filter((e) => e.getClientRects().length);
      return visible
        .filter((e) => {
          const box = e.getBoundingClientRect();
          return (
            box.left < -1 || box.right > innerWidth + 1 || box.top < 0 || box.bottom > innerHeight + 1
          );
        })
        .map((e) => e.id || e.textContent);
    });
    assert.deepEqual(clipped, []);
  };
  await shot("00-home");
  await q(".htList button").nth(1).click();
  await q(".htNext button").filter({ hasText: "分步演示" }).click();
  await guide.waitFor();
  assert.equal(await tabs.count(), 4);
  assert.equal(await labels.count(), 5);
  await q("#sgPlay").click();
  const paused = await slider.inputValue();
  // Pointer clicks on the cutaway itself must not dismiss a presentation.
  await p.mouse.click(1180, 364);
  assert.ok(await guide.isVisible());
  await p.waitForTimeout(260);
  assert.equal(await slider.inputValue(), paused);
  await q("#sgSpeed").click();
  assert.equal(await q("#sgSpeed").getAttribute("aria-pressed"), "true");
  await q("#sgHold").click();
  assert.equal(await q("#sgHold").getAttribute("aria-pressed"), "true");
  await q("#sgSpeed").click();
  await q("#sgReplay").click();
  await q("#sgPlay").filter({ hasText: "继续" }).waitFor({ timeout: 26000 });
  assert.equal(await slider.inputValue(), "1000");
  await q("#sgPlay").click();
  assert.match(await q("#sgStage").textContent(), /压缩/);
  await q("#sgPrev").click();
  for (let i = 0; i < 4; i++) {
    if (i) await q("#sgNext").click();
    assert.equal(await q("#sgStage").textContent(), cycle[i] + "冲程");
    const v = [520, 610, 457, 560][i];
    await seek(v);
    assert.equal(+(await angle.inputValue()), Math.floor(lessonPose(1, cycle[i], v / 1000).angle));
    assert.match(await labels.nth(0).textContent(), i === 0 ? /开/ : /关/);
    assert.match(await labels.nth(1).textContent(), i === 3 ? /开/ : /关/);
    await fit();
    await shot(["01-intake", "02-compression", "03-power", "04-exhaust"][i]);
    if (i === 2) {
      await labels.nth(3).locator("text").click();
      await q("#sgPart").waitFor();
      assert.match(await q("#sgPart p").textContent(), /活塞和曲轴/);
      await shot("05-parts");
      await q("#sgBack").click();
      assert.equal(await slider.inputValue(), String(v));
    }
  }
  await seek(1000);
  await q("#sgPlay").filter({ hasText: "看回顾" }).click();
  await q("#sgReview").waitFor();
  await q("#sgPair").waitFor();
  await fit();
  await q(".sgAnswers button").first().click();
  assert.match(await q("#sgFeedback").textContent(), /再看看/);
  await q(".sgAnswers button").last().click();
  assert.match(await q("#sgFeedback").textContent(), /答对/);
  await shot("06-review");
  await q("#sgCompare").click();
  assert.deepEqual(await tabs.allTextContents(), ["01进气", "02做功"]);
  await q("#sgCylinder").filter({ hasText: "对比回放" }).waitFor();
  await tabs.last().click();
  await seek(1000);
  await q("#sgPlay").click();
  await q("#sgPair").waitFor();
  await q("#sgPlay").click();
  assert.equal(await tabs.count(), 4);
  assert.ok(!(await q("#sgPair").isVisible()));
  await q("#sgClose").click();
  await guide.waitFor({ state: "hidden" });
  await q(".htFresh").click();
  await q("#monitor").click();
  await q("#cylinders button").nth(6).click();
  await q("#monitor").click();
  await q("#startStrokes").click();
  await q("#sgCylinder").filter({ hasText: "07 缸" }).waitFor();
  await seek(500);
  assert.equal(+(await angle.inputValue()), Math.floor(lessonPose(7, "进气", 0.5).angle));
  await q("#sgPlay").click();
  await labels.nth(2).locator("text").click();
  await q("#sgPart").waitFor();
  const t = await slider.inputValue();
  assert.ok(+t < 1000);
  await p.waitForTimeout(400);
  assert.equal(await slider.inputValue(), t);
  await p.keyboard.press("Escape");
  await p.waitForTimeout(350);
  assert.notEqual(await slider.inputValue(), t);
  await seek(500);
  for (const [width, height] of [
    [1134, 793],
    [901, 580],
    [810, 765],
    [390, 844],
    [360, 667],
    [820, 415],
  ]) {
    await p.setViewportSize({ width, height });
    await shot("screen-" + width);
    await fit();
    assert.equal(await slider.inputValue(), "500");
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press("Escape");
  await guide.waitFor({ state: "hidden" });
  await shot("phone-home");
  // Use a non-default cylinder so a fallback to the lab default cannot pass.
  await q("#cylinders button").nth(4).click();
  await q("#startStrokes").click();
  await q("#sgCylinder").filter({ hasText: "05 缸" }).waitFor();
  await tabs.last().click();
  await seek(970);
  await q("#sgPlay").click();
  await q(".sgAnswers button").last().click();
  await shot("phone-review");
  await fit();
  await q("#sgLab").click();
  await q("body.inLab.teaching").waitFor();
  assert.equal(await q("body").evaluate(() => window.ATOMLab.read().target), 5);
  assert.match(await q("#lessonText").textContent(), /失火后，活塞会停吗/);
  await shot("phone-experiment");
  assert.ok(!(await guide.isVisible()));
  assert.deepEqual(errors, []);
  console.log(
    "Four strokes, valve/angle sync, hold, replay, glossary, 7th cylinder, feedback, mobile and lab passed.",
  );
} finally {
  await b.close();
}
