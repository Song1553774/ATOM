import test from "node:test";
import assert from "node:assert/strict";
import { tasks } from "./physics-cases.mjs";
import { assess } from "./evaluate-physics.mjs";
import split from "../checks/physics-split.json" with { type: "json" };
test("80 frozen group counts and all independent calculations", async () => {
  for (const seed of [23071, 914, 8744]) {
    const rows = tasks(seed);
    assert.equal(rows.length, 80);
    for (const [key, n] of Object.entries(split.batches))
      assert.equal(rows.filter((t) => t.group === key).length, n);
    for (const r of rows) {
      const x = await assess(r);
      assert.ok(x.success, JSON.stringify([r, x]));
      assert.equal(x.calls.length, 0);
    }
  }
});
