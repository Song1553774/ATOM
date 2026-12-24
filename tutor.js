import { partReply } from "./part-questions.js";
import { order, stages, state } from "./engine.js";
import { catalog } from "./catalog.js";
import { local, validate } from "./commands.js";
import { cylinderQuery, describeCylinder } from "./cylinders.js";
export const topics = {
  piston: [
    "活塞",
    "上下动|上下移|上下跑|往复|圆柱",
    "燃气推动活塞，活塞通过活塞销把力交给连杆。",
    "rod",
  ],
  rod: [
    "连杆",
    "斜着|摆动|杆子",
    "小头绕活塞销摆动，大头跟着曲柄销转，因此活塞能直线移动而曲轴可以旋转。",
    "crank",
  ],
  crank: [
    "曲轴",
    "下面.*转|底下.*轴",
    "曲柄销偏离轴心，连杆传来的力因此可以产生转矩。其他冲程中曲轴又带动活塞。",
    "piston",
  ],
  cam: [
    "凸轮轴",
    "带.*凸起|上面.*轴|谁.*压|谁.*打开",
    "凸轮的凸起压下气门，转过后弹簧让气门关闭。曲轴转两圈，凸轮轴转一圈。",
    "spring",
  ],
  spring: [
    "气门弹簧",
    "弹簧|弹回",
    "弹簧被压缩后储存能量，凸轮转过后推动气门回到阀座，密封燃烧室。",
    "cam",
  ],
  intakeValve: [
    "进气门",
    "空气.*进|进气阀",
    "进气时活塞下行，进气门打开，让新鲜气体进入。",
    "cam",
  ],
  exhaustValve: [
    "排气门",
    "废气|排气阀",
    "排气时活塞上行，把废气从打开的排气门推出。",
    "cam",
  ],
  belt: [
    "传动带",
    "皮带|黑色.*带",
    "利用带轮传递转矩，张紧轮维持带的张力。",
    "pulley",
  ],
  fly: [
    "飞轮",
    "大圆盘",
    "做功时储存动能，其他冲程释放动能，减小转速波动。",
    "crank",
  ],
};
const CN = "零 一 二 三 四 五 六 七 八 九 十 十一 十二".split(" ");
// "比较1和7缸" and "六缸和七缸有什么不同" both map to the same compare tool.
// The command whitelist (validate) is unchanged; only the wording is widened.
function compareCylinders(text) {
  const t = String(text ?? "")
    .replace(/[\s，。？！、,?!]/g, "")
    .replace(/十二|十一|[一二三四五六七八九十]/g, (x) => CN.indexOf(x));
  const m = t.match(
    /^(?:请)?(?:帮我)?(?:为什么|比较|对比|查看)?第?(\d+)号?(?:气?缸)?(?:和|与|跟|对比)第?(\d+)号?气?缸(?:的)?(?:运动状态|运动|相位|冲程)?(?:有什么)?(?:不同|不一样|有什么区别|差异|对比)?$/,
  );
  if (!m) return null;
  const a = +m[1];
  const b = +m[2];
  return order.includes(a) && order.includes(b) && a !== b ? { a, b } : null;
}
export function experiment([first, second], a, b) {
  let best = null,
    score = Infinity;
  for (const other of b ? [b] : order) {
    if (a === other) continue;
    for (let angle = 0; angle < 720; angle++) {
      const x = state(angle, a),
        y = state(angle, other);
      if (stages[x.stage] !== first || stages[y.stage] !== second) continue;
      const loss =
        Math.abs((x.phase % 180) - 90) + Math.abs((y.phase % 180) - 90);
      if (loss < score) {
        score = loss;
        best = { angle, a, b: other };
      }
    }
  }
  return best;
}
export function validReply(r) {
  if (
    !r ||
    typeof r !== "object" ||
    Object.keys(r).some(
      (k) =>
        ![
          "answer",
          "next",
          "tool",
          "topic",
          "lesson",
          "contrast",
          "a",
          "b",
        ].includes(k),
    )
  )
    return null;
  if (typeof r.answer !== "string" || !r.answer.trim() || r.answer.length > 900)
    return null;
  if ("next" in r && (typeof r.next !== "string" || r.next.length > 60))
    return null;
  if ("tool" in r && !validate(r.tool)) return null;
  if (
    "topic" in r &&
    (typeof r.topic !== "string" || !Object.hasOwn(topics, r.topic))
  )
    return null;
  for (const k of ["a", "b"]) if (k in r && !order.includes(r[k])) return null;
  for (const k of ["contrast", "lesson"])
    if (
      k in r &&
      (!Array.isArray(r[k]) ||
        !r[k].every((x) => stages.includes(x)) ||
        !r[k].length ||
        r[k].length > 4)
    )
      return null;
  if (
    (r.contrast && new Set(r.contrast).size !== 2) ||
    (r.contrast && r.contrast.length !== 2)
  )
    return null;
  return r;
}
export function invalidCylinder(text) {
  return (
    /(?:十[三四五六七八九]|[二三四五六七八九]十|零)号?气?缸/.test(text) ||
    [...text.matchAll(/(\d+)号?气?缸/g)].some((m) => !order.includes(+m[1]))
  );
}
export function coach(text, c) {
  if (invalidCylinder(text))
    return { answer: "无法确认目标。这台 V12 的气缸编号为 1 到 12。" };

  // Dual-cylinder facts are answered from the local phase model, never from a
  // single sampled frame, with the angle basis stated in the reply.
  const query = cylinderQuery(text);
  if (query) return { answer: describeCylinder(query) };
  const cmp = compareCylinders(text);
  if (cmp) return { tool: { action: "compare", a: cmp.a, b: cmp.b }, answer: "" };

  if (/配重|平衡重/.test(text) && (/曲轴/.test(text) || c.topic === "crank"))
    return {
      topic: "crank",
      answer: "曲柄销和连杆大头偏离旋转中心，转起来会产生不平衡的惯性力。曲轴上的配重放在相对的一侧，抵消一部分不平衡力，减轻振动。这个模型可以观察结构，不能测出实际的减振量。",
    };
  const reply = partReply(text, c.topic, c);
  if (reply)
    return {
      answer: reply,
      ...(c.topic === "piston" && /下行/.test(text)
        ? { contrast: ["做功", "进气"] }
        : {}),
    };
  const tool = local(text, c.n);
  if (tool && (!/解释|作用|有什么用/.test(text) || /拆|查看/.test(text)))
    return { tool, answer: "" };
  const q = state(c.angle, c.n);
  if (/现在|此刻|当前/.test(text))
    return {
      answer: c.step
        ? "还在拆解中，回装后才能观察工作冲程。"
        : "提问时 " +
          c.n +
          " 缸处于" +
          stages[q.stage] +
          "冲程，相位 " +
          Math.floor(q.phase) +
          "°。进气门" +
          (q.intake ? "打开" : "关闭") +
          "，排气门" +
          (q.exhaust ? "打开" : "关闭") +
          "。",
      lesson: [stages[q.stage]],
    };
  if (/向下|下行|往下|对照实验/.test(text))
    return {
      answer:
        "下行不一定是做功。进气时曲轴带动活塞吸入气体，做功时燃气膨胀推动活塞。比较同一高度、同向运动的两个活塞，留意进气门。",
      contrast: ["做功", "进气"],
      next: "活塞为什么会上来？",
    };
  if (/上来|上行|向上|往上/.test(text))
    return {
      answer:
        "其他缸做功和飞轮储存的动能使曲轴继续转动，通过连杆把活塞推回去。上行可能是排气，也可能是压缩。",
      contrast: ["排气", "压缩"],
    };
  if (/四冲程|工作循环|怎么工作|如何工作/.test(text))
    return {
      answer:
        "先吸入新鲜气体，再压缩。点火后燃气膨胀推动活塞，最后排出废气。曲轴转两圈完成一次循环。",
      lesson: ["进气", "压缩", "做功", "排气"],
    };
  if (/做功|动力|跑起来|燃烧/.test(text))
    return {
      answer:
        "压缩末期点火，燃气膨胀，推动活塞下行。活塞通过连杆推动偏离轴心的曲柄销，使曲轴旋转。这一步把燃气的能量变成机械功。",
      topic: "piston",
      lesson: ["做功"],
      next: "活塞往下就一定在做功吗？",
    };
  if (/慢|转速比/.test(text) && c.topic === "cam")
    return {
      answer:
        "四冲程循环需要曲轴旋转 720°，每个气门只需被顶开一次，所以凸轮轴旋转 360°。",
      topic: "cam",
      lesson: ["进气", "压缩", "做功", "排气"],
    };
  if (/马力|多少.*功率/.test(text))
    return {
      answer:
        "功率取决于转矩和转速。这个模型只有运动学和理想配气数据，无法测出真实马力。",
    };
  // "活塞下面那根斜着的杆子" refers to the connecting rod, not the piston:
  // a positional rod hint must win over the earlier piston keyword.
  const rodHint = /活塞.*(?:下面|下方).*斜着?.*(?:杆|连杆)/.test(text);
  const topic =
    (rodHint ? "rod" : null) ||
    Object.keys(topics).find((k) => text.includes(topics[k][0])) ||
    Object.keys(topics).find((k) => new RegExp(topics[k][1]).test(text)) ||
    (/它|这个|那个|刚才/.test(text) ? c.topic : null);
  if (topic && Object.hasOwn(catalog, topic)) {
    const [name, material, role] = catalog[topic],
      info = topics[topic];
    return {
      answer: name + " · " + material + "。" + (info?.[2] || role),
      ...(info ? { topic, next: catalog[info[3]][0] + "有什么作用？" } : {}),
    };
  }
  return {
    answer: /缸/.test(text)
      ? "无法确认目标，请选择 1 到 12 缸。"
      : "本地课程暂时无法判断。可以点一下模型里的零件再问“它有什么用”，或用 DeepSeek 模式提出开放问题。",
  };
}
