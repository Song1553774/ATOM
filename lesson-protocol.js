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
  "motion_continues",
  "motion_proves_burn",
  "crank_drives_piston",
  "rhythm_unchanged",
  "rhythm_gap_shorter",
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
  motion_continues: "不点火活塞还会动",
  motion_proves_burn: "活塞还在动，所以没有失火",
  crank_drives_piston: "是曲轴在带动活塞",
  rhythm_unchanged: "有效做功间隔不变",
  rhythm_gap_shorter: "有效做功间隔变短",
  rhythm_gap_doubles: "有效做功间隔变长",
  fault_local: "哪一缸失火都一样",
  fault_cylinder_specific: "不同缸失火影响不同",
  unknown: "还没有明确判断",
};
const questionText = {
  evidence_of_combustion:
    "活塞仍在运动，单凭这一点能说明发生了燃烧吗？",
  motion_source: "失火缸的活塞是谁带动的？",
  gap_arithmetic: "缺口前后两次有效做功之间隔了多少度？",
  transfer_difference: "换一个缸失火，哪些量会变？",
  limits: "这个实验能说明功率损失吗？",
  clarify: "你想先看哪一个现象？",
};
const questionOptions = {
  evidence_of_combustion: [
    { id: "cannot", label: "不能说明燃烧" },
    { id: "can", label: "能说明燃烧" },
    { id: "unsure", label: "没看清" },
  ],
  motion_source: [
    { id: "crank", label: "曲轴和连杆" },
    { id: "gas", label: "燃气推力" },
    { id: "unsure", label: "没看清" },
  ],
  gap_arithmetic: [
    { id: "60", label: "60°" },
    { id: "120", label: "120°" },
    { id: "180", label: "180°" },
  ],
  transfer_difference: [
    { id: "gap_only", label: "只有缺失缸号和角度变了" },
    { id: "count_gap", label: "次数和最大间隔也变了" },
    { id: "nothing", label: "什么都不变" },
  ],
  limits: [
    { id: "cannot", label: "不能换算功率" },
    { id: "can", label: "能直接换算" },
    { id: "unsure", label: "没看清" },
  ],
  clarify: [
    { id: "why_motion", label: "活塞为什么还在动" },
    { id: "rhythm", label: "做功间隔怎么变" },
    { id: "transfer", label: "换缸是否一样" },
  ],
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
// Real adjacent valid events around the missing one. Never infer them from the gap.
export function adjacentFrom(read) {
  const events = Array.isArray(read?.events) ? read.events : [];
  const index = events.findIndex((e) => e.n === read?.target);
  if (index < 0) return null;
  const missing = events[index];
  const previous = events[(index + events.length - 1) % events.length];
  const next = events[(index + 1) % events.length];
  return {
    previous: previous.n,
    previousStart: previous.angle,
    next: next.n,
    nextStart: next.angle,
    missing: missing.n,
    missingStart: missing.angle,
    sampleAngle: read.angle,
    start: read.start,
    phase: read.phase,
    count: read.count,
    gap: read.gap,
  };
}
// Two sustained single-cylinder faults on different cylinders: only the gap position moves.
export function compareCylinders(before, after) {
  return {
    before: before?.n,
    after: after?.target,
    sameCount: before?.count === after?.count,
    sameGap: before?.gap === after?.gap,
    moved:
      before?.n !== after?.target && before?.start !== after?.start,
    count: after?.count,
    gap: after?.gap,
  };
}
// Exact option ids only. No wording match, no containment between "一样" and "不一样".
export function gradeFocus(focus, id, facts = {}) {
  if (focus === "gap_arithmetic") return id === String(facts.gap);
  if (focus === "transfer_difference")
    return (
      id === "gap_only" &&
      facts.sameCount === true &&
      facts.sameGap === true &&
      facts.moved === true
    );
  if (focus === "motion_source") return id === "crank" && facts.failed === true;
  if (focus === "evidence_of_combustion")
    return id === "cannot" && facts.failed === true;
  if (focus === "limits") return id === "cannot";
  return false;
}
export function parseTarget(text, current) {
  const s = String(text);
  // "换一缸/换一个缸" uses 一 as an indefinite article: keep the current
  // target cylinder. Only an explicit 换到/换成/换第 pins a new cylinder.
  const pin = s.match(
    /换(?:到|成|第)\s*第?\s*([零一二三四五六七八九十两\d]+)\s*号?\s*(?:气缸|缸|号)/,
  );
  const m = s.match(
    /第?([零一二三四五六七八九十两\d]+)\s*号?\s*(?:气缸|缸|号)/,
  );
  if (!pin && !m) return current;
  const raw = (pin && pin[1]) || m[1];
  const n =
    Number(raw) ||
    "零 一 二 三 四 五 六 七 八 九 十 十一 十二".split(" ").indexOf(raw);
  if (n === 1 && !pin && /换\s*一\s*(?:个)?\s*缸/.test(s)) return current;
  return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].includes(n) ? n : null;
}
export function hypothesisFor(text, fallback = "unknown", goal = "") {
  const t = String(text ?? "");
  // Hedged or uncertain wording is never an assertion. 可能 only counts outside
  // 怎么可能 (可 is preceded by 么), because that is a rhetorical denial, not
  // genuine uncertainty.
  if (
    /不确定|不一定|未必|不知道|说不准|不会停|不能证明|不能说明|是否|(?<![么])可能/.test(t)
  )
    return fallback;
  // A rhetorical denial keeps its meaning despite a question mark:
  // "明明还在动，哪来的失火？" / "还在转，怎么可能失火？"
  if (
    /还在动|没停|在转|还动/.test(t) &&
    /(?:哪来(?:的)?|怎么可能|怎么会|根本没(?:有)?)(?:发生|有|是)?失火/.test(t)
  )
    return "motion_proves_burn";
  // A viewing request states no expectation, so it must not be dressed up as one.
  if (/想看|看看|看一下|想了解|想确认|为什么|怎么(?!可能|会)/.test(t))
    return fallback;
  // A question or a negation is not an assertion. "会停吗" must not become "活塞会停".
  if (/[吗？?吧]|多少度/.test(t)) return fallback;
  // Denying a change does not establish whether the interval stayed equal.
  if (/(?:没有|并未|未曾|没|未|不会|不是)(?:变短|缩短|变长|延长|变大)/.test(t))
    return fallback;
  // Open-ended consequences are questions too: "不点火会怎样" is not "会停".
  if (/会怎样|会怎么样|会不会|能不能/.test(t)) return fallback;
  if (/不是|未必|不靠|没有|不会|不能|难说/.test(t) && /曲轴|连杆|带动|驱动/.test(t))
    return fallback;
  if (goal === "repeat") {
    if (/不一样|不同|各.*不同|因缸而异/.test(t)) return "fault_cylinder_specific";
    if (/一样|相同|不变|都一/.test(t)) return "fault_local";
  }
  if (goal === "rhythm") {
    if (/不变|一样|相同|没变/.test(t)) return "rhythm_unchanged";
    if (/变短|缩短/.test(t)) return "rhythm_gap_shorter";
    if (/变长|变大|多少度|间隔|缺口/.test(t)) return "rhythm_gap_doubles";
  }
  // Keep the student's own direction for ignition-off statements: "还能动" is
  // not "会停".
  if (/没点火|不点火/.test(t)) {
    if (/还能动|也能动|照动|照样|还在动/.test(t)) return "motion_continues";
    if (/不动|停/.test(t)) return "motion_stops";
  }
  if (/活塞.*(?:会停|停了|停住|停下来)|肯定停|不动了|不会动/.test(t))
    return "motion_stops";
  if (/还在动|没停|没失火|没有失火|根本没/.test(t))
    return "motion_proves_burn";
  if (/曲轴|连杆|带动|驱动|惯性/.test(t)) return "crank_drives_piston";
  if (goal !== "rhythm" && /间隔不变|节奏不变|没变化|一样/.test(t))
    return "rhythm_unchanged";
  if (goal !== "rhythm" && /间隔|节奏|变长|多少度|缺一次/.test(t))
    return "rhythm_gap_doubles";
  if (/换.*缸|每个缸|其他缸|别的缸/.test(t))
    return "fault_cylinder_specific";
  return fallback;
}
const focusByGoal = {
  motion: "evidence_of_combustion",
  rhythm: "gap_arithmetic",
  repeat: "gap_arithmetic",
};
export function designFromLegacy(plan, ctx) {
  const move = plan?.move ?? "clarify";
  const goal = goalIds.includes(plan?.goal) ? plan.goal : "motion";
  // A motion denial ("还在动所以没失火") first checks the whole-machine pulse
  // gap, then the same-cylinder combustion marker. A motion-stops prediction
  // stays on same-cylinder evidence at two phases.
  const hypothesis = hypothesisFor(ctx.text ?? "", "unknown", goal);
  const list =
    hypothesis === "motion_proves_burn"
      ? ["pulse_timeline", "combustion_marker"]
      : hypothesis === "motion_continues"
        ? ["piston_height", "combustion_marker"]
        : hypothesis === "motion_stops"
          ? ["combustion_marker", "piston_height"]
        : hypothesis === "rhythm_gap_shorter"
          ? ["event_gap", "adjacent_events"]
          : (legacyObservations[move] ?? ["combustion_marker"]).filter((id) =>
              goalObservations[goal].includes(id),
            );
  let questionFocus = focusFromMove[move] ?? "clarify";
  // A prediction inside a rhythm or cross-cylinder goal must not fall back to a combustion question.
  if (["design", "compare", "rhythm", "repeat"].includes(move))
    questionFocus = move === "compare" ? "motion_source" : focusByGoal[goal];
  return {
    version: VERSION,
    goal,
    n: plan?.n ?? ctx.lab.target,
    hypothesis,
    observations: list.length ? list : [goalObservations[goal][0]],
    move,
    questionFocus,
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
  const focus = { motion: "燃烧与活塞运动的关系", rhythm: "有效做功间隔", repeat: "换缸后的缺口与周期统计" };
  const steps = design.observations.map(id => observations[id].label);
  return "要核对" + focus[design.goal] + "，先看" + steps.join("，再看") + "。";
}
export function hypothesisLabel(id) {
  return hypothesisText[id] ?? hypothesisText.unknown;
}
export function questionFor(focus) {
  return {
    text: questionText[focus] ?? questionText.clarify,
    options: (questionOptions[focus] ?? questionOptions.clarify).map((o) => ({
      ...o,
    })),
  };
}
export function transferFor(goal, n) {
  if (goal === "rhythm")
    return {
      text:
        "换到 " +
        n +
        " 缸失火，缺口前后两次有效做功相隔多少度？先答，再核对。",
      options: [
        { id: "60", label: "60°" },
        { id: "120", label: "120°" },
        { id: "180", label: "180°" },
      ],
    };
  if (goal === "repeat")
    return {
      text:
        "换成 " +
        n +
        " 缸失火，哪些量会变？先答，再逐项核对两次采样。",
      options: [
        { id: "gap_only", label: "只有缺失缸号和角度变了" },
        { id: "count_gap", label: "次数和最大间隔也变了" },
        { id: "nothing", label: "什么都不变" },
      ],
    };
  return {
    text: n + " 缸失火后，活塞还会动吗？先答，再看同一角度的活塞销高度。",
    options: [
      { id: "moving", label: "还会动" },
      { id: "stops", label: "会停" },
    ],
  };
}
// Shape handed to a model provider. Enums only; no commands, no evidence, no readings.
export function providerRequest(ctx) {
  const rounds = (Array.isArray(ctx.rounds) ? ctx.rounds : []).slice(-2);
  return {
    version: VERSION,
    text: String(ctx.text ?? "").slice(0, 200),
    stage: ctx.stage,
    goal: ctx.goal,
    n: ctx.lab?.target,
    prediction: String(ctx.prediction ?? "").slice(0, 60),
    hypothesis: ctx.hypothesis ?? "unknown",
    observed: Array.isArray(ctx.observed) ? ctx.observed.slice(-4) : [],
    // Latest two answered rounds (question + adopted reason) and verified vs
    // missing evidence, so the model never reasons from a full transcript.
    rounds: rounds.map((r) => ({
      answer: String(r?.answer ?? r?.text ?? "").slice(0, 80),
      reason: String(r?.reason ?? r?.why ?? "").slice(0, 60),
    })),
    verified: (Array.isArray(ctx.verified) ? ctx.verified : [])
      .filter((id) => observationIds.includes(id))
      .slice(-6),
    missing: (Array.isArray(ctx.missing) ? ctx.missing : [])
      .filter((id) => observationIds.includes(id))
      .slice(0, 3),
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
