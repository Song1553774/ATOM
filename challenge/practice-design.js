import { assessDesign, makeSpec, modes } from "./measurement.js";
import { reasons } from "./diagnosis.js";
const tasks = {
  V: { pin: "pin", count: "slot" },
  M: { setting: "setting", speed: "clock" },
};
export function practiceFor(kind, subject) {
  if (!Object.hasOwn(tasks, subject)) throw Error("未知模型");
  return (
    "test." +
    (Object.hasOwn(tasks[subject], kind)
      ? tasks[subject][kind]
      : subject === "V"
        ? "slot"
        : "clock")
  );
}
export function practiceSpec(code) {
  if (
    typeof code !== "string" ||
    !/^test\.(slot|clock|pin|setting)$/.test(code)
  )
    return null;
  return makeSpec(code.slice(5), true);
}
export function codeFor(r) {
  const subject = modes[r.mode].subject;
  const kind = r.mode === "pin" || r.mode === "setting" ? "open" : r.basis;
  const code = practiceFor(kind, subject),
    s = practiceSpec(code);
  // A stand-alone transfer code starts another group. Use a different
  // problem for its first linked retest, even if it is already a variant.
  if (r.mode === s.mode && s.pair.join() === r.pair.join())
    return subject === "V" ? "test.pin" : "test.setting";
  return code;
}
export function linkPractice(first, next) {
  if (
    !first ||
    !next ||
    first.parent !== null ||
    next.parent !== first.roundId ||
    first.roundId === next.roundId ||
    next.attempt < 1
  )
    return false;
  const target = practiceSpec(codeFor(first));
  return target.mode === next.mode && target.pair.join() === next.pair.join();
}
export function validateRound(r) {
  const result = assessDesign(r);
  const insist = (x) => {
    if (!x) throw Error("自主设计记录无效");
  };
  insist(
    r.protocol === "one.v1" &&
      Array.isArray(r.aids) &&
      ((r.support === "none" && !r.aids.length) ||
        (r.support === "rule" &&
          r.aids.length === 1 &&
          r.aids[0] === "method")),
  );
  insist(Number.isInteger(r.attempt) && r.attempt >= 0 && r.attempt < 100);
  insist(
    r.parent === null
      ? r.attempt === 0
      : r.attempt > 0 &&
          r.parent !== r.roundId &&
          typeof r.parent === "string" &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
            r.parent,
          ),
  );
  const s = r.review;
  if (s !== null) {
    insist(
      s &&
        Object.keys(s).sort().join(" ") ===
          "affirm evidenceIds relation source",
    );
    insist(
      typeof s.affirm === "boolean" &&
        ["cloud", "fallback", "local", "manual"].includes(s.source) &&
        Array.isArray(s.evidenceIds) &&
        s.evidenceIds.length === 1 &&
        s.evidenceIds[0] === "reading" &&
        [
          ...Object.keys(tasks[modes[r.mode].subject]),
          "unknown",
          "active",
          "distinguish",
        ].includes(s.relation),
    );
  }
  return result;
}
const resultName = (g) =>
  g.independent ? "换题独立通过" : g.solved ? "提示后完成" : "仍需练习";
export function summarizePractice(rows) {
  const rounds = rows.filter((x) => x.design).map((x) => x.design);
  const groups = new Map(),
    parents = new Map(),
    children = new Map();
  for (const r of rounds) {
    if (!r.parent) parents.set(r.roundId, r);
    else {
      if (!children.has(r.parent)) children.set(r.parent, new Map());
      const order = children.get(r.parent);
      if (!order.has(r.attempt)) order.set(r.attempt, []);
      order.get(r.attempt).push(r);
    }
  }
  function group(r, unknown = false) {
    const label = unknown
      ? "无法配对"
      : assessDesign(r).issue +
        (r.basis === "open" ? "" : " · 选择依据「" + reasons[r.basis] + "」");
    const code = codeFor(r),
      key = code + " " + label;
    if (!groups.has(key))
      groups.set(key, {
        label,
        model: modes[r.mode].subject === "V" ? "V12" : "M01",
        code,
        waiting: 0,
        passed: 0,
        helped: 0,
        again: 0,
        unlinked: 0,
        later: 0,
        traces: [],
      });
    return groups.get(key);
  }
  const included = new Set();
  for (const r of parents.values()) {
    const g = group(r),
      childrenByAttempt = children.get(r.roundId);
    g.traces.push({ r, label: "原轮" });
    let count = 0;
    for (let i = 1; i < 100; i++) {
      const options = childrenByAttempt?.get(i);
      if (options?.length !== 1 || !linkPractice(r, options[0])) break;
      const next = options[0],
        a = assessDesign(next);
      included.add(next.roundId);
      count++;
      if (i === 1)
        g[a.independent ? "passed" : a.solved ? "helped" : "again"]++;
      else g.later++;
      g.traces.push({
        r: next,
        label:
          (i === 1 ? "首次" : "后续第 " + i + " 次") + " · " + resultName(a),
      });
    }
    if (!count) g.waiting++;
  }
  for (const r of rounds)
    if (r.parent && !included.has(r.roundId)) {
      const g = group(r, true);
      g.unlinked++;
      g.traces.push({ r, label: "无法配对" });
    }
  return [...groups.values()];
}
export function describeDesign(g) {
  return (
    g.model +
    " · " +
    g.label +
    "　尚未复练 " +
    g.waiting +
    "　换题独立通过 " +
    g.passed +
    "　提示后完成 " +
    g.helped +
    "　仍需练习 " +
    g.again +
    "　无法配对 " +
    g.unlinked +
    "　后续另计 " +
    g.later
  );
}
