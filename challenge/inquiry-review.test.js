import test from "node:test";
import assert from "node:assert/strict";
import { presets } from "./inquiry-spec.js";
import { makeRound, inspectInquiry, derivePractice } from "./inquiry-review.js";
import { pack, inspect } from "./audit.js";
import { inspectBatch } from "./evidence-batch.js";
test("recomputeNewRounds, invalidRevisionRejected and noPromotionFromAssisted", () => {
  const q = presets.sequence(),
    r = makeRound(q, { source: "manual", prediction: "counterexample" });
  assert.equal(inspectInquiry(r).independent, true);
  const data = pack([], [], [], [r]);
  assert.equal(data.schema, "ATOM.evidence.4");
  assert.equal(inspect(data)[0].inquiry.roundId, r.roundId);
  const b = inspectBatch([JSON.stringify(data), JSON.stringify(data)]);
  assert.equal(b.research.length, 1);
  assert.equal(b.duplicates, 1);
  for (const edit of [
    { status: "pass" },
    { sample: [570, 1, 2] },
    { source: "cloud" },
    { version: 4 },
    { parent: r.roundId },
  ])
    assert.throws(() => inspectInquiry({ ...r, ...edit }));
  const x = makeRound(q, { source: "cloud" });
  assert.equal(inspectInquiry(x).independent, false);
  assert.throws(() => inspectInquiry({ ...x, prediction: "counterexample" }));
  assert.notDeepEqual(derivePractice(q), q);
});
test("observation trail cannot claim unauthorized sensing", () => {
  const q = presets.clock(),
    history = [{ probe: { point: 120, width: 1 }, reading: 0 }];
  const r = makeRound(q, {
    source: "manual",
    prediction: "possible",
    history,
    hidden: 1,
  });
  assert.equal(inspectInquiry(r).cost, 2);
  assert.throws(() => inspectInquiry({ ...r, hidden: 3 }));
  assert.throws(() =>
    inspectInquiry({ ...r, history: [{ ...history[0], secret: 1 }] }),
  );
});
