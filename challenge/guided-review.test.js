import test from "node:test";
import assert from "node:assert/strict";
import { makeCase, readPoint } from "./guided-case.js";
import { examples, reviewExample, recommend } from "./decision-review.js";
import { makeTrace, inspectTrace, tally } from "./learning-trace.js";
for (const m of ["V", "M"]) {
  test(
    m +
      " replay has a valid prefix, finite reading and rejects mismatched designs",
    async () => {
      const ex = examples.find((x) => x.model === m);
      assert.ok(reviewExample(ex).result);
      for (const alter of [
        (c) => (c.history[0].point = 77),
        (c) => c.calls[1].reply.points.reverse(),
        (c) => c.calls[2].request.history.push(c.history[0]),
      ]) {
        const c = structuredClone(ex);
        alter(c);
        assert.throws(() => reviewExample(c));
      }
      const entry = makeCase(m),
        controller = new AbortController();
      const late = recommend(
        entry,
        async () => {
          controller.abort();
          return null;
        },
        controller.signal,
      );
      await assert.rejects(late);
      assert.equal((await recommend(entry, null)).source, "local");
    },
  );
  test(
    m +
      " scoring distinguishes first choices, hint, skip, duplicate, and contradiction",
    () => {
      const c = makeCase(m),
        x = m === "V" ? 10 : 9,
        r = readPoint(c, x).read;
      const trials = ["independent", "assisted", "skipped"].map((source) =>
        makeTrace(
          c,
          r,
          source === "skipped" ? null : x,
          source === "assisted",
          false,
        ),
      );
      assert.deepEqual(
        trials.map((t) => inspectTrace(t).level),
        ["independent", "assisted", "skipped"],
      );
      assert.equal(tally([...trials, trials[0]]).independent, 1);
      const bad = structuredClone(trials[0]);
      bad.read.value += 100;
      assert.throws(() => inspectTrace(bad));
    },
  );
}
