import { order } from "../engine.js";
import { createExperiment } from "../experiment.js";
import { crownState, consume, rotate, secondsPerTurn } from "../watch/crown.js";
export const modes = {
  slot: {
    subject: "V",
    label: "选择一个做功槽",
    task: "只看指定位置是否发生燃烧，定位失火缸。",
    unit: "°",
    states: ["缺失", "有燃烧"],
  },
  clock: {
    subject: "M",
    label: "选择一个观察时刻",
    task: "从空储备上链，只看某一刻的走停，判断上链圈数。",
    unit: " 秒",
    states: ["已耗尽", "运行"],
  },
  pin: {
    subject: "V",
    label: "活塞在动，点火了吗？",
    task: "曲轴持续带动 7 缸。只选一个传感器，判断该缸是否失火。",
    names: ["正常", "失火"],
    options: ["销高是否改变", "计划槽是否燃烧"],
    states: ["否", "是"],
  },
  setting: {
    subject: "M",
    label: "转动表冠，还是补充储能？",
    task: "初始储备为零。只看一项变化，判断刚才的操作。",
    names: ["拨快 15 分钟", "上链一圈"],
    options: ["表冠是否转过", "储备是否增加"],
    states: ["否", "是"],
  },
};
function ensure(ok) {
  if (!ok) throw Error("实验条件或测量记录无效");
}
export function makeSpec(mode, variant = false) {
  ensure(typeof mode === "string" && Object.hasOwn(modes, mode));
  return {
    mode,
    pair:
      mode === "slot"
        ? variant
          ? [1, 7]
          : [3, 8]
        : mode === "clock"
          ? variant
            ? [2, 3]
            : [1, 2]
          : [0, 1],
  };
}
export function validateSpec({ mode, pair }) {
  ensure(
    typeof mode === "string" &&
      Object.hasOwn(modes, mode) &&
      Array.isArray(pair) &&
      pair.length === 2 &&
      pair.every(Number.isInteger) &&
      pair[0] !== pair[1],
  );
  ensure(
    mode === "slot"
      ? pair.every((n) => order.includes(n))
      : mode === "clock"
        ? [1, 2].includes(pair[0]) && pair[1] === pair[0] + 1
        : pair[0] === 0 && pair[1] === 1,
  );
}
export function expectedReading(spec, candidate, choice) {
  validateSpec(spec);
  const { mode, pair } = spec;
  ensure(pair.includes(candidate) && Number.isInteger(choice));
  if (mode === "slot") {
    ensure(choice >= 0 && choice < 720 && choice % 60 === 0);
    const e = createExperiment();
    e.command({ action: "select", n: candidate });
    e.command({ action: "misfire" });
    return Number(!e.read(choice).events[choice / 60].missing);
  }
  if (mode === "clock") {
    ensure(choice >= 0 && choice <= 180);
    const s = crownState();
    consume(s, s.reserve);
    rotate(s, candidate);
    consume(s, choice);
    return Number(s.reserve > 0);
  }
  ensure([0, 1].includes(choice));
  if (mode === "pin") {
    const e = createExperiment();
    e.command({ action: "select", n: 7 });
    e.command({ action: candidate ? "misfire" : "restore" });
    const angle = e.read(0).start;
    return choice
      ? Number(!e.read(angle).events[angle / 60].missing)
      : Number(e.read(angle + 30).pin !== e.read(angle + 90).pin);
  }
  const s = crownState();
  consume(s, s.reserve);
  s.setting = candidate === 0;
  rotate(s, s.setting ? 0.25 : 1);
  return Number(choice ? s.reserve > 0 : s.turns !== 0);
}
export function partition(spec, choice) {
  validateSpec(spec);
  const values = spec.pair.map((n) => expectedReading(spec, n, choice));
  return { values, different: values[0] !== values[1] };
}
export function assessDesign(r) {
  const { mode, hidden, reading, answer, predictions, support, basis } = r;
  const { values, different: effective } = partition(r, r.point);
  ensure(
    [0, 1].includes(hidden) &&
      values[hidden] === reading &&
      [0, 1, 2].includes(answer) &&
      Array.isArray(predictions) &&
      predictions.length === 2 &&
      predictions.every((n) => [0, 1, 2].includes(n)) &&
      ["none", "cloud", "rule", "fallback"].includes(support) &&
      [
        "open",
        ...(modes[mode].subject === "V"
          ? ["pin", "count"]
          : ["speed", "setting"]),
      ].includes(basis),
  );
  const predicted = values.every((v, i) => predictions[i] === v),
    reasoned = effective ? answer === hidden : answer === 2,
    assisted = support !== "none",
    solved = effective && predicted && reasoned,
    independent = solved && !assisted;
  const status = independent
    ? "独立设计成功"
    : solved
      ? "提示后完成"
      : !effective && reasoned
        ? "正确保留判断"
        : !effective && answer === hidden
          ? "猜中但依据不足"
          : effective && reasoned
            ? "定位正确，预测需修正"
            : "需要再验证";
  const issue = !effective
    ? "测量无区分力"
    : !predicted
      ? "对照预测错误"
      : !reasoned
        ? "结论与读数不符"
        : assisted
          ? "使用提示"
          : "首次设计通过";
  return {
    effective,
    predicted,
    reasoned,
    assisted,
    solved,
    independent,
    status,
    issue,
    values,
  };
}
export function revealRule(spec) {
  const { mode, pair } = spec;
  if (mode === "clock")
    return (
      "教学模型每圈 " +
      secondsPerTurn +
      " 模拟秒。仅观察走停时，能区分的时刻从 " +
      pair[0] * secondsPerTurn +
      " 秒开始，到 " +
      pair[1] * secondsPerTurn +
      " 秒之前结束。"
    );
  if (mode === "slot")
    return (
      "只有目标缸的计划槽会缺失。" +
      pair.map((n) => n + " 缸对应 " + order.indexOf(n) * 60 + "°").join("，") +
      "。"
    );
  return mode === "pin"
    ? "同角度对照下，曲轴能带动失火缸。要判断燃烧，需核对计划槽的实际事件。"
    : "两个动作都使表冠转动。调时只改变显示，上链才增加储备。";
}
