import { assertQuestion, check } from "./inquiry-spec.js";
import { allowed, observe, publicTrace } from "./inquiry-public.js";
export function partitionCandidates(q, candidates, probe) {
  const branches = {};
  for (const n of candidates) (branches[observe(q, n, probe)] ??= []).push(n);
  return branches;
}
export function available(q) {
  const points = q.points.length
    ? q.points
    : q.model === "V"
      ? Array.from({ length: 12 }, (_, i) => i * 60)
      : q.candidates.map((n) => n * 60);
  return points
    .toSorted((x, y) => x - y)
    .flatMap((point) =>
      Array.from({ length: q.width }, (_, i) => ({ point, width: i + 1 })),
    )
    .filter((p) => allowed(q, p));
}
const better = (a, b) =>
  !b || a.some((x, i) => x < b[i] && a.slice(0, i).every((n, k) => b[k] === n));
function solve(q, candidates, last = -1, preferred) {
  // Precompute permitted sensor outputs once. Clock thresholds between two stop times are equivalent.
  const memo = new Map(),
    v = q.model === "V";
  let calls = 0,
    expanded = 0;
  const probes = available(q).map((probe) => {
    const readings = new Map(
      candidates.map((n) => {
        calls++;
        return [n, observe(q, n, probe)];
      }),
    );
    return { probe, readings };
  });
  check(calls <= 4096);
  const leaf = (xs) => ({
    candidates: xs,
    cost: 0,
    scans: 0,
    resets: 0,
    elapsed: 0,
    remaining: xs.length,
  });
  function visit(xs, prev) {
    if (xs.length < 2) return leaf(xs);
    const key = xs.join(".") + "/" + (v ? -1 : prev);
    if (memo.has(key)) return memo.get(key);
    if (++expanded > 4096) throw Error("策略搜索达到上限，未能证明最优");
    const choices = [],
      seen = new Set();
    for (const { probe, readings } of probes) {
      if (!allowed(q, probe, prev)) continue;
      const groups = {};
      for (const x of xs) (groups[readings.get(x)] ??= []).push(x);
      const sizes = Object.values(groups).map((ns) => ns.length);
      if (sizes.length < 2) continue;
      const signature = JSON.stringify(groups);
      if (!v && seen.has(signature)) continue;
      seen.add(signature);
      choices.push({ probe, groups, worst: Math.max(...sizes) });
    }
    choices.sort(
      (a, b) =>
        a.worst - b.worst ||
        a.probe.width - b.probe.width ||
        a.probe.point - b.probe.point,
    );
    let best, score;
    for (const { probe, groups, worst } of choices) {
      const lower =
        1 +
        (q.sensor === "slot" || !q.reset
          ? worst - 1
          : Math.ceil(Math.log2(worst)));
      if (best?.remaining === 1 && lower > best.cost) continue;
      const children = Object.fromEntries(
        Object.entries(groups).map(([k, g]) => [k, visit(g, probe.point)]),
      );
      const max = (field) =>
        Math.max(...Object.values(children).map((c) => c[field]));
      const backward = !v && prev >= 0 && probe.point < prev;
      const cost = 1 + max("cost"),
        scans = probe.width + max("scans"),
        resets = Number(backward) + max("resets");
      const elapsed =
        (v ? 0 : probe.point - (backward || prev < 0 ? 0 : prev)) +
        max("elapsed");
      const rank = [
        max("remaining"),
        cost,
        resets,
        scans,
        elapsed,
        worst,
        Number(
          probe.point !== preferred?.point || probe.width !== preferred?.width,
        ),
        probe.point,
      ];
      if (better(rank, score)) {
        best = {
          probe,
          candidates: xs,
          children,
          cost,
          scans,
          resets,
          elapsed,
          remaining: rank[0],
        };
        score = rank;
      }
      if (v && q.sensor === "slot" && best.remaining === 1 && !preferred) break;
    }
    best ??= leaf(xs);
    memo.set(key, best);
    return best;
  }
  const tree = visit(candidates, last);
  return { tree, calls, expanded };
}
export function verifyPolicy(q, tree) {
  assertQuestion(q);
  let cost = 0,
    worstRemaining = 0,
    unresolved = 0;
  for (const n of q.candidates) {
    let node = tree,
      last = -1,
      xs = q.candidates,
      steps = 0;
    while (node?.probe) {
      check(steps < 12 && allowed(q, node.probe, last), "策略越权或倒放");
      const read = observe(q, n, node.probe);
      last = node.probe.point;
      const next = xs.filter((x) => observe(q, x, node.probe) === read);
      check(next.length < xs.length, "测点没有新信息");
      xs = next;
      node = node.children[read];
      steps++;
      if (steps === q.budget)
        worstRemaining = Math.max(worstRemaining, xs.length);
    }
    check(node && node.candidates.join() === xs.join(), "分支与独立模拟不一致");
    if (xs.length !== 1) unresolved++;
    cost = Math.max(cost, steps);
    worstRemaining = Math.max(worstRemaining, xs.length);
  }
  return { allBranches: unresolved === 0, unresolved, cost, worstRemaining };
}
export function planPolicy(q) {
  assertQuestion(q);
  check(q.goal === "identify");
  const result = solve(q, q.candidates),
    v = verifyPolicy(q, result.tree);
  const enough = v.allBranches && v.cost <= q.budget;
  return {
    ...result,
    ...v,
    cost: v.allBranches ? v.cost : null,
    enough,
    status: !v.allBranches ? "ambiguous" : enough ? "possible" : "over",
  };
}
export function chooseNext(q, history, proposal) {
  assertQuestion(q);
  const trace = publicTrace(q, history);
  let candidates = q.candidates;
  for (const { probe, reading } of trace)
    candidates = partitionCandidates(q, candidates, probe)[reading];
  if (trace.length >= q.budget || candidates.length === 1)
    return { candidates };
  return solve(q, candidates, trace.at(-1)?.probe.point ?? -1, proposal).tree;
}
