// Versioned teaching-design protocol. Pure functions: no DOM, no network, no model.
// The model may only choose among these values; execution is mapped locally.
export const VERSION = 2;
export const goalIds = ["motion", "rhythm", "repeat"];
export const moveIds = [
  "design",
  "compare",
  "rhythm",
  "repeat",
  "explain",
  "hint",
  "transfer",
  "limits",
  "clarify",
];
export const hypothesisIds = [
  "motion_stops",
  "motion_proves_burn",
  "crank_drives_piston",
  "rhythm_unchanged",
  "rhythm_gap_doubles",
  "fault_local",
  "fault_cylinder_specific",
  "unknown",
];
// Every observation maps to existing ATOMLab commands; none of them returns readings.
export const observations = {
  combustion_marker: {
    label: "同角度的燃烧标记",
    goal: "motion",
    commands: ["sample"],
    needs: "failed",
  },
  paired_motion: {
    label: "同缸并排运动",
    goal: "motion",
    commands: ["replay"],
    needs: "animation",
  },
  piston_height: {
    label: "两个相位的活塞销高度",
    goal: "motion",
    commands: ["sample", "still"],
    needs: "failed",
  },
  event_gap: {
    label: "缺失事件与最大间隔",
    goal: "rhythm",
    commands: ["sample"],
    needs: "failed",
  },
  pulse_timeline: {
    label: "脉冲缺口的位置",
    goal: "rhythm",
    commands: ["overview"],
    needs: "failed",
  },
  adjacent_events: {
    label: "缺口前后有效事件的起点",
    goal: "rhythm",
    commands: ["overview", "sample"],
    needs: "failed",
  },
  valve_state: {
    label: "目标缸的气门状态",
    goal: "motion",
    commands: ["sample"],
    needs: "failed",
  },
};
export const observationIds = Object.keys(observations);
export const focusIds = [
  "evidence_of_combustion",
  "motion_source",
  "gap_arithmetic",
  "transfer_difference",
  "limits",
  "clarify",
];
const goalObservations = {
  motion: ["combustion_marker", "paired_motion", "piston_height", "valve_state"],
  rhythm: ["event_gap", "pulse_timeline", "adjacent_events"],
  repeat: ["event_gap", "pulse_timeline", "adjacent_events"],
};
const hypothesisText = {
  motion_stops: "失火后活塞会停",
  motion_proves_burn: "活塞还在动，所以没有失火",
  crank_drives_piston: "是曲轴在带动活塞",
  rhythm_unchanged: "有效做功间隔不变",
  rhythm_gap_doubles: "有效做功间隔变长",
  fault_local: "哪一缸失火都一样",
  fault_cylinder_specific: "不同缸失火影响不同",
  unknown: "还没有明确判断",
};
const questionText = {
  evidence_of_combustion:
    "橙光消失了，活塞还在动。下面哪一条观察能说明它仍在燃烧？",
  motion_source: "两侧活塞高度相同，右侧没有橙光。右侧活塞是谁带动的？",
  gap_arithmetic: "缺口前后两次有效做功之间隔了多少度？",
  transfer_difference: "换一个缸失火，哪些量会变？",
  limits: "这个实验能说明功率损失吗？",
  clarify: "你想先看哪一个现象？",
};
const questionOptions = {
  evidence_of_combustion: ["不能说明燃烧", "能说明燃烧", "没看清"],
  motion_source: ["曲轴和连杆", "燃气推力", "没看清"],
  gap_arithmetic: ["60°", "120°", "180°"],
  transfer_difference: ["次数与最大间隔", "只有橙色标记", "什么都不变"],
  limits: ["不能换算功率", "能直接换算", "没看清"],
  clarify: ["活塞为什么还在动", "做功间隔怎么变", "换缸是否一样"],
};
const focusFromMove = {
  design: "evidence_of_combustion",
  compare: "motion_source",
  rhythm: "gap_arithmetic",
  repeat: "transfer_difference",
  explain: "motion_source",
  hint: "evidence_of_combustion",
  transfer: "transfer_difference",
  limits: "limits",
  clarify: "clarify",
};
const legacyObservations = {
  design: ["combustion_marker", "piston_height"],
  compare: ["paired_motion", "combustion_marker"],
  rhythm: ["event_gap", "pulse_timeline"],
  repeat: ["event_gap", "adjacent_events"],
  explain: ["paired_motion"],
  hint: ["combustion_marker"],
  transfer: ["piston_height"],
  limits: ["event_gap"],
  clarify: ["combustion_marker"],
};
export function parseTarget(text, current) {
  const m = String(text).match(
    /第?([零一二三四五六七八九十两\d]+)\s*号?\s*(?:气缸|缸|号)/,
  );
  if (!m) return current;
  const n =
    Number(m[1]) ||
    "零 一 二 三 四 五 六 七 八 九 十 十一 十二".split(" ").indexOf(m[1]);
  return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].includes(n) ? n : null;
}
export function hypothesisFor(text, fallback = "unknown") {
  // A viewing request states no expectation, so it must not be dressed up as one.
  if (/想看|看看|看一下|想了解|想确认|为什么|怎么/.test(text)) return fallback;
  if (/不点火|活塞.*停|不会动|不动了|肯定停|会停吗/.test(text))
    return "motion_stops";
  if (/还在动|没停|没失火|没有失火|根本没/.test(text))
    return "motion_proves_burn";
  if (/曲轴|连杆|带动|驱动|惯性/.test(text)) return "crank_drives_piston";
  if (/间隔不变|节奏不变|没变化|一样/.test(text)) return "rhythm_unchanged";
  if (/间隔|节奏|变长|多少度|缺一次/.test(text)) return "rhythm_gap_doubles";
  if (/换.*缸|每个缸|其他缸|别的缸/.test(text))
    return "fault_cylinder_specific";
  return fallback;
}
export function designFromLegacy(plan, ctx) {
  const move = plan?.move ?? "clarify";
  const goal = goalIds.includes(plan?.goal) ? plan.goal : "motion";
  const list = (legacyObservations[move] ?? ["combustion_marker"]).filter((id) =>
    goalObservations[goal].includes(id),
  );
  return {
    version: VERSION,
    goal,
    n: plan?.n ?? ctx.lab.target,
    hypothesis: hypothesisFor(ctx.text ?? "", "unknown"),
    observations: list.length ? list : [goalObservations[goal][0]],
    move,
    questionFocus: focusFromMove[move] ?? "clarify",
  };
}
export function validateDesign(plan, ctx) {
  const bad = (reason) => ({ ok: false, reason });
  if (!plan || typeof plan !== "object" || Array.isArray(plan))
    return bad("不是对象");
  const keys = Object.keys(plan).sort().join();
  if (
    keys !==
    "goal,hypothesis,move,n,observations,questionFocus,version"
  )
    return bad("字段集合不符");
  if (plan.version !== VERSION) return bad("协议版本不符");
  if (!goalIds.includes(plan.goal)) return bad("未知探究目标");
  if (!moveIds.includes(plan.move)) return bad("未知教学动作");
  if (!hypothesisIds.includes(plan.hypothesis)) return bad("未知学生假设");
  if (!focusIds.includes(plan.questionFocus)) return bad("未知追问方向");
  if (!Number.isInteger(plan.n) || !(plan.n >= 1 && plan.n <= 12))
    return bad("缸号越界");
  const expected = parseTarget(ctx.text ?? "", ctx.lab.target);
  if (expected === null) return bad("提问中的缸号无效");
  if (plan.n !== expected) return bad("缸号与提问不一致");
  if (plan.n !== ctx.lab.target && plan.move !== "design")
    return bad("未切换缸号却改变目标缸");
  if (!Array.isArray(plan.observations)) return bad("观察不是数组");
  if (plan.observations.length < 1 || plan.observations.length > 3)
    return bad("观察数量越界");
  if (new Set(plan.observations).size !== plan.observations.length)
    return bad("观察重复");
  for (const id of plan.observations)
    if (!observationIds.includes(id)) return bad("未知观察");
  if (
    !plan.observations.some((id) => goalObservations[plan.goal].includes(id))
  )
    return bad("观察与探究目标不匹配");
  if (plan.move === "transfer" && ctx.stage !== "review")
    return bad("换缸验证阶段不符");
  if (plan.move === "limits" && plan.questionFocus !== "limits")
    return bad("能力边界须配边界追问");
  if (plan.move === "clarify" && plan.questionFocus !== "clarify")
    return bad("澄清须配澄清追问");
  if (
    !["limits", "clarify"].includes(plan.move) &&
    ["limits", "clarify"].includes(plan.questionFocus)
  )
    return bad("追问方向与动作冲突");
  return { ok: true, plan: { ...plan, observations: [...plan.observations] } };
}
export function planPreview(design) {
  return {
    hypothesis: hypothesisText[design.hypothesis],
    steps: design.observations.map((id) => observations[id].label),
    goal: design.goal,
    why: whyText(design),
  };
}
export function whyText(design) {
  const map = {
    motion_stops:
      "你用「活塞会不会停」判断是否燃烧。把两次画面停在同一角度，再对照燃烧标记。",
    motion_proves_burn:
      "你想用「还在动」说明没失火。先看整机的缺失事件，再决定要不要并排对照。",
    crank_drives_piston:
      "你已经提到曲轴带动。跳过零件讲解，直接核对缺口和间隔。",
    rhythm_unchanged: "你预计节奏不变。先采正常状态，再只改变燃烧。",
    rhythm_gap_doubles: "你预计间隔变长。用缺口前后的有效事件核对。",
    fault_local: "你认为换缸影响一样。逐缸采样同一周期再比较。",
    fault_cylinder_specific: "你认为不同缸影响不同。先固定一个缸取证据，再换缸。",
    unknown: "先记录现象，再决定要不要换缸。",
  };
  return map[design.hypothesis] ?? map.unknown;
}
export function hypothesisLabel(id) {
  return hypothesisText[id] ?? hypothesisText.unknown;
}
export function questionFor(focus) {
  return {
    text: questionText[focus] ?? questionText.clarify,
    options: [...(questionOptions[focus] ?? questionOptions.clarify)],
  };
}
export function transferFor(goal, n) {
  if (goal === "rhythm")
    return {
      text:
        "换到 " +
        n +
        " 缸失火，缺口前后两次有效做功相隔多少度？先答，再核对。",
      options: ["60°", "120°", "180°"],
      numeric: true,
    };
  if (goal === "repeat")
    return {
      text:
        "再看 " +
        n +
        " 缸：它的有效次数和最大间隔，会和刚才那缸一样吗？先答，再核对。",
      options: ["一样", "不一样"],
      numeric: false,
    };
  return {
    text: n + " 缸失火后，活塞还会动吗？先答，再看同一角度的活塞销高度。",
    options: ["会停", "还会动"],
    numeric: false,
  };
}
// Shape handed to a model provider. Enums only; no commands, no evidence, no readings.
export function providerRequest(ctx) {
  return {
    version: VERSION,
    text: String(ctx.text ?? "").slice(0, 200),
    stage: ctx.stage,
    goal: ctx.goal,
    n: ctx.lab?.target,
    prediction: String(ctx.prediction ?? "").slice(0, 60),
    hypothesis: ctx.hypothesis ?? "unknown",
    observed: Array.isArray(ctx.observed) ? ctx.observed.slice(-4) : [],
    hint: Number(ctx.hint) || 0,
    attempts: Array.isArray(ctx.attempts) ? ctx.attempts.length : 0,
    lab: {
      target: ctx.lab?.target,
      angle: Math.round(ctx.lab?.angle ?? 0),
      phase: Math.round(ctx.lab?.phase ?? 0),
      failed: !!ctx.lab?.failed,
      count: ctx.lab?.count ?? 12,
      gap: ctx.lab?.gap ?? 60,
    },
    schema: {
      version: VERSION,
      goal: [...goalIds],
      move: [...moveIds],
      hypothesis: [...hypothesisIds],
      observations: [...observationIds],
      questionFocus: [...focusIds],
      n: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    },
  };
}
export const schemaSpec = {
  version: VERSION,
  goal: goalIds,
  move: moveIds,
  hypothesis: hypothesisIds,
  observations: observationIds,
  questionFocus: focusIds,
  hypothesisText,
  observationText: Object.fromEntries(
    observationIds.map((id) => [id, observations[id].label]),
  ),
  questionText,
};