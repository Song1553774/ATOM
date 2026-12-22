// records.test.js — TASK-013 结构化实验记录：配对、隔离、取消与快照。
// 只配对同缸同角（销高一致）；换缸隔离历史；取消/过期不计证据。
import test from "node:test";
import assert from "node:assert/strict";
import { createRecords } from "./records.js";
import { order } from "./engine.js";

// 一次真实读数，telemetry 放在子对象（lab.read 接线后的形态）。
function reading({ n = 7, angle = 108, failed = false, count, gap, pin = 1.234 } = {}) {
  return {
    target: n,
    angle,
    failed,
    phase: 48,
    stroke: "做功",
    start: order.indexOf(n) * 60,
    event: n,
    count: count ?? (failed ? 11 : 12),
    gap: gap ?? (failed ? 120 : 60),
    pin,
    events: order.map((x, i) => ({
      n: x,
      angle: i * 60,
      missing: failed && x === n,
    })),
    telemetry: { displacement: 0.5, velocity: 0.25, exhaust: 0.1, intake: 0.2 },
  };
}

test("同缸同角正常/失火配对，且读取 telemetry 与事件", () => {
  const r = createRecords();
  r.begin({ target: 7 });
  const normal = r.addSample(reading({ failed: false }));
  const fault = r.addSample(reading({ failed: true }));
  assert.equal(r.stats().kept, 2);
  assert.equal(r.stats().pairs, 1);
  assert.equal(r.stats().cylinders.length, 1);
  const p = r.snapshot().sessions[0].pairs[0];
  assert.equal(p.n, 7);
  assert.equal(p.angle, 108);
  assert.equal(p.normal, normal.id);
  assert.equal(p.failed, fault.id);
  const s = r.snapshot().sessions[0].samples[0];
  assert.equal(s.block, 0);
  assert.equal(s.displacement, 0.5);
  assert.equal(s.velocity, 0.25);
  assert.equal(s.exhaust, 0.1);
  assert.equal(s.intake, 0.2);
  assert.equal(s.missing, false);
  assert.equal(r.snapshot().sessions[0].samples[1].missing, true);
});

test("不同角度或不同缸不配对", () => {
  const r = createRecords();
  r.begin({ target: 7 });
  r.addSample(reading({ failed: false, angle: 108 }));
  r.addSample(reading({ failed: true, angle: 175 }));
  assert.equal(r.stats().pairs, 0);
  const r2 = createRecords();
  r2.begin({ target: 7 });
  r2.addSample(reading({ failed: false, angle: 108 }));
  r2.addSample(reading({ failed: true, angle: 108, n: 5 }));
  assert.equal(r2.stats().pairs, 0);
});

test("同缸同角但销高不同（非同缸对照）不配对", () => {
  const r = createRecords();
  r.begin({ target: 7 });
  r.addSample(reading({ failed: false, pin: 1.2 }));
  r.addSample(reading({ failed: true, pin: 1.3 }));
  assert.equal(r.stats().pairs, 0);
});

test("换缸隔离历史：跨缸块不配对，同块内仍配对", () => {
  const r = createRecords();
  r.begin({ target: 7 });
  r.addSample(reading({ failed: false, angle: 108 }));
  r.addSample(reading({ failed: true, angle: 108 }));
  assert.equal(r.stats().pairs, 1);
  r.isolate(11);
  r.addSample(reading({ failed: false, angle: 180, n: 11 }));
  r.addSample(reading({ failed: true, angle: 180, n: 11 }));
  assert.equal(r.stats().pairs, 2);
  // 跨块：11 缸样本不能与 7 缸样本配对
  r.addSample(reading({ failed: true, angle: 108, n: 11 }));
  assert.equal(r.stats().pairs, 2);
});

test("取消/过期采样移出配对且不计证据", () => {
  const r = createRecords();
  r.begin({ target: 7 });
  const n = r.addSample(reading({ failed: false }));
  const f = r.addSample(reading({ failed: true }));
  assert.equal(r.stats().pairs, 1);
  r.markStatus(f.id, "cancelled");
  assert.equal(r.stats().pairs, 0);
  assert.equal(r.stats().kept, 1);
  assert.equal(r.stats().cancelled, 1);
  // 再配对后过期一侧同样移除
  const f2 = r.addSample(reading({ failed: true }));
  assert.equal(r.stats().pairs, 1);
  r.markStatus(f2.id, "expired");
  assert.equal(r.stats().pairs, 0);
  assert.equal(r.stats().expired, 1);
});

test("cancelSince 取消自标记以来的采样并清配对", () => {
  const r = createRecords();
  r.begin({ target: 7 });
  r.addSample(reading({ failed: false, angle: 108 }));
  const mark = r.mark();
  r.addSample(reading({ failed: true, angle: 108 }));
  r.addSample(reading({ failed: false, angle: 175 }));
  assert.equal(r.stats().pairs, 1);
  assert.equal(r.cancelSince(mark), 2);
  assert.equal(r.stats().pairs, 0);
  assert.equal(r.stats().kept, 1);
  assert.equal(r.stats().cancelled, 2);
});

test("操作日志、meta 补录与快照隔离", () => {
  const r = createRecords();
  r.begin({ target: 7, goal: "motion" });
  r.meta({ prediction: "它停了" });
  r.addOp("misfire", { target: 7, failed: true });
  r.addOp("sample", { target: 7, angle: 108, failed: true });
  r.end();
  const snap = r.snapshot();
  assert.equal(snap.current, "LAB-01");
  assert.equal(snap.sessions.length, 1);
  const s = snap.sessions[0];
  assert.equal(s.prediction, "它停了");
  assert.equal(s.ops.length, 2);
  assert.equal(s.ops[0].condition, "misfire");
  assert.equal(s.ended, true);
  s.samples.push({ hacked: true });
  assert.equal(r.snapshot().sessions[0].samples.length, 0);
});