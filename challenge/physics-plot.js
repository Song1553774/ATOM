import { watch, trace, sample } from "./physics-model.js";
export const num = (x, d = 2) =>
  x == null
    ? "—"
    : Number(x.toFixed(d)).toLocaleString("zh-CN", {
        maximumFractionDigits: d,
        useGrouping: false,
      });
export const sign = (x, d = 2) => (x > 1e-9 ? "+" : "") + num(x, d);
export function horizon(q) {
  return q.seconds <= 600 && q.power >= 0
    ? 600
    : q.seconds <= 86400
      ? 86400
      : 604800;
}
export function plot(q, key, width, timeRange = horizon(q)) {
  const v = q.model === "V",
    pv = key === "pv",
    speed = key === "tick",
    temp = key === "t",
    w = Math.max(268, Math.round(width)),
    h = 235,
    L = 41,
    T = 16,
    B = h - 34,
    E = w - 21;
  let xs, ys, ref, marker, suffix, lo, hi, xlabel;
  if (v) {
    const data = trace(q),
      base = trace({ ...q, mode: q.mode === "normal" ? "miss" : "normal" }),
      s = sample(q);
    const x = (p) => (pv ? p.volume : p.phase),
      y = (p) => (temp ? p.t : p.p);
    xs = data.map(x);
    ys = data.map(y);
    ref = base.map(y);
    marker = [x(s), y(s)];
    suffix = temp ? "K" : "bar";
    lo = pv ? 1 : -180;
    hi = pv ? q.ratio : 540;
    xlabel = pv ? "相对容积 V / Vc" : "相对曲轴角 °";
  } else {
    const end = timeRange,
      scale = end >= 3600 ? 3600 : 1;
    lo = 0;
    hi = end / scale;
    suffix = speed ? "释放" : "秒";
    xlabel = speed
      ? "局部参考时间 / 秒"
      : scale === 3600
        ? "参考时间 / 小时"
        : "参考时间 / 秒";
    if (speed) {
      const r = watch(q),
        t0 = Math.max(0, q.seconds - 1);
      hi = 1;
      xs = Array.from({ length: 501 }, (_, i) => i / 500);
      const beats = (x) => (q.power < 0 ? x : Math.min(x, q.power)) * r.hz * 2;
      const base = Math.floor(beats(t0) + 1e-8);
      ys = xs.map((x) => Math.floor(beats(t0 + x) + 1e-8) - base);
      ref = xs.map((x) => Math.floor(5 * x + 1e-8));
      marker = q.seconds ? [1, ys.at(-1)] : [0, 0];
    } else {
      xs = Array.from(
        new Set([
          ...Array.from({ length: 201 }, (_, i) => Math.round((end * i) / 200)),
          ...(q.power >= 0 && q.power < end ? [q.power] : []),
        ]),
      ).sort((a, b) => a - b);
      ys = xs.map((seconds) => watch({ ...q, seconds }).error);
      ref = xs.map(() => 0);
      xs = xs.map((x) => x / scale);
      marker = [q.seconds / scale, watch(q).error];
    }
  }
  const min = Math.min(0, ...ys, ...ref),
    max = Math.max(0, ...ys, ...ref),
    span = max - min || 1;
  const ylo = min - 0.04 * span,
    yhi = max + span * 0.08 + (max === min ? 1 : 0);
  const px = (x) => L + ((E - L) * (x - lo)) / (hi - lo),
    py = (y) => B - ((B - T) * (y - ylo)) / (yhi - ylo);
  const path = (arr) =>
    arr
      .map(
        (z, i) =>
          (i ? "L" : "M") + px(xs[i]).toFixed(2) + " " + py(z).toFixed(2),
      )
      .join("");
  let svg =
    '<svg role="img" aria-label="' +
    xlabel +
    " · " +
    suffix +
    '" viewBox="0 0 ' +
    w +
    " " +
    h +
    '">';
  const label = (x, y, value, anchor = "middle") =>
    '<text x="' +
    x +
    '" y="' +
    y +
    '" text-anchor="' +
    anchor +
    '">' +
    value +
    "</text>";
  for (let i = 0; i <= 4; i++) {
    const z = min + ((max - min || 1) * i) / 4,
      y = py(z);
    svg +=
      '<path class="pxGrid" d="M' +
      L +
      " " +
      y +
      "H" +
      E +
      '"/>' +
      label(
        L - 7,
        y + 4,
        Math.abs(z) >= 1000
          ? num(z / 1000, 1) + "k"
          : num(z, span > 25 ? 0 : span > 1 ? 1 : 3),
        "end",
      );
  }
  const ticks =
    v && !pv
      ? [-180, 0, 180, 360, 540]
      : Array.from({ length: 5 }, (_, i) => lo + (i * (hi - lo)) / 4);
  for (const [i, x] of ticks.entries()) {
    const X = px(x);
    svg +=
      '<path class="pxGrid" d="M' +
      X +
      " " +
      T +
      "V" +
      B +
      '"/>' +
      label(X, B + 18, num(x, hi > 100 ? 0 : 2), i === 4 ? "end" : "middle");
  }
  if (v && !pv && w >= 312)
    for (const [i, s] of ["压缩", "膨胀", "排气", "进气"].entries())
      svg += label(px(-90 + 180 * i), T + 4, s);
  const a = px(marker[0]),
    b = py(marker[1]),
    line = path(ys);
  return (
    svg +
    (pv ? '<path d="' + line + 'Z" fill="#76e9da16"/>' : "") +
    '<path class="pxRef" d="' +
    path(ref) +
    '"/><path class="pxLine" d="' +
    line +
    '"/><path class="pxCross" d="M' +
    a +
    " " +
    T +
    "V" +
    B +
    " M" +
    L +
    " " +
    b +
    "H" +
    a +
    '"/><circle cx="' +
    a +
    '" cy="' +
    b +
    '" r="5" fill="#ffbd7e" stroke="#12212a" stroke-width="2"/></svg><div class="pxLegend"><span>' +
    suffix +
    " · " +
    (v ? "当前" : "机芯") +
    "</span><span>┄ " +
    (v ? (q.mode === "normal" ? "失火对照" : "正常对照") : "标准时基") +
    "</span><span>" +
    xlabel +
    "</span></div>"
  );
}
