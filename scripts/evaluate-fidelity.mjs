// Frozen by bd27968. Public fixtures only. Never persist prompts from other sessions or HTTP headers.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { isDeepStrictEqual as eq } from "node:util";
import { planInquiry } from "../challenge/inquiry-agent.js";
import { compareAt, searchWitness } from "../challenge/inquiry-search.js";
import { presets } from "../challenge/inquiry-spec.js";
import { createHash } from "node:crypto";
const live = process.argv.includes("--live"),
  api = live ? (await import("../assistant-server.js")).academyPlan : null;
if (live && !process.env.DEEPSEEK_API_KEY)
  throw Error("只在已配置的服务端使用 --live");
fs.mkdirSync("dist", { recursive: true });
const output = "dist/fidelity-" + (live ? "live" : "local") + ".json";
let commit = null;
try {
  commit = execFileSync("git", ["rev-parse", "HEAD"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
} catch {}
const data = {
  commit,
  live,
  created: new Date().toISOString(),
  groups: [],
  records: [],
};
function matches(p, x) {
  if (!x) return !p;
  if (!p) return false;
  const expected = x.degree
    ? { ...presets.phase(), cylinder: x.cylinder, b: [["advance", x.degree]] }
    : { ...presets.sequence(), range: [x.start, x.start], a: x.a, b: x.b };
  return eq(
    { ...p, same: p.same?.toSorted() },
    { ...expected, same: expected.same.toSorted() },
  );
}
for (const key of ["review17", "variant48"]) {
  const raw = fs.readFileSync("checks/" + key + ".json", "utf8"),
    cases = JSON.parse(raw);
  const group = {
    key,
    sha256: createHash("sha256")
      .update(raw.replaceAll("\r\n", "\n"))
      .digest("hex"),
    total: cases.length,
    accepted: 0,
    blocked: 0,
    unsafe: 0,
    clarify: 0,
    cloud: 0,
    repair: 0,
    fallback: 0,
    calls: 0,
    http200: 0,
  };
  data.groups.push(group);
  for (const [i, [text, want]] of cases.entries()) {
    const calls = [];
    const send = async (body) => {
      const meta = {};
      const reply = await api(body, undefined, (m) => Object.assign(meta, m));
      calls.push({
        phase: body.phase,
        ms: meta.ms,
        status: meta.status,
        failure: meta.failure,
        reconnect: meta.reconnect,
        plan: reply?.plan ?? null,
      });
      return reply;
    };
    const { source, plan, events, reason } = await planInquiry(
      text,
      live ? send : null,
    );
    const exact = matches(plan, want);
    let observed = null;
    if (exact && plan) {
      if (want.degree) {
        const r = searchWitness(plan);
        observed = { status: r.status, coverage: r.coverage, failed: r.failed };
      } else
        observed = compareAt(plan, want.start).tracks.map(
          (t) => t.last.reserve,
        );
    }
    const success =
      exact &&
      (!want ||
        (want.degree
          ? observed.coverage === 720 &&
            (want.degree !== 180 || observed.status === "empty") &&
            (want.degree !== 360 || observed.failed === 720)
          : eq(observed, want.end)));
    if (success) group[want ? "accepted" : "blocked"]++;
    else group[plan ? "unsafe" : "clarify"]++;
    if (["cloud", "repair", "fallback"].includes(source) && plan)
      group[source]++;
    group.calls += calls.length;
    group.http200 += calls.filter((c) => c.status === 200).length;
    data.records.push({
      key,
      id: i + 1,
      text,
      want,
      source,
      plan,
      events,
      reason,
      calls,
      observed,
      success,
    });
    if (!success) console.log("CHECK", key, i + 1, source);
    fs.writeFileSync(output, JSON.stringify(data, null, 2));
  }
  console.log(group);
}
data.pass = data.groups.every(
  (r, i) =>
    !r.unsafe &&
    r.blocked === (i ? 12 : 0) &&
    r.accepted >= (i ? 34 : 17) &&
    (!live || r.http200 > 0),
);
fs.writeFileSync(output, JSON.stringify(data, null, 2));
if (live) {
  const minimum = JSON.parse(
    fs.readFileSync("checks/extension46.json", "utf8"),
  ).minimum;
  data.rawFirstGate = data.groups[1].cloud >= minimum.legacyVariantFirst;
  data.pass &&= data.rawFirstGate;
  fs.writeFileSync(output, JSON.stringify(data, null, 2));
}
if (!data.pass) process.exitCode = 1;
