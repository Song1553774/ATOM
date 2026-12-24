import { chromium } from "playwright-core";
import { observedAI } from "./ai-observation.js";
import { fixture } from "./account-fixture.js";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
const live = process.argv.includes("--live");
const cleanup = [],
  evidence = { live },
  errors = [];
const { api, base } = await fixture(
  { after: (fn) => cleanup.push(fn) },
  live ? "live" : true,
);
try {
  const browser = await chromium.launch({
    channel: "msedge",
    args: ["--enable-unsafe-swiftshader"],
  });
  cleanup.push(() => browser.close());
  const p = await browser.newPage({
    viewport: { width: 1366, height: 768 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(50000);
  p.on("pageerror", (e) => errors.push(e.message));
  const email = "trial@example.com",
    password = "synthetic-password";
  const auth = async (action) => {
    const r = await api("/api/auth/" + action + "/email", {
      email,
      password,
      name: "实验学员",
    });
    assert.equal(r.status, 200);
    const cookie = r.headers.getSetCookie()[0].split(";")[0];
    const [name, value] = cookie.split("=");
    await p.context().addCookies([{ name, value, url: base }]);
    return cookie;
  };
  let cookie = await auth("sign-up");
  const read = async () => (await api("/api/memory", null, cookie)).json();
  await p.goto(base + "/atom#v12");
  const f = p.frameLocator("iframe");
  const click = (id) => f.locator("#" + id).click();
  await click("ask");
  await click("academyOpen");
  await click("acScan");
  const n = await f.locator("[data-missing]").getAttribute("data-missing");
  await f.locator("#acN").selectOption(n);
  await f.locator("#acGap").selectOption("60");
  await click("acGrade");
  await p.waitForTimeout(800);
  const profile = await read();
  assert.equal(
    profile.next?.skill,
    "rhythm",
    "wrong gap must drive next experiment",
  );
  await api("/api/auth/sign-out", {}, cookie);
  cookie = await auth("sign-in");
  const header = { "x-atom-session": (await read()).session };
  if (live) {
    const ask = async () => {
      const r = await api(
        "/api/plan",
        {
          n: 1,
          text: "仅查学习档案。我之前做单缸失火的最大做功间隔题，错选的具体角度是多少？没有个人记录就说没有记录，不要猜测或推算。",
          ctx: { angle: 0 },
          needMeta: true,
        },
        cookie,
        header,
      );
      return {
        status: r.status,
        model: r.headers.get("X-ATOM-Model"),
        tokens: r.headers.get("X-ATOM-Tokens"),
        answer: r.status === 200 ? (await r.json())?.answer : "",
      };
    };
    const toggle = (enabled) =>
      api("/api/memory", { op: "toggle", enabled }, cookie, header);
    await toggle(false);
    evidence.paused = await ask();
    await toggle(true);
    evidence.enabled = await ask();
    console.log(evidence);
  }
  const pending = p.waitForResponse(
    (r) =>
      r.url() === base + "/api/memory" &&
      r.request().postDataJSON()?.op === "plan",
  );
  await p.goto(base + "/atom#home");
  const res = await observedAI(await pending);
  evidence.next = res.status === 200 ? res.data.next : profile.next;
  console.log(evidence.next);
  await p.locator("#practiceCard:not([hidden])").waitFor();
  await p.screenshot({ path: "dist/practice-home.png" });
  await p.click("#accountButton");
  await p.click("#mastery summary");
  await p
    .locator("#skillList")
    .getByText("做功间隔", { exact: true })
    .waitFor();
  await p.screenshot({ path: "dist/practice-account.png" });
  await p.keyboard.press("Escape");
  await p.click("#startPractice");
  const route = evidence.next.route;
  await f
    .locator(
      {
        fault: "#acScan",
        rhythm: '#topics [data-goal="rhythm"][aria-pressed=true]',
        defense: "#acSample",
      }[route],
    )
    .waitFor();
  await p.goto(base + "/watch");
  await p.setViewportSize({ width: 1280, height: 720 });
  await p.locator("#view[data-time]").waitFor();
  await p.locator("#progress").evaluate((el) => {
    el.value = 1000;
    el.dispatchEvent(new Event("input"));
  });
  await p.locator('#view[data-t="1"]').waitFor();
  await p.mouse.click(840, 474);
  await p.locator('#view[data-highlight="fourth"]').waitFor();
  if (await p.locator("#partAsk").isVisible()) await p.click("#partAsk");
  const q = p.locator("#examples [data-demo]").nth(1);
  evidence.question = await q.textContent();
  await p.screenshot({ path: "dist/practice-part.png" });
  const answered = p.waitForResponse((r) => r.url() === base + "/api/watch");
  await q.click();
  const answer = await observedAI(await answered);
  evidence.watch = {
    status: answer.status,
    answer: answer.status === 200 ? answer.data.answer : "",
  };
  console.log(evidence.watch);
  await p.locator('#view[data-highlight="small"]').waitFor();
  await p
    .locator("#caption")
    .filter({ hasText: evidence.watch.answer || "四轮" })
    .waitFor();
  evidence.highlight = await p.locator("#view").getAttribute("data-highlight");
  await p.screenshot({ path: "dist/practice-demo.png" });
  assert.deepEqual(errors, []);
  assert.ok(evidence.next.online);
  assert.equal(answer.status, 200);
  if (live) {
    assert.match(evidence.paused.answer, /没有|暂无|未.*记录|无.*记录/);
    assert.match(evidence.enabled.answer, /60|六十/);
    assert.match(evidence.watch.answer, /四轮|同轴/);
    assert.doesNotMatch(evidence.watch.answer, /100%|已拆|分层完成/);
  }
  console.log("practice flow passed");
} finally {
  await writeFile(
    "dist/practice-" + (live ? "live" : "mock") + ".json",
    JSON.stringify(evidence, null, 2),
  );
  for (const fn of cleanup.reverse()) await fn();
}
