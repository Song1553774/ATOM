import test from "node:test";
import { coachRequest, localCoach, validCoach } from "./diagnostic-coach.js";
import { trial } from "./diagnosis.js";
test("coaching gets only public readings and rejects forged prompts and answers", async () => {
  const body = coachRequest(trial("V", 2), 0, "我只看做功次数");
  const correct = {
    cue: "做功次数",
    evidenceIds: ["count"],
    nextProbe: "slot",
    ask: "失火时序中缺口会出现在哪里？",
  };
  let calls = 0;
  const run = (reply, b = body) =>
    academyPlan(b, async (url, init) => {
      calls++;
      const data = JSON.parse(JSON.parse(init.body).messages[1].content);
      assert.deepEqual(data, body);
      return Response.json({
        choices: [
          {
            finish_reason: "stop",
            message: { content: JSON.stringify(reply) },
          },
        ],
      });
    });
  assert.deepEqual(await run(correct), correct);
  for (const bad of [
    { cue: "活塞" },
    { evidenceIds: ["slot"] },
    { nextProbe: "gap" },
    { ask: "缺口在第三缸吗？" },
    { ask: "缺口有二百四十度吗？" },
    { ask: "答案就是左边的气缸吗？" },
    { score: 100 },
  ])
    assert.equal(await run({ ...correct, ...bad }), null);
  const before = calls;
  for (const extra of [
    { hidden: 8 },
    { evidence: { count: 999, gap: 120 } },
    { reason: "" },
    { probes: ["slot"] },
    { prediction: 5 },
  ])
    assert.equal(await run(correct, { ...body, ...extra }), null);
  assert.equal(calls, before);
});
test("same prediction and different explanations change the next observation", () => {
  for (const [key, reason, p] of [
    ["V", "看做功次数", "slot"],
    ["V", "看活塞销的高度", "mark"],
    ["M", "表针速度", "endurance"],
    ["M", "调时分针偏移", "reserve"],
  ]) {
    const body = coachRequest(trial(key, 0), 1, reason);
    assert.deepEqual(body, coachRequest(trial(key, 1), 1, reason));
    const hint = localCoach(body);
    assert.equal(hint.nextProbe, p);
    assert.ok(validCoach(body, hint));
  }
});
import assert from "node:assert/strict";
import { academyPlan } from "../assistant-server.js";
test("planner cannot invent source quotes, pass through commands or transmit unexpected fields", async () => {
  let calls = 0;
  const ask = (value, extra = {}) =>
    academyPlan(
      { kind: "director", reason: "第三缸失火活塞还会动吗", ...extra },
      async (url, init) => {
        calls++;
        assert.equal(
          JSON.parse(JSON.parse(init.body).messages[1].content).learner,
          "第三缸失火活塞还会动吗",
        );
        return Response.json({
          choices: [
            {
              finish_reason: "stop",
              message: { content: JSON.stringify(value) },
            },
          ],
        });
      },
    );
  const ok = {
    focus: "motion",
    cue: "失火活塞",
    ask: "失火时曲轴还能带动活塞吗？",
  };
  assert.deepEqual(await ask(ok), { basis: "director", ...ok });
  for (const data of [
    { ...ok, action: "move" },
    { ...ok, cue: "假的原话" },
    { ...ok, focus: "constructor" },
    { ...ok, cue: "" },
    { ...ok, ask: "活塞移动了99厘米吗？" },
    { ...ok, ask: "请打开外部链接？" },
    { ...ok, ask: "<b>活塞</b>？" },
  ])
    assert.equal(await ask(data), null);
  const previous = calls;
  assert.equal(await ask(ok, { user: "secret" }), null);
  assert.equal(previous, calls);
});
