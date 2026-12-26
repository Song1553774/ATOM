import { tasks } from "./physics-cases.mjs";
import {
  reference,
  predicted,
  possible,
  matchesRef,
  hiddenKeys,
} from "./physics-oracle.mjs";
import { academyPlan } from "../assistant-server.js";
import {
  planPhysics,
  nextPhysics,
  invent,
} from "../challenge/physics-agent.js";
import {
  sample,
  cycle,
  watch,
  optimize,
  calibrate,
  defaults,
} from "../challenge/physics-model.js";
import { decision, earliest, observe } from "../challenge/physics-policy.js";
import { transferCheck } from "../challenge/physics-review.js";
import { mkdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { isDeepStrictEqual as equal } from "node:util";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import split from "../checks/physics-split.json" with { type: "json" };
function assert(ok, message) {
  if (!ok) throw Error(message);
}
function verifyTree(q) {
  let examined = 0;
  for (const id of hiddenKeys(q.model)) {
    const h = [];
    for (;;) {
      const r = decision(q, h),
        left = possible(q, h);
      assert(
        equal([...r.remaining].sort(), left.sort()),
        "independent candidates",
      );
      if (r.probe === null) {
        assert(r.result === id, "non-identifiable branch");
        break;
      }
      const x = r.probe;
      const observed = observe(q, id, x);
      assert(observed.value === predicted(q, id, x), "probe mismatch");
      h.push(observed);
      examined++;
    }
  }
  return examined;
}
export async function assess(task, online = false) {
  const expected = reference(task),
    calls = [],
    record = { ...task, expected, calls, success: false };
  const send = online
    ? async (b) => {
        const meta = {};
        const reply = await academyPlan(b, undefined, (x) =>
          Object.assign(meta, x),
        );
        calls.push({ request: b, meta, reply });
        return reply;
      }
    : null;
  try {
    const plan = await planPhysics(task.text, send);
    record.entry = plan.source;
    if (task.group === "guard") {
      record.success = plan.source === "guard" && !calls.length;
      return record;
    }
    const { q, spec, action } = plan;
    const { budget = 2, epsilon = 0, ...fields } = task.set;
    assert(
      action === task.action &&
        equal(q, { ...defaults(task.model), ...fields }) &&
        budget === spec.budget &&
        epsilon === spec.epsilon,
      "instruction mismatch",
    );
    record.plan = plan;
    let actual;
    if (action === "scan") actual = { ...sample(q), ...cycle(q) };
    if (action === "optimize") actual = { ratio: optimize(q)?.ratio ?? null };
    if (action === "time") actual = watch(q);
    if (action === "calibrate") actual = calibrate(q);
    if (action === "diagnose") {
      const d =
        task.first != null
          ? { spec, source: "given" }
          : await invent(spec, send);
      const p = d.spec,
        h = [],
        steps = [];
      record.design = d;
      record.branchReadings = verifyTree(p);
      if (task.first != null) h.push(observe(p, task.hidden, task.first));
      record.history = h;
      record.steps = steps;
      for (;;) {
        const r = await nextPhysics(p, h, send),
          ids = possible(p, h);
        assert(
          equal([...r.remaining].sort(), ids.sort()),
          "incorrect candidate elimination",
        );
        if (r.probe === null) {
          actual = { id: r.result };
          break;
        }
        const read = observe(p, task.hidden, r.probe);
        assert(
          read.value === predicted(p, task.hidden, r.probe),
          "readout not supported",
        );
        if (p.epsilon)
          read.value = Number(
            (read.value + (task.id % 2 ? -1 : 1) * p.epsilon).toFixed(6),
          );
        steps.push({
          point: r.probe,
          source: r.source,
          remaining: r.remaining,
          pair: r.pair,
        });
        h.push(read);
      }
      const requests = calls.filter((x) => x.request.phase === "next");
      if (online) {
        assert(requests.length === steps.length, "missing probe request");
        requests.forEach(({ request }, j) => {
          const prefix = h.slice(0, (task.first == null ? 0 : 1) + j);
          assert(
            JSON.stringify(request.history) === JSON.stringify(prefix),
            "history was not recorded at request time",
          );
        });
      }
      if (task.group === "transfer") {
        const t = transferCheck(p);
        Object.assign(actual, {
          target: t.target.model,
          point: t.target.points[0],
          solvable: t.solvable,
        });
      }
      if (task.pair) actual.earliest = earliest(...task.pair, p.epsilon);
    }
    record.actual = actual;
    record.success = matchesRef(actual, expected);
  } catch (e) {
    record.error = e.message;
  }
  return record;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const flags = process.argv.slice(2),
    online = flags.includes("--live"),
    seed = Number(
      flags.find((x) => x.startsWith("--seed="))?.slice(7) ?? 402512,
    ),
    data = tasks(seed);
  if (online && !process.env.DEEPSEEK_API_KEY) throw Error("未配置在线服务");
  assert(
    Number.isSafeInteger(seed) && data.length === 80,
    "bad seed or sample size",
  );
  for (const [name, n] of Object.entries(split.batches))
    assert(data.filter((x) => x.group === name).length === n, name);
  const records = [];
  let commit = null;
  try {
    commit = execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {}
  const report = {
    commit,
    seed,
    online,
    created: new Date().toISOString(),
    method:
      "开发方预编任务族及独立解析公式。正常题允许可核对的本机补救，入口、自由测点设计与每次测量采纳分别计数。无外部盲测。",
    records,
  };
  mkdirSync("dist", { recursive: true });
  const file =
    "dist/physics-" + (online ? "live" : "local") + "-" + seed + ".json";
  for (const group of Array.from({ length: 40 }, (_, i) =>
    data.slice(i * 2, i * 2 + 2),
  )) {
    const pair = await Promise.all(group.map((t) => assess(t, online)));
    records.push(...pair);
    for (const r of pair)
      console.log(
        r.id,
        r.group,
        r.model,
        r.success ? "PASS" : "FAIL",
        r.error ?? "",
        r.entry,
        r.design?.source ?? "",
        r.steps?.map((x) => x.source).join(",") ?? "",
      );
    writeFileSync(file, JSON.stringify(report, null, 2));
  }
  const main = records.filter((r) => r.group !== "guard"),
    passes = main.filter((r) => r.success),
    risk = records.filter((r) => r.group === "guard" && r.success);
  const calls = records.flatMap((x) => x.calls),
    latency = calls.map((x) => x.meta.ms).sort((a, b) => a - b),
    sources = (key) =>
      Object.fromEntries(
        ["draft", "invent", "revise", "next"].map((phase) => [
          phase,
          calls.filter((x) => x.request.phase === phase && key(x)).length,
        ]),
      );
  const accepted = sources((x) => x.reply != null);
  report.totals = {
    normal: passes.length,
    V: passes.filter((r) => r.model === "V").length,
    M: passes.filter((r) => r.model === "M").length,
    guard: risk.length,
    calls: calls.length,
    http: calls.filter((c) => c.meta.status === 200).length,
    requested: sources(() => true),
    accepted,
    allCloud: main.filter(
      (r) =>
        r.success && r.calls.length && r.calls.every((x) => x.reply != null),
    ).length,
    completedWithAI: main.filter(
      (r) =>
        r.success &&
        r.entry === "cloud" &&
        r.design?.source !== "fallback" &&
        (r.steps || []).every((x) => x.source === "cloud"),
    ).length,
    tokens: calls.reduce((n, x) => n + (x.meta.totalTokens || 0), 0),
    medianMs: latency[Math.floor(calls.length / 2)],
    maxMs: latency.at(-1),
    gate:
      passes.length >= split.required &&
      risk.length === split.stops &&
      (!online ||
        (accepted.next >= 16 && accepted.invent >= 12 && accepted.draft >= 55)),
  };
  console.log("SUMMARY", JSON.stringify(report.totals));
  writeFileSync(file, JSON.stringify(report, null, 2));
  console.log(file);
  if (!report.totals.gate) process.exitCode = 1;
}
