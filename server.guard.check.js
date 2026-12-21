// TASK-008 stage 2: offline guard checks against the assistant HTTP server.
// A fake upstream on 127.0.0.1:4174 stands in for DeepSeek; nothing leaves the
// loopback and no real API key is used or logged. Covers the pre-send budget
// caps, rejection without upstream contact, error metering, timeout cancel and
// the ordinary-assistant adoption path.
import { createServer, request as httpRequest } from "node:http";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { lessonPlan } from "./assistant-server.js";

const HOST = "127.0.0.1:4173";
const ORIGIN = "http://" + HOST;
const BAD_AUTH = "Bearer test-key-not-real";

// ---- Isolated fake upstream. Records every request; refuses to hang forever. ----
const calls = [];
let mode = "valid"; // valid | err500 | err429 | empty | badjson
const lessonDesign = {
  version: 2,
  goal: "motion",
  n: 7,
  hypothesis: "motion_proves_burn",
  observations: ["paired_motion", "combustion_marker"],
  move: "compare",
  questionFocus: "motion_source",
};
const assistantReply = {
  answer:
    "斜杆是连杆：小头随活塞销摆动，大头绕曲柄销转，所以活塞直线运动而曲轴旋转。",
  next: "曲轴转一圈，活塞上下各几次？",
  topic: "rod",
  lesson: ["做功", "排气"],
  contrast: ["做功", "进气"],
};
const upstream = createServer(async (req, res) => {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  let body = {};
  try {
    body = JSON.parse(raw);
  } catch {}
  calls.push({ url: req.url, auth: req.headers.authorization, body, rawLength: raw.length });
  const send = (status, content, finish = "stop") => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        model: "test-model",
        usage: { prompt_tokens: 12, completion_tokens: 34, total_tokens: 46 },
        choices: [{ finish_reason: finish, message: { content } }],
      }),
    );
  };
  if (mode === "err500") return send(500, "");
  if (mode === "err429") return send(429, "");
  if (mode === "empty") return send(200, "");
  if (mode === "badjson") return send(200, "not json");
  let payload = null;
  try {
    payload = JSON.parse(body.messages?.[1]?.content ?? "{}");
  } catch {}
  const isLesson = payload && Object.hasOwn(payload, "lab") && !Object.hasOwn(payload, "ctx");
  send(200, JSON.stringify(isLesson ? lessonDesign : assistantReply));
});
await new Promise((resolve) => upstream.listen(4174, "127.0.0.1", resolve));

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

function post(path, payload, { host = HOST, origin = ORIGIN, ctype = "application/json" } = {}) {
  return new Promise((resolve, reject) => {
    const body = typeof payload === "string" ? payload : JSON.stringify(payload);
    const req = httpRequest(
      {
        host: "127.0.0.1",
        port: 4173,
        path,
        method: "POST",
        headers: {
          Host: host,
          Origin: origin,
          "Content-Type": ctype,
          "Content-Length": Buffer.byteLength(body),
        },
      },
      (res) => {
        let text = "";
        res.setEncoding("utf8");
        res.on("data", (c) => (text += c));
        res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, text }));
      },
    );
    req.on("error", reject);
    req.end(body);
  });
}
function get(path) {
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      { host: "127.0.0.1", port: 4173, path, method: "GET", headers: { Host: HOST } },
      (res) => {
        let text = "";
        res.setEncoding("utf8");
        res.on("data", (c) => (text += c));
        res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, text }));
      },
    );
    req.on("error", reject);
    req.end();
  });
}

const lessonBody = (over = {}) => ({
  text: "第七缸不点火，活塞会停吗",
  ctx: {
    stage: "predict",
    goal: "motion",
    prediction: "",
    hint: 0,
    attempts: 0,
    observed: [],
    rounds: [{ answer: "我看见了", reason: "" }],
    verified: [],
    missing: [],
    lab: { angle: 108, phase: 108, target: 7, failed: false, count: 12, gap: 60, start: 0, pin: 0 },
  },
  ...over,
});
const planBody = (over = {}) => ({
  text: "斜杆是什么，它怎么把活塞和曲轴连起来的？",
  n: 3,
  ctx: { angle: 180 },
  ...over,
});

