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
  await p.screenshot({ path: "dist/v12-normal.png" });
  await p.click("#failed");
  assert.equal((await read()).event, 7);
  assert.equal((await read()).phase, 48);
  await p.screenshot({ path: "dist/v12-missing.png" });
  await p.click("#normal");
  assert.equal((await read()).phase, 48);
  assert.equal((await read()).gap, 60);
  await p.click("#failed");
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
  assert.equal((await read()).active, false);
  await p.click("#lab");
  await p.click("#failed");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(800);
  await p.screenshot({ path: "dist/v12-mobile.png" });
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
