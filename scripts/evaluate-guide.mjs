import { strict as assert } from "node:assert";
import split from "../checks/guide-split.json" with { type: "json" };
import { academyPlan } from "../assistant-server.js";
import { planPhysics } from "../challenge/physics-agent.js";
import { routeIntent } from "../challenge/intent-route.js";
import { watch } from "../challenge/physics-model.js";
import {
  makeCase,
  compare,
  change,
  readPoint,
} from "../challenge/guided-case.js";
import {
  recommend,
  reviewExample,
  examples,
  verifyEvolution,
} from "../challenge/decision-review.js";
import { makeTrace, tally, inspectTrace } from "../challenge/learning-trace.js";
import { search, generate, witness } from "../challenge/case-search.js";
import { sampleData, evaluateData } from "../challenge/observation-input.js";
import { mkdirSync, writeFileSync } from "node:fs";
const live = process.argv.includes("--live"),
  mode = live ? "live" : "local",
  records = [];
const routes = {
  V: [
    [
      "V12 第7缸，压缩比11，失火，曲轴相位30度，计算缸压",
      { cylinder: 7, ratio: 11, phase: 30, mode: "miss" },
    ],
    ["V12 缸压", { cylinder: 1 }],
    ["V12 进气压力0.82bar，计算缸压", { pressure: 0.82 }],
    ["V12 进气压力-0.1bar，计算缸压"],
    ["V12 缸压诊断，最多2次测量", { budget: 2 }],
    ["V12 第3缸和第7缸，计算缸压"],
  ],
  M: [
    [
      "M01 每天慢7秒，起初快3秒，连续供能，过了36小时差多少",
      { offset: 3, rate: -7, power: -1, seconds: 129600, error: -7.5 },
    ],
    [
      "M01 初始慢6秒，每天快12秒，经过24小时，走时偏差",
      { offset: -6, rate: 12, error: 6 },
    ],
    ["M01 日差0秒，储备120秒，观察180秒，走时偏差", { power: 120, error: -60 }],
    ["M01 日差7毫秒"],
    ["M01 走时诊断，最多2次测量", { budget: 2 }],
    ["M01 日差6秒，观察12小时，经过13小时"],
  ],
};
async function check(out, i) {
  const { m, group } = out,
    v = m === "V",
    c = makeCase(m),
    x = v ? 10 : 9;
  const send = live
    ? async (body) => {
        const meta = {},
          call = { body, meta };
        out.calls.push(call);
        assert.ok(
          !/hidden|answer|student|password|credential/i.test(
            JSON.stringify(body),
          ),
        );
        call.reply = await academyPlan(body, undefined, (r) =>
          Object.assign(meta, r),
        );
        return call.reply;
      }
    : null;
  if (group === "route") {
    const [text, want] = routes[m][i];
    out.text = text;
    const a = routeIntent(text),
      b = routeIntent(text, "physics");
    assert.deepEqual(a, b);
    const z = await planPhysics(text, send);
    out.origin = z.source;
    if (!want) {
      assert.equal(a.kind, "guard");
      assert.equal(z.source, "guard");
      assert.equal(out.calls.length, 0);
      return;
    }
    assert.equal(a.kind, "physics");
    assert.deepEqual(a.plan.q, z.q);
    assert.equal(z.q.model, m);
    for (const [key, y] of Object.entries(want)) {
      if (key === "budget") assert.equal(z.action, "diagnose");
      assert.equal(
        key === "error"
          ? watch(z.q).error
          : key === "budget"
            ? z.spec.budget
            : z.q[key],
        y,
        key,
      );
    }
    out.checked = want;
    return;
  }
  if (group === "probe") {
    const kind = (
      v
        ? ["standard", "standard", "exclude", "before", "mirror", "standard"]
        : ["standard", "standard", "wide", "only", "only", "standard"]
    )[i];
    const trial = change(c, kind),
      d = compare(trial);
    if (!i) {
      assert.equal(d.remaining.length, v ? 3 : 2);
      assert.equal(trial.first.value, v ? 11.102646 : 3);
      out.first = trial.first;
      return;
    }
    if (i === 5 || (!v && i === 4)) {
      const r = readPoint(trial, v ? -10 : i === 5 ? 24 : 9);
      out.final = r.remaining;
      assert.equal(r.remaining.length, v ? 3 : i === 5 ? 1 : 2);
      if (!v) assert.equal(r.read.value, i === 5 ? 12 : 3);
      return;
    }
    const plan = await recommend(trial, send);
    out.origin = plan.source;
    out.point = plan.probe;
    assert.equal(plan.probe, (v ? [0, 10, 30, null, 30] : [0, 9, 24, null])[i]);
    return;
  }
  if (group === "source") {
    const ex = structuredClone(examples.find((z) => z.model === m));
    if (i === 0) {
      assert.ok(reviewExample(ex).result && verifyEvolution(m));
      out.entry = ex.id;
    }
    if (i === 1) {
      ex.history[0].value += 1;
      assert.throws(() => reviewExample(ex));
    }
    if (i === 2) {
      const z = await recommend(c, async () => {
        throw Error("simulated offline");
      });
      assert.equal(z.source, "fallback");
      assert.equal(z.probe, x);
    }
    if (i === 3) {
      const ctrl = new AbortController();
      const p = recommend(
        c,
        async () => {
          ctrl.abort();
          return { point: x };
        },
        ctrl.signal,
      );
      await assert.rejects(p, { name: "AbortError" });
    }
    return;
  }
  if (group === "learning") {
    const res = readPoint(c, x);
    const parent = makeCase(v ? "M" : "V"),
      p = readPoint(parent, v ? 9 : 10),
      t = makeTrace(parent, p.read, p.read.point, false, false, p.result);
    const row = makeTrace(
      c,
      res.read,
      i === 2 ? null : x,
      i === 1,
      false,
      i === 2 ? null : res.result,
      i === 1 ? "local" : "manual",
      t.id,
    );
    if (i === 3) {
      row.read.value += 20;
      assert.throws(() => inspectTrace(row));
      return;
    }
    const z = tally([t, row, row]);
    assert.equal(z.rows.length, 2);
    assert.equal(z.transfer, i === 0 ? 1 : 0);
    out.level = inspectTrace(row).level;
    assert.equal(out.level, ["independent", "assisted", "skipped"][i]);
    return;
  }
  if (i === 0) {
    const g = await generate(m, 41, { goal: "precision" }, send);
    const w = witness(g);
    out.origin = g.origin;
    out.revised = g.revised;
    out.proof = w;
    assert.ok(
      w.bad.gap > 0 &&
        w.good.safe &&
        !w.bad.safe &&
        readPoint(g, w.good.point).result,
    );
    return;
  }
  if (i === 1) {
    const seen = new Set(),
      report = {
        unique: 0,
        duplicates: 0,
        slowOver250ms: 0,
        empty: 0,
        invalid: 0,
        maxMs: 0,
      };
    for (let seed = 1; seed <= 100; seed++) {
      const start = performance.now(),
        a = search(m, seed, { goal: seed % 2 ? "precision" : "choice", seen }),
        ms = performance.now() - start;
      report.maxMs = Math.max(report.maxMs, ms);
      report.slowOver250ms += Number(ms > 250);
      if (!a) {
        report.empty++;
        continue;
      }
      report.duplicates += a.attempt - 1;
      const w = witness(a);
      if (
        !w ||
        !readPoint(a, w.good.point).result ||
        w.bad.safe ||
        w.candidates.length < 2
      )
        report.invalid++;
    }
    report.unique = seen.size;
    out.stats = report;
    assert.equal(report.unique, 100);
    assert.equal(report.invalid + report.empty, 0);
    return;
  }
  const a = sampleData(m);
  if (v) a.rows[1][1] = i === 2 ? 22.237 : 134;
  else a.rows[2][1] = i === 2 ? 8.1 : 10.1;
  const z = evaluateData(a);
  assert.equal(z.source, "input");
  if (v) assert.deepEqual(z.possible, i === 2 ? ["miss"] : []);
  else {
    assert.equal(z.check, i === 2);
    assert.deepEqual(z.rate, [4, 8]);
  }
  out.review = z;
}
for (const [group, sets] of Object.entries(split.groups))
  for (const [m, names] of Object.entries(sets)) {
    for (const [i, label] of names.entries()) {
      const out = { group, m, label, calls: [] };
      records.push(out);
      try {
        await check(out, i);
        out.ok = true;
      } catch (e) {
        out.ok = false;
        out.issue = e.message.slice(0, 240);
        console.log("FAIL", group, m, i, label, out.issue);
      }
    }
  }
const calls = records.flatMap((z) => z.calls),
  count = (f) => records.filter(f).length;
const summary = {
  mode,
  total: records.length,
  pass: count((r) => r.ok),
  V: count((r) => r.ok && r.m === "V"),
  M: count((r) => r.ok && r.m === "M"),
  http: calls.filter((z) => z.meta.status === 200).length,
  requests: calls.length,
  adoptDirect: count((z) => z.origin === "cloud" && !z.revised),
  adoptRevised: count((z) => z.origin === "cloud" && z.revised),
  fallback: count((z) => z.origin === "fallback"),
  stats: records.flatMap((z) => (z.stats ? [{ m: z.m, ...z.stats }] : [])),
};
mkdirSync("dist", { recursive: true });
writeFileSync(
  "dist/guide-" + mode + ".json",
  JSON.stringify({ summary, records }, null, 2),
);
console.log(JSON.stringify(summary));
assert.equal(summary.total, split.pass);
assert.equal(summary.pass, split.pass);
if (live) assert.ok(summary.http > 0);
