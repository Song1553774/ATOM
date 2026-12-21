import { order } from "./engine.js";
import {
  VERSION,
  designFromLegacy,
  parseTarget,
  providerRequest,
  validateDesign,
} from "./lesson-protocol.js";
export { parseTarget, validateDesign, designFromLegacy, VERSION };
export const experimentQuery =
  /失火|缺缸|不点火|不燃烧|不工作.*转|坏了.*转|一个.*坏了|少一.*缸|熄火/;
export const goals = {
  motion: "失火后，活塞会停吗？",
  rhythm: "少一次做功，节奏怎么变？",
  repeat: "换个缸失火，影响一样吗？",
};
export const moves = [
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
export function localPlan({ text, lab, stage, goal }) {
  const n = parseTarget(text, lab.target);
  const plan = (move, topic = goal) => ({ move, goal: topic, n });
  // Prediction buttons and typed answers share one entry; this keeps the local rule aligned.
  if (/^(活塞会停|活塞还会动|间隔不变|间隔变长|影响相同|不同缸不一样|不确定)$/.test(text))
    return plan("design", goal);
  if (
    !n ||
    /两(个)?缸.*失火|两个.*失火|同时.*失火|功率|转速下降|扭矩|卡死|几马力/.test(
      text,
    )
  )
    return plan("limits");
  if (/直接.*(原理|解释)|讲.*原理/.test(text)) return plan("explain");
  if (/看清.*(不懂|不明白|不理解)/.test(text)) return plan("clarify");
  if (/提示|没看|看不|不懂|不确定|不知道/.test(text)) return plan("hint");
  if (/不同.*缸|每个缸|换.*缸|多次|一样吗/.test(text))
    return plan("repeat", "repeat");
  if (/平顺|抖|节奏|脉冲|间隔|多少度/.test(text))
    return plan("rhythm", "rhythm");
  if (n !== lab.target || (stage === "predict" && experimentQuery.test(text)))
    return plan("design", "motion");
  if (
    /汽油|残余|还在燃烧|没有失火|没失火|停了|不动|不会动|停止|怎么还|为什么还|并排|局部/.test(
      text,
    )
  )
    return plan("compare", "motion");
  if (/是什么|直接|原理|解释|为什么|谁带|怎么转|曲轴在哪/.test(text))
    return plan("explain");
  if (
    /曲轴|别的缸|其他缸|其它缸|连杆/.test(text) &&
    /带|驱动|拉|推|传递/.test(text) &&
    !/(不是|没有|不会|不靠|不能|吗|？|\?)/.test(text)
  )
    return plan("transfer");
  if (/还在动|继续运动|在转|没停|会动/.test(text)) return plan("explain");
  return plan("clarify");
}
// Providers select a teaching intervention. They cannot submit commands or evidence.
export function validPlan(p, ctx) {
  return (
    !!p &&
    Object.keys(p).sort().join() === "goal,move,n" &&
    Object.hasOwn(goals, p.goal) &&
    typeof p.goal === "string" &&
    moves.includes(p.move) &&
    order.includes(p.n) &&
    p.n === parseTarget(ctx.text, ctx.lab.target) &&
    (p.n === ctx.lab.target || p.move === "design") &&
    (p.move !== "transfer" || ctx.stage === "review")
  );
}
export async function decide(ctx, provider, signal) {
  const fallback = localPlan(ctx);
  if (provider && fallback.move !== "limits") {
    let timer;
    try {
      const request = {
        ...structuredClone(ctx),
        schema: {
          move: moves.slice(),
          goal: Object.keys(goals),
          n: order.slice(),
        },
      };
      const answer = await Promise.race([
        provider(request, signal),
        new Promise((resolve) => {
          timer = setTimeout(resolve, 5000);
          signal.addEventListener("abort", () => resolve(null), { once: true });
        }),
      ]);
      if (validPlan(answer, ctx)) return { ...answer, source: "模拟模型" };
    } catch {
    } finally {
      clearTimeout(timer);
    }
  }
  return { ...fallback, source: provider ? "本地回退" : "离线引导" };
}
// Versioned design decision: one upstream call at most, whole answer accepted or discarded.
export async function decideDesign(ctx, provider, signal, timeout = 5000) {
  const legacy = localPlan(ctx);
  const fallback = designFromLegacy(legacy, ctx);
  if (!provider || legacy.move === "limits")
    return { design: fallback, source: provider ? "本地回退" : "离线引导" };
  let timer;
  try {
    const answer = await Promise.race([
      provider(providerRequest(ctx), signal),
      new Promise((resolve) => {
        timer = setTimeout(() => resolve(null), timeout);
        signal?.addEventListener("abort", () => resolve(null), { once: true });
      }),
    ]);
    if (answer?.version === VERSION) {
      const checked = validateDesign(answer, ctx);
      if (checked.ok) {
        // The model may add a third observation, but must preserve the two
        // discriminating measurements for a clearly stated motion prediction.
        if (ctx.stage === "predict" && fallback.goal === "motion" &&
            ["motion_stops", "motion_continues", "motion_proves_burn"].includes(fallback.hypothesis) &&
            (answer.goal !== fallback.goal || answer.hypothesis !== fallback.hypothesis ||
             !["design", "compare"].includes(answer.move) ||
             fallback.observations.some((id, i) => answer.observations[i] !== id)))
          return { design: fallback, source: "本地回退", rejected: "预测或观察顺序与学生观点不符" };
        return { design: checked.plan, source: "模拟模型" };
      }
      return { design: fallback, source: "本地回退", rejected: checked.reason };
    }
    // A transport may report its own refusal without inventing a plan.
    if (answer?.rejected)
      return {
        design: fallback,
        source: "本地回退",
        rejected: String(answer.rejected).slice(0, 40),
      };
    if (validPlan(answer, ctx))
      return { design: designFromLegacy(answer, ctx), source: "模拟模型" };
    return {
      design: fallback,
      source: "本地回退",
      rejected: answer === null ? "超时或已取消" : "结构不符",
    };
  } catch {
    return { design: fallback, source: "本地回退", rejected: "异常" };
  } finally {
    clearTimeout(timer);
  }
}
export function evidence(s) {
  return {
    n: s.target,
    angle: s.angle,
    phase: s.phase,
    pin: s.pin,
    start: s.start,
    count: s.count,
    gap: s.gap,
    failed: s.failed,
  };
}
export function summarize(rows) {
  return rows
    .map(
      (r) =>
        r.n +
        " 缸 · " +
        (r.failed ? "失火" : "正常") +
        " · " +
        r.count +
        "/12 · " +
        r.gap +
        "°",
    )
    .join("\n");
}
export function checkPair(a, b) {
  return (
    !a.failed &&
    b.failed &&
    a.n === b.n &&
    a.angle === b.angle &&
    a.pin === b.pin &&
    a.count === b.count + 1
  );
}
