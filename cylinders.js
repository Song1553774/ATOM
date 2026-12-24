// Pure local model of the 60° V12 firing order and stroke layout.
// engine.js is the read-only fact source: order.index(n) * 60° is the global
// crank angle where cylinder n starts its power stroke; one cycle = 720°.
import { order, state } from "./engine.js";

export const cycle = 720;
export const strokeIds = ["做功", "排气", "进气", "压缩"];

export function phaseStart(n) {
  const i = order.indexOf(n);
  return i < 0 ? null : i * 60;
}

// The 180° span where cylinder n is in stroke s, normalised into [0, 720).
// Returns one or two segments (the interval wraps when it crosses 720°/0°).
export function strokeSpan(n, s) {
  const start = phaseStart(n);
  if (start === null || !strokeIds[s]) return [];
  const a = (start + s * 180) % cycle;
  const end = a + 180;
  if (end <= cycle) return [{ start: a, end }];
  return [{ start: a, end: cycle }, { start: 0, end: end - cycle }];
}

export function strokeBoundaries(n) {
  const start = phaseStart(n);
  if (start === null) return [];
  return [0, 1, 2, 3, 4].map((k) => (start + k * 180) % cycle);
}

// Split a span (array of {start,end} segments within [0,720)) by the stroke
// boundaries of cylinder n; returns non-empty {start,end,stroke} pieces.
export function splitByStrokes(span, n) {
  const out = [];
  for (const seg of span) {
    const cuts = strokeBoundaries(n)
      .filter((b) => b > seg.start && b < seg.end)
      .concat(seg.end)
      .sort((a, b) => a - b);
    let cur = seg.start;
    for (const next of cuts) {
      if (next - cur <= 0) continue;
      out.push({ start: cur, end: next, stroke: state((cur + next) / 2, n).stage });
      cur = next;
    }
  }
  return out;
}

// Positive-length overlaps between two segment lists (both within [0,720)).
export function overlapSegments(spanA, spanB) {
  const out = [];
  for (const A of spanA)
    for (const B of spanB) {
      const lo = Math.max(A.start, B.start);
      const hi = Math.min(A.end, B.end);
      if (hi - lo > 0) out.push({ start: lo, end: hi });
    }
  return out;
}

export function spanLength(segments) {
  return segments.reduce((sum, s) => sum + (s.end - s.start), 0);
}

// Boundary-only contacts (length zero) between the two segment lists.
export function tangentPoints(spanA, spanB) {
  const pts = [];
  for (const A of spanA)
    for (const B of spanB) {
      const lo = Math.max(A.start, B.start);
      const hi = Math.min(A.end, B.end);
      if (hi === lo) pts.push(lo);
    }
  return pts;
}

const CN = "零 一 二 三 四 五 六 七 八 九 十 十一 十二".split(" ");
const cn = (s) => Number(s) || CN.indexOf(s);
const digitsPat = "零一二三四五六七八九十两\\d";
const strokeId = { 做功: 0, 工作: 0, 排气: 1, 进气: 2, 压缩: 3 };
// Natural-language synonyms kept out of the public strokeIds list.
const strokePat = [...strokeIds, "工作"].join("|");

// "A缸<冲程>时B缸在干什么"（what）或 "A缸<冲程>时B缸也能<冲程>吗"（can）。
export function cylinderQuery(text) {
  const t = String(text ?? "").replace(/[\s，。？！、,?!]+/g, "");
  const head = new RegExp(
    "第?([" + digitsPat + "]+)号?缸(?:在)?" +
      "(" + strokePat + ")(?:的?时候|时)" +
      "第?([" + digitsPat + "]+)号?缸",
  );
  const m = head.exec(t);
  if (!m) return null;
  const a = cn(m[1]);
  const b = cn(m[3]);
  if (!order.includes(a) || !order.includes(b)) return null;
  const aStroke = strokeId[m[2]];
  const tail = t.slice(m.index + m[0].length);
  const can = tail.match(
    new RegExp("(?:也)?(?:能)?在?(" + strokePat + ")吗?$"),
  );
  if (can && strokeId[can[1]] !== undefined)
    return { a, aStroke, b, bStroke: strokeId[can[1]], mode: "can" };
  if (
    /干什么|在做什么|什么冲程|干嘛|处于什么/.test(tail) ||
    (tail.includes("吗") && !can)
  )
    return { a, aStroke, b, mode: "what" };
  return null;
}

export const angleBasis =
  "角度为曲轴转角，1 缸相位 0° 对应全局 0°，每缸相位 0° 是它的做功起点。";

function spanText(segments) {
  return segments.map((s) => s.start + "°–" + s.end + "°").join("、");
}

export function describeCylinder(q, record) {
  const aName = q.a + " 缸";
  const bName = q.b + " 缸";
  const aSpan = strokeSpan(q.a, q.aStroke);
  record?.("划定区间",aName+" · "+strokeIds[q.aStroke]+" "+spanText(aSpan));
  if (q.mode === "can") {
    const bSpan = strokeSpan(q.b, q.bStroke);
    const overlap = overlapSegments(aSpan, bSpan);
    const len = spanLength(overlap);
    record?.("对齐冲程",bName+" · "+strokeIds[q.bStroke]+" "+spanText(bSpan));
    record?.("计算交集","重叠 "+len+"°");
    if (len > 0)
      return (
        "会。" +
        angleBasis +
        aName +
        "的" +
        strokeIds[q.aStroke] +
        "冲程与" +
        bName +
        "的" +
        strokeIds[q.bStroke] +
        "冲程在 " +
        spanText(overlap) +
        " 重叠，共 " +
        Math.round(len) +
        "°。"
      );
    const tangents = tangentPoints(aSpan, bSpan);
    if (tangents.length)
      return (
        "不会重叠。" +
        angleBasis +
        "两段冲程仅在 " +
        tangents.join("°、") +
        "° 边界相接，没有共同区间。"
      );
    return (
      "不会。" +
      angleBasis +
      "这段时间里" +
      bName +
      "不处于" +
      strokeIds[q.bStroke] +
      "冲程。"
    );
  }
  const segs = splitByStrokes(aSpan, q.b);
  const brief = segs
    .map((s) => s.start + "°–" + s.end + "° " + strokeIds[s.stroke])
    .join("，");
  record?.("分段计算",bName+" · "+brief);
  const boundaries = segs
    .filter((s, i) => i > 0 && segs[i - 1].stroke !== s.stroke)
    .map((s) => s.start + "°")
    .join("、");
  return (
    angleBasis +
    aName +
    "的" +
    strokeIds[q.aStroke] +
    "冲程是 " +
    spanText(aSpan) +
    "。期间" +
    bName +
    (segs.length > 1 ? "依次" : "") +
    "：" +
    brief +
    (boundaries ? "（在 " + boundaries + " 处切换）" : "") +
    "。"
  );
}
