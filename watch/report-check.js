// Browser checks use the offline bundle and a fully intercepted AI endpoint.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { validThread } from "./context.js";

const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const options = {
    viewport: { width: 1366, height: 768 },
    reducedMotion: "reduce",
  };
  const page = await browser.newPage({ ...options, offline: true });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const click = (id) => page.click("#" + id);
  const text = (selector) => page.locator(selector).textContent();
  const file = "dist/ATOM-M01.html";
  await page.goto(pathToFileURL(file).href);
  await page.waitForSelector("#view[data-time]");
  assert.equal(await page.isVisible("#openReport"), false);
  await click("enterCrown");
  await click("energyPause");
  assert.equal(await text("#energyStatus"), "已暂停");
  await click("wholeTurn");
  await page.waitForSelector('#crownLab[data-turns="1"]', {
    state: "attached",
  });
  await click("setMode");
  await click("plus");
  await click("labQuiz");
  await page.click("#predictions button:first-child");
  await click("wholeTurn");
  await page.waitForSelector('#crownLab[data-minutes="61"]', {
    state: "attached",
  });
  const before = await text("#labClock");
  await click("openReport");
  assert.match(await text(".rStats"), /本次上链1圈.*手动调时61分/s);
  assert.match(await text(".rFrame"), /366°.*30\.5°/s);
  assert.match(await text(".rFinding"), /预测 15°，实际 30°/);
  await page.click('[data-topic="1"]');
  assert.match(await text(".rThread"), /本地讲解.*366°/);
  await page.evaluate(() => {
    window.__atomReportPrint = (win) => {
      window.result = win.document.documentElement.outerHTML;
    };
  });
  await click("rPrint");
  await page.waitForFunction(() => !!window.result);
  const print = await page.evaluate(() => window.result);
  for (const s of [
    "size:A4",
    "data:image/png",
    "预测 15°",
    "366°",
    "两根指针转了多少",
  ])
    assert.ok(print.includes(s), s);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    click("rCsv"),
  ]);
  const csv = readFileSync(await download.path(), "utf8");
  assert.equal(csv.charCodeAt(0), 0xfeff);
  assert.match(csv, /本次上链,1,圈\r\n手动调时,61,分/);
  for (const width of [810, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    assert.ok(
      await page
        .locator("header #openReport, #labReport button")
        .evaluateAll((els) =>
          els.every((el) => el.offsetHeight >= 44 && el.offsetWidth >= 44),
        ),
      "small target at " + width,
    );
    for (const selector of ["#labReport", ".rScroll"])
      assert.ok(
        await page
          .locator(selector)
          .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        selector + " at " + width,
      );
  }
  await page.keyboard.press("Escape");
  await page.waitForSelector("#labReport", { state: "detached" });
  assert.equal(
    await page.evaluate(() => document.activeElement.id),
    "openReport",
  );
  assert.equal(await text("#labClock"), before);
  await page.setViewportSize(options.viewport);
  await click("exitCrown");
  await click("enterCrown");
  await click("openReport");
  assert.match(await text(".rStats"), /本次上链0圈.*手动调时0分/s);
  await click("rClose");
  if ((await text("#energyStatus")) === "已暂停") await click("energyPause");
  await click("drain");
  await page.waitForSelector('#energyBox[data-level="empty"]');
  await click("openReport");
  assert.match(await text(".rTutor"), /动力已耗尽/);
  await click("rClose");
  await click("exitCrown");
  await page.evaluate(() => window.atomPractice("watch"));
  await click("acTwo");
  await click("acMinute");
  await click("acWatchReport");
  assert.match(await text(".rStats"), /60秒.*300次.*360°/s);
  assert.match(await text(".rFinding"), /预测正确/);
  await click("rClose");
  assert.match(await text("#acReadout"), /360°/);
  await page.close();
  console.log(
    "腕表报告通过 · 表冠、挑战、打印与 CSV、触控尺寸、重新进入、耗尽、传动实验",
  );

  const web = await browser.newPage(options);
  web.on("pageerror", (e) => errors.push(e.message));
  const html = readFileSync(file, "utf8").replace(
    '<html lang="zh-CN">',
    '<html lang="zh-CN" data-watch-online>',
  );
  const requests = [];
  await web.route("**/*", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/")
      return route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: html,
      });
    if (path !== "/api/watch") return route.abort();
    requests.push(route.request().postDataJSON());
    return route.fulfill({ json: { answer: "模拟解读", action: "none" } });
  });
  await web.goto("http://report.test/");
  await web.click("#enterCrown");
  await web.click("#openReport");
  assert.equal(requests.length, 0);
  await web.click("#rExplain");
  await web.locator(".rThread p").filter({ hasText: "模拟解读" }).waitFor();
  await web.fill("#labReport input", "调时影响动力吗？");
  await web.press("#labReport input", "Enter");
  await web
    .locator(".rThread p")
    .filter({ hasText: "模拟解读" })
    .nth(1)
    .waitFor();
  assert.equal(requests[1].history.length, 1);
  assert.deepEqual(requests[0].scene, requests[1].scene);
  assert.match(requests[1].text, /调时影响动力吗/);
  await web.click("#rClose");
  await web.click("#exitCrown");
  await web.evaluate(() => window.atomPractice("watch"));
  await web.click("#acMinute");
  await web.click("#acWatchReport");
  await web.click("#rExplain");
  await web.locator(".rThread p").filter({ hasText: "模拟解读" }).waitFor();
  assert.match(requests[2].text, /释放300次/);
  assert.equal(requests[2].history.length, 0);
  for (const req of requests) {
    assert.ok(validThread(req.scene, req.history));
    assert.ok(req.text.length <= 180);
    assert.doesNotMatch(JSON.stringify(req), /data:image/);
  }
  assert.deepEqual(errors, []);
  console.log("腕表报告模拟 AI 通过 · 读数冻结、追问、传动摘要、会话隔离");
} finally {
  await browser.close();
}
