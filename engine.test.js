import test from "node:test";
import assert from "node:assert/strict";
import { state, L, R } from "./engine.js";
test("720 degree cycle, geometry and valves", () => {
  for (let a = 0; a < 720; a++) {
    const s = [1, 2, 3, 4].map((n) => state(a, n));
    assert.equal(
      s.findIndex((x) => x.stage === 0) + 1,
      [1, 3, 4, 2][Math.floor(a / 180)],
    );
    assert.equal(new Set(s.map((x) => x.stage)).size, 4);
    for (const [i, x] of s.entries()) {
      assert.deepEqual(x, state(a + 720, i + 1));
      assert.ok(Math.abs(x.pin - s[3 - i].pin) < 1e-10);
      assert.ok(Math.abs(Math.hypot(x.pin - x.y, x.z) - L) < 1e-10);
      assert.ok(x.pin <= L + R + 1e-10 && x.pin >= L - R - 1e-10);
      assert.equal(x.intake > 0, x.phase > 360 && x.phase < 540);
      assert.equal(x.exhaust > 0, x.phase > 180 && x.phase < 360);
    }
  }
});
