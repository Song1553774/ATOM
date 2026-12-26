import { test } from "node:test";
import assert from "node:assert/strict";
import { presets } from "./inquiry-spec.js";
import { searchWitness, compareAt } from "./inquiry-search.js";
import { suggestChange } from "./follow-experiment.js";
const propose = (q) => suggestChange(q, searchWitness(q));
test("M01 finds first amount that changes the inference, labels it a new experiment", () => {
  const q = { ...presets.sequence(), range: [0, 0] },
    before = JSON.stringify(q);
  const d = propose(q);
  assert.equal(d.initial, 30);
  assert.equal(d.kind, "initial");
  assert.deepEqual(d.after.values, [60, 60]);
  assert(d.after.holds);
  assert.deepEqual(d.before.values, [30, 60]);
  assert.deepEqual(q.a, d.plan.a);
  assert.deepEqual(q.b, d.plan.b);
  assert.deepEqual(d.plan.range, [30, 30]);
  for (let i = 1; i < 30; i++)
    assert(!compareAt({ ...q, range: [i, i] }, i).holds);
  assert.equal(JSON.stringify(q), before);
});
test("V12 recovers an applicable contrast without counting it as a result in the original half turn", () => {
  const q = { ...presets.phase(), b: [["advance", 180]] };
  const d = propose(q);
  assert.equal(d.kind, "angle");
  assert.deepEqual(d.plan.b, [["advance", 360]]);
  assert(!d.before.applicable);
  assert(d.after.applicable && !d.after.holds);
  assert.deepEqual(d.plan.same, q.same);
  assert.equal(searchWitness(q).status, "empty");
});
test("no contrast from partial scans, empty interventions or hidden-policy tasks", () => {
  assert.equal(suggestChange(presets.clock(), {}), null);
  assert.equal(suggestChange(presets.phase(), { complete: false }), null);
  const q = { ...presets.sequence(), a: [], b: [] };
  assert.equal(propose(q), null);
});
test("when a condition is changed, the conclusion must flip on admissible examples", () => {
  for (const x of [5, 61, 119, 152]) {
    const q = presets.sequence();
    q.a[1][1] = q.b[0][1] = x;
    const d = propose(q);
    assert.equal(d.initial, x);
    assert(d.before.applicable && d.after.applicable);
    assert.notEqual(d.before.holds, d.after.holds);
  }
});
