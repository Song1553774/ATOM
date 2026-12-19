import test from "node:test";
import assert from "node:assert/strict";
import { state, L, R, rad, bankAngle, order } from "./engine.js";
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-9);
test("V12 • 720 degrees, paired rods share a crank pin in world YZ", () => {
  for (let a = 0; a < 720; a++) {
    const states = Array.from({ length: 12 }, (_, i) => state(a, i + 1));
    assert.equal(
      states.findIndex((s) => s.phase === 0) + 1,
      a % 60 ? 0 : order[a / 60],
    );
    for (let j = 0; j < 4; j++)
      assert.equal(states.filter((s) => s.stage === j).length, 3);
    for (const [i, s] of states.entries()) {
      assert.deepEqual(s, state(a + 720, i + 1));
      near(Math.hypot(s.pin - s.y, s.z), L);
      assert.ok(s.pin <= L + R + 1e-9 && s.pin >= L - R - 1e-9);
      assert.equal(s.intake > 0, s.phase > 360 && s.phase < 540);
      assert.equal(s.exhaust > 0, s.phase > 180 && s.phase < 360);
      const theta = (a - 30 - 120 * [0, 1, 2, 2, 1, 0][i % 6]) * rad;
      const b = bankAngle(i + 1);
      near(s.y * Math.cos(b) - s.z * Math.sin(b), R * Math.cos(theta));
      near(s.y * Math.sin(b) + s.z * Math.cos(b), R * Math.sin(theta));
    }
  }
});
