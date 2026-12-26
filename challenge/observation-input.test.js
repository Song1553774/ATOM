import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateData, sampleData, reviewData } from "./observation-input.js";
test("V12 classroom data preserves conflict instead of nearest-mode guessing", () => {
  const a = sampleData("V");
  assert.deepEqual(evaluateData(a).possible, ["miss"]);
  a.rows[1][1] = 142;
  assert.deepEqual(evaluateData(a).possible, []);
  a.rows[1][0] = a.rows[0][0];
  assert.throws(() => evaluateData(a));
});
test("M01 independent third reading tests constant rate interval including boundary", () => {
  const a = sampleData("M");
  let d = evaluateData(a);
  assert.deepEqual(d.rate, [4, 8]);
  assert.equal(d.check, true);
  a.rows[2][1] = 10;
  assert.equal(evaluateData(a).check, true);
  a.rows[2][1] = 10.01;
  assert.equal(evaluateData(a).check, false);
  a.rows.pop();
  assert.equal(evaluateData(a).check, null);
  a.rows.reverse();
  assert.throws(() => evaluateData(a));
});
for (const m of ["V", "M"])
  test(m + " units, continuity, unconfirmed and tampered data rejected", () => {
    const a = sampleData(m);
    for (const x of [
      { unit: "ms" },
      { confirmed: false },
      { continuous: false },
      { epsilon: -1 },
      { epsilon: NaN },
      {
        rows: [
          [1, 1],
          [2, null],
        ],
      },
    ])
      assert.throws(() => evaluateData({ ...a, ...x }));
    let rec = { input: a, output: evaluateData(a) };
    assert.ok(reviewData(rec));
    rec.input.epsilon = 1;
    assert.throws(() => reviewData(rec));
  });
