// Independent reference restricted to the declared assessment families.
// No imports from the product, simulator, planner or prompts.
const order = [1, 7, 5, 11, 3, 9, 6, 12, 2, 8, 4, 10];
function state(q, x, ops) {
  if (q.model === "V") {
    const phase =
      (x +
        ops.reduce((s, [, n]) => s + n, 0) +
        720 -
        order.indexOf(q.cylinder) * 60) %
      720;
    const rad = (phase * Math.PI) / 180;
    return {
      stage: Math.floor(phase / 90 / 2),
      pin: 0.68 * (Math.cos(rad) + Math.sqrt(9 - Math.sin(rad) ** 2)),
      direction: phase % 360 < 180 ? -1 : 1,
      intake: phase >= 360 && phase < 540 ? 0.16 * Math.sin(rad) ** 2 : 0,
      exhaust: phase >= 180 && phase < 360 ? 0.16 * Math.sin(rad) ** 2 : 0,
    };
  }
  let reserve = x,
    elapsed = 0,
    minutes = 0;
  for (const [op, n] of ops) {
    if (op === "wind") reserve = Math.min(600, reserve + n * 60);
    else if (op === "dial") minutes += n;
    else if (op === "wait") {
      elapsed += Math.min(n, reserve);
      reserve = Math.max(0, reserve - n);
    } else throw Error("unknown test operation");
  }
  return { reserve, elapsed, minutes, running: Number(reserve > 0) };
}
function equal(x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y))
    throw Error("reference field");
  return Math.abs(x - y) <= 1e-8;
}
function probe(q, n, p) {
  if (q.model === "M") return Number(p.point < n * 60);
  if (q.sensor === "count") return 11;
  const offset = order.indexOf(n) - p.point / 60;
  return Number(
    q.sensor === "slot" ? offset !== 0 : offset >= 0 && offset < p.width,
  );
}
function cost(q) {
  const v = q.model === "V";
  const allowed = q.points.length
    ? q.points
    : Array.from({ length: v ? 12 : 10 }, (_, i) => 60 * (v ? i : i + 1));
  if (q.sensor === "count") return null;
  if (q.sensor === "slot")
    return q.candidates.filter((n) => !allowed.includes(order.indexOf(n) * 60))
      .length > 1
      ? null
      : q.candidates.length - 1;
  // Search all binary partitions with independent bitset recursion.
  const plans = allowed.flatMap((point) =>
    Array.from(
      { length: v ? Math.min(q.width, 12 - point / 60) : 1 },
      (_, i) => ({ point, width: i + 1 }),
    ),
  );
  const masks = plans.map((p) =>
    q.candidates.reduce((x, n, i) => x | (probe(q, n, p) << i), 0),
  );
  const cache = new Map();
  function depth(set, last) {
    if (!(set & (set - 1))) return 0;
    const key = set * 100 + last + 1;
    if (cache.has(key)) return cache.get(key);
    let best = Infinity;
    masks.forEach((m, i) => {
      if (!q.reset && i <= last) return;
      const hit = m & set;
      if (!hit || hit === set) return;
      const t = q.reset ? -1 : i;
      best = Math.min(best, 1 + Math.max(depth(hit, t), depth(set ^ hit, t)));
    });
    cache.set(key, best);
    return best;
  }
  const answer = depth((1 << q.candidates.length) - 1, -1);
  return Number.isFinite(answer) ? answer : null;
}
export function reference(q) {
  if (q.goal === "stop") return { status: "stop" };
  if (q.goal === "identify") {
    const n = cost(q);
    return {
      cost: n,
      status: n === null ? "ambiguous" : n <= q.budget ? "possible" : "over",
    };
  }
  let failed = 0,
    support = 0,
    first = null;
  for (let x = q.range[0]; x <= q.range[1]; x++) {
    const a = state(q, x, q.a),
      b = state(q, x, q.b);
    if (!q.same.every((k) => equal(a[k], b[k]))) continue;
    if (equal(a[q.test], b[q.test])) support++;
    else {
      first ??= x;
      failed++;
    }
  }
  return {
    support,
    failed,
    first,
    status: failed ? "counterexample" : support ? "holds" : "empty",
  };
}
export function replayAll(q, tree) {
  for (const n of q.candidates) {
    let node = tree,
      prev = -1,
      choices = q.candidates;
    while (node.probe) {
      const p = node.probe;
      if (
        (!q.reset && p.point <= prev) ||
        (q.points.length && !q.points.includes(p.point)) ||
        p.width > q.width ||
        (q.model === "V" && p.point / 60 + p.width > 12)
      )
        return false;
      const value = probe(q, n, p);
      prev = p.point;
      const next = choices.filter((x) => probe(q, x, p) === value);
      if (next.length === choices.length) return false;
      node = node.children[value];
      choices = next;
      if (!node || choices.join() !== node.candidates.join()) return false;
    }
    if (node.candidates.join() !== choices.join()) return false;
  }
  return true;
}
