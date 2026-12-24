// Independent state equations. Only the common specification constants are shared.
export function gas(set, angle = set.phase ?? 30) {
  const {
    pressure = 1,
    mode = "normal",
    ratio = 10,
    temp = 300,
    rise = 1200,
  } = set;
  const a = (angle * Math.PI) / 180,
    s = Math.sin(a),
    p0 = mode === "charge" ? 0.7 * pressure : pressure;
  const swept = (1 - Math.cos(a) + (s * s) / (3 + Math.sqrt(9 - s * s))) / 2;
  const volume = 1 + (ratio - 1) * swept;
  const heat = mode === "miss" ? 0 : mode === "weak" ? rise / 2 : rise;
  const compressed = temp * Math.pow(ratio, 0.4),
    fired = compressed + heat;
  const t =
    angle < 0
      ? compressed / volume ** 0.4
      : angle < 180
        ? fired / volume ** 0.4
        : temp;
  const p = angle < 180 ? (p0 * t * ratio) / (temp * volume) : p0;
  return {
    volume,
    t,
    p,
    peak: (p0 * fired * ratio) / temp,
    work: heat * 0.7175 * (1 - 1 / ratio ** 0.4),
    eta: heat ? 1 - 1 / ratio ** 0.4 : null,
  };
}
export function reference(r) {
  const s = r.set;
  if (r.action === "stop") return null;
  if (r.action === "scan") return gas(s);
  if (r.action === "optimize") {
    let best = null;
    for (let i = 60; i <= 150; i++) {
      const test = gas({ ...s, ratio: i / 10 });
      if (test.peak <= s.cap + 1e-10) best = i / 10;
    }
    return { ratio: best };
  }
  if (r.action === "time") {
    const spent = s.power < 0 ? s.seconds : Math.min(s.power, s.seconds);
    return {
      error:
        s.offset +
        (s.minutes || 0) * 60 +
        (spent * (86400 + s.rate)) / 86400 -
        s.seconds,
      hz: (86400 + s.rate) / 34560,
      spent,
      running: s.power < 0 || s.power > s.seconds,
    };
  }
  if (r.action === "calibrate")
    return {
      detected: s.rate,
      trim: -s.rate,
      offset: s.offset + (s.rate * s.seconds) / 86400,
      residual: 0,
      end: s.seconds + Math.min(86400, s.seconds),
    };
  const expected = { id: r.hidden };
  if (r.group === "transfer") {
    const simple = s.budget === 1;
    expected.target = r.model === "V" ? "M" : "V";
    expected.point = r.model === "V" ? (simple ? 12 : 24) : simple ? -30 : 30;
    expected.solvable = !simple;
  }
  if (r.pair) expected.earliest = Math.floor(s.epsilon * 2 * 28800) + 1;
  return expected;
}
export const hiddenKeys = (m) =>
  m === "V"
    ? ["normal", "weak", "charge", "miss"]
    : ["steady", "ahead", "fast", "slow"];
export function predicted(q, id, x) {
  if (q.model === "V")
    return Math.round(gas({ ...q, mode: id }, x).p * 1e6) / 1e6;
  return { steady: 0, ahead: 6, fast: x / 2, slow: 6 - x / 2 }[id];
}
export function possible(q, h) {
  return hiddenKeys(q.model).filter((k) =>
    h.every(
      ({ point: x, value: y }) =>
        q.points.includes(x) &&
        Math.abs(predicted(q, k, x) - y) <= q.epsilon + 1e-9,
    ),
  );
}
export function matchesRef(a, b) {
  return Object.keys(b).every((k) =>
    typeof b[k] === "number"
      ? Number.isFinite(a[k]) && Math.abs(a[k] - b[k]) <= 1e-7
      : b[k] === a[k],
  );
}
