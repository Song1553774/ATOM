import {
  decision,
  recipe,
  observe,
  probe,
  choices,
  validateRecipe,
} from "./physics-policy.js";
import { defaults } from "./physics-model.js";
const states = new WeakMap();
export function openExperiment(spec, initial, id, meta = {}) {
  const first = observe(spec, id, initial);
  const d = decision(spec, [first]);
  if (d.remaining.length < 2) throw Error("首读已唯一");
  const c = { spec: structuredClone(spec), first, kind: "standard", ...meta };
  states.set(c, id);
  return c;
}
export function makeCase(model, index = 0, cylinder = 1) {
  const v = model === "V",
    spec = recipe(model, v ? { ...defaults("V"), cylinder } : defaults("M"));
  spec.points = v ? [-30, -10, 10, 30] : [6, 9, 24];
  spec.epsilon = v ? 0 : 0.5;
  return openExperiment(
    spec,
    spec.points[0],
    (v ? ["normal", "miss", "weak"] : ["fast", "slow"])[index % (v ? 3 : 2)],
  );
}
export function change(c, kind) {
  const v = c.spec.model === "V",
    variants = v
      ? {
          standard: [-30, -10, 10, 30],
          exclude: [-30, -10, 30],
          mirror: [-30, 30],
          before: [-30, -10],
        }
      : { standard: [6, 9, 24], wide: [6, 9, 24], only: [6, 9] };
  if (c.generated || !Object.hasOwn(variants, kind)) throw Error("条件不可用");
  const spec = {
    ...c.spec,
    points: variants[kind],
    epsilon: v ? 0 : kind === "standard" ? 0.5 : 1.5,
  };
  return openExperiment(spec, c.first.point, states.get(c), { kind });
}
export function compare({ spec, first }) {
  const d = decision(spec, [first]);
  const rows = spec.points
    .filter((x) => x !== first.point)
    .map((point) => {
      const values = d.remaining.map((id) => [id, probe(spec, id, point)]);
      const ordered = values.map((x) => x[1]).sort((a, b) => a - b);
      const gap = Math.min(...ordered.slice(1).map((x, i) => x - ordered[i]));
      return { point, values, gap, safe: gap > 2 * spec.epsilon + 1e-9 };
    });
  return { ...d, rows };
}
export function readPoint(c, x) {
  const { spec, first } = c;
  if (!states.has(c) || x === first.point) throw Error("请选择新的测点");
  const read = observe(spec, states.get(c), x);
  // Boundary exercise: both predictions admit exactly the same sensor reading.
  if (c.kind === "only" && x === 9 && spec.model === "M") read.value = 3;
  return { ...decision(spec, [first, read]), read };
}
export function identify(spec, history) {
  validateRecipe(spec);
  return decision(spec, history).remaining.map((id) => choices[spec.model][id]);
}
