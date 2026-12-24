import { decision, choices } from "./physics-policy.js";
import { compare } from "./guided-case.js";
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
