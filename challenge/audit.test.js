import { test } from "node:test";
import assert from "node:assert/strict";
import { pack, inspect, summary } from "./audit.js";
import { planFor } from "./director.js";
import { collect } from "./fixtures.js";
function make(n = 4) {
  const task = planFor("motion", n + "缸");
  const samples = [collect(n).map((x) => ({ ...x, playing: false }))];
  return pack([
    {
      samples,
      task,
      prediction: 0,
      user: "private",
      ask: "privacy",
      source: "local",
    },
  ]);
}
test("export has only physical observations and prediction, no free text", () => {
  const data = make();
  assert.doesNotMatch(JSON.stringify(data), /private|privacy|source|user/);
  const batch = inspect(JSON.parse(JSON.stringify(data)));
  assert.equal(batch[0].results[0].n, 4);
  assert.equal(summary(batch)[0].different, 1);
});
test("recomputes all 12 cylinders and refuses altered count, pin, missing slot or recipe", () => {
  for (let i = 1; i <= 12; i++)
    assert.equal(inspect(make(i))[0].results[0].n, i);
  for (const mutate of [
    (s) => (s[0].pin += 1),
    (s) => (s[1].count = 12),
    (s) => (s[1].events[0].missing = true),
    (s) => s.pop(),
  ]) {
    const data = make();
    mutate(data.rounds[0].samples[0]);
    assert.throws(() => inspect(data));
  }
  const data = make();
  data.rounds[0].code = "motion.9";
  assert.throws(() => inspect(data));
});
test("rejects invented conclusions, cross-run data and incomplete batches", () => {
  const data = make();
  assert.throws(() => inspect({ ...data, answer: "pass" }));
  assert.throws(() => inspect({ ...data, rounds: [] }));
  data.rounds[0].samples[0][1].runId++;
  assert.throws(() => inspect(data));
});
