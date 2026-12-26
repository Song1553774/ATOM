import {
  assertQuestion,
  check,
  keys,
  probes,
  sensors,
  statement,
} from "./inquiry-spec.js";
import { publicTrace, observe } from "./inquiry-public.js";
import { searchWitness } from "./inquiry-search.js";
import { planPolicy } from "./inquiry-policy.js";
const uuid = (x) =>
  typeof x === "string" &&
  /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/.test(x);
export const verdict = {
  counterexample: "找到反例",
  holds: "限定范围成立",
  empty: "前提未满足",
  possible: "预算内可定位",
  over: "预算不足",
  ambiguous: "无法区分",
  partial: "搜索未完成",
};
const summaries = new Map();
function recalc(q) {
  assertQuestion(q);
  const k = JSON.stringify(q);
  if (summaries.has(k)) return summaries.get(k);
  let answer;
  if (q.goal === "compare") {
    const r = searchWitness(q),
      e = r.witness || r.example;
    answer = {
      status: r.status,
      sample: [
        r.coverage,
        r.support,
        r.failed,
        e?.initial ?? null,
        ...(e?.values ?? []),
      ],
    };
  } else {
    const r = planPolicy(q);
    answer = {
      status: r.status,
      cost: r.cost,
      sample: [
        r.cost,
        r.tree.probe?.point ?? null,
        r.tree.probe?.width ?? null,
        r.worstRemaining,
      ],
    };
  }
  if (summaries.size >= 150) summaries.delete(summaries.keys().next().value);
  summaries.set(k, answer);
  return answer;
}
export function makeRound(
  plan,
  { source, prediction = null, parent = null, history = [], hidden = null },
) {
  const r = {
    roundId: crypto.randomUUID(),
    protocol: "inquiry.v1",
    plan,
    source,
    prediction,
    parent,
    history,
    hidden,
    sample: recalc(plan).sample.slice(),
  };
  inspectInquiry(r);
  return r;
}
export function inspectInquiry(r) {
  check(
    keys(
      r,
      "roundId protocol plan source prediction parent history hidden sample",
    ) &&
      uuid(r.roundId) &&
      r.protocol === "inquiry.v1" &&
      (r.parent === null || (uuid(r.parent) && r.parent !== r.roundId)),
  );
  const q = assertQuestion(r.plan),
    compare = q.goal === "compare";
  if (compare) check(!q.same.includes(q.test), "前提不得预设结论");
  check(
    [
      "manual",
      "cloud",
      "repair",
      "fallback",
      "local",
      "archive",
      "edited",
      "practice",
      "transfer",
    ].includes(r.source),
  );
  check(
    r.prediction === null ||
      (["manual", "practice", "transfer"].includes(r.source) &&
        (compare
          ? ["counterexample", "holds", "empty"]
          : ["possible", "over", "ambiguous"]
        ).includes(r.prediction)),
  );
  check(Array.isArray(r.history));
  if (!r.history.length) check(r.hidden === null);
  else {
    check(
      !compare &&
        q.candidates.includes(r.hidden) &&
        r.history.every(
          (h) =>
            keys(h, "probe reading") &&
            observe(q, r.hidden, h.probe) === h.reading,
        ),
    );
    publicTrace(q, r.history);
  }
  const { sample, ...result } = recalc(q);
  check(JSON.stringify(sample) === JSON.stringify(r.sample));
  return {
    ...result,
    independent: r.prediction !== null && r.prediction === result.status,
  };
}
export function derivePractice(q) {
  const t = structuredClone(q);
  if (t.goal === "identify") {
    if (t.model === "M") t.reset = !t.reset;
    else {
      t.sensor = q.sensor === "slot" ? "window" : "slot";
      t.width = t.sensor === "slot" ? 1 : 6;
      t.points = [];
    }
  } else {
    const r = searchWitness(t);
    const inside = r.bounds.find((b) => b.state === "same");
    if (inside && (inside.lo !== t.range[0] || inside.hi !== t.range[1]))
      t.range = [inside.lo, inside.hi];
    else if (t.model === "M" && (t.range[0] !== 0 || t.range[1] !== 600))
      t.range = [0, 600];
    else if (
      t.model === "V" &&
      t.test !== "intake" &&
      !t.same.includes("intake")
    )
      t.test = "intake";
    else {
      t.op = t.op === "eq" ? "ne" : "eq";
      delete t.limits;
    }
  }
  recalc(t);
  return t;
}
export function describeResearch({ inquiry: r, result }) {
  const q = r.plan;
  return (
    (q.model === "V" ? "V12" : "M01") +
    " · " +
    (q.goal === "compare"
      ? sensors[q.model][q.test] +
        "是否" +
        statement(q) +
        " · " +
        r.sample[0] +
        " 个初态"
      : probes[q.sensor] +
        " · 最坏 " +
        (result.cost ?? "无法定位") +
        (result.cost ? " 次" : "")) +
    "　" +
    verdict[result.status] +
    "　" +
    (r.prediction === null
      ? "研究观摩，不计成绩"
      : result.independent
        ? "预测吻合"
        : "需要复练") +
    "　实测 " +
    r.history.length +
    " 步"
  );
}
