import { presets, assertQuestion, validateExperiment } from "./inquiry-spec.js";
import { searchWitness } from "./inquiry-search.js";
import { planPolicy } from "./inquiry-policy.js";
const cache = new Map();
export function transferFor(q) {
  assertQuestion(q);
  const key = JSON.stringify(q);
  if (cache.has(key)) return structuredClone(cache.get(key));
  const v = q.model === "V",
    compare = q.goal === "compare";
  let plan, prompt, bridge;
  if (compare) {
    if (v) {
      const seconds = q.test === "stage" ? 2 : 5;
      plan = {
        ...presets.sequence(),
        a: [
          ["wind", 1],
          ["wait", seconds],
        ],
        b: [
          ["wind", 2],
          ["wait", seconds],
        ],
        same: ["angle"],
        test: "reserve",
      };
      bridge = "把活塞位置换成秒针转角。观察结果相同，内部状态一定相同吗？";
      prompt =
        "M01 两只表初始储备相同，分别上链一圈和两圈，经过 " +
        seconds +
        " 秒。若小秒针累计转角相同，剩余储备也一定相同吗？";
    } else {
      const ignition = ["running", "display", "elapsed", "angle"].includes(
        q.test,
      );
      plan = ignition
        ? {
            ...presets.phase(),
            cylinder: 7,
            b: [["fail", 1]],
            same: ["pin", "direction"],
            test: "ignition",
          }
        : { ...presets.phase(), cylinder: 3 };
      prompt = ignition
        ? "V12 在同一曲轴角，正常和失火的 7 缸活塞高度和方向相同，计划槽燃烧一定相同吗？"
        : "V12 的 3 缸，相隔 360 度时，若销高、运动方向相同，冲程一定相同吗？";
      bridge =
        "保留两条对照轨迹，用另一台机器检查相同表象是否足以判断内部状态。";
    }
  } else {
    const total = Math.min(8, Math.max(3, q.candidates.length));
    const candidates = Array.from({ length: total }, (_, i) => i + 1);
    plan = {
      ...(v ? presets.clock() : presets.slots()),
      budget: q.budget,
      candidates,
    };
    if (v) plan.reset = q.sensor === "window";
    else if (q.reset) {
      plan.sensor = "window";
      plan.width = Math.ceil(total / 2);
    }
    prompt = v
      ? "M01 从空储备上链 1 至 " +
        total +
        " 圈，只能观察走停，" +
        (plan.reset ? "允许重演" : "时间只向前") +
        "。原测量预算能保证定位吗？"
      : "V12 只可能在 1 至 " +
        total +
        " 缸中失火一缸，" +
        (plan.sensor === "window"
          ? "允许最多 " + plan.width + " 槽的窗口"
          : "每次只查单槽") +
        "。沿用原测量预算能保证定位吗？";
    bridge =
      "保留测量次数，换掉可见的传感器。重新划分候选，比较两台机器的最坏情况。";
  }
  // Validate the target with its own model, never copy the source label.
  const result = compare ? searchWitness(plan) : planPolicy(plan);
  const t = { plan, status: result.status, prompt, bridge };
  if (cache.size > 120) cache.clear();
  cache.set(key, t);
  return structuredClone(t);
}
export function transferSummary(rows) {
  const all = rows.filter((x) => x.inquiry),
    byId = new Map(all.map((x) => [x.roundId ?? x.inquiry.roundId, x]));
  const counts = new Map();
  for (const { inquiry: r } of all)
    if (r.source === "transfer")
      counts.set(r.parent, (counts.get(r.parent) || 0) + 1);
  let correct = 0,
    attempts = 0,
    unlinked = 0,
    viewed = 0;
  for (const { inquiry: r, result } of all) {
    if (r.source !== "transfer") continue;
    const orig = byId.get(r.parent)?.inquiry;
    if (
      !orig ||
      orig.plan.model === r.plan.model ||
      counts.get(r.parent) !== 1 ||
      !validateExperiment(transferFor(orig.plan).plan, r.plan).ok
    ) {
      unlinked++;
      continue;
    }
    if (r.prediction === null) viewed++;
    else {
      attempts++;
      if (result.independent) correct++;
    }
  }
  return { attempts, correct, unlinked, viewed };
}
export function describeTransfer(s) {
  return (
    "跨机迁移　预测吻合 " +
    s.correct +
    " / " +
    s.attempts +
    "　观摩 " +
    s.viewed +
    "　无法配对 " +
    s.unlinked
  );
}
