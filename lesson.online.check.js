import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";

// Isolated fake upstream. It never leaves 127.0.0.1 and records what the adapter sent.
const calls = [];
let mode = "valid";
const upstreamServer = createServer(async (req, res) => {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  let body = {};
  try {
    body = JSON.parse(raw);
  } catch {}
  calls.push({ body, headers: req.headers });
  const reply = (status, content, finish = "stop") => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        model: "test-model",
        usage: { prompt_tokens: 12, completion_tokens: 89, total_tokens: 101 },
        choices: [{ finish_reason: finish, message: { content } }],
      }),
    );
  };
  if (mode === "error") return reply(500, "");
  if (mode === "empty") return reply(200, "");
  if (mode === "truncated")
    return reply(200, '{"version":2}', "length");
  if (mode === "invalid")
    return reply(
      200,
      JSON.stringify({
        version: 2,
        goal: "motion",
        n: 7,
        hypothesis: "motion_stops",
        observations: ["teleport"],
        move: "design",
        questionFocus: "evidence_of_combustion",
      }),
    );
  const plan = {
    version: 2,
    goal: "motion",
    n: 7,
    hypothesis: "unknown",
    observations: ["paired_motion", "combustion_marker"],
    move: "compare",
    questionFocus: "motion_source",
  };
  reply(200, JSON.stringify(plan));
});
await new Promise((resolve) => upstreamServer.listen(4174, "127.0.0.1", resolve));

