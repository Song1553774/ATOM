export const sensors = {
  V: {
    pin: "销高",
    direction: "运动方向",
    intake: "进气门升程",
    exhaust: "排气门升程",
    stage: "冲程",
    count: "做功次数",
    gap: "最大间隔",
    ignition: "目标槽燃烧",
    phase: "相位",
  },
  M: {
    reserve: "剩余储备",
    elapsed: "实际走时",
    minutes: "手拨分钟",
    running: "走停状态",
    released: "擒纵释放",
    angle: "小秒针累计转角",
    display: "表盘读数",
  },
};
export const probes = {
  slot: "单槽是否燃烧",
  window: "连续窗口有无缺口",
  clock: "此刻是否还在走",
  count: "整机做功次数",
};
export const ops = {
  eq: "相同",
  ne: "不同",
  lt: "小于",
  le: "不高于",
  gt: "大于",
  ge: "不低于",
  sign: "同号（零单列）",
  delta: "差值 A − B 在区间内",
  band: "两者都在区间内",
  before: "A 先达到阈值（按步骤）",
};
export const arity = (op) =>
  op === "before" ? 1 : ["band", "delta"].includes(op) ? 2 : 0;
export const statement = (q) =>
  ops[q.op] + (q.limits ? " [" + q.limits.join("，") + "]" : "");
export const actions = {
  V: { advance: ["转动曲轴", "°", -719, 719], fail: ["失火开关", "", 0, 1] },
  M: {
    wind: ["上链", " 圈", 0.25, 10],
    dial: ["拨针", " 分钟", -720, 720],
    wait: ["经过", " 秒", 1, 600],
    run: ["持续走满", " 秒", 1, 600],
  },
};
export const presets = {
  phase: () => ({
    model: "V",
    goal: "compare",
    range: [0, 719],
    cylinder: 1,
    a: [],
    b: [["advance", 360]],
    same: ["pin", "direction"],
    test: "stage",
    op: "eq",
  }),
  sequence: () => ({
    model: "M",
    goal: "compare",
    range: [0, 600],
    a: [
      ["wind", 1],
      ["wait", 30],
    ],
    b: [
      ["wait", 30],
      ["wind", 1],
    ],
    same: [],
    test: "reserve",
    op: "eq",
  }),
  slots: () => ({
    model: "V",
    goal: "identify",
    sensor: "slot",
    width: 1,
    candidates: Array.from({ length: 12 }, (_, i) => i + 1),
    budget: 4,
    points: [],
    reset: true,
  }),
  clock: () => ({
    model: "M",
    goal: "identify",
    sensor: "clock",
    width: 1,
    candidates: [1, 2, 3, 4],
    budget: 2,
    points: [],
    reset: true,
  }),
};
export const int = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
export const keys = (x, names) =>
  !!x &&
  typeof x === "object" &&
  !Array.isArray(x) &&
  Object.keys(x).sort().join(" ") === names.split(" ").sort().join(" ");
const known = (table, x) => typeof x === "string" && Object.hasOwn(table, x);
const list = (x, n) =>
  Array.isArray(x) && x.length <= n && new Set(x).size === x.length;
