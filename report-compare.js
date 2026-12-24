import { reportData, reportRequest } from "./report.js";
import { validReply } from "./tutor.js";
import { validGuide } from "./watch/guide.js";

export const titles = {
  engine: "V12 · 失火实验",
  crown: "M01 · 表冠实验",
  train: "M01 · 传动实验",
};

export function summary({ kind, snap, id }) {
  let metrics;
  if (kind === "engine") {
    const { samples, pairs } = reportData(snap);
    metrics = [
      ["目标气缸", snap.target + " 缸"],
      ["工况", snap.failed ? "失火" : "正常"],
      ["有效做功", snap.count, "次"],
      ["最大间隔", snap.gap, "°"],
      ["曲轴角", +snap.currentFrame.angle.toFixed(1), "°"],
      ["活塞位移", +(100 * snap.currentFrame.displacement).toFixed(1), "%"],
      ["实际采样", samples.length, "条"],
      ["同角对照", pairs.length, "组"],
    ];
  } else if (kind === "crown") {
    metrics = [
      ...snap.stats,
      ...snap.values,
      ["当前状态", snap.frame],
      snap.details[0],
    ];
  } else {
    metrics = [
      ...snap.stats,
      ...snap.readings,
      ["首次预测", snap.details[0][1]],
    ];
  }
  return { id, kind, time: snap.time, metrics };
}
export function brief(card) {
  return card.metrics
    .slice(0, card.kind === "engine" ? 4 : 3)
    .map(
      ([key, value, unit = ""], i) =>
        (card.kind === "engine" && i < 2 ? "" : key + " ") + value + unit,
    )
    .join(" · ");
}
const rounded = (n) => +n.toFixed(3);
export function comparison(first, second) {
  if (first.kind !== second.kind || first.id === second.id)
    throw Error("请选择两份同类报告");
  const rows = first.metrics.map(([name, a, unit = ""], i) => {
    const b = second.metrics[i][1];
    const diff =
      typeof a === "number" && typeof b === "number" ? rounded(b - a) : null;
    const change =
      diff === null
        ? a === b
          ? "相同"
          : "不同"
        : diff === 0
          ? "不变"
          : (diff > 0 ? "+" : "") + diff + (unit === "%" ? " 个百分点" : unit);
    return [name, a + unit, b + unit, change];
  });
  const values = (card) => card.metrics.map((m) => m[1]);
  const a = values(first),
    b = values(second);
  let insight;
  if (first.kind === "engine") {
    insight =
      (a[1] === b[1]
        ? "两次工况相同，做功次数和最大间隔一致。"
        : "失火时少了一次有效做功，最大间隔从正常的 60° 延长到 120°。") +
      (a[0] === b[0] && a[4] === b[4]
        ? "两次记录的缸号和曲轴角一致，可以核对活塞位移。"
        : "缸号或曲轴角不同，比较活塞位移时请先固定这两个条件。");
  } else if (first.kind === "crown") {
    const net = (v) => rounded(v[5] - v[6]);
    insight =
      "扣除走时消耗后，A 的动力净变化为 " +
      net(a) +
      " 秒，B 为 " +
      net(b) +
      " 秒。手动调时只改变表盘指示，比较剩余动力还要看起始储备。";
  } else {
    insight =
      (a[1] === b[1]
        ? "两次释放次数相同"
        : "B 比 A " +
          (b[1] > a[1] ? "多" : "少") +
          "释放 " +
          Math.abs(b[1] - a[1]) +
          " 次") + "。每次释放推进小秒针 1.2°，应结合观察时长判断转角差异。";
  }
  return { rows, insight };
}

// Only fixed measurements and labels go to the tutor, never images or written answers.
export function comparisonRequest(first, second, latest) {
  const kind = second.kind;
  const line = ({ metrics }) => metrics.map((m) => m[1] + (m[2] || ""));
  function describe(card) {
    const v = line(card);
    if (kind === "engine")
      return (
        v[0] +
        v[1] +
        "，做功" +
        v[2] +
        "，最大间隔" +
        v[3] +
        "，曲轴" +
        v[4] +
        "，位移" +
        v[5] +
        "，采样" +
        v[6]
      );
    if (kind === "crown")
      return (
        "上链" +
        v[1] +
        "，调时" +
        v[2] +
        "，储备" +
        v[3] +
        "至" +
        v[4] +
        "，消耗" +
        v[6] +
        "，" +
        v[7] +
        "，挑战" +
        v[8]
      );
    return (
      "观察" +
      v[0] +
      "，释放" +
      v[1] +
      "，小秒针" +
      v[2] +
      "，擒纵轮" +
      v[6] +
      "，" +
      v[7]
    );
  }
  const text =
    "只对比两次" +
    titles[kind] +
    "，不执行操作。A：" +
    describe(first) +
    "。B：" +
    describe(second) +
    "。说明关键差异、条件限制和一步验证建议。";
  if (kind === "engine") {
    const { n, ctx } = reportRequest(latest, reportData(latest), "");
    return {
      url: "/api/plan",
      validate: validReply,
      body: { n, ctx, text: text.slice(0, 200) },
    };
  }
  return {
    url: "/api/watch",
    validate: validGuide,
    body: { scene: latest.scene, history: [], text: text.slice(0, 180) },
  };
}
