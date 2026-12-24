import test from "node:test";
import assert from "node:assert/strict";
import { presets } from "./inquiry-spec.js";
import { transferFor, transferSummary } from "./inquiry-transfer.js";
import { makeRound, inspectInquiry } from "./inquiry-review.js";
test("both directions recalculate evidence and preserve the reasoning task", () => {
  for (const q of Object.values(presets).map((f) => f())) {
    const t = transferFor(q);
    assert.notEqual(t.plan.model, q.model);
    assert.equal(t.plan.goal, q.goal);
    assert.ok(t.prompt.length > 12);
    const a = makeRound(q, { source: "manual" }),
      b = makeRound(t.plan, {
        source: "transfer",
        parent: a.roundId,
        prediction: t.status,
      });
    const row = (inquiry) => ({ inquiry, result: inspectInquiry(inquiry) });
    const x = transferSummary([row(b), row(a)]);
    assert.equal(x.correct, 1);
    assert.equal(transferSummary([row(b)]).unlinked, 1);
    assert.equal(
      transferSummary([
        row(a),
        row({ ...b, roundId: crypto.randomUUID() }),
        row(b),
      ]).correct,
      0,
    );
    assert.equal(
      transferSummary([
        row(a),
        row({
          ...a,
          source: "transfer",
          roundId: crypto.randomUUID(),
          parent: a.roundId,
        }),
      ]).unlinked,
      1,
    );
  }
});