let server;
try {
  server = await startServer();

  // 1. Home page flags reflect key + online adapter (loopback only).
  const page = await get("/");
  assert.equal(page.status, 200);
  assert.ok(/<html[^>]*data-deepseek/.test(page.text), "key present -> data-deepseek flag");
  assert.ok(/<html[^>]*data-lesson/.test(page.text), "lesson online -> data-lesson flag");

  // 2. Reject before send: guards fire, upstream is never contacted.
  const before = calls.length;
  assert.equal((await post("/api/plan", planBody(), { host: "127.0.0.1:9999" })).status, 403, "host guard");
  assert.equal((await post("/api/nope", lessonBody())).status, 404, "route guard");
  assert.equal((await post("/api/lesson", lessonBody(), { ctype: "text/plain" })).status, 404, "content-type guard");
  assert.equal((await post("/api/lesson", lessonBody(), { origin: "http://evil.example" })).status, 404, "origin guard");
  assert.equal((await post("/api/lesson", lessonBody({ ctx: { ...lessonBody().ctx, stage: "chat" } }))).status, 502, "invalid lesson stage rejected");
  assert.equal((await post("/api/plan", planBody({ text: "x".repeat(201) }))).status, 400, "text over budget");
  assert.equal((await post("/api/plan", planBody({ n: 13 }))).status, 400, "bad cylinder");
  assert.equal((await post("/api/plan", planBody({ ctx: { angle: 999 } }))).status, 400, "angle out of range");
  assert.equal((await post("/api/lesson", "x".repeat(13000))).status, 413, "body over budget");
  assert.equal(calls.length, before, "rejected requests must never reach upstream");

  // 3. Ordinary-assistant happy path: sanitized bounded ctx goes out, answer is adopted.
  const r1 = await post(
    "/api/plan",
    planBody({
      needMeta: true,
      ctx: {
        angle: 180,
        target: 3,
        session: "leak",
        key: "sk-leak",
        token: "jwt-leak",
        events: [{ n: 3 }],
        attack: { p: 1 },
        history: Array.from({ length: 8 }, (_, i) => ({
          question: "q" + i + "问".repeat(40),
          answer: "a" + i + "答".repeat(100),
        })),
      },
    }),
  );
  assert.equal(r1.status, 200);
  assert.deepEqual(JSON.parse(r1.text), assistantReply);
  assert.equal(r1.headers["x-atom-model"], "test-model");
  assert.equal(r1.headers["x-atom-tokens"], "46");
  assert.equal(r1.headers["x-atom-status"], "200");
  assert.equal(r1.headers["authorization"], undefined, "key must never surface in response headers");
  const planSent = calls[calls.length - 1];
  assert.equal(planSent.auth, BAD_AUTH);
  assert.equal(planSent.body.model, "test-model");
  assert.equal(planSent.body.max_tokens, 1000, "plan budget cap");
  assert.deepEqual(planSent.body.response_format, { type: "json_object" });
  const sentPlan = JSON.parse(planSent.body.messages[1].content);
  assert.equal(sentPlan.ctx.history.length, 6, "history trimmed to last six rounds");
  assert.ok(sentPlan.ctx.history[0].question.length <= 200);
  assert.ok(sentPlan.ctx.history[0].answer.length <= 600);
  for (const leaked of ["session", "key", "token", "events", "attack"])
    assert.equal(Object.hasOwn(sentPlan.ctx, leaked), false, "plan ctx leaks " + leaked);
  assert.equal(typeof sentPlan.ctx.phase, "number", "server merges live phase into ctx");

  // 4. Lesson happy path: bounded request, validated design adopted, meta surfaced.
  const r2 = await post("/api/lesson", lessonBody({ needMeta: true }));
  assert.equal(r2.status, 200);
  assert.deepEqual(JSON.parse(r2.text), lessonDesign);
  assert.equal(r2.headers["x-atom-tokens"], "46");
  const lessonSent = calls[calls.length - 1];
  assert.equal(lessonSent.body.model, "test-model");
  assert.equal(lessonSent.body.max_tokens, 400, "lesson budget cap");
  assert.ok(lessonSent.body.messages[0].content.includes("questionFocus"));
  const sentLesson = JSON.parse(lessonSent.body.messages[1].content);
  assert.equal(Object.hasOwn(sentLesson, "session"), false);
  assert.equal(Object.hasOwn(sentLesson, "key"), false);
  assert.equal(sentLesson.lab.target, 7);

  // 5. Error metering at HTTP layer: upstream 4xx/5xx become rejections (502).
  mode = "err429";
  assert.equal((await post("/api/lesson", lessonBody())).status, 502, "rate limit surfaces as rejection");
  mode = "err500";
  assert.equal((await post("/api/lesson", lessonBody())).status, 502);
  mode = "empty";
  assert.equal((await post("/api/lesson", lessonBody())).status, 502);
  mode = "badjson";
  assert.equal((await post("/api/lesson", lessonBody())).status, 502);
  // Invalid upstream output on the assistant path returns null for local fallback.
  assert.equal((await post("/api/plan", planBody())).status, 200);
  assert.equal((await post("/api/plan", planBody())).text, "null", "invalid upstream -> local fallback signal");
  mode = "valid";

  // 6. Direct adapter: metering records real status/tokens, and timeout cancels.
  {
    const metas = [];
    const out = await lessonPlan(lessonBody(), {
      apiKey: "test-key-not-real",
      send: async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          model: "m",
          usage: { total_tokens: 46 },
          choices: [{ finish_reason: "stop", message: { content: JSON.stringify(lessonDesign) } }],
        }),
      }),
      onMeta: (m) => metas.push(m),
    });
    assert.deepEqual(out, lessonDesign);
    assert.equal(metas.length, 1);
    assert.equal(metas[0].status, 200);
    assert.equal(metas[0].totalTokens, 46);
    assert.equal(metas[0].model, "m");
  }
  {
    const metas = [];
    const out = await lessonPlan(lessonBody(), {
      apiKey: "test-key-not-real",
      send: async () => ({ ok: false, status: 429 }),
      onMeta: (m) => metas.push(m),
    });
    assert.equal(out, null);
    assert.equal(metas[0].status, 429, "error metering keeps upstream status");
  }
  {
    const metas = [];
    const started = Date.now();
    const out = await lessonPlan(lessonBody(), {
      apiKey: "test-key-not-real",
      timeout: 400,
      send: (url, init) =>
        new Promise((_, reject) => {
          init.signal?.addEventListener("abort", () =>
            reject(Object.assign(new Error("aborted"), { name: "AbortError" })),
          );
        }),
      onMeta: (m) => metas.push(m),
    });
    assert.equal(out, null);
    assert.ok(Date.now() - started < 3000, "timeout must abort, not hang");
    assert.equal(metas.length, 1);
    assert.equal(metas[0].status, 0, "abort metered as status 0");
  }

  // 7. No request ever leaves loopback, and the upstream only saw the fake key.
  assert.ok(calls.every((c) => c.url.startsWith("/chat/completions")), "fake upstream url");
  assert.ok(calls.every((c) => c.auth === BAD_AUTH), "only the fake key is ever transmitted");
  assert.ok(
    calls.every((c) => !JSON.stringify(c.body).includes("sk-leak") && !JSON.stringify(c.body).includes("jwt-leak")),
    "sensitive shapes never leave",
  );

  // 8. Disabled by default + no key: adapter inert without upstream contact.
  const beforeDisabled = calls.length;
  await stop(server);
  server = await startServer({ ATOM_LESSON_ONLINE: "0" });
  assert.equal((await post("/api/lesson", lessonBody())).status, 204, "lesson disabled -> 204");
  assert.equal(/<html[^>]*data-lesson/.test((await get("/")).text), false, "lesson flag absent when disabled");
  await stop(server);
  server = await startServer({ DEEPSEEK_API_KEY: "" });
  assert.equal((await post("/api/plan", planBody())).status, 204, "no key -> 204");
  assert.equal((await post("/api/lesson", lessonBody())).status, 204, "no key lesson -> 204");
  assert.equal(calls.length, beforeDisabled, "no-key/disabled servers never contact upstream");

  console.log(
    "server guard checks passed · upstream calls:",
    calls.length,
    "· external: 0 · rejected-before-send:",
    before,
  );
} finally {
  if (server) await stop(server).catch(() => {});
  upstream.close();
}
