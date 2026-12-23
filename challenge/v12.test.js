import test from "node:test";
import assert from "node:assert/strict";

import { validateV12 } from "./v12.js";
import { collect } from "./fixtures.js";
test("two distinct phases and both combustion states are required for each cylinder", () => {
  for (let n = 1; n <= 12; n++) {
    const f = collect(n),
      r = validateV12(f);
    assert.equal(r.status, "verified");
    assert.equal(r.evidence.gap, 120);
    if (n === 1) assert.deepEqual(r.evidence.neighbors, [660, 60]);
  }
  const f = collect();
  for (const bad of [
    f.slice(0, 3),
    ...[
      { seq: 1 },
      { runId: 2 },
      { target: 1 },
      { pin: 0 },
      { gap: 60 },
      { failed: false },
      { angle: 90 },
      { events: [] },
    ].map((x) => [...f.slice(0, 3), { ...f[3], ...x }]),
  ])
    assert.equal(validateV12(bad).status, "pending");
});
