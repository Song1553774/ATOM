import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { fixture } from "./account-fixture.js";

test("gallery guest, signup, cross-model recall, logout and sign-in", async (t) => {
  const { base, calls } = await fixture(t);
  const browser = await chromium.launch({
    channel: "msedge",
    args: ["--enable-unsafe-swiftshader"],
  });
  t.after(() => browser.close());
  const p = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 1366, height: 768 },
  });
  const errors = [];
  p.on("pageerror", (err) => errors.push(err.message));
  await p.goto(base + "/atom");
  assert.ok(
    await p.locator("#accountButton").count(),
    "online gallery needs an account entry",
  );
  p.setDefaultTimeout(60000);
  await p.click("#accountButton");
  await p.click("#guestMode");
  await p.click("#accountButton");
  await p.click("#modeSwitch");
  await p.fill("#displayName", "小陈");
  const fill = async () => {
    await p.fill("#accountEmail", "chen@example.com");
    await p.fill("#accountPassword", "a-test-password-888");
  };
  await fill();
  await p.screenshot({ path: "dist/account-signup.png" });
  await p.click("#accountSubmit");
  await p.locator("#accountButton").filter({ hasText: "小陈" }).waitFor();
  await p.click("#accountButton");
  await p.fill("#preference", "喜欢慢动作演示");
  await p.click("#savePreference");
  await p.getByText("喜欢慢动作演示", { exact: true }).waitFor();
  await p.keyboard.press("Escape");
  await p.click("#m01Link");
  await p.click("#explore");
  const f = p.frameLocator("iframe");
  await f.locator("#guide").click();
  await f.locator("#query").fill("摆轮有什么用？");
  const saved = p.waitForResponse(
    (r) => r.url() === base + "/api/memory" && r.request().method() === "POST",
  );
  await f.locator("#send").click();
  assert.equal((await saved).status(), 200);
  assert.match(JSON.stringify(calls.at(-1)), /喜欢慢动作演示/);
  await p.goto(base + "/atom#v12");
  await f.locator("#ask").click();
  await f.locator("#question").fill("连杆是干什么的？");
  const logged = p.waitForResponse(
    (r) => r.url() === base + "/api/memory" && r.request().method() === "POST",
  );
  await f.locator("#question").press("Enter");
  assert.equal((await logged).status(), 200);
  assert.match(JSON.stringify(calls.at(-1)), /问过关于摆轮的问题/);
  await p.goto(base + "/atom");
  await p.click("#accountButton");
  await p.getByText("问过关于连杆的问题", { exact: true }).waitFor();
  await p.screenshot({ path: "dist/account-memory.png" });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({ path: "dist/account-mobile.png" });
  assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  await p.click("#signOut");
  await p.locator("#accountButton").filter({ hasText: "登录" }).waitFor();
  await p.click("#accountButton");
  assert.equal(await p.getByText("喜欢慢动作演示").count(), 0);
  await fill();
  await p.click("#accountSubmit");
  await p.locator("#accountButton").filter({ hasText: "小陈" }).waitFor();
  await p.click("#accountButton");
  await p.getByText("问过关于摆轮的问题", { exact: true }).waitFor();
  await p.click("#memoryToggle");
  await p.locator("#preference:disabled").waitFor({ state: "attached" });
  await p.click("#clearMemory");
  await p.click("#confirmClear");
  await p.locator("#memoryList:empty").waitFor({ state: "attached" });
  assert.deepEqual(errors, []);
});

test("local tutor saves explicit preferences and recalls the last review without a model key", async (t) => {
  const { base, api, calls } = await fixture(t, false);
  const browser = await chromium.launch({
    channel: "msedge",
    args: ["--enable-unsafe-swiftshader"],
  });
  t.after(() => browser.close());
  const p = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 1366, height: 768 },
  });
  p.setDefaultTimeout(60000);
  const signup = await api("/api/auth/sign-up/email", {
    name: "学生",
    email: "local@example.com",
    password: "test-password",
  });
  const [name, value] = signup.headers
    .getSetCookie()[0]
    .split(";")[0]
    .split("=");
  await p.context().addCookies([{ name, value, url: base }]);
  await p.goto(base + "/");
  await p.click("#ask");
  await p.fill("#question", "请记住，我喜欢慢动作讲解");
  await p.press("#question", "Enter");
  await p.locator("#answer").filter({ hasText: "已记住" }).waitFor();
  await p.click("#hideAI");
  await p.click("#lab");
  await p.click("#startLesson");
  await p.fill("#student", "直接讲原理");
  await p.press("#student", "Enter");
  const response = p.waitForResponse(
    (r) => r.url() === base + "/api/memory" && r.request().method() === "POST",
  );
  await p.click("#lessonReport");
  assert.equal((await response).status(), 200);
  await p.goto(base + "/watch");
  await p.click("#guide");
  await p.fill("#query", "我上次学了什么？");
  await p.click("#send");
  await p.locator("#answer").filter({ hasText: "尚未独立验证" }).waitFor();
  assert.match(await p.innerText("#answer"), /喜欢慢动作讲解/);
  assert.equal(calls.length, 0);
});
