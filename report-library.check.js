import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
const options = {
  viewport: { width: 1366, height: 768 },
  reducedMotion: "reduce",
};
const errors = [];
try {
  const page = await browser.newPage({ ...options, offline: true });
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e);
  });
  const f = page.frameLocator("#viewer iframe");
  const click = (id) => f.locator("#" + id).click();
  const home = () => f.locator("#modelNav button").first().click();
  const open = async () => {
    await page.click("#reportCenter");
    await page
      .locator("#rlScope")
      .filter({ hasText: "仅保存在此浏览器" })
      .waitFor();
  };
  const choose = async (p) => {
    await p.locator(".rlRow input").first().check();
    await p.locator(".rlRow input").nth(1).check();
    await p.click("#rlCompare");
  };
  const gallery = pathToFileURL("dist/ATOM.html").href;
  await page.goto(gallery + "#v12");
  await click("lab");
  await click("openReport");
  await f.getByText("已保存到本机").waitFor();
  await click("rClose");
  await click("openReport");
  await click("rHistory");
  await f.locator(".rlRow").first().waitFor();
  assert.equal(await f.locator(".rlRow").count(), 1);
  await click("rlClose");
  await click("failed");
  await click("openReport");
  await f.getByText("已保存到本机").waitFor();
  await click("rClose");
  await home();
  await page.locator("#reportCenter").waitFor();
  await page.reload();
  await open();
  assert.equal(await page.locator(".rlRow").count(), 2);
  await page.locator(".rlRead").last().click();
  assert.match(await page.innerText("#labReport"), /正常/);
  const [csv] = await Promise.all([
    page.waitForEvent("download"),
    page.click("#rCsv"),
  ]);
  assert.match(readFileSync(await csv.path(), "utf8"), /周期计算/);
  await page.click("#rClose");
  await choose(page);
  assert.match(await page.innerText("#rlBody"), /120°/);
  assert.match(await page.innerText("#rlBody"), /\+60°/);
  assert.equal(await page.locator("#rlAI").count(), 0);
  await page.click("#rlClose");
  await page.goto(gallery + "#m01");
  await click("enterCrown");
  await click("wholeTurn");
  await f.locator('#crownLab[data-turns="1"]').waitFor({ state: "attached" });
  await click("exitCrown");
  await click("enterCrown");
  await click("setMode");
  await click("wholeTurn");
  await f
    .locator('#crownLab[data-minutes="60"]')
    .waitFor({ state: "attached" });
  await home();
  await open();
  await page.locator(".rlRow").nth(3).waitFor();
  assert.equal(await page.locator(".rlRow").count(), 4);
  await page.screenshot({ path: "dist/report-library.png" });
  await page.locator(".rlRow input").first().check();
  assert.ok(await page.locator(".rlRow input").last().isDisabled());
  await page.click("#rlClear");
  await page.selectOption("#rlFilter select", "crown");
  await choose(page);
  assert.match(await page.innerText("#rlBody"), /\+60分/);
  await page.click("#rlBack");
  await page.locator(".rlDelete").first().click();
  await page.click(".rlDanger");
  await page.locator(".rlRow").nth(1).waitFor({ state: "detached" });
  await page.click("#rlClose");
  await page.reload();
  await open();
  assert.equal(await page.locator(".rlRow").count(), 3);
  await page.click("#rlClose");
  await page.goto(gallery + "#m01");
  await f.locator("#guide").waitFor();
  await f.locator("body").evaluate(() => window.atomPractice("watch"));
  await click("acTwo");
  await click("acMinute");
  await click("acClose");
  await home();
  await open();
  await page.locator(".rlRow").nth(3).waitFor();
  await page.locator(".rlRead").first().click();
  assert.match(await page.locator(".rStats").textContent(), /300次/);
  await page.click("#rClose");
  await page.click("#rlClose");
  await page.close();
  console.log(
    "离线报告库通过 · V12 保存去重与导出，刷新，腕表退出与切换自动保存、两类对比、删除、传动实验",
  );

  const web = await browser.newPage(options);
  web.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e);
  });
  let user = "first",
    count = 0;
  const requests = [];
  await web.route("**/*", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/memory")
      return route.fulfill({
        json: user
          ? {
              user: { email: user + "@example.test", name: "实验员" },
              items: [],
              skills: [],
              session: user,
              enabled: true,
            }
          : { user: null },
      });
    if (path === "/atom" || path === "/watch" || path === "/") {
      const doc =
        path === "/atom" ? "online" : path === "/watch" ? "M01" : "V12";
      let html = readFileSync("dist/ATOM-" + doc + ".html", "utf8");
      if (doc !== "online")
        html = html.replace(
          '<html lang="zh-CN">',
          '<html lang="zh-CN" ' +
            (user ? 'data-atom-session="' + user + '" ' : "") +
            (path === "/" ? "data-deepseek" : "data-watch-online") +
            ">",
        );
      return route.fulfill({
        body: html,
        contentType: "text/html; charset=utf-8",
      });
    }
    if (["/api/plan", "/api/watch"].includes(path)) {
      requests.push({
        session: route.request().headers()["x-atom-session"],
        body: route.request().postDataJSON(),
      });
      return ++count === 2
        ? route.fulfill({ status: 503 })
        : route.fulfill({
            json:
              path === "/api/watch"
                ? { answer: "模拟解读", action: "none" }
                : { answer: "模拟解读" },
          });
    }
    return route.abort();
  });
  await web.goto("http://report.test/atom#m01");
  const model = web.frameLocator("#viewer iframe");
  const act = (id) => model.locator("#" + id).click();
  await act("enterCrown");
  await act("energyPause");
  for (const id of ["wholeTurn", "labQuiz"]) {
    await act(id);
    if (id === "labQuiz") {
      await model.locator("#predictions button").nth(1).click();
      await act("wholeTurn");
    }
    await act("openReport");
    await model.getByText("已保存到本机").waitFor();
    await act("rClose");
  }
  await model.locator("#modelNav button").first().click();
  await web.locator("#reportCenter").waitFor();
  for (const width of [320, 390, 480, 621, 768, 920, 1024, 1366]) {
    await web.setViewportSize({ width, height: 768 });
    const bad = await web.locator("#reportCenter").evaluate((el) => {
      const r = el.getBoundingClientRect();
      return (
        r.left < 0 ||
        r.right > innerWidth ||
        r.height < 44 ||
        [...document.querySelectorAll("header button,header h1,header a")].some(
          (other) => {
            const b = other.getBoundingClientRect();
            return (
              other !== el &&
              b.width > 0 &&
              b.right > r.left &&
              b.left < r.right &&
              b.top < r.bottom &&
              b.bottom > r.top
            );
          },
        )
      );
    });
    assert.ok(!bad, "报告入口重叠 " + width);
  }
  await web.screenshot({ path: "dist/report-entry.png" });
  await web.click("#reportCenter");
  await choose(web);
  await web.screenshot({ path: "dist/report-comparison.png" });
  for (const width of [320, 390, 820]) {
    await web.setViewportSize({ width, height: 740 });
    assert.ok(
      await web
        .locator("#rlBody")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
    if (width === 390) await web.screenshot({ path: "dist/report-mobile.png" });
  }
  await web.setViewportSize(options.viewport);
  assert.equal(requests.length, 0);
  await web.click("#rlAI");
  await web.getByText("模拟解读").waitFor();
  assert.equal(requests[0].session, "first");
  assert.match(requests[0].body.text, /A：.*调时0分.*B：.*调时60分/);
  assert.doesNotMatch(JSON.stringify(requests), /data:image|example.test/);
  await web.click("#rlAI");
  await web.getByText("在线 AI 暂不可用", { exact: false }).waitFor();
  await web.click("#rlClose");
  for (const identity of ["second", null, "first"]) {
    user = identity;
    await web.reload();
    await web.click("#reportCenter");
    await web
      .locator("#rlFilter span")
      .filter({ hasText: "最新在前" })
      .waitFor();
    assert.equal(await web.locator(".rlRow").count(), user === "first" ? 2 : 0);
  }
  await web.click("#rlClose");
  await web.goto("http://report.test/atom#v12");
  await act("lab");
  for (const state of ["normal", "failed"]) {
    if (state === "failed") await act(state);
    await act("openReport");
    await model.getByText("已保存到本机").waitFor();
    await act("rClose");
  }
  await model.locator("#modelNav button").first().click();
  await web.click("#reportCenter");
  await web.selectOption("#rlFilter select", "engine");
  await choose(web);
  await web.click("#rlAI");
  await web.getByText("模拟解读").waitFor();
  assert.match(requests.at(-1).body.text, /A：.*正常.*B：.*失火/);
  assert.ok(requests.at(-1).body.ctx.lab.failed);
  assert.deepEqual(errors, []);
  console.log(
    "模拟服务报告库通过 · 按账号和游客隔离，仅主动提交两份摘要，AI 出错保留本地解读",
  );
} finally {
  await browser.close();
}
