import test from "node:test";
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
