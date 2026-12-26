import { decision, choices } from "./physics-policy.js";
import { compare, makeCase, readPoint } from "./guided-case.js";
export function makeTrace(
  c,
  read,
  firstPick,
  hint,
  repeat,
  answer = null,
  source = "manual",
  parent = null,
) {
  return structuredClone({
    id: crypto.randomUUID(),
    spec: c.spec,
    first: c.first,
    read,
    firstPick,
    hint,
    repeat,
    answer,
    source,
    parent,
  });
}
export function inspectTrace(r) {
  const fail = () => {
    throw Error("实验记录需要复核");
  };
  if (
    !r ||
    Object.keys(r).sort().join(" ") !==
      "answer first firstPick hint id parent read repeat source spec" ||
    typeof r.hint !== "boolean" ||
    typeof r.repeat !== "boolean" ||
    !["manual", "local", "cloud", "fallback"].includes(r.source) ||
    !/^[-a-f0-9]{36}$/.test(r.id) ||
    !(r.parent === null || /^[-a-f0-9]{36}$/.test(r.parent))
  )
    fail();
  const model = r.spec.model,
    d = compare(r),
    a = decision(r.spec, [r.first, r.read]),
    pick = d.rows.find((z) => z.point === r.firstPick);
  if (
    d.remaining.length < 2 ||
    r.spec.budget !== 2 ||
    (!pick && r.firstPick !== null) ||
    ![null, "unknown", ...Object.keys(choices[model])].includes(r.answer)
  )
    fail();
  const level =
    r.firstPick === null
      ? "skipped"
      : r.repeat
        ? "repeat"
        : r.hint
          ? "assisted"
          : "independent";
  const right = r.answer === null ? null : r.answer === (a.result ?? "unknown");
  return {
    level,
    model,
    right,
    after: a.remaining,
    before: d.remaining,
    valid: pick?.safe ?? null,
    independent:
      level === "independent" &&
      right === true &&
      !!pick?.safe &&
      r.read.point === r.firstPick,
  };
}
export function tally(records) {
  const map = new Map();
  for (const r of records) {
    const previous = map.get(r.id);
    if (previous && JSON.stringify(previous) !== JSON.stringify(r))
      throw Error("同一轮有两份不同的内容");
    map.set(r.id, r);
  }
  const rows = Array.from(map.values(), (r) => ({ r, ...inspectTrace(r) }));
  const success = rows.filter((x) => x.independent);
  return {
    rows,
    independent: rows.filter((x) => x.level === "independent").length,
    success: success.length,
    transfer: success.filter(
      (x) =>
        map.get(x.r.parent)?.spec.model === (x.model === "V" ? "M" : "V") &&
        map.get(x.r.parent).answer !== null,
    ).length,
  };
}

export function skillFocus(r) {
  const x = inspectTrace(r);
  if (!x.valid && !(r.repeat && r.hint && r.firstPick === null))
    return {
      id: "select",
      title: "重练选点",
      hint: "先选能分开两种预测的测点，再读数。",
    };
  if (x.right === false)
    return {
      id: "reason",
      title: "重练证据判断",
      hint: "已提供有区分度的读数。请排除与读数不符的候选。",
    };
  if (x.right === null)
    return {
      id: "incomplete",
      title: "补做判断",
      hint: "先读数，再选一种解释。若仍有重叠，选择证据不足。",
    };
  if (!x.independent)
    return {
      id: "independent",
      title: "独立再试",
      hint: "换一组条件，先独立作答，再看提示。",
    };
  return {
    id: "transfer",
    title: "换机迁移",
    hint: "用另一台机器检验同样的选点方法。",
  };
}
export function lessonExamples() {
  const v = makeCase("V"),
    m = makeCase("M");
  return [
    makeTrace(v, readPoint(v, -10).read, -10, false, false, "unknown"),
    makeTrace(m, readPoint(m, 24).read, 24, false, false, "unknown"),
  ].map((x, i) => ({ ...x, id: "00000000-0000-4000-8000-00000000000" + i }));
}
