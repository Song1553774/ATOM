import test from "node:test";
import assert from "node:assert/strict";
import {
  recipe,
  choices,
  probe,
  decision,
  observe,
  diagnose,
} from "./physics-policy.js";
test("exact strategy covers every state, observations verify and no answer in packet", () => {
  for (const m of ["V", "M"]) {
    const q = recipe(m),
      s = decision(q, []);
    assert.equal(s.worst, 1);
    for (const h of Object.keys(choices[m])) {
      const r = diagnose(q, h);
      assert.equal(r.result, h);
      assert.ok(r.history.length <= q.budget);
      assert.equal(decision(q, r.history).result, h);
    }
    assert.throws(() => decision({ ...q, hidden: 0 }, []));
    assert.throws(() => decision(q, [{ point: q.points[0], value: 99999 }]));
  }
});
test("first ambiguous reading and constrained plan must not pretend to have resolved", () => {
  for (const [model, x] of [
    ["V", -30],
    ["M", 12],
  ]) {
    const q = recipe(model),
      a = Object.keys(choices[model]);
    const r = observe(q, a[0], x);
    assert.deepEqual(r, observe(q, a[1], x));
    const d = decision(q, [r]);
    assert.ok(d.remaining.length >= 2);
    assert.notEqual(d.probe, x);
    assert.equal(decision({ ...q, budget: 1 }, [r]).status, "spent");
    const restricted = { ...q, points: [x] };
    assert.ok(decision(restricted, []).worst >= 2);
    assert.equal(decision(restricted, [r]).status, "ambiguous");
    assert.throws(() => decision(q, [r, r]));
    assert.throws(() => probe(q, a[0], 5000));
  }
});
