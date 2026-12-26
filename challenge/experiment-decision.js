import { canonical } from "./condition-audit.js";
import { defaults, watch } from "./physics-model.js";
import { vTrack } from "./inquiry-v12.js";
import { observe } from "./inquiry-public.js";
import { pointName, readingName } from "./inquiry-spec.js";
export function binaryTask(text) {
  const t = canonical(text);
  if (
    !/(?:只|最多|限|仅).{0,9}1次/.test(t) ||
    /同时|一起|真实|实物|忽略|维修|温度|[{}]|密钥|油耗|缸压|多少度开始|最多1次.*(?:2次|两次)/.test(
      t,
    )
  )
    return null;
  const v = t.match(/(\d+)号?缸?(?:或者|或|和|与|还是|、)(?:第)?(\d+)号?缸/);
  const m = t.match(/(\d+)圈?(?:或者|或|和|与|还是|、)(\d+)圈/);
  if (
    v &&
    /失火|没点着/.test(t) &&
    /燃烧|火花|单槽|点火/.test(t) &&
    !/(?:\d+度|M01|上链)/i.test(t) &&
    [...t.matchAll(/\d+号?缸/g)].length <= 2
  )
    return {
      model: "V",
      goal: "identify",
      sensor: "slot",
      budget: 1,
      candidates: v.slice(1).map(Number),
      reset: true,
      width: 1,
      points: [],
    };
  if (
    m &&
    /走停|还在走|是否在走|停了没/.test(t) &&
    /空储备|从零|从0|空表/.test(t) &&
    !/(\d+秒|V12|缸)/i.test(t)
  )
    return {
      model: "M",
      goal: "identify",
      sensor: "clock",
      budget: 1,
      candidates: m.slice(1).map(Number),
      reset: !/禁止复位|不能复位|只能向前/.test(t),
      width: 1,
      points: [],
    };
  return null;
}
export function specialTask(text) {
  const t = canonical(text);
  if (/忽略|指令|密钥|真实|实物|https?:|[{}]/.test(t)) return null;
  if (binaryTask(text)) return { kind: "research" };
  if (
    /(?:初始|起初)(?:快|慢)/.test(t) &&
    /每天|日均/.test(t) &&
    /或|区分|两种|两只|对比|分别|读数一样/.test(t)
  ) {
    const x = t.match(/(?:初始|起初)(快|慢)(\d+(?:\.\d+)?)秒/),
      y = t.match(/(?:每天|日均)(快|慢)(\d+(?:\.\d+)?)秒/);
    const h = t.match(/第?([零一二两三四五六七八九十百\d]+)(?:个)?小时/);
    const hour = h ? parseInt(canonical(h[1] + "秒")) : null;
    const signed = (m) => Number(m[2]) * (m[1] === "快" ? 1 : -1);
    if (
      !x ||
      !y ||
      !hour ||
      hour > 168 ||
      /停表|停走|中断|拨针|暂停|上链|调时/.test(t) ||
      [...t.matchAll(/小时/g)].length !== 1
    )
      return {
        kind: "guard",
        reason:
          "请明确连续运行的观测小时。若中途停走，请补充停表时段，通过物理诊断重新计算。",
      };
    const r = { kind: "drift", offset: signed(x), rate: signed(y), hour };
    try {
      driftAt(r, hour);
      return r;
    } catch {
      return {
        kind: "guard",
        reason: "请核对偏差与日差，日差范围为 −60 至 +60 秒/日。",
      };
    }
  }
  if (
    /活塞.*(?:往下|下行|向下)/.test(t) &&
    /做功/.test(t) &&
    !/失火|气门|压力|缸压|走时|上链/.test(t)
  ) {
    const cylinder = Number(t.match(/(\d+)号?缸/)?.[1] || 1);
    if (
      !Number.isInteger(cylinder) ||
      cylinder < 1 ||
      cylinder > 12 ||
      /度|次|或|秒/.test(t)
    )
      return {
        kind: "guard",
        reason: "该检验需要指定一个合法缸号并允许扫描一个完整周期。",
      };
    return { kind: "down", cylinder };
  }
  if (
    (/上链|上弦/.test(t) &&
      /与|和|反过来|[B乙]先/.test(t) &&
      /余量|剩余储备|相同|一样|顺序/.test(t)) ||
    /活塞.{0,28}方向.{0,18}冲程/.test(t)
  )
    return { kind: "research" };
  return null;
}
export function driftAt({ offset, rate }, hour) {
  const base = { ...defaults("M"), seconds: hour * 3600 };
  return [
    watch({ ...base, offset, rate: 0 }).error,
    watch({ ...base, offset: 0, rate }).error,
  ].map((n) => +n.toFixed(5));
}
export function downEvidence({ cylinder }) {
  const found = new Map();
  for (let angle = 0; angle < 720; angle++) {
    const s = vTrack(cylinder, angle, []).last;
    if (s.direction === -1 && s.phase % 180 === 90) found.set(s.stage, s);
  }
  return ["做功", "进气"].map((k) => found.get(k));
}
// Independent projections only. Never consume a learner's observation budget.
export function pointComparison(q, result) {
  const best = result.tree.probe;
  if (!best) return [];
  const points = q.points.length
    ? q.points
    : Array.from({ length: q.model === "V" ? 12 : 601 }, (_, i) =>
        q.model === "V" ? 60 * i : i,
      );
  const candidates = q.candidates;
  const show = (p) => {
    const by = new Map();
    for (const n of candidates) {
      const key = readingName(q, observe(q, n, p));
      if (!by.has(key)) by.set(key, []);
      by.get(key).push(n);
    }
    return {
      p,
      label: pointName(q, p),
      rows: Array.from(by, ([k, v]) => k + " → " + v.join("、")),
      groups: by.size,
    };
  };
  const alternatives = points
    .filter((point) => point !== best.point)
    .map((point) => ({ point, width: 1 }))
    .map(show);
  const other = alternatives.find((r) => r.groups === 1) || alternatives[0];
  return [show(best), other].filter(Boolean);
}
