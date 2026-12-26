import test from "node:test";
import assert from "node:assert/strict";
import { recipe, observe, decision } from "./physics-policy.js";
import { makeRecord, transfer, transferCheck } from "./physics-review.js";
import { inspectBatch } from "./evidence-batch.js";
test("physical transfer recomputes, rejects invalid observations and pairs only the original round", () => {
  for (const [m, k, x] of [
    ["V", "weak", 10],
    ["M", "slow", 6],
  ]) {
    const q = recipe(m),
      r = makeRecord(q, [observe(q, k, x)], ["local"]);
    if (m === "M") {
      assert.deepEqual(decision(q, r.history).remaining, ["fast", "slow"]);
      assert.equal(
        inspectBatch([
          JSON.stringify({ schema: "ATOM.physics.1", rounds: [r] }),
        ]).bad.length,
        1,
      );
      r.history.push(observe(q, k, 24));
      r.sources.push("manual");
    }
    const target = transfer(q);
    assert.notEqual(target.model, m);
    const claim = transferCheck(q).solvable;
    r.guess = claim;
    const as = (rows) =>
        JSON.stringify({ schema: "ATOM.physics.1", rounds: rows }),
      f = as([r]);
    const b = inspectBatch([f, f]);
    assert.equal(b.duplicates, 1);
    assert.equal(b.physics.length, 1);
    assert.equal(b.physics[0].result.correct, true);
    assert.equal(
      inspectBatch([as([{ ...r, guess: !claim }])]).physics[0].result.correct,
      false,
    );
    assert.equal(inspectBatch([as([{ ...r, result: "fake" }])]).bad.length, 1);
    assert.equal(
      inspectBatch([as([{ ...r, history: [{ point: x, value: 999999 }] }])]).bad
        .length,
      1,
    );
    assert.equal(
      inspectBatch([f, as([{ ...r, guess: !claim }])]).physics.length,
      0,
    );
  }
});
