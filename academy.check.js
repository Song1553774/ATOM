import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({
    offline: true,
    reducedMotion: "reduce",
    viewport: { width: 1366, height: 768 },
  });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  p.on("request", (r) => {
    if (/^http/.test(r.url())) errors.push(r.url());
  });
  p.setDefaultTimeout(18000);
  await p.goto(pathToFileURL("dist/ATOM.html").href + "#v12");
  const f = p.frameLocator("#viewer > iframe"),
    el = (id) => f.locator("#" + id),
    click = (id) => el(id).click();
  await click("ask");
  assert.equal(await el("academyOpen").count(), 1, "V12 导师缺少学习入口");
  await el("question").fill("发动机和机械表有什么区别？");
  await click("sendAI");
  await el("acCompare").waitFor();
  assert.equal(await el("acCompare").getAttribute("aria-pressed"), "true");
  await click("acFault");
  await click("acScan");
  for (const width of [390, 900, 1366]) {
    await p.setViewportSize({ width, height: width === 390 ? 844 : 768 });
    assert.ok(
      await el("acTitle").evaluate((title) => {
        const heading = title.getBoundingClientRect();
        const basis = title.previousElementSibling.getBoundingClientRect();
        const prompt = title.nextElementSibling.getBoundingClientRect();
        return heading.top >= basis.bottom && heading.bottom <= prompt.top;
      }),
      `V12 诊断题目应位于采集状态与说明之间（${width}px）`,
    );
  }
  const slot = f.locator("#acPulse [data-missing]");
  const n = await slot.getAttribute("data-missing");
  await el("acN").selectOption(n);
  await el("acGap").selectOption("120");
  await click("acHint");
  await click("acGrade");
  assert.match(await el("acResult").innerText(), /2 \/ 2/);
  await p.screenshot({ path: "dist/academy-v12.png" });
  await click("acVerify");
  await click("academyLab");
  await click("acSample");
  await el("acPin").selectOption("same");
  await el("acInterval").selectOption("120");
  await el("acReason").fill("由曲轴带动，缺一次做功。");
  await click("acSubmit");
  assert.match(await el("acResult").innerText(), /2 \/ 2/);
  assert.equal(
    await el("labPanel").evaluate(() =>
      window.ATOMLab.records.current().defense.answer.includes("曲轴"),
    ),
    true,
  );
  await el("labPanel").evaluate(() => {
    window.__atomReportPrint = (w) => {
      document.body.dataset.defended = String(
        w.document.body.innerText.includes("由曲轴带动，缺一次做功。") &&
          w.document.body.innerText.includes("答对 2 / 2"),
      );
    };
  });
  await click("acPrint");
  assert.match(await el("labReport").innerText(), /由曲轴带动，缺一次做功。/);
  await click("rPrint");
  await f.locator('body[data-defended="true"]').waitFor();
  await click("rClose");
  await click("academyLab");
  await click("acCompare");
  await click("acSwitch");
  await el("guide").waitFor();
  await click("acWatch");
  await click("acStep");
  await f.locator('#view[data-time="0.2"]').waitFor();
  await click("acMinute");
  assert.match(await el("acReadout").innerText(), /360°/);
  await f.locator('#view[data-time="60"]').waitFor();
  await p.screenshot({ path: "dist/academy-watch.png" });
  await click("acReset");
  await click("acPlay");
  await p.waitForTimeout(850);
  await click("acPlay");
  await p.waitForTimeout(100);
  const time = await el("view").getAttribute("data-time");
  assert.ok(+time > 0 && +time < 1);
  await p.waitForTimeout(150);
  assert.equal(await el("view").getAttribute("data-time"), time);
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await click("acStep");
  await f.locator("#view").evaluate(
    (canvas, t) =>
      new Promise((resolve, reject) => {
        let frames = 0;
        const check = () => {
          if (Math.abs(Number(canvas.dataset.time) - t - 0.2) < 1e-7)
            return resolve();
          if (++frames > 40) return reject(new Error("单步未推进 0.2 秒"));
          requestAnimationFrame(check);
        };
        check();
      }),
    +time,
  );
  await click("acTrain");
  await click("ac-plates");
  assert.match(await el("acResult").innerText(), /螺钉/);
  for (const [step, stop] of [
    ["screws", 0.75],
    ["plates", 0.87],
    ["train", 1],
    ["train", 0.87],
    ["plates", 0.75],
    ["screws", 0.64],
  ]) {
    await click("ac-" + step);
    await f
      .locator('#view[data-t="' + stop + '"][data-state="still"]')
      .waitFor();
  }
  await f.locator('#view[data-t="0.64"]').waitFor();
  assert.match(await el("acResult").innerText(), /完成/);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.setViewportSize({ width: 390, height: 844 });
  await click("acWatch");
  assert.ok(
    await el("academy").evaluate(
      (d) =>
        d.scrollWidth <= d.clientWidth &&
        d.getBoundingClientRect().right <= innerWidth,
    ),
  );
  await p.screenshot({ path: "dist/academy-mobile.png" });
  await p.keyboard.press("Escape");
  await el("academy").waitFor({ state: "hidden" });
  await click("guide");
  await el("query").fill("V12 和 M01 分别如何控制节奏？");
  await click("send");
  await el("acCompare").waitFor();
  assert.match(await el("acTitle").innerText(), /节奏/);
  await click("acSwitch");
  await el("labPanel").waitFor();
  assert.match(await el("acTitle").innerText(), /节奏/);
  await click("acClose");
  assert.deepEqual(errors, []);
  console.log(
    "PASS offline diagnosis, evidence, defense, model switch, live watch clock, training, mobile, return",
  );
} finally {
  await browser.close();
}
