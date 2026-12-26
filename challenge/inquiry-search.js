import { assertQuestion, check } from "./inquiry-spec.js";
import { runTrack } from "./inquiry-public.js";
import { evaluateClaim } from "./inquiry-claims.js";
export function compareAt(q, initial) {
  const tracks = [q.a, q.b].map((actions) => runTrack(q, initial, actions));
  return { initial, tracks, ...evaluateClaim(q, tracks) };
}
// Rank only states satisfying the original assumptions. Keep both sides of each transition.
function* scan(q, limit) {
  assertQuestion(q);
  check(q.goal === "compare");
  let support = 0,
    failed = 0,
    coverage = 0,
    witness = null,
    example = null;
  const [lo, hi] = q.range,
    bounds = [];
  for (
    let i = lo;
    i <= hi && (coverage + 1) * 2 <= Math.min(4096, limit);
    i++
  ) {
    const r = compareAt(q, i);
    coverage++;
    const state = !r.applicable ? "excluded" : r.holds ? "same" : "conflict";
    if (state === "conflict") {
      failed++;
      witness ??= r;
    }
    if (state === "same") {
      support++;
      example ??= r;
    }
    if (bounds.at(-1)?.state === state) bounds.at(-1).hi = i;
    else bounds.push({ lo: i, hi: i, state });
    if (coverage % 96 === 0) yield coverage;
  }
  const complete = coverage === hi - lo + 1;
  const status = failed
    ? "counterexample"
    : !complete
      ? "partial"
      : support
        ? "holds"
        : "empty";
  const selected = witness || example;
  if (selected) check(compareAt(q, selected.initial).holds === selected.holds);
  return {
    status,
    complete,
    coverage,
    total: hi - lo + 1,
    support,
    failed,
    excluded: coverage - failed - support,
    bounds,
    witness,
    example,
  };
}
export function searchWitness(q, limit = 4096) {
  const stream = scan(q, limit);
  for (;;) {
    const s = stream.next();
    if (s.done) return s.value;
  }
}
export async function scanAsync(q, signal, progress) {
  const stream = scan(q, 4096);
  for (;;) {
    signal.throwIfAborted();
    const s = stream.next();
    if (s.done) return s.value;
    progress?.(s.value);
    await new Promise((r) => setTimeout(r, 0));
  }
}
export function checkRevision(q, range) {
  check(
    range[0] >= q.range[0] && range[1] <= q.range[1],
    "修订范围必须在原假设内",
  );
  return searchWitness({ ...q, range });
}