export function check(ok, msg = "实验定义不符合模型约束") {
  if (!ok) throw Error(msg);
}
export function validateActions(model, steps) {
  check(Array.isArray(steps) && steps.length <= 12, "每条轨迹最多 12 步");
  for (const item of steps) {
    check(
      Array.isArray(item) &&
        item.length === 2 &&
        known(actions[model], item[0]),
      "未知机械操作",
    );
    const [name, n] = item,
      [, , min, max] = actions[model][name];
    check(
      typeof n === "number" &&
        Number.isInteger(n * (name === "wind" ? 4 : 1)) &&
        n >= min &&
        n <= max,
      "操作越界或单位不支持",
    );
  }
}
export function validateQuestion(q) {
  try {
    check(q && ["M", "V"].includes(q.model), "请选择 V12 或 M01");
    const v = q.model === "V";
    if (q.goal === "compare") {
      check(
        keys(
          q,
          "model goal range a b same test op" +
            (v ? " cylinder" : "") +
            (arity(q.op) ? " limits" : ""),
        ),
        "对照字段有遗漏或未开放数据",
      );
      if (v) check(int(q.cylinder, 1, 12), "气缸范围 1 至 12");
      check(
        Array.isArray(q.range) &&
          q.range.length === 2 &&
          q.range.every((x) => int(x, 0, v ? 719 : 600)) &&
          q.range[0] <= q.range[1],
        v ? "起始角必须在 0 至 719 整度内" : "储备范围 0 至 600 整秒",
      );
      for (const steps of [q.a, q.b]) validateActions(q.model, steps);
      const field = (x) => known(sensors[q.model], x);
      check(
        list(q.same, 5) &&
          q.same.every(field) &&
          field(q.test) &&
          known(ops, q.op),
        "传感器或比较条件无效",
      );
      check(
        q.test !== "stage" || ["eq", "ne"].includes(q.op),
        "冲程只能比较相同或不同",
      );
      if (arity(q.op))
        check(
          Array.isArray(q.limits) &&
            q.limits.length === arity(q.op) &&
            q.limits.every((n) => Number.isFinite(n) && Math.abs(n) <= 1e6) &&
            q.limits[0] <= q.limits.at(-1),
          "请核对阈值，区间下界不能大于上界",
        );
      // A fixed implication over at most five equality premises and one typed comparison. No executable expressions.
      check(
        !["running", "ignition"].includes(q.test) ||
          ["eq", "ne"].includes(q.op),
        "走停和燃烧只接受相同或不同",
      );
    } else {
      check(
        q.goal === "identify" &&
          keys(q, "model goal candidates sensor width budget points reset"),
        "辨识字段无效",
      );
      check(
        list(q.candidates, 12) &&
          q.candidates.length >= 2 &&
          q.candidates.every((x) => int(x, 1, v ? 12 : 10)),
        "至少两个不同的合法候选",
      );
      check(
        (v ? ["slot", "window", "count"] : ["clock"]).includes(q.sensor),
        "不支持该传感器",
      );
      check(
        int(q.width, 1, q.sensor === "window" ? 6 : 1) && int(q.budget, 1, 12),
        "窗口最多 6 槽，测量次数 1 至 12",
      );
      check(
        typeof q.reset === "boolean" && (!v || q.reset),
        "V12 槽位按周期回看，M01 请明确重演权限",
      );
      check(
        list(q.points, 24) &&
          q.points.every((x) =>
            v ? int(x, 0, 660) && x % 60 === 0 : int(x, 0, 600),
          ),
        "可选测点无效，角度需对准 60° 计划槽",
      );
    }
    return { ok: true, issues: [] };
  } catch (e) {
    return { ok: false, issues: [e.message] };
  }
}
export function assertQuestion(q) {
  const r = validateQuestion(q);
  check(r.ok, r.issues[0]);
  return q;
}
export function validateExperiment(q, e) {
  const r = validateQuestion(e);
  if (!r.ok) return r;
  const diff = [...new Set([...Object.keys(q), ...Object.keys(e)])].filter(
    (k) => JSON.stringify(q[k]) !== JSON.stringify(e[k]),
  );
  return { ok: !diff.length, issues: diff.map((k) => "未经确认变更 " + k) };
}
export const prettyStep = ([name, n]) => {
  const [label, unit] = actions.V[name] ?? actions.M[name];
  return name === "fail"
    ? n
      ? "使目标缸失火"
      : "恢复燃烧"
    : label + " " + n + unit;
};
export const pointName = (q, p) =>
  q.model === "M"
    ? p.point + " 秒"
    : q.sensor === "count"
      ? "整机"
      : p.point + "°" + (q.sensor === "window" ? " 起 " + p.width + " 槽" : "");
export const readingName = (q, val) =>
  q.sensor === "count"
    ? val + " 次"
    : (q.model === "M"
        ? ["已停", "运行"]
        : q.sensor === "slot"
          ? ["未燃烧", "有燃烧"]
          : ["无缺口", "有缺口"])[val];
