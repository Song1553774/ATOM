import { assertQuestion } from "./inquiry-spec.js";
import { compareAt } from "./inquiry-search.js";

// Keep a follow-up distinct from the submitted question. At most one new
// control per probe, with distances in that control's own integer units.
export function suggestChange(q, result) {
  if (q.goal !== "compare" || !result?.complete) return null;
  assertQuestion(q);
  const start = (result.witness ?? result.example)?.initial ?? q.range[0];
  const before = compareAt(q, start);
  let attempts = 0;
  const tryOne = (kind, initial, plan) => {
    attempts++;
    const after = compareAt(plan, initial);
    if (
      !after.applicable ||
      (before.applicable && after.holds === before.holds)
    )
      return null;
    return { kind, initial, origin: start, plan, before, after, attempts };
  };
  const isWatch = q.model === "M";
  const min = isWatch ? 0 : q.range[0],
    max = isWatch ? 600 : q.range[1];
  // First use the same two operations from another initial state.
  if (before.applicable) {
    for (
      let distance = 1;
      distance <= Math.max(start - min, max - start);
      distance++
    ) {
      for (const n of [start - distance, start + distance]) {
        if (n < min || n > max) continue;
        const match = tryOne("initial", n, { ...q, range: [n, n] });
        if (match) return match;
      }
    }
  }
  // Only a simple, positive angular offset is a single, interpretable knob.
  // Do not silently change faults, other steps or the cylinder.
  if (
    !isWatch &&
    !q.a.length &&
    q.b.length === 1 &&
    q.b[0][0] === "advance" &&
    q.b[0][1] > 0
  ) {
    const previous = q.b[0][1];
    for (let distance = 1; distance < 719; distance++) {
      for (const angle of [previous - distance, previous + distance]) {
        if (angle < 1 || angle > 719) continue;
        const match = tryOne("angle", start, { ...q, b: [["advance", angle]] });
        if (match) return match;
      }
    }
  }
  return null;
}
