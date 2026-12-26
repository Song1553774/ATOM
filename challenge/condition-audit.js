// Separate the source-side numeric inventory from the proposal parser.
// The inventory never invokes the action builder. An unassigned quantity is a stop.
const digits = "零一二三四五六七八九";
function numeral(s) {
  s = s.replaceAll("两", "二");
  if (/^[零一二三四五六七八九]$/.test(s)) return digits.indexOf(s);
  const m = s.match(
    /^(?:([一二三四五六七八九])百零?)?(?:([一二三四五六七八九]?)十)?([一二三四五六七八九])?$/,
  );
  if (!m) return s;
  return (
    (m[1] ? 100 * digits.indexOf(m[1]) : 0) +
    (m[2] != null ? 10 * (m[2] ? digits.indexOf(m[2]) : 1) : 0) +
    (m[3] ? digits.indexOf(m[3]) : 0)
  );
}
export function canonical(t) {
  return (
    t
      .normalize("NFKC")
      // Keep the product identifier outside a following quantity (V12 一缸).
      .replace(/\b(V12|M01)\s*(?=[零一二两三四五六七八九十百\d])/gi, "$1·")
      .replace(/\s+/g, "")
      .replace(/°/g, "度")
      .replace(/一刻钟/g, "15分钟")
      .replace(/半小时/g, "30分钟")
      .replace(/四分之一圈/g, "0.25圈")
      .replace(/半圈/g, "0.5圈")
      .replace(
        /[零一二两三四五六七八九十百]+(?=号?(?:气)?缸|圈|次|度|秒|分钟|至|到|个槽)/g,
        numeral,
      )
      .replace(
        /(?:相差|相隔|只差|相距|间隔|隔开|隔|差|再转|转动|推进|转过)(?:了|为|是)?(\d+(?:\.\d+)?)圈/g,
        (s, n) => s.slice(0, -n.length - 1) + Number(n) * 360 + "度",
      )
  );
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const delta = /(?:相差|间隔|相距|差|隔开|隔|再转|转动|推进|转过)(?:了|为|是)?$/;
const labels = {
  wind: "上链",
  dial: "拨针",
  wait: "经过",
  run: "走满",
  advance: "曲轴转角",
  fail: "失火开关",
};
const units = {
  wind: "圈",
  dial: "分钟",
  wait: "秒",
  run: "秒",
  advance: "°",
  fail: "",
};
export function trackLabel(ops) {
  return (
    ops.map(([k, n]) => labels[k] + " " + n + units[k]).join(" → ") ||
    "保持初态"
  );
}
export function conditionSummary(p) {
  if (p.goal === "identify")
    return [
      "候选　" + p.candidates.join("、") + (p.model === "V" ? " 缸" : " 圈"),
      "最多 " + p.budget + " 次测量 · " + (p.reset ? "可复位" : "只能向前"),
    ];
  return [
    (p.model === "V" ? "第 " + p.cylinder + " 缸 · 起角 " : "起始储备 ") +
      (p.range[0] === p.range[1] ? p.range[0] : p.range.join(" – ")) +
      (p.model === "V" ? "°" : " 秒"),
    "A　" + trackLabel(p.a),
    "B　" + trackLabel(p.b),
  ];
}
export function conditionProblem(text, p) {
  const t = canonical(text);
  if (
    /等(?:了)?(?:一会|片刻|几秒)|未知秒|做一次|再来一次|约转|多少度|大概|几圈再|[0-9](?:秒|度|圈)?[或/]\d+(?:秒|度)/.test(
      t,
    )
  )
    return "请给出唯一、明确的操作量，避免约数或重复指代。";
  if (p?.goal === "identify") {
    const count = t.match(
      /(?:最多|只(?:准|能|允许)?|至多|不超过)(?:测量|测|看|观察|查)?(\d+)次/,
    );
    return count && +count[1] !== p.budget
      ? "请核对测量次数，不能改变预算。"
      : "";
  }
  if (!p || p.goal !== "compare") return "";
  // Strip the domain and thresholds, already checked by constraints/qualifier.
  const body = t
    .split(/差值|两者都|都在|均在|都落在|均落在|先达|更早达到/)[0]
    .replace(/\d+(?:到|至|-|~)\d+(?:度|秒)/, "")
    .replace(/(?:初始储备|余量|起始储备|储备)(?:为|是|有|取)?\d+秒/, "");
  const residue = body
    .replace(/V12|M01/gi, "")
    .replace(/\d+号?(?:气)?缸|2次/g, "")
    .replace(/-?\d+(?:\.\d+)?(?:分钟|圈|秒|度)/g, "");
  if (
    /\d|[一二三四五六七八九十百]+(?:弧度|转)|不(?:等\d|相差|上链)|(?:等|相距|相隔|间隔)(?:很久|片刻|未定|若干)/.test(
      residue,
    ) ||
    /不(?:等\d|相差|上链)/.test(body)
  )
    return "存在未绑定的数值或否定动作。请明确角度、秒数和顺序。";
  if (p.model === "V") {
    if (
      /高度(?:相同|一样).*方向.{0,5}(?:相同|一样).*冲程/.test(body) &&
      p.test !== "stage"
    )
      return "题面要求检验冲程。";
    if (
      [...body.matchAll(/-?\d+(?:\.\d+)?度/g)].length > 1 &&
      !/[A甲].*[B乙]/.test(body)
    )
      return "检测到多个转角，请明确两条轨迹。";
    for (const m of body.matchAll(/-?\d+(?:\.\d+)?(?:度|秒|分钟|圈)/g)) {
      const token = m[0],
        before = body.slice(0, m.index);
      if (!delta.test(before) || !token.endsWith("度"))
        return "未能确定「" + token + "」的用途，请标明曲轴角差。";
      const sum = (ops) =>
        ops.reduce((n, [k, x]) => n + (k === "advance" ? x : 0), 0);
      if (sum(p.b) - sum(p.a) !== Number(token.slice(0, -1)))
        return "轨迹中的转角与「" + token + "」不一致。";
    }
    return "";
  }
  const parts = body.split(/[,。;][B乙](?:先|组|方案|:)?|和|与|反过来/);
  const expected = [[], []];
  let side = 0;
  for (const [i, part] of parts.entries()) {
    if (i && expected[0].length) side = 1;
    for (const m of part.matchAll(/(-?\d+(?:\.\d+)?)(分钟|圈|秒)/g)) {
      const left = part.slice(0, m.index);
      let op;
      if (m[2] === "圈" && /(?:上链|上弦|上|上了)(?:了)?$/.test(left))
        op = "wind";
      if (m[2] === "分钟" && /(?:拨快|调快|拨针)$/.test(left)) op = "dial";
      if (m[2] === "秒") {
        if (left.endsWith("走满")) op = "run";
        else if (/(?:等[待候上]?|过|停留|运行|静置)(?:了)?$/.test(left))
          op = "wait";
      }
      if (!op)
        return "无法绑定「" + m[0] + "」，请明确上链、拨针、经过或走满。";
      if (
        op === "wait" &&
        left.endsWith("运行") &&
        p[side ? "b" : "a"][expected[side].length]?.[0] === "run"
      )
        op = "run";
      expected[side].push([op, +m[1]]);
    }
  }
  if (!expected[1].length && /反过来|相反顺序|反向顺序|交换顺序/.test(t))
    expected[1] = expected[0].toReversed();
  if (expected[0].length || expected[1].length) {
    for (const i of [0, 1])
      if (!same(expected[i], i ? p.b : p.a))
        return (
          "轨迹 " +
          (i ? "B" : "A") +
          " 的动作、数量或先后顺序不一致，请逐步核对。"
        );
  }
  return "";
}
