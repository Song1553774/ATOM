import test from "node:test";
import assert from "node:assert/strict";
import {
  lessonPlan,
  lessonPrompt,
  validLessonRequest,
} from "./assistant-server.js";
import { VERSION } from "./lesson-protocol.js";

const lab = {
  angle: 108,
  phase: 108,
  target: 7,
  failed: false,
  count: 12,
  gap: 60,
  start: 0,
  pin: 0,
};
const request = {
  text: "第七缸不点火，活塞会停吗",
  ctx: { stage: "predict", goal: "motion", prediction: "", hint: 0, attempts: 0, observed: [], rounds: [{answer: "我看到了缺口", reason: ""}], verified: ["event_gap"], missing: ["adjacent_events"], lab },
};
const design = {
  version: VERSION,
  goal: "motion",
  n: 7,
  hypothesis: "motion_stops",
  observations: ["combustion_marker", "piston_height"],
  move: "design",
  questionFocus: "evidence_of_combustion",
};
const reply = (content, finish = "stop", ok = true) => ({
  ok,
  status: ok ? 200 : 429,
  json: async () => ({ choices: [{ finish_reason: finish, message: { content } }] }),
});
function transport(response, sink) {
  return async (url, init) => {
    sink.url = url;
    sink.init = init;
    sink.body = JSON.parse(init.body);
    if (response instanceof Error) throw response;
    return response;
  };
}

test("adapter is inert without a key", async () => {
  let called = false;
  const result = await lessonPlan(request, {
    apiKey: "",
    send: async () => {
      called = true;
    },
  });
  assert.equal(result, null);
  assert.equal(called, false);
});

test("adapter sends a bounded JSON-mode request and returns a validated plan", async () => {
  const sink = {};
  const result = await lessonPlan(request, {
    apiKey: "test-key-not-real",
    endpoint: "https://api.deepseek.com/chat/completions",
    model: "deepseek-flash",
    send: transport(reply(JSON.stringify(design)), sink),
  });
  assert.deepEqual(result, design);
  assert.equal(sink.url, "https://api.deepseek.com/chat/completions");
  assert.equal(sink.init.method, "POST");
  assert.equal(sink.init.headers.Authorization, "Bearer test-key-not-real");
  assert.equal(sink.body.model, "deepseek-flash");
  assert.deepEqual(sink.body.response_format, { type: "json_object" });
  assert.ok(sink.body.temperature <= 0.3);
  assert.ok(sink.body.max_tokens <= 600);
  assert.equal(sink.body.messages.length, 2);
  assert.equal(sink.body.messages[0].role, "system");
  assert.ok(sink.body.messages[0].content.includes("questionFocus"));
  assert.ok(sink.body.messages[0].content.includes("禁止"));
  const payload = JSON.parse(sink.body.messages[1].content);
  for (const key of ["rounds", "verified", "missing"]) assert.deepEqual(payload[key], request.ctx[key]);
  assert.equal(payload.n, 7);
  assert.equal(payload.lab.angle, 108);
  assert.equal(Object.hasOwn(payload, "session"), false);
  assert.equal(sink.body.stream, undefined);
});

test("adapter rejects truncated, empty, non-JSON and oversized responses", async () => {
  const cases = [
    reply(JSON.stringify(design), "length"),
    reply(""),
    reply("   "),
    reply("not json"),
    reply("```json\n{}\n```"),
    reply(JSON.stringify(design)).json && { ok: true, json: async () => ({ choices: [] }) },
    reply("x".repeat(2001)),
  ];
  for (const response of cases) {
    assert.equal(
      await lessonPlan(request, {
        apiKey: "test-key-not-real",
        send: transport(response, {}),
      }),
      null,
    );
  }
});

