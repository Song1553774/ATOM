import { recipe, probe } from "./physics-policy.js";
import { defaults } from "./physics-model.js";
import { openExperiment, compare } from "./guided-case.js";
import { invent } from "./physics-agent.js";
const codes = {
  V: ["normal", "weak", "miss"],
  M: [
    ["fast", "steady"],
    ["slow", "fast"],
    ["ahead", "fast"],
  ],
};
export function witness(c) {
  const d = compare(c),
    good = d.rows.find((z) => z.point === d.probe && z.safe),
    bad = d.rows.find((z) => !z.safe && (c.goal !== "precision" || z.gap > 0));
  if (!good || !bad || d.remaining.length < 2) return null;
  return { candidates: d.remaining, good, bad, epsilon: c.spec.epsilon };
}
function candidate(model, seed, goal, draw, proposed) {
  const v = model === "V",
    j = draw(3),
    list = v ? codes.V : codes.M[j];
  const spec = recipe(
    model,
    v
      ? {
          ...defaults("V"),
          ratio: (85 + draw(42)) / 10,
          cylinder: 1 + draw(12),
          temp: 275 + draw(70),
          rise: 900 + draw(650),
          pressure: (80 + draw(32)) / 100,
        }
      : defaults("M"),
  );
  const start = v ? -12 - draw(21) : j * 6;
  const weak = v
    ? goal === "precision"
      ? 125 + draw(50)
      : -2 - draw(9)
    : start + 1;
  const strong = v ? 5 + draw(24) : start + 12 + draw(49);
  const base = [start, weak, strong];
  spec.points = base;
  if (v && goal === "precision") {
    const gap = Math.abs(
      probe(spec, "normal", weak) - probe(spec, "weak", weak),
    );
    spec.epsilon = Math.ceil(50 * gap) / 100;
  } else spec.epsilon = v ? 0 : (50 + draw(76)) / 100;
  const extra = proposed
    .filter((x) => x > start && !base.includes(x))
    .slice(0, 2);
  const order = [weak, strong, ...extra].sort((a, b) => a - b);
  spec.points = [start, ...order];
  const c = openExperiment(spec, start, list[draw(list.length)], {
    generated: true,
    goal,
    seed,
    origin: extra.length ? "cloud" : "local",
    adopted: extra,
  });
  return c;
}
export function search(
  model,
  seed,
  { seen = new Set(), limit = 24, goal = "choice", proposed = [] } = {},
) {
  if (
    !["V", "M"].includes(model) ||
    !Number.isSafeInteger(seed) ||
    !["precision", "choice"].includes(goal)
  )
    throw Error("生成条件无效");
  let n = seed >>> 0;
  function draw(size) {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0;
    return Math.floor((n / 4294967296) * size);
  }
  for (let i = 0; i < Math.min(24, limit); i++) {
    const c = candidate(model, seed, goal, draw, proposed),
      w = witness(c);
    if (!w) continue;
    const key = JSON.stringify([c.spec, w.candidates]);
    if (seen.has(key)) continue;
    seen.add(key);
    c.attempt = i + 1;
    return c;
  }
  return null;
}
export async function generate(m, seed, opts = {}, send = null, signal) {
  signal?.throwIfAborted();
  const c = search(m, seed, { ...opts, seen: new Set(opts.seen) });
  if (!c) return null;
  const plan = await invent(c.spec, send, signal);
  signal?.throwIfAborted();
  const result = search(m, seed, {
    ...opts,
    proposed: plan.source === "cloud" ? plan.spec.points : [],
  });
  if (result) {
    result.revised = plan.revised;
    if (send && result.origin !== "cloud") result.origin = "fallback";
  }
  return result;
}
