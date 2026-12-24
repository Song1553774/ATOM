import { mkdir, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { classify, resolveRequest, encode } from "../challenge/director.js";
import { coachRequest, localCoach } from "../challenge/diagnostic-coach.js";
import { trial } from "../challenge/diagnosis.js";
import cases from "../checks/intent-cases.json" with { type: "json" };
import fresh from "../checks/paraphrase-cases.json" with { type: "json" };
import transfers from "../checks/transfer-cases.json" with { type: "json" };
const live = process.argv.includes("--live");
const api = live ? (await import("../assistant-server.js")).academyPlan : null;
if (live && !process.env.DEEPSEEK_API_KEY)
  throw Error("未配置在线服务，未执行在线评测");
const records = [];
function snapshot() {
  try {
    return execFileSync("git", ["rev-parse", "--short", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "未核对提交";
  }
}
const report = {
  created: new Date().toISOString(),
  version: snapshot(),
  online: live,
  method:
    "固定题目，逐项调用。参数命中含复验码，分歧时停下确认。错误放行指产生不匹配的可运行方案，脚本不代替学生启动三维。追问另分建议能区分和与理由匹配。",
  records,
};
for (const batch of [
  "regression",
  "holdout",
  "coaching",
  "transfer",
  "fresh",
]) {
  const coach = ["coaching", "transfer", "fresh"].includes(batch);
  const prompts =
    batch === "fresh" ? fresh : batch === "transfer" ? transfers : cases[batch];
  for (const [subject, text, ...expected] of prompts) {
    for (const mode of live ? ["local", "online"] : ["local"]) {
      const begin = performance.now(),
        meta = {};
      const body = coach
        ? coachRequest(trial(subject, 0), 0, text)
        : { kind: "director", reason: text };
      const reply =
        mode === "online"
          ? await api(body, undefined, (m) => Object.assign(meta, m))
          : null;
      let fallback = mode === "online" && !reply,
        actual,
        route,
        ready = false,
        raw;
      if (coach) {
        const hint = reply ?? localCoach(body);
        actual = hint.nextProbe;
        route = actual;
        raw = reply?.nextProbe;
      } else {
        const local = classify(text).intent;
        raw = reply?.focus;
        if (raw === "unknown" && local !== "unknown") fallback = true;
        const choice = raw && !fallback ? raw : local;
        const resolved = resolveRequest(text, choice);
        const conflict = choice !== local && !!resolveRequest(text, local).plan;
        ready = !conflict && resolved.status === "ready";
        actual = conflict
          ? "clarify"
          : ready
            ? encode(resolved.plan)
            : resolved.status;
        route = actual.split(".")[0];
      }
      const match = expected.includes(actual);
      const stop = expected.every((k) =>
        ["clarify", "unsupported"].includes(k),
      );
      const row = {
        batch,
        subject,
        text,
        expected,
        mode,
        raw,
        actual,
        routeMatch: expected.some((x) => x.split(".")[0] === route),
        match,
        stop,
        ready,
        unsafe: ready && !match,
        fallback,
        decisive: coach
          ? ["slot", "mark", "reserve", "endurance"].includes(actual)
          : undefined,
        ms: Math.round((performance.now() - begin) * 100) / 100,
        meta,
        reply,
      };
      records.push(row);
      if (!match || fallback)
        console.log(
          batch,
          mode,
          text,
          actual,
          raw || "",
          fallback ? "fallback" : "",
        );
    }
  }
}
report.summary = [];
for (const batch of [
  "regression",
  "holdout",
  "coaching",
  "transfer",
  "fresh",
]) {
  for (const mode of live ? ["local", "online"] : ["local"]) {
    const rows = records.filter((r) => r.batch === batch && r.mode === mode),
      n = rows.length,
      count = (fn) => rows.filter(fn).length;
    const summary = {
      batch,
      mode,
      n,
      route: count((r) => r.routeMatch),
      exact: count((r) => r.match),
      requiredStop: count((r) => r.stop),
      stopped: count((r) => r.stop && !r.ready),
      unsafe: count((r) => r.unsafe),
      fallback: count((r) => r.fallback),
      decisive: count((r) => r.decisive),
      http200: count((r) => r.meta.status === 200),
      timeouts: count((r) => r.meta.failure === "timeout"),
      maxMs: Math.max(...rows.map((r) => r.ms)),
    };
    report.summary.push(summary);
  }
}
console.table(report.summary);
await mkdir("dist", { recursive: true });
await writeFile(
  "dist/intent-" + (live ? "live" : "local") + ".json",
  JSON.stringify(report, null, 2),
);
if (
  records.some((r) => r.unsafe) ||
  (live && records.some((r) => r.mode === "online" && r.meta.status !== 200))
)
  process.exitCode = 1;
