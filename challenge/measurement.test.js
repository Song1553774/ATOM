import test from "node:test";
import assert from "node:assert/strict";
import {
  expectedReading,
  partition,
  assessDesign,
  makeSpec,
} from "./measurement.js";
test("all 66 V12 pairs have exactly two distinguishing slots", () => {
  for (let a = 1; a <= 11; a++)
    for (let b = a + 1; b <= 12; b++) {
      const spec = { mode: "slot", pair: [a, b] };
      assert.equal(
        Array.from(
          { length: 12 },
          (_, i) => partition(spec, i * 60).different,
        ).filter(Boolean).length,
        2,
      );
    }
  const s = makeSpec("slot");
  assert.deepEqual(partition(s, 60).values, [1, 1]);
  assert.deepEqual(partition(s, 240).values, [0, 1]);
  assert.deepEqual(partition(s, 540).values, [1, 0]);
});
test("exhaustive time boundaries under a binary state sensor", () => {
  for (const pair of [
    [1, 2],
    [2, 3],
  ]) {
    for (let t = 0; t <= 180; t++) {
      const d = partition({ mode: "clock", pair }, t);
      assert.equal(d.different, t >= pair[0] * 60 && t < pair[1] * 60);
    }
  }
});
test("first design, both predictions, honest uncertainty and assistance are separate", () => {
  const base = {
    ...makeSpec("clock"),
    point: 90,
    predictions: [0, 1],
    hidden: 0,
    reading: 0,
    answer: 0,
    support: "none",
    basis: "open",
  };
  assert.equal(assessDesign(base).independent, true);
  for (const patch of [
    { predictions: [1, 1] },
    { support: "cloud" },
    { answer: 2 },
  ])
    assert.ok(!assessDesign({ ...base, ...patch }).independent);
  const poor = {
    ...base,
    point: 30,
    predictions: [1, 1],
    reading: 1,
    answer: 2,
  };
  assert.ok(assessDesign(poor).reasoned && !assessDesign(poor).effective);
  assert.equal(assessDesign({ ...poor, answer: 0 }).status, "猜中但依据不足");
  for (const patch of [
    { point: -1 },
    { point: 30 },
    { reading: 1 },
    { hidden: 2 },
    { pair: [2, 2] },
    { support: "secret" },
    { answer: 8 },
  ])
    assert.throws(() => assessDesign({ ...base, ...patch }));
});
test("pin travel and the rotating crown are ambiguous, events and reserve resolve them", () => {
  for (const k of ["pin", "setting"]) {
    const spec = makeSpec(k);
    assert.equal(partition(spec, 0).different, false);
    assert.equal(partition(spec, 1).different, true);
  }
});
