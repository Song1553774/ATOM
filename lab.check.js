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
  await p.click("#failed");
  await p.waitForTimeout(1550);
  await p.screenshot({ path: "dist/misfire.png" });
  console.log(await p.innerText("#labPanel"));
  const read = () => p.evaluate(() => window.ATOMLab.read());
  assert.equal((await read()).angle, 60);
  assert.equal((await read()).failed, true);
  assert.equal(
    await p.evaluate(() => window.ATOMLab.command({ action: "select", n: 13 })),
    false,
  );
  assert.equal((await read()).target, 7);
  await p.click("#normal");
  assert.equal((await read()).angle, 60);
  assert.equal((await read()).failed, false);
  await p.click("#ask");
  assert.equal((await read()).active, false);
  await p.click("#lab");
  await p.click("#failed");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(800);
  await p.screenshot({ path: "dist/misfire-mobile.png" });
  await p.click("#tracks button:first-of-type");
  assert.equal((await read()).angle, 0);
  await p.click("#play");
  await p.waitForFunction(() => window.ATOMLab.read().angle > 5);
  await p.evaluate(() => window.ATOMLab.command({ action: "pause" }));
  const stopped = await read();
  assert.equal(stopped.playing, false);
  await p.evaluate(() => window.ATOMLab.command({ action: "restore" }));
  assert.equal((await read()).angle, stopped.angle);
  await p.evaluate(() => window.ATOMLab.command({ action: "select", n: 10 }));
  await p.evaluate(() => window.ATOMLab.command({ action: "misfire" }));
  assert.equal((await read()).angle, 660);
  assert.equal((await read()).events[11].missing, true);
  await p.click("#expand");
  assert.equal((await read()).active, false);
  assert.equal((await read()).failed, false);
  assert.equal(errors.length, 0);
  console.log("misfire lab passed");
} finally {
  await b.close();
}
