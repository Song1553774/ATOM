import test from "node:test";
import assert from "node:assert/strict";
import { state, stages, order, R, L } from "./engine.js";
import { cycle, createSteps, lessonPose } from "./stroke.js";

test("A novice cycle keeps the selected cylinder, valve timing and two revolutions in sync", () => {
  for (const n of order) {
    let previous;
    for (const name of cycle) {
      for (let i = 0; i <= 100; i++) {
        const p = lessonPose(n, name, i / 100),
          q = state(p.angle, n);
        assert.equal(stages[q.stage], name);
        assert.ok(p.angle >= 0 && p.angle < 720);
        assert.ok(Math.abs(p.pin - q.pin) < 1e-9);
        if (i === 0 && previous) assert.ok(Math.abs(p.pin - previous.pin) < 1e-6);
        if (i === 50) {
          assert.equal(p.intake > 0, name === "进气");
          assert.equal(p.exhaust > 0, name === "排气");
          assert.equal(p.power, name === "做功");
        }
        if (i) assert.equal(p.pin < previous.pin, ["进气", "做功"].includes(name));
        assert.ok(Math.abs(Math.hypot(p.z, p.pin - p.y) - L) < 1e-6);
        previous = p;
      }
    }
    assert.ok(Math.abs(previous.pin - (R + L)) < 1e-6);
  }
});
test("Pausing, seeking, manual holds, replay and the last stroke never drift", () => {
  const s = createSteps(4);
  s.tick(0.5);
  s.toggle();
  const t = s.fraction;
  s.tick(20);
  assert.equal(s.fraction, t);
  s.seek(0.58);
  assert.equal(s.fraction, 0.58);
  assert.ok(!s.playing);
  s.hold = true;
  s.toggle();
  s.tick(15);
  assert.equal(s.index, 0);
  assert.equal(s.fraction, 1);
  assert.ok(!s.playing);
  s.toggle();
  assert.equal(s.index, 1);
  assert.ok(s.playing);
  s.go(3);
  s.tick(20);
  assert.ok(s.finished);
  assert.equal(s.index, 3);
  s.toggle();
  assert.equal(s.index, 0);
  assert.ok(s.playing);
  s.go(0);
  s.hold = false;
  s.tick(10);
  assert.equal(s.index, 1);
  s.go(-1);
  assert.equal(s.index, 0);
});
test("Part lessons may skip or repeat strokes without losing their order", () => {
  const s = createSteps(2);
  s.tick(10);
  assert.equal(s.index, 1);
  s.tick(10);
  assert.ok(s.finished);
  s.go(1);
  assert.ok(s.playing);
  assert.ok(!s.finished);
  const one = createSteps(1);
  one.tick(12);
  assert.ok(one.finished);
  assert.equal(one.index, 0);
});
