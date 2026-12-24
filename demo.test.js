import test from "node:test";
import assert from "node:assert/strict";
import { courses, sceneAt, makeSequence } from "./demo-course.js";
import { lastStep } from "./assembly.js";
import { createSteps } from "./stroke.js";
import { pose } from "./watch/motion.js";
import { state } from "./engine.js";

test("operating routes have a complete, reversible curriculum", () => {
  assert.equal(courses.engine.rows.length, lastStep);
  assert.equal(courses.power.rows.length, 7);
  for (const [key, c] of Object.entries(courses)) {
    const seq = makeSequence(key, false);
    assert.equal(seq.length, c.rows.length);
    assert.ok(c.quiz[c.quiz[3] + 1]);
    assert.equal(new Set(c.chapters.map((x) => x[0])).size, c.chapters.length);
    for (const [i, row] of seq.entries()) {
      assert.ok(row.title && row.why && row.watch && row.name && row.fact);
      if (!c.returning) continue;
      const back = makeSequence(key, true)[seq.length - i - 1];
      assert.equal(back.name, row.name);
      assert.notEqual(back.title, row.title);
      for (const v of [0, 0.1, 0.5, 0.95, 1]) {
        assert.ok(Math.abs(sceneAt(key, row, v).progress - sceneAt(key, back, 1 - v).progress) < 1e-8);
      }
      if (i) assert.equal(sceneAt(key, row, 0).progress, sceneAt(key, seq[i - 1], 1).progress);
    }
  }
  const w = makeSequence("watch", false);
  assert.equal(pose(sceneAt("watch", w[7], 0).progress).screws, 1);
  assert.equal(pose(sceneAt("watch", w[8], 1).progress).train, 1);
});
test("the crown example is reproducible, settings and winding use separate paths", () => {
  const rows = makeSequence("crown", false);
  const s = (i, v) => sceneAt("crown", rows[i], v).state;
  assert.equal(s(0, 1).reserve - s(0, 0).reserve, 60);
  assert.equal(s(0, 1).minutes, 0);
  assert.equal(s(1, 1).pull, 1);
  assert.equal(s(2, 1).minutes, 60);
  assert.equal(s(2, 1).reserve, s(0, 1).reserve);
  assert.equal(s(3, 1).pull, 0);
  assert.equal(s(3, 1).minutes, 60);
  assert.equal(s(2, 0.5).minutes, 30);
  assert.equal(s(0, 0).turns, 0);
});
test("misfire views sample the same power stroke for all 12 cylinders", () => {
  for (let n = 1; n <= 12; n++)
    for (const r of makeSequence("fault", false)) {
      for (const f of [0, 0.5, 1]) assert.equal(state(sceneAt("fault", r, f, n).angle, n).stage, 0);
    }
});
test("paced playback respects manual stops, slow speed and replay", () => {
  const s = createSteps(2, 5, 1);
  s.speed = 0.5;
  s.tick(5);
  assert.equal(s.fraction, 0.5);
  s.hold = true;
  s.tick(5);
  assert.ok(!s.playing);
  s.toggle();
  assert.equal(s.index, 1);
  s.seek(1);
  assert.ok(s.finished);
});
