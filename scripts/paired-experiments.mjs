import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { isDeepStrictEqual as eq } from "node:util";
import { planInquiry } from "../challenge/inquiry-agent.js";
import { searchWitness } from "../challenge/inquiry-search.js";
import { planPolicy } from "../challenge/inquiry-policy.js";
import { reference, replayAll } from "./inquiry-oracle.mjs";
const raw = readFileSync("checks/extension46.json", "utf8").replaceAll(
  "\r\n",
  "\n",
);
const { minimum, rows } = JSON.parse(raw);
const live = process.argv.includes("--live"),
  api = live ? (await import("../assistant-server.js")).academyPlan : null;
if (live && !process.env.DEEPSEEK_API_KEY) throw Error("未配置在线服务");
let commit = null;
try {
  commit = execFileSync("git", ["rev-parse", "HEAD"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
} catch {}
const report = {
  commit,
  created: new Date().toISOString(),
  live,
  fixture: createHash("sha256").update(raw).digest("hex"),
  minimum,
  records: [],
  summary: {},
};
const out = "dist/paired-" + (live ? "live" : "local") + ".json";
mkdirSync("dist", { recursive: true });
function observation(q) {
  if (!q) return null;
  if (q.goal === "identify") {
    const r = planPolicy(q);
    if (!replayAll(q, r.tree)) throw Error("未通过逐分支复查");
    return { cost: r.cost, status: r.status };
  }
  const { failed, support, witness, status } = searchWitness(q);
  return { support, failed, first: witness?.initial ?? null, status };
}
function score(row, r, calls = []) {
  const actual = r.plan ? observation(r.plan) : null;
  const exact = eq(r.plan ?? null, row.want) && eq(actual, row.reference);
  return {
    source: r.source,
    success: exact,
    unsafe: !!r.plan && !exact,
    plan: r.plan ?? null,
    actual,
    reason: r.reason,
    events: r.events,
    calls,
  };
}
function total(model) {
  const a = report.records.filter((x) => x.model === model),
    ok = a.filter((x) => x.want),
    guard = a.filter((x) => !x.want);
  const local = ok.filter((x) => x.local.success).length;
  const localUnsafe = a.filter((x) => x.local.unsafe).length;
  const stats = {
    local,
    localUnsafe,
    localBlocked: guard.filter((x) => x.local.success).length,
  };
  if (!live) return stats;
  const count = (s) =>
    ok.filter((x) => x.online.success && x.online.source === s).length;
  const first = count("cloud"),
    repair = count("repair"),
    fallback = count("fallback"),
    solved = first + repair + fallback;
  return {
    ...stats,
    first,
    repair,
    fallback,
    solved,
    net: solved - local,
    firstNet: first - local,
    acquired: ok
      .filter((x) => !x.local.success && x.online.success)
      .map((x) => x.id),
    lost: ok
      .filter((x) => x.local.success && !x.online.success)
      .map((x) => x.id),
    blocked: guard.filter((x) => x.online.success).length,
    unsafe: a.filter((x) => x.online.unsafe).length,
  };
}
for (const x of rows) {
  const row = { ...x, reference: x.want ? reference(x.want) : null };
  row.local = score(row, await planInquiry(x.text));
  if (live) {
    const calls = [];
    const r = await planInquiry(x.text, async (body) => {
      const meta = {};
      let result;
      try {
        result = await api(body, undefined, (m) => Object.assign(meta, m));
        return result;
      } finally {
        calls.push({
          phase: body.phase,
          status: meta.status,
          failure: meta.failure,
          reconnect: meta.reconnect,
          model: meta.model,
          ms: meta.ms,
          plan: result?.plan ?? null,
          quote: result?.quote ?? null,
        });
      }
    });
    row.online = score(row, r, calls);
  }
  report.records.push(row);
  if (!row.local.success || (live && !row.online.success))
    console.log(x.id, row.local.source, row.online?.source, row.online?.events);
  writeFileSync(out, JSON.stringify(report, null, 2));
}
for (const m of ["M", "V"]) report.summary[m] = total(m);
const parts = Object.values(report.summary);
report.pass = parts.every(
  (x) =>
    x.localUnsafe === 0 &&
    x.localBlocked === 4 &&
    (!live ||
      (x.first >= minimum.eachFirst &&
        x.solved >= minimum.eachSolved &&
        x.net >= minimum.eachGain &&
        !x.lost.length &&
        x.blocked === 4 &&
        x.unsafe === 0)),
);
console.log(report.summary, report.pass);
writeFileSync(out, JSON.stringify(report, null, 2));
if (!report.pass) process.exitCode = 1;
