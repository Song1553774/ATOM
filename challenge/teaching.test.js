import test from "node:test";
import assert from "node:assert/strict";
import * as trace from "./learning-trace.js";
import { makeCase, readPoint } from "./guided-case.js";
for (const m of ["V", "M"])
  test(
    "teacher distinguishes selection, inference, skip and transfer in " + m,
    () => {
      const c = makeCase(m),
        x = m === "V" ? 10 : 24,
        r = readPoint(c, x);
      const record = trace.makeTrace(c, r.read, x, false, false, r.result);
      assert.equal(trace.skillFocus(record).id, "transfer");
      assert.equal(
        trace.skillFocus({ ...record, answer: "unknown" }).id,
        "reason",
      );
      assert.equal(
        trace.skillFocus({ ...record, answer: null }).id,
        "incomplete",
      );
      assert.equal(
        trace.skillFocus({ ...record, hint: true }).id,
        "independent",
      );
      assert.equal(
        trace.skillFocus({ ...record, firstPick: null }).id,
        "select",
      );
    },
  );
test("two training examples retain different remediations through import, duplication and export", () => {
  const samples = trace.lessonExamples();
  assert.deepEqual(
    samples.map((r) => trace.skillFocus(r).id),
    ["select", "reason"],
  );
  assert.equal(
    trace.tally([...samples, ...JSON.parse(JSON.stringify(samples))]).rows
      .length,
    2,
  );
  assert.equal(trace.tally(samples).success, 0);
});
