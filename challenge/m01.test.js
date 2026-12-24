import test from "node:test";
test("five minutes is checked on the actual samples", () => {
  const shots = collectWatch();
  shots.slice(1).forEach((s) => (s.minutes = shots[0].minutes + 5));
  assert.equal(validateM01(...shots, 5).status, "verified");
  assert.equal(validateM01(...shots).status, "pending");
});
import assert from "node:assert/strict";

import { validateM01 } from "./m01.js";
import { collectWatch } from "./fixtures.js";
test("dial movement while depleted and autonomous ticks after winding are different evidence", () => {
  const f = collectWatch();
  assert.equal(validateM01(...f).status, "verified");
  for (const [i, change] of [
    [0, { running: false }],
    [0, { progress: 0.1 }],
    [0, { reserve: 2 }],
    [1, { minutes: 0 }],
    [1, { setting: false }],
    [1, { time: 361 }],
    [2, { wound: 0 }],
    [2, { reserve: 60 }],
    [3, { seq: 1 }],
    [3, { runId: 2 }],
    [3, { time: f[2].time, reserve: f[2].reserve }],
  ]) {
    const bad = structuredClone(f);
    Object.assign(bad[i], change);
    assert.equal(validateM01(...bad).status, "pending");
  }
});
