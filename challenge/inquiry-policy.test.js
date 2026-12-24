import test from "node:test";
import assert from "node:assert/strict";
import { presets } from "./inquiry-spec.js";
import { planPolicy, verifyPolicy, chooseNext } from "./inquiry-policy.js";
test("twelveSingleSlots and aggregateIsOptIn", () => {
  const q = presets.slots(),
    p = planPolicy(q);
  assert.equal(p.cost, 11);
  assert.equal(p.enough, false);
  assert.equal(p.worstRemaining, 8);
  const v = { ...q, sensor: "window", width: 6 },
    r = planPolicy(v);
  assert.equal(r.cost, 4);
  assert.ok(verifyPolicy(v, r.tree).allBranches);
  assert.throws(() => verifyPolicy(q, r.tree));
});
test("clockForwardOnly", () => {
  const q = presets.clock(),
    r = planPolicy(q);
  assert.equal(r.cost, 2);
  assert.equal(r.tree.probe.point, 120);
  assert.equal(
    chooseNext(q, [{ probe: r.tree.probe, reading: 0 }]).probe.point,
    60,
  );
  assert.equal(
    chooseNext(q, [{ probe: r.tree.probe, reading: 1 }]).probe.point,
    180,
  );
  const f = { ...q, reset: false },
    p = planPolicy(f);
  assert.equal(p.cost, 3);
  assert.throws(() => verifyPolicy(f, r.tree));
  assert.equal(p.tree.probe.point, 60);
});
test("equivalentHypotheses", () => {
  assert.equal(
    planPolicy({ ...presets.slots(), sensor: "count" }).status,
    "ambiguous",
  );
  assert.equal(
    planPolicy({ ...presets.clock(), points: [30, 240] }).status,
    "ambiguous",
  );
});
