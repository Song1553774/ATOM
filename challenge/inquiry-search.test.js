import test from "node:test";

test("typed conjunction, intervals, signed differences, signs and threshold order use frame evidence", async () => {
  const { validateQuestion, validateExperiment } = await import(
    "./inquiry-spec.js"
  );
  const q = { ...presets.sequence(), range: [0, 0] },
    advanced = (op, limits) => ({ ...q, op, limits });
  assert.equal(searchWitness(advanced("band", [30, 60])).status, "holds");
  assert.equal(searchWitness(advanced("delta", [-30, -30])).status, "holds");
  assert.equal(
    searchWitness(advanced("delta", [30, 30])).status,
    "counterexample",
  );
  assert.equal(searchWitness(advanced("before", [50])).status, "holds");
  assert.deepEqual(
    searchWitness(advanced("before", [50])).example.reached,
    [1, 2],
  );
  assert.equal(searchWitness(advanced("before", [61])).status, "empty");
  assert.equal(
    searchWitness({
      ...presets.phase(),
      test: "direction",
      same: ["pin"],
      op: "sign",
    }).status,
    "holds",
  );
  for (const t of [
    advanced("band", [70, 30]),
    advanced("delta", [1]),
    advanced("before", [Infinity]),
    { ...presets.phase(), op: "sign" },
    advanced("eq", []),
  ])
    assert.ok(!validateQuestion(t).ok);
  assert.ok(
    !validateExperiment(advanced("band", [1, 3]), advanced("band", [1, 4])).ok,
  );
});
import assert from "node:assert/strict";
import { presets } from "./inquiry-spec.js";
import { searchWitness, checkRevision } from "./inquiry-search.js";
test("saturationBothEnds", () => {
  const q = presets.sequence(),
    r = searchWitness(q);
  assert.equal(r.status, "counterexample");
  assert.equal(r.support, 511);
  assert.equal(r.failed, 90);
  assert.equal(r.coverage, 601);
  assert.deepEqual(
    r.bounds.map((x) => [x.lo, x.hi, x.state]),
    [
      [0, 29, "conflict"],
      [30, 540, "same"],
      [541, 600, "conflict"],
    ],
  );
  assert.equal(checkRevision(q, [30, 540]).status, "holds");
  assert.deepEqual(
    searchWitness({ ...q, range: [570, 570] }).witness.values,
    [570, 600],
  );
  assert.equal(searchWitness(presets.phase()).status, "counterexample");
});
test("falsePremise and budgetInterrupted", () => {
  const q = presets.phase();
  assert.equal(searchWitness({ ...q, same: ["stage"] }).status, "empty");
  const r = searchWitness({ ...presets.sequence(), range: [30, 600] }, 4);
  assert.equal(r.status, "partial");
  assert.ok(!r.complete);
  assert.equal(r.coverage, 2);
});
test("noSecondVariable", () => {
  assert.throws(() => checkRevision(presets.phase(), [0, 721]));
  assert.throws(() =>
    searchWitness({ ...presets.phase(), b: [["select", 2]] }),
  );
});
