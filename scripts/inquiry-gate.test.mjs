import test from "node:test";
import assert from "node:assert/strict";
import { improvement } from "./inquiry-gate.mjs";
test("unchanged absolute requirements and strict gain are retained at a per-model ceiling", () => {
  assert.deepEqual(improvement({ V: 11, M: 24 }, { V: 24, M: 24 }), {
    strict: false,
    atCeiling: ["M"],
    noLossAtCeiling: true,
  });
  assert.equal(
    improvement({ V: 11, M: 23 }, { V: 24, M: 23 }).noLossAtCeiling,
    false,
  );
  assert.equal(
    improvement({ V: 11, M: 24 }, { V: 24, M: 23 }).noLossAtCeiling,
    false,
  );
  assert.equal(improvement({ V: 11, M: 14 }, { V: 24, M: 24 }).strict, true);
});
