import { order } from "./engine.js";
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
export function parseTarget(text, current) {
  const m = text.match(
    /第?([零一二三四五六七八九十两\d]+)\s*号?\s*(?:气缸|缸|号)/,
  );
  if (!m) return current;
  const n =
    Number(m[1]) ||
    "零 一 二 三 四 五 六 七 八 九 十 十一 十二".split(" ").indexOf(m[1]);
  return order.includes(n) ? n : null;
}
export function localPlan({ text, lab, stage, goal }) {
  const n = parseTarget(text, lab.target);
  const plan = (move, topic = goal) => ({ move, goal: topic, n });
  if (
    !n ||
    /两(个)?缸.*失火|两个.*失火|同时.*失火|功率|转速下降|扭矩|卡死|几马力/.test(
      text,
    )
  )
    return plan("limits");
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
