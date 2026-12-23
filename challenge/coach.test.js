import test from "node:test";
import assert from "node:assert/strict";
import { academyPlan } from "../assistant-server.js";
import { askCoach, challengeGuide } from "./coach.js";
test("only a permitted hint can return, no user data in prompts", async () => {
  let count = 0;
  const request = { kind: "challenge", model: "m01", mistake: "hands" };
  const reply = (focus) => async () => {
    count++;
    return Response.json({
      choices: [
        {
          finish_reason: "stop",
          message: { content: JSON.stringify({ focus }) },
        },
      ],
    });
  };
  assert.equal(
    await academyPlan({ ...request, text: "private" }, reply("tick")),
    null,
  );
  assert.equal(
    await academyPlan({ ...request, model: "v12" }, reply("tick")),
    null,
  );
  assert.equal(count, 0);
  assert.equal(await academyPlan(request, reply("override")), null);
  assert.match((await academyPlan(request, reply("tick"))).answer, /小秒针/);
});
test("late, invalid, cancelled and timed-out hints fall back", async () => {
  const controller = new AbortController();
  const send = async () =>
    Response.json({ focus: "tick", answer: "replace facts" });
  assert.equal(
    await askCoach("m01", "hands", controller.signal, send),
    challengeGuide("m01", "hands").questions.tick,
  );
  assert.equal(
    await askCoach("m01", "hands", controller.signal, async () =>
      Response.json({ focus: "rogue" }),
    ),
    null,
  );
  controller.abort();
  assert.equal(await askCoach("m01", "hands", controller.signal, send), null);
  assert.equal(
    await askCoach(
      "m01",
      "hands",
      new AbortController().signal,
      (_, o) =>
        new Promise((_, reject) =>
          o.signal.addEventListener("abort", () => reject(Error())),
        ),
      15,
    ),
    null,
  );
});
