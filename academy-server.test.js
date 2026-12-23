import test from "node:test";
import assert from "node:assert/strict";
import * as api from "./assistant-server.js";
test("coach discards unexpected fields, refuses answer leakage, restricts replies to text", async () => {
  let calls = 0;
  const send = async (url, init) => {
    calls++;
    const prompt = JSON.parse(init.body).messages.at(-1).content;
    assert.doesNotMatch(prompt, /secret/);
    return Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              answer: "先看发条盒，再找控制节奏的零件。",
              tool: "bad",
            }),
          },
        },
      ],
    });
  };
  assert.equal(await api.academyPlan({ kind: "diagnosis", n: 7 }, send), null);
  assert.equal(
    await api.academyPlan({ kind: "compare", topic: "secret" }, send),
    null,
  );
  assert.equal(calls, 0);
  assert.deepEqual(
    await api.academyPlan({ kind: "compare", topic: "power" }, send),
    { answer: "先看发条盒，再找控制节奏的零件。" },
  );
  assert.equal(calls, 1);
  assert.equal(
    await api.academyPlan({ kind: "compare", topic: "power" }, async () =>
      Response.json({ choices: [] }),
    ),
    null,
  );
});
