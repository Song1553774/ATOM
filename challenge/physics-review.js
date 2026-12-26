import { decision, recipe, choices } from "./physics-policy.js";
import { keys } from "./inquiry-spec.js";
export function transfer(q) {
  const m = q.model === "V" ? "M" : "V";
  const challenge = q.points.length === 1 || q.epsilon >= 1 || q.budget === 1;
  return {
    ...recipe(m),
    budget: 1,
    points: m === "M" ? [challenge ? 12 : 24] : [challenge ? -30 : 30],
    epsilon: q.epsilon > 0 ? (m === "V" ? 0.2 : 0.5) : 0,
  };
}
export function transferCheck(q) {
  const target = transfer(q),
    d = decision(target, []);
  return { target, solvable: d.worst === 1, worst: d.worst };
}
export function makeRecord(spec, history, sources) {
  return {
    roundId: crypto.randomUUID(),
    spec,
    history: structuredClone(history),
    sources: sources.slice(),
    guess: null,
  };
}
export function inspectPhysics(r) {
  if (
    !keys(r, "roundId spec history sources guess") ||
    !(r.guess === null || typeof r.guess === "boolean") ||
    !Array.isArray(r.sources) ||
    r.sources.length !== r.history.length ||
    !r.sources.every((x) =>
      ["cloud", "local", "manual", "fallback"].includes(x),
    )
  )
    throw Error("记录无效");
  const d = decision(r.spec, r.history);
  if (d.probe !== null) throw Error("尚未完成测量");
  const t = transferCheck(r.spec);
  return {
    ...t,
    result: d.result,
    left: d.remaining.length,
    correct: r.guess !== null && t.solvable === r.guess,
  };
}
export function describePhysics({ physics: r, result: d }) {
  return (
    (r.spec.model === "V" ? "V12" : "M01") +
    " · 测量 " +
    r.history.length +
    " 次 · " +
    (d.result
      ? choices[r.spec.model][d.result]
      : "证据不足，保留 " + d.left + " 项") +
    " · 迁移" +
    (r.guess === null ? "未预测" : d.correct ? "预测吻合" : "需复练") +
    " · 自动选点 " +
    r.sources.filter((x) => x !== "manual").length +
    " 次"
  );
}
export function practiceSpecPhysics({ physics: r, result: d }) {
  const t = d.target;
  return {
    ...t,
    points: t.model === "V" ? [-30, 10, 30] : [0, 6, 12, 24],
    epsilon: t.epsilon ? 0 : t.model === "V" ? 0.2 : 0.5,
    budget: 2,
  };
}