function startServer(extra = {}) {
  const child = spawn(process.execPath, ["assistant-server.js"], {
    env: {
      ...process.env,
      DEEPSEEK_API_KEY: "test-key-not-real",
      DEEPSEEK_API_URL: "http://127.0.0.1:4174/chat/completions",
      DEEPSEEK_MODEL: "test-model",
      ATOM_LESSON_ONLINE: "1",
      ...extra,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  return new Promise((resolve, reject) => {
    let out = "";
    child.stdout.on("data", (d) => {
      out += d;
      if (out.includes("127.0.0.1:4173")) setTimeout(() => resolve(child), 120);
    });
    child.stderr.on("data", (d) => process.stderr.write(d));
    child.on("exit", (code) => reject(Error("server exited " + code)));
    setTimeout(() => reject(Error("server start timeout")), 8000);
  });
}
const stop = (child) =>
  new Promise((resolve) => {
    child.once("exit", resolve);
    child.kill();
  });

const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
let server = await startServer();
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  await p.emulateMedia({ reducedMotion: "reduce" });
  const external = [];
  p.on("request", (r) => {
    if (!r.url().startsWith("http://127.0.0.1:4173")) external.push(r.url());
  });
  p.on("pageerror", (e) => {
    throw e;
  });
  await p.goto("http://127.0.0.1:4173/");
  assert.equal(await p.evaluate(() => document.documentElement.hasAttribute("data-lesson")), true);
  assert.equal(await p.textContent("#source"), "在线就绪");
  const read = () => p.evaluate(() => window.ATOMLab.read());
  const snap = () => p.evaluate(() => window.ATOMTeaching.snapshot());
  const stage = (s) =>
    p.waitForFunction((x) => window.ATOMTeaching.snapshot().stage === x, s, {
      timeout: 20000,
    });
  const choose = (t) =>
    p.locator("#responses").getByText(t, { exact: true }).click();

  // 1. Full browser path: request -> server -> adapter -> validation -> execution.
  await p.click("#lab");
  await p.click("#startLesson");
  // Exercise the paired animation substitution on an explicit viewing request.
  await p.fill("#student", "想并排看");
  await p.press("#student", "Enter");
  await stage("plan");
  let s = await snap();
  assert.equal(s.source, "在线适配器");
  assert.deepEqual(s.design.observations, ["paired_motion", "combustion_marker"]);
  assert.equal(s.design.questionFocus, "motion_source");
  assert.equal(calls.length, 1);
  const sent = calls[0];
  assert.equal(sent.body.model, "test-model");
  assert.deepEqual(sent.body.response_format, { type: "json_object" });
  assert.ok(sent.body.messages[0].content.includes("questionFocus"));
  const payload = JSON.parse(sent.body.messages[1].content);
  assert.equal(payload.n, 7);
  assert.equal(Object.hasOwn(payload, "session"), false);
  assert.equal(Object.hasOwn(payload, "key"), false);
  await p.screenshot({ path: "dist/t3-online-plan.png" });

  // 2. The validated plan drives the 3D lab, not only the text.
  await choose("开始验证");
  await stage("review");
  s = await snap();
  assert.equal(s.runs.length, 2);
  assert.equal(s.runs[0].id, "piston_height");
  assert.equal(s.runs[0].substitutedFrom, "paired_motion");
  assert.equal(s.runs[1].id, "combustion_marker");
  assert.equal((await read()).failed, true);
  const review = await p.textContent("#lessonText");
  assert.ok(review.includes("销高"));
  assert.ok(review.includes("谁带动的"));
  await p.screenshot({ path: "dist/t3-online-review.png" });

  // 3. Invalid model output falls back locally and is recorded, never partly run.
  mode = "invalid";
  await p.click("#lessonReport");
  await p.fill("#student", "换一种拆法");
  await p.press("#student", "Enter");
  await p.waitForFunction(
    () => window.ATOMTeaching.snapshot().source === "本地回退",
  );
  s = await snap();
  assert.equal(s.source, "本地回退");
  assert.equal(s.rejected, "服务端未采用");
  assert.notEqual(s.design.observations[0], "teleport");
  assert.equal(calls.length, 2);

  // 4. Upstream failure surfaces as a local fallback, not as an error page.
  mode = "error";
  await p.fill("#student", "再看看");
  await p.press("#student", "Enter");
  await p.waitForFunction(() => window.ATOMTeaching.snapshot().source === "本地回退");
  assert.equal(calls.length, 3);
  mode = "empty";
  await p.fill("#student", "再问一次");
  await p.press("#student", "Enter");
  await p.waitForTimeout(600);
  assert.equal((await snap()).source, "本地回退");
  mode = "truncated";
  await p.fill("#student", "还问");
  await p.press("#student", "Enter");
  await p.waitForTimeout(600);
  assert.equal((await snap()).source, "本地回退");

  // 5. Closing the panel while a request is in flight discards the late reply.
  mode = "valid";
  await p.fill("#student", "慢一点的那种");
  await p.press("#student", "Enter");
  await p.click("#leaveLesson");
  const before = await snap();
  await p.waitForTimeout(1200);
  assert.equal((await snap()).stage, before.stage);
  assert.deepEqual(await snap(), before);


  // 5b. needMeta=true surfaces model/tokens/ms/status as X-ATOM-* headers; the key never leaks.
  const lessonMeta = await p.evaluate(async () => {
    const r = await fetch("/api/lesson", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://127.0.0.1:4173" },
      body: JSON.stringify({
        text: "第七缸不点火，活塞会停吗",
        needMeta: true,
        ctx: {
          stage: "predict",
          goal: "motion",
          prediction: "",
          hypothesis: "motion_stops",
          observed: [],
          hint: 0,
          attempts: 0,
          lab: {
            angle: 108,
            phase: 108,
            target: 7,
            failed: false,
            count: 12,
            gap: 60,
            start: 0,
            pin: 0,
          },
        },
      }),
    });
    return {
      status: r.status,
      model: r.headers.get("x-atom-model"),
      tokens: r.headers.get("x-atom-tokens"),
      ms: r.headers.get("x-atom-ms"),
      st: r.headers.get("x-atom-status"),
      auth: String(r.headers.get("authorization") ?? ""),
    };
  });
  assert.equal(lessonMeta.status, 200);
  assert.equal(lessonMeta.model, "test-model");
  assert.ok(Number(lessonMeta.tokens) > 0, "X-ATOM-Tokens header");
  assert.ok(Number(lessonMeta.ms) >= 0, "X-ATOM-Ms header");
  assert.equal(lessonMeta.st, "200");
  assert.equal(lessonMeta.auth, "");

  // 5c. /api/plan filters ctx through planCtx: secret-shaped fields never reach upstream.
  const planRes = await p.evaluate(async () => {
    const r = await fetch("/api/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://127.0.0.1:4173" },
      body: JSON.stringify({
        text: "第七缸失火",
        n: 7,
        ctx: {
          angle: 108,
          target: 7,
          session: "should-not-leak",
          key: "sk-should-not-leak",
          token: "jwt-should-not-leak",
          events: [{ n: 1 }],
          attack: { payload: "x" },
        },
      }),
    });
    return { status: r.status };
  });
  assert.equal(planRes.status, 200);
  const planSent = calls[calls.length - 1];
  const planPayload = JSON.parse(planSent.body.messages[1].content);
  const planCtxOut = planPayload.ctx ?? planPayload;
  assert.equal(Object.hasOwn(planCtxOut, "session"), false);
  assert.equal(Object.hasOwn(planCtxOut, "key"), false);
  assert.equal(Object.hasOwn(planCtxOut, "token"), false);
  assert.equal(Object.hasOwn(planCtxOut, "events"), false);
  assert.equal(Object.hasOwn(planCtxOut, "attack"), false);
  assert.equal(planSent.body.model, "test-model");
  assert.deepEqual(planSent.body.response_format, { type: "json_object" });
  // Even when connected, phase calculations belong to the local engine.
  const beforePhase = calls.length;
  await p.reload();
  await p.click("#ask");
  for (const [input, expected] of [
    ["一缸进气的时候七缸在干什么", "360°–420° 排气，420°–540° 进气"],
    ["二缸排气时三缸在干什么", "（在 60° 处切换）"],
  ]) {
    await p.fill("#question", input);
    await p.press("#question", "Enter");
    await p.waitForFunction(() => !document.querySelector("#answer").textContent.startsWith("正在结合当前模型分析"));
    assert.equal(calls.length, beforePhase);
    assert.equal(await p.textContent("#source"), "本地课程");
    assert.ok((await p.textContent("#answer")).includes(expected));
    assert.equal(await p.locator("#pair").isVisible(), false);
  }
  // 6. No request ever leaves 127.0.0.1.
  assert.deepEqual(external, []);
  console.log(
    "online lesson path passed · upstream calls:",
    calls.length,
    "· external:",
    external.length,
  );
} finally {
  await browser.close();
  await stop(server);
  upstreamServer.close();
}

// 7. Disabled by default: without ATOM_LESSON_ONLINE the page has no online lesson flag.
server = await startServer({ ATOM_LESSON_ONLINE: "0" });
try {
  const browser2 = await chromium.launch({
    channel: "msedge",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await browser2.newPage();
    await p.goto("http://127.0.0.1:4173/");
    assert.equal(
      await p.evaluate(() => document.documentElement.hasAttribute("data-lesson")),
      false,
    );
    assert.equal(await p.evaluate(() => document.documentElement.hasAttribute("data-deepseek")), true);
    const status = await p.evaluate(async () => {
      const r = await fetch("/api/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "http://127.0.0.1:4173" },
        body: JSON.stringify({ text: "第七缸失火" }),
      });
      return r.status;
    });
    assert.equal(status, 204);
    console.log("lesson adapter disabled by default passed");
  } finally {
    await browser2.close();
  }
} finally {
  await stop(server);
}