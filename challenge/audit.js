import { accept, encode, decode, topics } from "./director.js";
import { inspectPhysics } from "./physics-review.js";
import { inspectInquiry } from "./inquiry-review.js";
import { grade } from "./diagnosis.js";
import { validateRound } from "./practice-design.js";
const designKeys =
  "protocol roundId mode pair hidden point predictions reading answer basis support aids review parent attempt".split(
    " ",
  );
const blindKeys =
  "roundId key seed first basis hint observed proof final".split(" ");
const fields = {
  v12: "target seq runId active playing failed pin count gap angle events",
  watch:
    "seq runId busy progress running time wound minutes setting reserve stamp visible hiddenEpoch",
  event: "n angle missing",
};
const names = (k) => fields[k].split(" ");
const pick = (s, k) =>
  Object.fromEntries(
    names(k).map((key) => [
      key,
      key === "events" ? s.events.map((ev) => pick(ev, "event")) : s[key],
    ]),
  );
function check(valid) {
  if (!valid) throw Error("记录不完整或数据不符合实验条件");
}
function shape(o, keys) {
  check(
    o &&
      typeof o === "object" &&
      !Array.isArray(o) &&
      Object.keys(o).length === keys.length &&
      keys.every((k) => Object.hasOwn(o, k)),
  );
}
function validateFrame(s, k) {
  shape(s, names(k));
  for (const [key, val] of Object.entries(s)) {
    if (key === "events") {
      check(Array.isArray(val) && val.length === 12);
      for (const e of val) validateFrame(e, "event");
    } else if (
      [
        "active",
        "playing",
        "failed",
        "busy",
        "running",
        "setting",
        "visible",
        "missing",
      ].includes(key)
    )
      check(typeof val === "boolean");
    else check(Number.isFinite(val) && Math.abs(val) < 1e9);
  }
}
export function pack(log, diagnoses = [], designs = [], research = []) {
  const modern =
    research.length > 0 ||
    designs.length > 0 ||
    diagnoses.length > 0 ||
    log.some((r) => r.roundId !== undefined);
  return {
    schema: research.length
      ? "ATOM.evidence.4"
      : designs.length
        ? "ATOM.evidence.3"
        : modern
          ? "ATOM.evidence.2"
          : "ATOM.evidence.1",
    rounds: [
      ...log.map(({ task, samples, prediction, roundId }) => ({
        ...(modern ? { roundId } : {}),
        code: encode(task),
        prediction,
        samples: samples.map((ss, i) =>
          ss.map((s) => pick(s, task.targets[i] === "watch" ? "watch" : "v12")),
        ),
      })),
      ...research,
      ...designs.map((r) =>
        Object.fromEntries(designKeys.map((k) => [k, r[k]])),
      ),
      ...diagnoses.map((r) =>
        Object.fromEntries(blindKeys.map((k) => [k, r[k]])),
      ),
    ],
  };
}
export function inspect(data) {
  shape(data, ["schema", "rounds"]);
  check(
    [
      "ATOM.evidence.1",
      "ATOM.evidence.2",
      "ATOM.evidence.3",
      "ATOM.evidence.4",
      "ATOM.physics.1",
    ].includes(data.schema) &&
      Array.isArray(data.rounds) &&
      data.rounds.length > 0 &&
      data.rounds.length <= 100,
  );
  return data.rounds.map(({ code, prediction, samples }, i) => {
    const r = data.rounds[i],
      modern = data.schema !== "ATOM.evidence.1";
    if (modern) {
      check(
        typeof r.roundId === "string" &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
            r.roundId,
          ),
      );
      if (data.schema === "ATOM.physics.1")
        return { roundId: r.roundId, physics: r, result: inspectPhysics(r) };
      if (data.schema === "ATOM.evidence.4" && Object.hasOwn(r, "plan"))
        return { roundId: r.roundId, inquiry: r, result: inspectInquiry(r) };
      if (
        ["ATOM.evidence.3", "ATOM.evidence.4"].includes(data.schema) &&
        Object.hasOwn(r, "mode")
      ) {
        shape(r, designKeys);
        return { roundId: r.roundId, design: r, result: validateRound(r) };
      }
      if (Object.hasOwn(r, "key")) {
        shape(r, blindKeys);
        return { roundId: r.roundId, blind: r, result: grade(r) };
      }
    }
    shape(r, [...(modern ? ["roundId"] : []), "code", "prediction", "samples"]);
    const task = decode(code);
    check(
      task &&
        task.targets.length > 0 &&
        [0, 1, 2].includes(prediction) &&
        Array.isArray(samples) &&
        samples.length === task.targets.length,
    );
    const results = samples.map((ss, j) => {
      const target = task.targets[j],
        watch = target === "watch";
      check(Array.isArray(ss) && ss.length === (watch ? 6 : 4));
      for (const s of ss) validateFrame(s, watch ? "watch" : "v12");
      if (watch)
        check(
          ss.every(
            (s, i) =>
              s.stamp >= 0 &&
              (i === 0 || s.stamp >= ss[i - 1].stamp) &&
              s.time >= 0 &&
              s.wound >= 0 &&
              s.reserve >= 0 &&
              s.runId === ss[0].runId,
          ),
        );
      return accept(target, ss, task.minutes);
    });
    return {
      ...(modern ? { roundId: r.roundId } : {}),
      task,
      prediction,
      results,
      source: "本地重算",
    };
  });
}
export function summary(batch) {
  const counts = {};
  for (const { task, prediction } of batch) {
    const id = task.id;
    const item = (counts[id] ??= {
      id,
      title: topics[id].title,
      consistent: 0,
      different: 0,
      observed: 0,
      code: encode(task),
    });
    if (prediction === 2) item.observed++;
    else if (prediction === Number(topics[id].correct)) item.consistent++;
    else {
      item.different++;
      item.code = encode(task);
    }
  }
  return Object.values(counts).sort((a, b) => b.different - a.different);
}
