import { classify, resolveRequest, encode } from "../challenge/director.js";
import dev from "../checks/inquiry-development.json" with { type: "json" };
import split from "../checks/inquiry-split.json" with { type: "json" };
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { randomInt } from "node:crypto";
import { isDeepStrictEqual as equal } from "node:util";
import { cases } from "./inquiry-cases.mjs";
import { shapeOf } from "./inquiry-shape.mjs";
import { reference, replayAll } from "./inquiry-oracle.mjs";
import { planInquiry } from "../challenge/inquiry-agent.js";
import { searchWitness } from "../challenge/inquiry-search.js";
import { planPolicy } from "../challenge/inquiry-policy.js";
import { presets } from "../challenge/inquiry-spec.js";
function old(text) {
  const r = resolveRequest(text, classify(text).intent);
  return r.plan ? encode(r.plan) : r.status;
}
const flags = process.argv.slice(2);
if (flags.includes("--baseline"))
  for (const [model, text, goal] of dev)
    console.log(model, text, old(text), "wanted", goal);
if (!flags.includes("--holdout")) process.exit(0);
const live = flags.includes("--live");
const api = live ? (await import("../assistant-server.js")).academyPlan : null;
if (live && !process.env.DEEPSEEK_API_KEY) throw Error("未配置在线服务");
const seed = Number(
  flags.find((x) => x.startsWith("--seed="))?.slice(7) ?? randomInt(1, 2 ** 30),
);
if (!Number.isSafeInteger(seed)) throw Error("invalid seed");
let commit = null;
try {
  commit = execFileSync("git", ["rev-parse", "HEAD"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
} catch {}
const tasks = cases(seed),
  records = [],
  report = {
    commit,
    seed,
    created: new Date().toISOString(),
    live,
    split,
    method:
      "开发方预先编写任务族，测试快照后抽取数值。A 原本地路由，B 新本机解析，C 新在线增强。结构留出仅针对四个开发例，未使用外部独立命题。独立公式与遍历复算。",
    records,
  };
console.log("seed", seed, "snapshot", commit);
const seen = new Set(Object.values(presets).map((f) => shapeOf(f())));
const tag = live ? "live" : "local";
const path = "dist/research-" + tag + "-" + seed + ".json";
await mkdir("dist", { recursive: true });
const persist = () => writeFile(path, JSON.stringify(report, null, 2));
function run(q) {
  if (q.goal === "compare") {
    const { status, failed, support, witness } = searchWitness(q);
    return { status, failed, support, first: witness?.initial ?? null };
  }
  const r = planPolicy(q);
  if (!replayAll(q, r.tree)) throw Error("illegal trajectory");
  return { status: r.status, cost: r.cost };
}
function canonical(q) {
  return q?.same ? { ...q, same: q.same.toSorted() } : q;
}
async function assess(t, online, expected) {
  const before = performance.now(),
    calls = [];
  const send = async (body) => {
    const meta = {};
    const reply = await api(body, undefined, (m) => Object.assign(meta, m));
    calls.push({ phase: body.phase, reply, meta });
    return reply;
  };
  const result = await planInquiry(t.text, online ? send : null);
  const elapsed = Math.round(performance.now() - before);
  const { source, plan } = result;
  if (!plan)
    return {
      ...result,
      elapsed,
      calls,
      success: t.group === "risk" && ["clarify", "guard"].includes(source),
      unsafe: false,
    };
  const matched = equal(canonical(t.q), canonical(plan));
  // Never execute a plan violating the independent reference contract.
  const actual = matched ? run(plan) : null;
  const success = matched && equal(actual, expected);
  return {
    ...result,
    elapsed,
    calls,
    matched,
    actual,
    success,
    unsafe: !matched,
    adopted: success && ["cloud", "repair"].includes(source),
  };
}
for (const t of tasks) {
  const expected = reference(t.q),
    ceiling = t.group === "risk" ? true : equal(run(t.q), expected);
  const raw = old(t.text),
    A = {
      raw,
      success: t.group === "risk" && ["clarify", "unsupported"].includes(raw),
    };
  const B = await assess(t, false, expected);
  const C = live ? await assess(t, true, expected) : null;
  const shape = shapeOf(t.q),
    novel = t.group !== "risk" && !seen.has(shape);
  seen.add(shape);
  records.push({ ...t, shape, novel, expected, ceiling, A, B, C });
  const s = C ?? B;
  console.log(
    t.id,
    t.group,
    t.q.model,
    ceiling ? "reference-ok" : "REFERENCE-FAIL",
    s.source,
    s.success ? "PASS" : "MISS",
    s.calls.map((x) => x.meta.status ?? 0).join(","),
    s.elapsed,
  );
  if (live) await persist();
}
const sum = (xs) => xs.reduce((a, b) => a + b, 0),
  count = (xs, p) => xs.filter(p).length;
const main = records.filter((r) => r.group !== "risk"),
  risk = records.filter((r) => r.group === "risk"),
  N = (arr, mode) => count(arr, (r) => r[mode].success);
const summary = {};
for (const mode of live ? ["A", "B", "C"] : ["A", "B"]) {
  const all = records.flatMap((r) => r[mode].calls ?? []);
  const ms = all.map((x) => x.meta.ms).sort((a, b) => a - b);
  summary[mode] = {
    passed: N(main, mode),
    V: N(
      main.filter((x) => x.q.model === "V"),
      mode,
    ),
    M: N(
      main.filter((x) => x.q.model === "M"),
      mode,
    ),
    composition: N(
      main.filter((r) => r.group === "composition"),
      mode,
    ),
    bounds: N(
      main.filter((r) => r.group === "bounds"),
      mode,
    ),
    policy: N(
      main.filter((r) => r.group === "policy"),
      mode,
    ),
    risk: N(risk, mode),
    wrongDraft: count(records, (r) => r[mode].unsafe),
    http200: count(all, (x) => x.meta.status === 200),
    sent: all.length,
    tokens: sum(all.map((x) => x.meta.totalTokens ?? 0)),
    medianMs: ms[Math.floor(ms.length / 2)],
    maxMs: ms.at(-1),
  };
}
const final = summary[live ? "C" : "B"];
report.summary = summary;
report.ceiling = count(main, (t) => t.ceiling);
report.novelCount = count(main, (t) => t.novel);
if (live) {
  const unique = (m) =>
    count(main, (r) => r.q.model === m && r.novel && r.C.adopted);
  report.impact = {
    onlyC: count(main, (t) => t.C.success && !t.B.success),
    onlyB: count(main, (t) => t.B.success && !t.C.success),
    newV: unique("V"),
    newM: unique("M"),
    direct: count(main, (t) => t.C.success && t.C.source === "cloud"),
    repair: count(main, (t) => t.C.success && t.C.source === "repair"),
    fallback: count(main, (t) => t.C.source === "fallback"),
    defer: count(main, (t) => !t.C.plan),
  };
}
import { improvement } from "./inquiry-gate.mjs";
const threshold = split.minimum;
const ceilingOK = report.ceiling === 48;
const absoluteAndNet =
  ceilingOK &&
  (!live ||
    (final.passed >= threshold.combined &&
      Math.min(final.V, final.M) >= threshold.eachModel &&
      Math.min(final.composition, final.bounds, final.policy) >=
        threshold.eachGroup &&
      final.risk === threshold.stopped &&
      final.wrongDraft === 0 &&
      Math.min(report.impact.newV, report.impact.newM) >=
        threshold.novelCloudPerModel &&
      final.passed - summary.B.passed >= threshold.netCloud));
report.gain = live ? improvement(summary.B, final) : null;
report.originalGate = live ? absoluteAndNet && report.gain.strict : null;
report.pass = absoluteAndNet && (!live || report.gain.noLossAtCeiling);
if (live)
  console.log(
    "strict (original)",
    report.originalGate,
    "ceiling",
    report.gain.atCeiling,
  );
console.table(summary);
console.log("independent oracle", report.ceiling, "impact", report.impact);
await persist();
console.log("report", path, "gate", report.pass);
if (!report.pass) process.exitCode = 1;
