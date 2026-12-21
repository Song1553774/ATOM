import test from "node:test";
import assert from "node:assert/strict";
import { order, state, R, L, rad } from "./engine.js";
import { cycle, sample } from "./telemetry.js";

const D = 2 * R;
const engineDisp = (angle, n) => (L + R - state(angle, n).pin) / D;
const stages = ["做功", "排气", "进气", "压缩"];

test("逐缸扫描 0°–720° 整数角，8,652 个位置与原模型一致", () => {
  let count = 0;
  for (const n of order)
    for (let a = 0; a <= 720; a++) {
      const s = sample(a, n);
      const c = cycle(n)[a];
      assert.ok(
        Math.abs(s.displacement - engineDisp(a, n)) < 1e-12,
        n + " 缸 @" + a + " sample 位移不一致",
      );
      assert.ok(
        Math.abs(c.displacement - engineDisp(a, n)) < 1e-12,
        n + " 缸 @" + a + " cycle 位移不一致",
      );
      count++;
    }
  assert.equal(count, 8652);
});

test("7 缸全局 60° 位移 0%、240° 位移 100%，速度均为零", () => {
  const top = sample(60, 7),
    bottom = sample(240, 7);
  assert.equal(top.phase, 0);
  assert.equal(bottom.phase, 180);
  assert.ok(Math.abs(top.displacement) < 1e-12, "60° 应在上止点");
  assert.ok(Math.abs(top.velocity) < 1e-12, "上止点速度应为零");
  assert.ok(Math.abs(bottom.displacement - 1) < 1e-12, "240° 应在下止点");
  assert.ok(Math.abs(bottom.velocity) < 1e-12, "下止点速度应为零");
});

test("本缸相位 270° 排气峰值、450° 进气峰值", () => {
  for (const n of order) {
    const start = order.indexOf(n) * 60;
    const ex = sample(start + 270, n),
      in_ = sample(start + 450, n);
    assert.ok(Math.abs(ex.exhaust - 1) < 1e-9, n + " 缸 270° 排气峰值");
    assert.ok(Math.abs(ex.intake) < 1e-9, n + " 缸 270° 进气应关闭");
    assert.ok(Math.abs(in_.intake - 1) < 1e-9, n + " 缸 450° 进气峰值");
    assert.ok(Math.abs(in_.exhaust) < 1e-9, n + " 缸 450° 排气应关闭");
  }
});

test("归一化速度与独立中心差分误差 ≤ 0.001", () => {
  for (const n of order) {
    const d = (k) => engineDisp(((k % 720) + 720) % 720, n);
    const diff = [];
    for (let k = 0; k < 720; k++)
      diff.push((d(k + 1) - d(k - 1)) / (2 * rad));
    const peak = Math.max(...diff.map(Math.abs));
    let maxErr = 0;
    for (let k = 0; k < 720; k++)
      maxErr = Math.max(maxErr, Math.abs(sample(k, n).velocity - diff[k] / peak));
    assert.ok(maxErr <= 0.001, n + " 缸中心差分误差 " + maxErr);
  }
});

test("720° 与 0° 状态一致，右端不重复越界", () => {
  for (const n of order) {
    const a0 = sample(0, n),
      a720 = sample(720, n);
    assert.equal(a0.displacement, a720.displacement);
    assert.equal(a0.velocity, a720.velocity);
    assert.equal(a0.phase, a720.phase);
    assert.equal(cycle(n)[720].displacement, cycle(n)[0].displacement);
    assert.equal(cycle(n)[720].stroke, cycle(n)[0].stroke);
  }
});

test("冲程色带按本缸相位分段，跨零连续（7 缸 660°–60° 同为压缩）", () => {
  for (const n of order) {
    const c = cycle(n);
    for (let a = 0; a < 720; a++) {
      const phase = c[a].phase;
      assert.equal(
        c[a].stroke,
        stages[Math.floor(phase / 180)],
        n + " 缸 @" + a + " phase=" + phase,
      );
    }
  }
  assert.equal(cycle(7)[0].stroke, "压缩");
  assert.equal(cycle(7)[719].stroke, "压缩");
  assert.equal(cycle(7)[720].stroke, "压缩");
});

test("周期曲线按缸缓存，重复读取同一实例，非法缸号拒绝", () => {
  assert.equal(cycle(3), cycle(3));
  assert.equal(cycle(3).length, 721);
  assert.equal(cycle(3)[0].phase, ((720 - order.indexOf(3) * 60) % 720 + 720) % 720);
  assert.throws(() => cycle(13));
  assert.throws(() => cycle(3, 2));
  assert.throws(() => sample(10, 13));
  assert.throws(() => sample(Number.NaN, 1));
});