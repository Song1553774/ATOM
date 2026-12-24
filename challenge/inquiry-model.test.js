import test from "node:test";
import assert from "node:assert/strict";
import {
  presets,
  validateQuestion,
  validateExperiment,
} from "./inquiry-spec.js";
import { runTrack, observe, publicTrace } from "./inquiry-public.js";
test("samePinDifferentStroke", () => {
  const q = presets.phase(),
    [a, b] = [q.a, q.b].map((actions) => runTrack(q, 30, actions).last);
  assert.ok(Math.abs(a.pin - b.pin) < 1e-8);
  assert.equal(a.direction, b.direction);
  assert.notEqual(a.stage, b.stage);
  assert.equal(a.intake, 0);
  assert.ok(b.intake > 0);
});
test("swapWindingOrder", () => {
  const q = presets.sequence();
  assert.deepEqual(
    [q.a, q.b].map((actions) => runTrack(q, 570, actions).last.reserve),
    [570, 600],
  );
  assert.equal(runTrack(q, 29, [["run", 30]]).valid, false);
  assert.equal(runTrack(q, 29, [["wait", 30]]).last.elapsed, 29);
});
test("permissionProjection", () => {
  const q = presets.clock(),
    probe = { point: 120, width: 1 };
  const logs = q.candidates.map((n) =>
    publicTrace(q, [
      { probe, reading: observe(q, n, probe), hidden: n, reserve: n * 60 },
    ]),
  );
  assert.deepEqual(logs[0], logs[1]);
  assert.deepEqual(logs[2], logs[3]);
  assert.doesNotMatch(JSON.stringify(logs), /hidden|reserve/);
  assert.throws(() => observe(q, 1, { ...probe, sensor: "reserve" }));
  assert.throws(() => observe(q, 1, { ...probe, width: 2 }));
  for (const p of [
    null,
    { ...q, hidden: 1 },
    { ...q, budget: 0 },
    { ...q, candidates: [1, 1] },
    { ...q, reset: 0 },
    { ...q, sensor: "secret" },
    { ...presets.phase(), cylinder: 14 },
    { ...presets.sequence(), a: [["js", 1]] },
  ])
    assert.equal(validateQuestion(p).ok, false);
  assert.equal(validateExperiment(q, { ...q, reset: false }).ok, false);
});
