import test from "node:test";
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
