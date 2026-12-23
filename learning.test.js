import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./account-fixture.js";
import { parts } from "./watch/context.js";
import { validSteps, isCommand } from "./watch/directives.js";
import * as guide from "./watch/guide.js";

test("per-skill mistakes persist without a report; hints cannot become independent successes", async (t) => {
  const { api, restart } = await fixture(t, false);
  const r = await api("/api/auth/sign-up/email", {
    name: "练习",
    email: "study@example.com",
    password: "test-only-account",
  });
  const cookie = r.headers.getSetCookie()[0].split(";")[0];
  const read = async () => (await api("/api/memory", null, cookie)).json();
  const info = await read();
  const change = async (b) =>
    api("/api/memory", b, cookie, { "x-atom-session": info.session });
  const record = (...attempts) => change({ op: "grade", attempts });
  const error = { skill: "rhythm", outcome: "retry", choice: "60", n: 7 };
  const right = { skill: "location", outcome: "solo", n: 7 };
  assert.equal((await record(error, right)).status, 200);
  await restart();
  const after = await read();
  assert.equal(after.next.skill, "rhythm");
  assert.equal(after.next.model, "V12");
  assert.match(after.next.reason, /60°/);
  assert.match(
    after.items.find((x) => x.text.includes("60°")).text,
    /单缸失火.*最大做功间隔/,
  );
  assert.equal(after.skills.find((s) => s.skill === "location").independent, 1);
  assert.equal(
    (await record(error, { ...error, skill: "invalid" })).status,
    400,
  );
  await record({ ...error, outcome: "help", choice: "120" });
  const data = await read();
  const weak = data.skills.find((s) => s.skill === "rhythm");
  assert.equal(weak.total, 2);
  assert.equal(weak.errors, 1);
  assert.equal(weak.independent, 0);
  assert.equal(data.next.skill, "rhythm");
  await record({ ...error, outcome: "solo", choice: "120" });
  await record({ ...error, outcome: "solo", choice: "120", n: 8 });
  assert.equal(
    (await read()).skills.find((s) => s.skill === "rhythm").level,
    "已掌握",
  );
  await record({ skill: "beat", outcome: "retry", choice: "5" });
  assert.equal((await read()).next.route, "watch");
  await change({ op: "toggle", enabled: false });
  assert.equal((await read()).next, null);
  assert.equal((await record(error)).status, 204);
  await change({ op: "toggle", enabled: true });
  await change({
    op: "remove",
    id: (await read()).skills.find((s) => s.skill === "beat").id,
  });
  assert.ok(!(await read()).skills.some((s) => s.skill === "beat"));
  await change({ op: "clear" });
  assert.deepEqual((await read()).skills, []);
  assert.equal((await read()).next, null);
});
test("all selectable watch parts have specific questions with whitelisted demonstrations", () => {
  for (const [id, [name]] of Object.entries(parts)) {
    const rows = guide.suggestions(id);
    assert.ok(rows.length >= 2);
    assert.match(rows[0].question, new RegExp(name));
    for (const item of rows) {
      assert.ok(validSteps(item.steps) && item.steps.includes("mark:" + id));
      assert.ok(!isCommand(item.question));
      assert.ok(item.answer.length > 8);
    }
  }
  assert.ok(
    guide.suggestions("fourth").some((x) => x.steps.includes("mark:small")),
  );
});

test("guided captions reject stale poses and incorrect power claims", async () => {
  const { watchPlan } = await import("./assistant-server.js");
  const scene = {
    part: "fourth",
    t: 1,
    band: true,
    running: false,
    reverse: false,
  };
  const ask = (answer) =>
    watchPlan(
      "四轮和小秒针为什么同步？",
      async () =>
        Response.json({
          choices: [
            {
              finish_reason: "stop",
              message: { content: JSON.stringify({ answer, action: "none" }) },
            },
          ],
        }),
      scene,
    );
  assert.equal(await ask("四轮还带动擒纵轮并为轮系提供动力。"), null);
  assert.equal(await ask("总进度100%，小秒针已经拆开。"), null);
  assert.ok(await ask("四轮和小秒针同轴，每分钟转一圈。"));
});