test("adapter rejects HTTP errors and transport exceptions", async () => {
  assert.equal(
    await lessonPlan(request, {
      apiKey: "test-key-not-real",
      send: transport(reply(JSON.stringify(design), "stop", false), {}),
    }),
    null,
  );
  assert.equal(
    await lessonPlan(request, {
      apiKey: "test-key-not-real",
      send: transport(Error("timeout"), {}),
    }),
    null,
  );
  assert.equal(
    await lessonPlan(request, {
      apiKey: "test-key-not-real",
      send: async () => {
        throw new DOMException("aborted", "AbortError");
      },
    }),
    null,
  );
});

test("adapter rejects model output that breaks the protocol", async () => {
  const bad = [
    { ...design, code: "lab.command" },
    { ...design, observations: ["teleport"] },
    { ...design, observations: ["combustion_marker", "combustion_marker"] },
    { ...design, observations: [] },
    { ...design, move: "run" },
    { ...design, n: 1 },
    { ...design, version: 1 },
    { ...design, questionFocus: "score" },
  ];
  for (const plan of bad)
    assert.equal(
      await lessonPlan(request, {
        apiKey: "test-key-not-real",
        send: transport(reply(JSON.stringify(plan)), {}),
      }),
      null,
      JSON.stringify(plan),
    );
});

test("request builder whitelists context and drops unknown fields", () => {
  const bounded = validLessonRequest({
    text: "  第七缸失火  ",
    ctx: {
      ...request.ctx,
      key: "leak",
      session: { rows: [] },
      lab: { ...lab, events: [{ n: 7 }], token: "x" },
    },
  });
  assert.equal(bounded.text, "第七缸失火");
  assert.equal(bounded.lab.target, 7);
  assert.equal(Object.hasOwn(bounded, "key"), false);
  assert.equal(Object.hasOwn(bounded, "session"), false);
  assert.equal(Object.hasOwn(bounded.lab, "events"), false);
  assert.equal(Object.hasOwn(bounded.lab, "token"), false);
  for (const bad of [
    null,
    { text: "", ctx: request.ctx },
    { text: "x".repeat(201), ctx: request.ctx },
    { text: "ok", ctx: { ...request.ctx, stage: "chat" } },
    { text: "ok", ctx: { ...request.ctx, lab: { ...lab, angle: Number.NaN } } },
    { text: "ok", ctx: { ...request.ctx, lab: { ...lab, angle: 900 } } },
    { text: "ok", ctx: { ...request.ctx, lab: { ...lab, target: 13 } } },
    { text: "ok", ctx: { ...request.ctx, goal: "power" } },
  ])
    assert.equal(validLessonRequest(bad), null);
});

test("system prompt states enums, limits and prohibitions", () => {
  for (const id of [
    "motion",
    "rhythm",
    "repeat",
    "combustion_marker",
    "paired_motion",
    "piston_height",
    "event_gap",
    "pulse_timeline",
    "adjacent_events",
    "valve_state",
    "motion_continues",
    "rhythm_gap_shorter",
    "questionFocus",
    "禁止",
  ])
    assert.ok(lessonPrompt.includes(id), id);
  assert.equal(lessonPrompt.includes("sk-"), false);
  assert.equal(lessonPrompt.includes("DEEPSEEK_API_KEY"), false);
});

test("defaults to the DeepSeek official endpoint when env overrides are unset", async () => {
  const prevUrl = process.env.DEEPSEEK_API_URL;
  const prevModel = process.env.DEEPSEEK_MODEL;
  delete process.env.DEEPSEEK_API_URL;
  delete process.env.DEEPSEEK_MODEL;
  try {
    const sink = {};
    const result = await lessonPlan(request, {
      apiKey: "test-key-not-real",
      send: transport(reply(JSON.stringify(design)), sink),
    });
    assert.deepEqual(result, design);
    assert.equal(sink.url, "https://api.deepseek.com/chat/completions");
    assert.equal(sink.body.model, "deepseek-flash");
  } finally {
    if (prevUrl !== undefined) process.env.DEEPSEEK_API_URL = prevUrl;
    else delete process.env.DEEPSEEK_API_URL;
    if (prevModel !== undefined) process.env.DEEPSEEK_MODEL = prevModel;
    else delete process.env.DEEPSEEK_MODEL;
  }
});
