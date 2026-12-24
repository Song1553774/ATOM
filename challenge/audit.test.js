import { test } from "node:test";
import { inspectBatch } from "./evidence-batch.js";

function blindRecord() {
  return {
    key: "V",
    seed: 0,
    first: 0,
    basis: "count",
    hint: true,
    observed: { count: 11, slot: 240 },
    proof: "slot",
    final: 3,
    roundId: crypto.randomUUID(),
    reason: "private",
    user: "learner",
  };
}
test("batch preserves independent equal observations, flags v1, canonicalizes keys, quarantines all conflicts", () => {
  const a = blindRecord(),
    b = blindRecord(),
    one = pack([], [a]),
    two = pack([], [b]);
  assert.equal(one.schema, "ATOM.evidence.2");
  assert.doesNotMatch(JSON.stringify(one), /learner|private|reason|user/);
  const reordered = JSON.stringify(
    one,
    Object.keys({ ...one, ...one.rounds[0], ...a.observed }).reverse(),
  );
  const files = [one, JSON.parse(reordered), two, make(), make(), {}].map((d) =>
    JSON.stringify(d),
  );
  const r = inspectBatch(files);
  assert.deepEqual(
    [r.rows.length, r.duplicates, r.suspect, r.conflicts, r.bad.length],
    [3, 1, 1, 0, 1],
  );
  assert.equal(r.groups[0].code, "train.V");
  assert.equal(r.groups[0].assisted, 2);
  const alt = pack([], [{ ...a, hint: false }]);
  const c = inspectBatch([...files, JSON.stringify(alt)]);
  assert.equal(c.conflicts, 1);
  assert.equal(c.rows.length, 2);
  assert.throws(() => inspectBatch(Array(31).fill("{}")));
  assert.equal(inspectBatch([" ".repeat(2000001)]).bad.length, 1);
});
test("one impossible sensor value or unrecognized field invalidates whole file", () => {
  const good = pack([], [blindRecord(), blindRecord()]);
  for (const change of [
    { observed: { slot: 540 } },
    { roundId: "not-random" },
    { user: "bad" },
    { hint: 1 },
    { proof: "mark" },
    { seed: 6 },
    { final: 5 },
    { initial: { count: 12 } },
  ]) {
    const data = structuredClone(good);
    Object.assign(data.rounds[1], change);
    assert.throws(() => inspect(data));
    const b = inspectBatch([JSON.stringify(data)]);
    assert.equal(b.rows.length, 0);
    assert.equal(b.bad.length, 1);
  }
});
test("ordinary v2 rounds keep original identity when exported twice", () => {
  const task = planFor("motion", "3缸"),
    samples = [collect(3).map((s) => ({ ...s, playing: false }))];
  const r = { task, samples, prediction: 0, roundId: crypto.randomUUID() };
  const data = pack([r]);
  assert.equal(data.schema, "ATOM.evidence.2");
  assert.deepEqual(data, pack([r]));
  const b = inspectBatch([
    JSON.stringify(data),
    JSON.stringify(pack([r], [blindRecord()])),
  ]);
  assert.equal(b.rows.length, 2);
  assert.equal(b.duplicates, 1);
});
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
