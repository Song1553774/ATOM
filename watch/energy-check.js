import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    offline: true,
    viewport: { width: 1280, height: 720 },
    reducedMotion: "reduce",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  const click = (id) => p.click("#" + id);
  const time = async () => Number(await p.getAttribute("#view", "data-time"));
  const power = () => p.locator("#reserveMeter").evaluate((m) => m.value);
  const status = () => p.textContent("#energyStatus");
  const waitStatus = (label) =>
    p.waitForFunction(
      (s) => document.querySelector("#energyStatus").textContent === s,
      label,
    );
  const capture = async (name) => {
    await p.waitForTimeout(250);
    await p.screenshot({
      path: "dist/m01-power-" + name + ".jpg",
      quality: 92,
    });
  };
  async function ask(q) {
    if (!(await p.isVisible("#guidePanel"))) await click("guide");
    await p.fill("#query", q);
    await click("send");
  }
  await p.goto(pathToFileURL("dist/ATOM-M01.html").href);
  await p.waitForSelector("#view[data-time]");
  await click("enterCrown");
  await click("energyPause");
  await waitStatus("已暂停");
  const start = await time(),
    initial = await power();
  assert.ok(initial > 300 && initial <= 360);
  await click("barrelView");
  await click("wholeTurn");
  await p.waitForFunction(
    (s) => document.querySelector("#reserveMeter").value > s + 59,
    initial,
  );
  assert.equal(await time(), start);
  await ask("为什么停表了？");
  assert.match(await p.textContent("#answer"), /手动暂停/);
  await ask("上满链");
  await p.waitForFunction(
    () => document.querySelector("#reserveMeter").value === 600,
  );
  await capture("full");
  const total = await p.getAttribute("#crownLab", "data-turns");
  await click("wholeTurn");
  await p.waitForTimeout(300);
  assert.equal(await p.getAttribute("#crownLab", "data-turns"), total);
  await click("energyPause");
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await click("drain");
  await waitStatus("加速释放");
  await p.waitForFunction(
    () => document.querySelector("#reserveMeter").value < 520,
  );
  await click("drain");
  await waitStatus("走时中");
  assert.ok((await power()) > 0);
  await ask("还能走多久？");
  assert.match(await p.textContent("#answer"), /模拟剩余/);
  await ask("把动力耗尽");
  await waitStatus("加速释放");
  await waitStatus("动力耗尽");
  await click("barrelView");
  await p.waitForTimeout(950);
  await capture("empty");
  const stopped = await time();
  assert.ok(Math.abs(stopped - start - 600) < 0.001);
  assert.equal(await power(), 0);
  await click("minus");
  await click("setMode");
  await click("plus");
  assert.equal(await time(), stopped);
  assert.equal(await power(), 0);
  await click("exitCrown");
  await p.waitForFunction(() =>
    document.querySelector("#run").textContent.includes("停表"),
  );
  // At zero, a single forward microstep in winding mode buys exactly one second.
  await click("run");
  await click("plus");
  await waitStatus("动力耗尽");
  assert.ok(Math.abs((await time()) - stopped - 1) < 0.001);
  await click("exitCrown");
  await ask("为什么停表了？");
  assert.match(await p.textContent("#answer"), /动力耗尽.*重新上链/);
  assert.match(await p.textContent("#acEvidence"), /0%/);
  await click("observe");
  await waitStatus("走时中");
  await p.waitForFunction(
    () => document.querySelector("#reserveMeter").value > 54,
  );
  await p.waitForTimeout(650);
  assert.ok((await time()) > stopped && (await power()) <= 60);
  await capture("restart");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await click("drain");
  await waitStatus("动力耗尽");
  await p.setViewportSize({ width: 390, height: 844 });
  await click("wholeTurn");
  await waitStatus("走时中");
  await capture("mobile");
  await click("exitCrown");
  await click("explode");
  await p.waitForSelector('#view[data-t="1"]');
  const frozen = await time();
  await p.waitForTimeout(400);
  assert.equal(await time(), frozen);
  await click("home");
  await p.waitForSelector('#view[data-t="0"]');
  await p.waitForFunction(
    (t) => Number(document.querySelector("#view").dataset.time) > t,
    frozen,
  );
  assert.deepEqual(errors, []);
  console.log(
    "M01 power reserve, full stop, accelerated and interrupted release, offline tutor, restart and assembly passed",
  );
} finally {
  await browser.close();
}
