import { order, state, L, R } from "../engine.js";
import { capacity, initialSeconds, modulo } from "../watch/crown.js";
import { releasedTime } from "../watch/motion.js";
export const day = 86400,
  gamma = 1.4,
  gasR = 0.287,
  cv = gasR / (gamma - 1);
export const modes = {
  normal: "正常放热",
  miss: "失火",
  charge: "低充量",
  weak: "放热不足",
};
export const defaults = (model) =>
  model === "V"
    ? {
        model,
        cylinder: 1,
        phase: 30,
        ratio: 10,
        pressure: 1,
        temp: 300,
        rise: 1200,
        mode: "normal",
        cap: 70,
      }
    : { model, rate: 12, offset: 0, seconds: 43200, power: -1, minutes: 0 };
const bounds = {
  V: {
    cylinder: [1, 12, 1],
    phase: [-180, 539, 1],
    ratio: [6, 15, 0.1],
    pressure: [0.6, 1.5, 0.01],
    temp: [250, 400, 1],
    rise: [100, 2000, 1],
    cap: [1, 250, 0.1],
  },
  M: {
    rate: [-60, 60, 0.01],
    offset: [-300, 300, 0.01],
    seconds: [0, 7 * day, 1],
    power: [-1, capacity, 1],
    minutes: [-720, 720, 1],
  },
};
export function rangeFor(m, k) {
  if (!Object.hasOwn(bounds, m) || !Object.hasOwn(bounds[m], k))
    throw Error("未知参数");
  return bounds[m][k];
}
export function valid(q, m = q?.model) {
  if (!q || m !== q.model || !Object.hasOwn(bounds, m))
    throw Error("请选择模型");
  for (const [key, [lo, hi, step]] of Object.entries(bounds[m])) {
    const x = q[key];
    if (
      !Number.isFinite(x) ||
      x < lo ||
      x > hi ||
      Math.abs(x / step - Math.round(x / step)) > 1e-6
    )
      throw Error(
        key + " 需要 " + lo + " 到 " + hi + " 之间、步长 " + step + " 的数值",
      );
  }
  if (m === "V" && !Object.hasOwn(modes, q.mode)) throw Error("未知放热状态");
  return q;
}
// Absolute bar, kelvin, kJ/kg, m³/kg. Air-standard cycle at fixed trapped mass.
export function cycle(q) {
  valid(q, "V");
  const p1 = q.pressure * (q.mode === "charge" ? 0.7 : 1),
    t1 = q.temp,
    r = q.ratio,
    k = r ** (gamma - 1),
    vc = (gasR * t1) / (100 * p1 * r);
  const p2 = p1 * r * k,
    t2 = t1 * k,
    heatRise = q.rise * { miss: 0, weak: 0.5, normal: 1, charge: 1 }[q.mode];
  const t3 = t2 + heatRise,
    peak = (p2 * t3) / t2,
    t4 = t3 / k,
    p4 = peak / (r * k);
  const heat = cv * heatRise,
    reject = cv * (t4 - t1),
    work = heat ? heat - reject : 0;
  return {
    p1,
    t1,
    p2,
    t2,
    peak,
    t3,
    p4,
    t4,
    heat,
    reject,
    work,
    eta: heat ? work / heat : null,
    vc,
    ratio: r,
  };
}
function point(q, c, phase, left = false) {
  const offset = order.indexOf(q.cylinder) * 60,
    angle = modulo(phase + offset, 720),
    s = state(angle, q.cylinder);
  const volume = 1 + ((c.ratio - 1) * (R + L - s.pin)) / (2 * R);
  const compression = phase < 0 || (phase === 0 && left),
    expansion = !compression && (phase < 180 || (phase === 180 && left));
  const t = compression
    ? c.t1 * (c.ratio / volume) ** (gamma - 1)
    : expansion
      ? c.t3 / volume ** (gamma - 1)
      : c.t1;
  const p =
    compression || expansion ? (c.p1 * c.ratio * t) / (volume * c.t1) : c.p1;
  return {
    phase,
    angle,
    volume,
    p,
    t,
    pin: s.pin,
    stage: compression
      ? "压缩"
      : expansion
        ? "膨胀"
        : phase < 360
          ? "排气"
          : "进气",
    left,
  };
}
export function sample(q, phase = q.phase) {
  if (!Number.isInteger(phase)) throw Error("相位需为整度");
  const c = cycle(q),
    x = modulo(phase + 180, 720) - 180,
    s = point(q, c, x);
  return {
    ...s,
    slope: x === 0 || x === 180 ? null : s.p - point(q, c, x - 1).p,
  };
}
export function trace(q) {
  const c = cycle(q),
    xs = [];
  for (let a = -180; a <= 540; a += 0.25) {
    if (a === 0 || a === 180) xs.push(point(q, c, a, true));
    xs.push(point(q, c, a));
  }
  return xs;
}
export function optimize(q) {
  valid(q, "V");
  if (q.mode === "miss") return null;
  for (let i = 150; i >= 60; i--) {
    const c = cycle({ ...q, ratio: i / 10 });
    if (c.peak <= q.cap + 1e-10) return c;
  }
  return null;
}
export function watch(q) {
  valid(q, "M");
  const spent = q.power < 0 ? q.seconds : Math.min(q.power, q.seconds),
    hz = 2.5 * (1 + q.rate / day),
    drift = (spent * q.rate) / day,
    clock = spent + drift;
  const error = q.offset + 60 * q.minutes + drift - (q.seconds - spent);
  const dial = initialSeconds + q.offset + 60 * q.minutes;
  return {
    spent,
    hz,
    drift,
    error,
    clock,
    running: q.power < 0 || q.power > spent,
    beats: clock * 5,
    nominal: modulo(initialSeconds + q.seconds, 43200),
    display: modulo(dial + clock, 43200),
    stepped: modulo(dial + releasedTime(clock), 43200),
  };
}
export function calibrate(q) {
  const start = q.seconds,
    end = start + Math.min(start, day);
  if (!start || (q.power >= 0 && end > q.power))
    throw Error("需两个不同测点，且供能要覆盖调校后的复测时段。");
  const a = watch({ ...q, seconds: 0 }),
    b = watch(q);
  const detected = ((b.error - a.error) * day) / start;
  const trim = -Math.round(detected * 100) / 100;
  const after = watch({
      ...q,
      rate: Number((q.rate + trim).toFixed(2)),
      offset: 0,
      minutes: 0,
      power: q.power < 0 ? -1 : q.power - start,
      seconds: end - start,
    }),
    residual = after.error;
  return {
    detected,
    after,
    trim,
    start,
    end,
    offset: b.error,
    residual,
    final: b.error + residual,
    passed: Math.abs(residual) < 1e-6,
  };
}
