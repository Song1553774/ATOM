import { test } from "node:test";
import assert from "node:assert/strict";
import { search, generate, witness } from "./case-search.js";
import { readPoint } from "./guided-case.js";
for (const model of ["V", "M"]) {
  test(
    model +
      " generated experiments are reproducible, ambiguous, solvable and falsifiable",
    () => {
      const seen = new Set();
      let max = 0;
      for (let seed = 1; seed <= 100; seed++) {
        const t = performance.now(),
          a = search(model, seed, {
            seen,
            goal: seed % 2 ? "precision" : "choice",
          });
        max = Math.max(max, performance.now() - t);
        assert.ok(a);
        const w = witness(a);
        assert.ok(w.candidates.length >= 2);
        assert.ok(w.good.gap > 2 * a.spec.epsilon);
        assert.ok(w.bad.gap <= 2 * a.spec.epsilon + 1e-9);
        assert.ok(readPoint(a, w.good.point).result);
        if (seed % 2) assert.ok(w.bad.gap > 0);
        assert.deepEqual(a, search(model, seed, { goal: a.goal }));
      }
      assert.equal(seen.size, 100);
      console.log({ model, count: seen.size, max });
      assert.equal(search(model, 3, { limit: 0 }), null);
    },
  );
  test(
    model +
      " generation only accepts verified proposals and never sends the answer",
    async () => {
      const a = await generate(model, 9, {}, async (b) => {
        assert.deepEqual(Object.keys(b).sort(), ["kind", "phase", "spec"]);
        return { points: [1, 1, 1] };
      });
      assert.equal(a.origin, "fallback");
      assert.ok(witness(a));
      const ctrl = new AbortController();
      ctrl.abort();
      await assert.rejects(generate(model, 4, {}, null, ctrl.signal));
    },
  );
}
