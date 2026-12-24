import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parts as watchParts } from "./watch/context.js";
import { localAnswer, suggestions, topics } from "./watch/guide.js";
import { catalog } from "./catalog.js";
import { prompts } from "./part-questions.js";

for (const part of Object.keys(watchParts)) {
  const scene = { part, band: true, running: true, t: 0, reverse: false };
  for (const text of ["它有什么作用？", suggestions(part)[1].question]) {
    const reply = localAnswer(text, scene);
    assert.ok(reply.answer && (reply.action === "none" || topics[reply.action]), part + " - " + text);
  }
}
for (const key of Object.keys(catalog)) assert.ok(prompts(key)[1]?.[1], key);

// Only intercepted, synthetic responses. Never connect the test to a real tutor.
async function verifyContext(b, watch) {
  const page = await b.newPage({
    viewport: { width: 1366, height: 768 },
    reducedMotion: "reduce",
    offline: true,
  });
  page.setDefaultTimeout(12000);
  const pageBody = readFileSync(watch ? "dist/ATOM-M01.html" : "dist/ATOM-V12.html", "utf8").replace(
    '<html lang="zh-CN">',
    '<html lang="zh-CN" ' + (watch ? "data-watch-online" : "data-deepseek") + ">",
  );
  const requests = [];
  let finish;
  const block = new Promise((r) => {
    finish = r;
  });
  await page.route("**/*", async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/") return route.fulfill({ contentType: "text/html", body: pageBody });
    if (pathname !== (watch ? "/api/watch" : "/api/plan")) return route.abort();
    requests.push(route.request().postDataJSON());
    if (requests.length === 2) await block;
    return route
      .fulfill({ json: { answer: "模拟导师回答", ...(watch ? { action: "none" } : {}) } })
      .catch(() => {});
  });
  await page.goto("http://atom.test/");
  await page.locator(watch ? "#view[data-time]" : "#stage[data-section]").waitFor();
  const tutor = page.locator("#homeTutor");
  const input = tutor.locator(".htAsk input");
  await page.mouse.click(watch ? 830 : 848, watch ? 258 : 243);
  await tutor.locator(watch ? "#partName" : "#name").waitFor();
  const ask = async (text) => {
    await input.fill(text);
    await input.press("Enter");
  };
  await ask("这个零件是什么？");
  await tutor.getByText("模拟导师回答").waitFor();
  assert.equal(watch ? requests[0].scene.part : requests[0].ctx.topic, watch ? "bal" : "cover");
  const sent = page.waitForRequest(
    (req) => req.method() === "POST" && req.url().includes(watch ? "/api/watch" : "/api/plan"),
  );
  await ask("它和周围零件怎么配合？");
  await sent;
  await page.locator(watch ? "#partClose" : "#dismiss").click();
  await tutor.locator(".htDemo").waitFor();
  finish();
  await page.waitForTimeout(200);
  assert.equal(requests.length, 2);
  assert.equal((watch ? requests[1] : requests[1].ctx).history.length, 1);
  assert.ok(!(await tutor.locator(".htExchange").isVisible()));
  assert.ok(await input.isEditable());
  console.log((watch ? "M01" : "V12") + " synthetic context and cancellation passed");
  await page.close();
}
const b = await chromium.launch({ channel: "msedge" });
const base = pathToFileURL("dist/ATOM.html").href;
const errors = [];
try {
  for (const key of ["m01", "v12"]) {
    const watch = key === "m01";
    const page = await b.newPage({
      viewport: { width: 1366, height: 768 },
      offline: true,
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(15000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(-240));
    });
    await page.goto(base + "#" + key);
    await page.locator("#viewer:not([inert])").waitFor({ timeout: 60000 });
    const f = page.frameLocator("iframe");
    const shot = async (name) => {
      await page.waitForTimeout(350);
      await page.screenshot({ path: "dist/home-" + key + "-" + name + ".png" });
    };
    const tutor = f.locator("#homeTutor");
    await shot("initial");
    assert.ok(await tutor.isVisible(), key + " inline tutor visible");
    const ask = tutor.locator(".htAsk input");
    const options = tutor.locator(".htList button");
    assert.equal(await options.count(), 3);
    assert.ok(
      await tutor.evaluate(
        (n) =>
          n.scrollHeight <= n.clientHeight + 1 && n.getBoundingClientRect().right < innerWidth * 0.35,
      ),
    );
    assert.ok(await ask.evaluate((n) => n.clientHeight >= 23));
    assert.ok(await f.locator(watch ? "#action" : "#runLab").isVisible());
    const initialTitle = await tutor.locator("h1").boundingBox();
    await options.nth(watch ? 0 : 1).click();
    const reply = tutor.locator(".htAnswer");
    await reply.waitFor();
    assert.match(await reply.textContent(), watch ? /发条/ : /吸入.*压缩.*膨胀.*排出/);
    assert.equal(await f.locator("dialog[open]").count(), 0);
    await shot("reply");
    assert.deepEqual(await tutor.locator("h1").boundingBox(), initialTitle);
    await ask.fill(watch ? "摆轮为什么会振动？" : "活塞的作用是什么？");
    await ask.press("Enter");
    await tutor
      .locator(".htQuestion")
      .filter({ hasText: watch ? "摆轮" : "活塞" })
      .waitFor();
    await tutor.locator(".htFresh").click();
    assert.equal(await options.count(), 3);
    if (!watch) {
      await f.locator("#monitor").click();
      await f.locator("#cylinders").waitFor();
    }
    await page.mouse.click(watch ? 830 : 848, watch ? 258 : 243);
    await page.waitForTimeout(1400);
    await shot("part");
    const picked = tutor.locator(watch ? "#partName" : "#name");
    assert.equal(await picked.textContent(), watch ? "摆轮" : "气门室盖");
    assert.ok(await f.locator(watch ? "#inspection svg" : "#selectionLine").isVisible());
    if (watch) {
      assert.equal(await f.locator("#camera").inputValue(), "balance");
      await options.last().click();
      assert.match(await options.last().textContent(), /恢复正常/);
      await options.last().click();
      assert.match(await options.last().textContent(), /慢放/);
    }
    await options.first().click();
    await reply.waitFor();
    assert.match(await reply.textContent(), watch ? /回复力/ : /凸轮轴/);
    await ask.fill("它有什么作用？");
    await ask.press("Enter");
    assert.match(await reply.textContent(), watch ? /振荡|摆轮/ : /气门室盖|配气机构/);
    await f.locator(watch ? "#partClose" : "#dismiss").click();
    await picked.waitFor({ state: "hidden" });
    await tutor.locator(".htDemo").waitFor();
    if (watch) await f.locator("body:not(.detail)").waitFor();
    await page.mouse.click(watch ? 830 : 848, watch ? 258 : 243);
    await picked.waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(500);
    await shot("narrow-part");
    assert.ok(await f.locator(watch ? "#partCard" : "#inspection").isVisible());
    await page.keyboard.press("Escape");
    await page.waitForTimeout(600);
    await shot("narrow");
    await ask.waitFor();
    await ask.fill(watch ? "摆轮为什么会振动？" : "四冲程是怎么工作的？");
    await ask.press("Enter");
    await reply.waitFor();
    await tutor.locator(".htFresh").click();
    await page.setViewportSize({ width: 1024, height: 650 });
    await shot("compact");
    assert.ok(await tutor.evaluate((n) => n.scrollHeight <= n.clientHeight + 1));
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.waitForTimeout(400);
    await options.first().click();
    await tutor.locator(".htNext button").first().click();
    await f.locator(watch ? "#powerPath.active" : "body.inLab").waitFor();
    await shot("action");
    assert.ok(!(await tutor.isVisible()));
    console.log(key + " home, part, follow-up, mobile and action passed");
    await page.close();
    await verifyContext(b, watch);
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
