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
import { createExperiment } from "./experiment.js";
test("single misfire retains phase and valve motion, misses one event and resets", () => {
  const lab = createExperiment();
  for (const n of order) {
    assert.ok(lab.command({ action: "select", n }));
    const angle = order.indexOf(n) * 60;
    const before = lab.read(angle);
    assert.ok(lab.command({ action: "misfire" }));
    const after = lab.read(angle);
    assert.deepEqual(
      after.events.filter((x) => x.missing),
      [{ n, angle, missing: true }],
    );
    assert.deepEqual(
      after.events.map((e) => e.n),
      order,
    );
    for (const key of ["pin", "phase", "intake", "exhaust", "stroke"])
      assert.equal(after[key], before[key]);
    assert.equal(lab.read(angle + 720).phase, 0);
    assert.notEqual(lab.read(angle + 90).pin, before.pin);
    near(lab.read(angle + 450).intake, 0.16);
    assert.equal(after.gap, 120);
    lab.command({ action: "restore" });
    assert.deepEqual(lab.read(angle), before);
  }
  for (const cmd of [
    { action: "select", n: 13 },
    { action: "select", n: "1" },
    { action: "misfire", code: "x" },
    { action: "run" },
  ])
    assert.equal(lab.command(cmd), false);
  assert.equal(lab.fault, 0);
  lab.command({ action: "misfire" });
  lab.command({ action: "exit" });
  assert.equal(lab.active, false);
  assert.equal(lab.fault, 0);
});

test("each pulse keeps its 60 degree slot across a missing event and the 720 degree boundary", () => {
  const lab = createExperiment();
  for (const [i, n] of order.entries()) {
    lab.command({ action: "select", n });
    lab.command({ action: "misfire" });
    const start = i * 60;
    for (const offset of [0, 48, 59.9, 720]) {
      const snapshot = lab.read(start + offset);
      assert.equal(snapshot.event, n);
      assert.ok(snapshot.events[i].missing);
    }
    assert.equal(lab.read(start - 1).event, order[(i + 11) % 12]);
    assert.equal(lab.read(start + 60).event, order[(i + 1) % 12]);
    lab.command({ action: "restore" });
    assert.equal(lab.read(start).events[i].missing, false);
  }
  assert.equal(lab.command({ action: "observe", angle: 30 }), false);
  assert.equal(lab.command({ action: "observe" }), true);
});

import { decide, checkPair, evidence } from "./lesson.js";
test("adaptive interventions, guarded provider and isolated state", async () => {
  const lab = createExperiment();
  lab.command({ action: "open" });
  const normal = evidence(lab.read(108));
  lab.command({ action: "misfire" });
  const ctx = {
    lab: lab.read(108),
    goal: "motion",
    stage: "review",
    history: [],
  };
  assert.ok(checkPair(normal, evidence(ctx.lab)));
  assert.ok(!checkPair(normal, evidence(lab.read(120))));
  const run = (text, fn) =>
    decide({ ...ctx, text }, fn, new AbortController().signal);
  for (const [text, move] of [
    ["还有汽油", "compare"],
    ["曲轴带动", "transfer"],
    ["不是曲轴带动", "clarify"],
    ["不同缸呢", "repeat"],
    ["13缸", "limits"],
    ["功率", "limits"],
    ["间隔", "rhythm"],
  ])
    assert.equal((await run(text)).move, move);
  const plan = { n: 7, move: "compare", goal: "motion" };
  assert.equal(
    (
      await run("再看看", (c) => {
        c.lab.target = 5;
        return plan;
      })
    ).source,
    "模拟模型",
  );
  assert.equal(ctx.lab.target, 7);
  for (const p of [
    { ...plan, code: "x" },
    { ...plan, n: 2 },
    { ...plan, move: "run" },
    { ...plan, gap: 0 },
    null,
  ])
    assert.equal((await run("再看看", () => p)).source, "本地回退");
});
