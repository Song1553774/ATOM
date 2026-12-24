import { defaults, valid, modes, watch, sample } from "./physics-model.js";
import { keys } from "./inquiry-spec.js";
export const clocks = {
  ahead: [6, 0],
  fast: [0, 12],
  steady: [0, 0],
  slow: [6, -12],
};
export const choices = {
  V: modes,
  M: {
    ahead: "初始快 6 秒 · 日差 0",
    fast: "初始对时 · 日差 +12 秒",
    steady: "初始对时 · 日差 0",
    slow: "初始快 6 秒 · 日差 −12 秒",
  },
};
export function recipe(model, q = defaults(model)) {
  valid(q, model);
  const { cylinder, pressure, temp, rise, ratio } = q;
  return {
    model,
    budget: 2,
    epsilon: 0,
    points:
      model === "V"
        ? [-150, -90, -30, -10, 10, 30, 60, 90, 120, 150]
        : [0, 3, 6, 12, 18, 24, 36, 48],
    ...(model === "V" ? { cylinder, pressure, temp, rise, ratio } : {}),
  };
}
export function validateRecipe(q) {
  const v = q?.model === "V";
  if (
    !q ||
    !["V", "M"].includes(q.model) ||
    !keys(
      q,
      "model budget points epsilon" +
        (v ? " cylinder pressure temp rise ratio" : ""),
    ) ||
    !Number.isFinite(q.epsilon) ||
    q.epsilon < 0 ||
    q.epsilon > 20 ||
    Math.abs(q.epsilon * 100 - Math.round(q.epsilon * 100)) > 1e-7 ||
    !Number.isInteger(q.budget) ||
    q.budget < 1 ||
    q.budget > 4 ||
    !Array.isArray(q.points) ||
    q.points.length < 1 ||
    q.points.length > 12 ||
    new Set(q.points).size !== q.points.length ||
    !q.points.every(
      (x) => Number.isInteger(x) && x >= (v ? -180 : 0) && x <= (v ? 179 : 168),
    )
  )
    throw Error("请核对测量预算和测点范围");
  if (v) valid({ ...defaults("V"), ...q });
  return q;
}
const clean = (n) => Math.round(n * 1e6) / 1e6;
export function probe(q, id, x) {
  validateRecipe(q);
  if (!Object.hasOwn(choices[q.model], id) || !q.points.includes(x))
    throw Error("测点或工况越权");
  if (q.model === "V")
    return clean(sample({ ...defaults("V"), ...q, mode: id }, x).p);
  const [offset, rate] = clocks[id];
  return clean(
    watch({ ...defaults("M"), offset, rate, seconds: x * 3600 }).error,
  );
}
export const observe = (q, id, point) => ({
  point,
  value: probe(q, id, point),
});
function fits(q, expected, reading) {
  return Math.abs(reading - expected) <= q.epsilon + 1e-9;
}
function branches(q, ids, vals) {
  // Equal-radius closed intervals. Each maximal intersection contains a left endpoint.
  const sets = [...new Set(ids.map((id) => vals[id] - q.epsilon))].map((y) =>
    ids.filter((id) => fits(q, vals[id], y)),
  );
  return sets.filter(
    (s, i) =>
      !sets.some(
        (t, j) =>
          (t.length > s.length || (t.length === s.length && j < i)) &&
          s.every((x) => t.includes(x)),
      ),
  );
}
export function decision(q, history, preferred) {
  validateRecipe(q);
  if (!Array.isArray(history) || history.length > q.budget)
    throw Error("测量超限");
  const ids = Object.keys(choices[q.model]),
    seen = new Set();
  const table = new Map(
    q.points.map((x) => [
      x,
      Object.fromEntries(ids.map((id) => [id, probe(q, id, x)])),
    ]),
  );
  let remaining = ids;
  for (const r of history) {
    if (
      !keys(r, "point value") ||
      !table.has(r.point) ||
      seen.has(r.point) ||
      !Number.isFinite(r.value) ||
      remaining.length <= 1
    )
      throw Error("读数无效或重复");
    seen.add(r.point);
    remaining = remaining.filter((id) =>
      fits(q, table.get(r.point)[id], r.value),
    );
    if (!remaining.length) throw Error("测量与候选模型不一致");
  }
  const points = q.points.filter((x) => !seen.has(x)),
    budget = q.budget - history.length;
  function visit(c, list, left, top = false) {
    if (!left || c.length < 2 || !list.length)
      return { worst: c.length, depth: 0, options: [] };
    const options = [];
    for (const point of list) {
      const vals = table.get(point),
        groups = branches(q, c, vals);
      if (groups.some((g) => g.length === c.length)) continue;
      const next = groups.map((g) =>
        visit(
          g,
          list.filter((p) => p !== point),
          left - 1,
        ),
      );
      const worst = Math.max(...next.map((t) => t.worst)),
        depth = 1 + Math.max(...next.map((t) => t.depth));
      const predictions = c.map((id) => [id, vals[id]]);
      const gap = Math.min(
        ...predictions.flatMap(([, v], i) =>
          predictions.slice(i + 1).map(([, w]) => Math.abs(w - v)),
        ),
      );
      options.push({
        point,
        worst,
        depth,
        gap,
        predictions,
        now: Math.max(...groups.map((g) => g.length)),
      });
    }
    options.sort(
      (a, b) =>
        a.worst - b.worst ||
        a.depth - b.depth ||
        a.now - b.now ||
        (top
          ? Number(b.point === preferred) - Number(a.point === preferred)
          : 0) ||
        (q.model === "V" ? b.gap - a.gap : a.point - b.point) ||
        a.point - b.point,
    );
    const best = options[0];
    return { worst: best?.worst ?? c.length, depth: best?.depth ?? 0, options };
  }
  const plan = visit(remaining, points, budget, true);
  const result = remaining.length === 1 ? remaining[0] : null;
  return {
    ...plan,
    remaining,
    result,
    probe: plan.options[0]?.point ?? null,
    status: result
      ? "resolved"
      : !budget
        ? "spent"
        : plan.options.length
          ? "measure"
          : "ambiguous",
  };
}
export function earliest(a, b, e) {
  if (
    ![a, b, e].every(Number.isFinite) ||
    Math.max(Math.abs(a), Math.abs(b)) > 60 ||
    e < 0 ||
    e > 20 ||
    [a, b, e].some((x) => Math.abs(x * 100 - Math.round(x * 100)) > 1e-8)
  )
    throw Error("日差或误差范围无效");
  const gap = Math.abs(Math.round(a * 100) - Math.round(b * 100));
  if (!gap) return null;
  return Math.floor((2 * Math.round(e * 100) * 86400) / gap) + 1;
}
export function diagnose(q, hidden) {
  const history = [];
  let step;
  while ((step = decision(q, history)).probe !== null)
    history.push(observe(q, hidden, step.probe));
  return { ...step, history };
}
