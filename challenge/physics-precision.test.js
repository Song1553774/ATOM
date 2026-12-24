import test from "node:test";
import assert from "node:assert/strict";
import {
  recipe,
  decision,
  observe,
  earliest,
  probe,
  diagnose,
} from "./physics-policy.js";
test("closed uncertainty intervals include both endpoints, equality cannot prove separation", () => {
  const q = { ...recipe("M"), epsilon: 3, points: [0] };
  assert.equal(decision(q, []).probe, null);
  assert.equal(decision(q, [{ point: 0, value: 3 }]).remaining.length, 4);
  assert.throws(() => decision(q, [{ point: 0, value: 9.01 }]));
  assert.equal(earliest(5, 8, 0.5), 28801);
  assert.equal(earliest(8, 8, 0.5), null);
  assert.throws(() => earliest(-61, 8, 1));
  assert.equal(earliest(12, 0, 0), 1);
});
test("diagnosis retains true state at both error limits and never grants new permissions", () => {
  for (const model of ["V", "M"]) {
    const q = { ...recipe(model), epsilon: 0.5 };
    for (const id of decision(q, []).remaining)
      for (const sign of [-1, 0, 1]) {
        const h = [];
        let r;
        while ((r = decision(q, h)).probe !== null) {
          const x = r.probe;
          h.push({ point: x, value: probe(q, id, x) + sign * q.epsilon });
        }
        assert.ok(r.remaining.includes(id));
        assert.equal(r.result, id);
      }
    assert.throws(() => decision({ ...q, epsilon: -0.1 }, []));
  }
});
