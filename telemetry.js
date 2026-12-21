import { order, state, stages, R, L, rad } from "./engine.js";

// ——— TASK-012 纯运动学检索 —————————————————————————————————
// 位移 d = (L + R − pin) / (2R)：从上止点向下为正，0=上止点，1=下止点。
// 速度：d 对曲轴弧度 θ 的导数 dd/dθ = ½·sinθ·(1 + R·cosθ/√(L²−R²sin²θ))，
//       再除以整周期 |dd/dθ| 峰值，得到 [-1, 1] 归一化速度。
// 气门升程：engine.state 的理想升程按理想最大升程 peakLift 归一化到 [0, 1]。
// 周期曲线按缸缓存（全局 0°–720° 整数角），实时读数 sample 使用实际角度。

export const peakLift = 0.16;
const D = 2 * R;

function disp(q) {
  return (L + R - q.pin) / D;
}

function velRaw(phase) {
  const a = phase * rad,
    sin = Math.sin(a),
    cos = Math.cos(a);
  const root = Math.sqrt(L * L - R * R * sin * sin);
  return 0.5 * sin * (1 + (R * cos) / root);
}

const velPeak = (() => {
  let m = 0;
  for (let p = 0; p <= 720; p += 0.05) m = Math.max(m, Math.abs(velRaw(p)));
  return m;
})();

function velocity(phase) {
  return velRaw(phase) / velPeak;
}

// 按相位 0°–719° 的整周期数据（运动学与缸号无关，用 1 缸零起点读取）。
const phaseRows = (() => {
  const rows = [];
  for (let p = 0; p < 720; p++) {
    const q = state(p, 1);
    rows.push({
      phase: p,
      stroke: stages[q.stage],
      stage: q.stage,
      displacement: disp(q),
      velocity: velocity(p),
      exhaust: q.exhaust / peakLift,
      intake: q.intake / peakLift,
    });
  }
  return rows;
})();

const cycleCache = new Map();

/** 所选缸在全局 0°–720° 整数角的整周期曲线（按缸缓存，721 行）。 */
export function cycle(n, step = 1) {
  if (step !== 1) throw new RangeError("cycle 仅支持整数度步进 1");
  if (!order.includes(n)) throw new RangeError("无效缸号 " + n);
  let rows = cycleCache.get(n);
  if (rows) return rows;
  const start = order.indexOf(n) * 60;
  rows = [];
  for (let a = 0; a <= 720; a++)
    rows.push(phaseRows[(((a - start + 720) % 720) + 720) % 720]);
  cycleCache.set(n, rows);
  return rows;
}

/** 所选缸在任意实际角度的单点读数（不做取整）。 */
export function sample(angle, n) {
  if (!Number.isFinite(angle)) throw new RangeError("无效转角");
  if (!order.includes(n)) throw new RangeError("无效缸号 " + n);
  const q = state(angle, n);
  return {
    n,
    angle,
    start: order.indexOf(n) * 60,
    phase: q.phase,
    stroke: stages[q.stage],
    stage: q.stage,
    displacement: disp(q),
    velocity: velocity(q.phase),
    exhaust: q.exhaust / peakLift,
    intake: q.intake / peakLift,
    pin: q.pin,
  };
}

/** 本缸相位对应的冲程名（供色带与图例使用）。 */
export function strokeAt(phase) {
  return stages[Math.floor((((phase % 720) + 720) % 720) / 180)];
}