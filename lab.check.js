import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    viewport: { width: 1366, height: 768 },
    reducedMotion: "reduce",
    offline: true,
  });
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.error(e);
  });
  await p.goto(pathToFileURL("dist/ATOM-V12.html").href);
  await p.click("#lab");
  assert.equal(await p.locator("#question").count(), 1);
  await p.waitForTimeout(1550);

  const read = () => p.evaluate(() => window.ATOMLab.read());
  assert.equal((await read()).failed, false);
  assert.equal((await read()).comparing, false);
  assert.equal(await p.innerText("#switchLab"), "查看局部对照");
  assert.equal(await p.locator("#normal").isDisabled(), true);
  assert.ok((await p.textContent("#labState")).includes("7 缸 · 正常 · 整机"));
  await p.screenshot({ path: "dist/v12-normal.png" });
  // Keyboard cylinder selection: digits jump straight, arrows step in order.
  await p.keyboard.type("12");
  assert.equal((await read()).target, 12);
  assert.equal(await p.innerText("#normal"), "恢复正常");
  await p.keyboard.press("5");
  assert.equal((await read()).target, 5);
  assert.ok((await p.textContent("#labTarget")).includes("5 缸"));
  await p.keyboard.press("ArrowRight");
  assert.equal((await read()).target, 11);
  await p.keyboard.press("ArrowLeft");
  assert.equal((await read()).target, 5);
  await p.keyboard.press("7");
  assert.equal((await read()).target, 7);
  for (const id of ["burn", "flow"]) {
    await p.click("#" + id);
    assert.equal((await read())[id], false);
    await p.click("#" + id);
    assert.equal((await read())[id], true);
  }
  await p.click("#failed");
  assert.equal((await read()).event, 7);
  assert.equal((await read()).phase, 48);
  await p.waitForSelector("#pulseSlots .current.missing");
  assert.equal(await p.innerText("#pulseSlots .missing"), "07");
  await p.waitForTimeout(350);
  await p.screenshot({ path: "dist/v12-missing.png" });
  await p.click("#normal");
  assert.equal((await read()).phase, 48);
  assert.equal((await read()).gap, 60);
  assert.equal(await p.locator("#pulseSlots .missing").count(), 0);
  await p.click("#pulseSlots button:first-of-type");
  await p.click("#seekStart");
  await p.waitForFunction(() => window.ATOMLab.read().observing);
  await p.waitForFunction(() => !window.ATOMLab.read().observing, null, {
    timeout: 25000,
  });
  assert.equal((await read()).angle, 48);
  assert.equal((await read()).playing, false);
  await p.click("#pulseSlots button:nth-of-type(2)");
  await p.click("#failed");
  await p.click("#play");
  await p.waitForFunction(() => window.ATOMLab.read().event !== 7);
  await p.click("#seekStart");
  assert.equal((await read()).angle, 108);
  assert.equal((await read()).playing, false);
  await p.click("#marker");
  await p.waitForTimeout(500);
  await p.screenshot({ path: "dist/misfire.png" });
  assert.equal((await read()).angle, 175);
  assert.equal((await read()).failed, true);
  assert.equal(
    await p.evaluate(() => window.ATOMLab.command({ action: "select", n: 13 })),
    false,
  );
  assert.equal((await read()).target, 7);
  assert.equal((await read()).comparing, true);
  assert.equal((await read()).demo, false);
  await p.click("#normal");
  assert.equal((await read()).angle, 175);
  assert.equal((await read()).failed, false);
  await p.click("#failed");
  await p.click("#replayLab");
  await p.waitForFunction(
    () => window.ATOMLab.read().phase > 20 && window.ATOMLab.read().demo,
  );
  const moving = await read();
  await p.waitForFunction(() => !window.ATOMLab.read().demo, null, {
    timeout: 25000,
  });
  assert.equal((await read()).phase, 125);
  assert.ok((await read()).pin < moving.pin);
  assert.equal((await read()).playing, false);
  await p.click("#switchLab");
  assert.equal((await read()).comparing, false);
  assert.equal((await read()).failed, true);
  await p.click("#ask");
  assert.equal((await read()).active, true);
  assert.equal((await read()).failed, true);
  await p.click("#leaveLesson");
  await p.click("#lab");
  await p.click("#lab");
  await p.click("#failed");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(800);
  await p.screenshot({ path: "dist/v12-mobile.png" });
  assert.ok(
    await p
      .locator("#flow")
      .evaluate(
        (el) => parseFloat(getComputedStyle(el.parentNode).fontSize) > 0,
      ),
  );
  assert.ok(
    await p
      .locator("#labPanel")
      .evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
  );
  await p.click("#switchLab");
  await p.waitForTimeout(450);
  await p.screenshot({ path: "dist/misfire-mobile.png" });
  const nav = await p.locator("nav").boundingBox();
  const labels = await p.locator("#comparisonLabels").boundingBox();
  assert.ok(nav.y + nav.height <= labels.y);
  await p.click("#tracks button:first-of-type");
  assert.equal((await read()).angle, 115);
  await p.click("#play");
  await p.waitForFunction(() => window.ATOMLab.read().angle > 120);
  await p.evaluate(() => window.ATOMLab.command({ action: "pause" }));
  const stopped = await read();
  assert.equal(stopped.playing, false);
  await p.evaluate(() => window.ATOMLab.command({ action: "restore" }));
  assert.equal((await read()).angle, stopped.angle);
  await p.evaluate(() => window.ATOMLab.command({ action: "select", n: 10 }));
  await p.evaluate(() => window.ATOMLab.command({ action: "misfire" }));
  assert.equal((await read()).angle, 660);
  assert.equal((await read()).events[11].missing, true);
  await p.evaluate(() => window.ATOMLab.command({ action: "replay" }));
  await p.waitForFunction(() => window.ATOMLab.read().angle < 60, null, {
    timeout: 25000,
  });
  await p.evaluate(() => window.ATOMLab.command({ action: "overview" }));
  assert.equal((await read()).comparing, false);
  assert.equal((await read()).demo, false);
  await p.click("#expand");
  assert.equal((await read()).active, false);
  assert.equal((await read()).failed, false);
  assert.equal(errors.length, 0);
  console.log("misfire lab passed");
} finally {
  await b.close();
}
