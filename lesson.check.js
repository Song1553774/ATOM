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
    reducedMotion: "reduce",
    viewport: { width: 1366, height: 768 },
  });
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.error(e);
  });
  p.on("request", (r) => {
    if (/^http/.test(r.url())) errors.push(r.url());
  });
  await p.goto(pathToFileURL("dist/ATOM-V12.html").href);
  const read = () => p.evaluate(() => window.ATOMLab.read());
  const lesson = () => p.evaluate(() => window.ATOMTeaching.snapshot());
  const say = async (t) => {
    await p.fill("#student", t);
    await p.press("#student", "Enter");
  };
  const choose = (t) =>
    p.locator("#responses").getByText(t, { exact: true }).click();
  await p.click("#ask");
  await p.fill("#question", "第七缸失火会怎样");
  await p.press("#question", "Enter");
  await p.click('[data-goal="rhythm"]');
  await choose("间隔变长");
  await choose("开始验证");
  await choose("模拟失火");
  await choose("一个");
  await choose("再试一次");
  await choose("两个");
  await choose("60°");
  await choose("实验复盘");
  assert.equal((await lesson()).attempts[0].ok, false);
  await choose("重新探究");
  await p.screenshot({ path: "dist/lesson-start.png" });
  await choose("活塞会停");
  await choose("开始验证");
  await choose("模拟失火");
  assert.equal((await lesson()).rows.length, 2);
  await p.screenshot({ path: "dist/guide.png" });
  await say("是不是还有汽油");
  assert.equal((await read()).comparing, true);
  await say("其他缸通过曲轴带动活塞");
  assert.equal((await lesson()).stage, "transfer");
  assert.notEqual((await read()).target, 7);
  await choose("120°");
  await choose("实验复盘");
  assert.ok((await lesson()).attempts[0].ok);
  await p.screenshot({ path: "dist/report.png" });
  await say("不同缸失火一样吗");
  assert.equal((await lesson()).rows.length, 4);
  await p.evaluate(() =>
    window.ATOMTeaching.useMock(async (c) => ({
      move: "compare",
      goal: "motion",
      n: c.lab.target,
    })),
  );
  await say("换一种方法");
  assert.equal((await lesson()).source, "模拟模型");
  assert.ok((await read()).comparing);
  await p.evaluate(() =>
    window.ATOMTeaching.useMock(
      () =>
        new Promise(
          (r) =>
            (window.finish = () =>
              r({
                goal: "motion",
                move: "rhythm",
                n: window.ATOMLab.read().target,
              })),
        ),
    ),
  );
  await say("看一下");
  await p.click("#leaveLesson");
  await p.evaluate(() => window.finish());
  assert.equal((await read()).comparing, true);
  await p.click("#ask");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(600);
  await p.screenshot({ path: "dist/guide-mobile.png" });
  await p.evaluate(() => window.ATOMTeaching.useMock(null));
  await choose("没看清");
  await choose("再提示");
  await p.click("#lessonExplain");
  await p.screenshot({ path: "dist/guide-rod.png" });
  await p.click("#lab");
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.click("#lab");
  await p.click("#startLesson");
  await choose("活塞会停");
  await choose("开始验证");
  await choose("模拟失火");
  assert.equal((await lesson()).stage, "observe");
  await p.waitForFunction(
    () => window.ATOMTeaching.snapshot().stage === "review",
    null,
    { timeout: 30000 },
  );
  assert.equal((await read()).phase, 48);
  await say("没失火");
  await p.waitForFunction(() => window.ATOMLab.read().demo);
  await choose("暂停接管");
  assert.equal((await read()).playing, false);
  assert.equal((await read()).demo, false);
  assert.deepEqual(errors, []);
  console.log("offline guided branches passed");
} finally {
  await browser.close();
}
