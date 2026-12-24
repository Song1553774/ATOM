import test from "node:test";
import assert from "node:assert/strict";
import { shapeOf } from "./inquiry-shape.mjs";
test("leakageByStructure", () => {
  const q = {
    model: "M",
    goal: "compare",
    range: [0, 600],
    a: [
      ["wind", 1],
      ["wait", 30],
    ],
    b: [],
    same: [],
    test: "reserve",
    op: "eq",
  };
  assert.equal(
    shapeOf(q),
    shapeOf({
      ...q,
      range: [23, 45],
      a: [
        ["wind", 3],
        ["wait", 15],
      ],
    }),
  );
  assert.notEqual(shapeOf(q), shapeOf({ ...q, a: q.a.toReversed() }));
  const p = {
    model: "M",
    goal: "identify",
    candidates: [1, 2],
    sensor: "clock",
    budget: 2,
    points: [],
    reset: false,
    width: 1,
  };
  for (const edit of [
    { sensor: "count" },
    { reset: true },
    { points: [60, 120] },
  ])
    assert.notEqual(shapeOf(p), shapeOf({ ...p, ...edit }));
});
