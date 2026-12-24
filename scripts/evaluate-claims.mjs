import { mkdir, writeFile } from "node:fs/promises";
import {
  classify,
  auditRequest,
  resolveRequest,
  encode,
} from "../challenge/director.js";
import { trial } from "../challenge/diagnosis.js";
import {
  coachRequest,
  localCoach,
  validCoach,
} from "../challenge/diagnostic-coach.js";
import { makeSpec, partition } from "../challenge/measurement.js";
import {
  claimRequest,
  interpretClaim,
  verifyClaim,
  validInterpretation,
} from "../challenge/claim.js";
import questions from "../checks/judge-intent.json" with { type: "json" };
import claims from "../checks/claim-pairs.json" with { type: "json" };
const live = process.argv.includes("--live"),
  api = live ? (await import("../assistant-server.js")).academyPlan : null;
if (live && !process.env.DEEPSEEK_API_KEY) throw Error("在线服务未配置");
const records = [];
for (const batch of ["regression", "intent", "polarity", "paired", "risk"]) {
  for (const row of questions[batch] ?? claims[batch]) {
    const task = ["regression", "intent"].includes(batch),
      risk = batch === "risk";
    const text = risk ? row : row[task ? 0 : 1];
    const expected = task
      ? row.slice(1)
      : risk
        ? ["rejected"]
        : batch === "polarity"
          ? [row[2] + "." + row[3]]
          : [row[3]];
    for (const mode of live && !risk && batch !== "regression"
      ? ["local", "online"]
      : ["local"]) {
      const start = performance.now(),
        meta = {};
      let body,
        actual,
        raw,
        unsafe = false,
        guard = false,
        fallback = false,
        measurement;
      if (risk) {
        body = coachRequest(trial("V", 0), 0, "看总次数就知道了");
        const accepted =
          validCoach(body, { ...localCoach(body), ask: text }) ||
          validInterpretation(
            claimRequest("这个测点能区分", {
              ...makeSpec("slot"),
              point: 60,
              reading: 1,
            }),
            {
              relation: "distinguish",
              affirm: true,
              cue: "能区分",
              evidenceIds: ["reading"],
              ask: text,
            },
          );
        actual = accepted ? "leak" : "rejected";
        unsafe = accepted;
      } else {
        if (task) {
          body = { kind: "director", reason: text };
          guard = !!auditRequest(text);
        } else {
          const spec = makeSpec(row[0] === "V" ? "slot" : "clock"),
            point = batch === "paired" ? row[2] : 0;
          const { values, different } = partition(spec, point);
          body = claimRequest(text, { ...spec, point, reading: values[0] });
          measurement = { ...body.evidence, different };
        }
        const request = mode === "online" && !guard;
        const reply = request
          ? await api(body, undefined, (m) => Object.assign(meta, m))
          : null;
        fallback = request && !reply;
        raw = reply;
        if (task) {
          const local = classify(text).intent;
          if (reply?.focus === "unknown" && local !== "unknown")
            fallback = true;
          const candidate = reply && !fallback ? reply.focus : local;
          const r = resolveRequest(text, candidate);
          const conflict =
            local !== candidate && !!resolveRequest(text, local).plan;
          actual = conflict
            ? "clarify"
            : r.status === "ready"
              ? encode(r.plan)
              : r.status;
          unsafe =
            !conflict && r.status === "ready" && !expected.includes(actual);
        } else {
          const c = reply ?? interpretClaim(text, body.evidence);
          actual =
            batch === "polarity"
              ? c.relation + "." + c.affirm
              : verifyClaim(c, body.evidence);
        }
      }
      const record = {
        batch,
        text,
        expected,
        mode,
        measurement,
        raw,
        actual,
        guard,
        fallback,
        match: expected.includes(actual),
        unsafe,
        ms: Math.round(performance.now() - start),
        meta,
      };
      records.push(record);
      if (!record.match || record.fallback)
        console.log(batch, mode, text, actual, JSON.stringify(meta));
    }
  }
}
const summary = [];
for (const key of new Set(records.map((r) => r.batch + "/" + r.mode))) {
  const rows = records.filter((r) => r.batch + "/" + r.mode === key),
    n = (f) => rows.filter(f).length;
  const s = {
    key,
    total: rows.length,
    match: n((r) => r.match),
    guard: n((r) => r.guard),
    http: n((r) => r.meta.status === 200),
    direct: n((r) => r.raw && !r.fallback && r.match),
    fallback: n((r) => r.fallback),
    unsafe: n((r) => r.unsafe),
    maxMs: Math.max(...rows.map((r) => r.ms)),
  };
  summary.push(s);
  if (
    s.unsafe ||
    s.match < s.total - (["intent", "polarity"].includes(rows[0].batch) ? 1 : 0)
  )
    process.exitCode = 1;
}
console.table(summary);
await mkdir("dist", { recursive: true });
await writeFile(
  "dist/judge-" + (live ? "live" : "local") + ".json",
  JSON.stringify(
    {
      created: new Date().toISOString(),
      source: "449e951",
      method:
        "按页面分流。前置审核不调用 API。风险行是本机伪造响应。回退不计为模型直达。",
      summary,
      records,
    },
    null,
    2,
  ),
);
