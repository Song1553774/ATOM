import { accept, encode, decode, topics } from "./director.js";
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
export function pack(log) {
  return {
    schema: "ATOM.evidence.1",
    rounds: log.map(({ task, samples, prediction }) => ({
      code: encode(task),
      prediction,
      samples: samples.map((ss, i) =>
        ss.map((s) => pick(s, task.targets[i] === "watch" ? "watch" : "v12")),
      ),
    })),
  };
}
export function inspect(data) {
  shape(data, ["schema", "rounds"]);
  check(
    data.schema === "ATOM.evidence.1" &&
      Array.isArray(data.rounds) &&
      data.rounds.length > 0 &&
      data.rounds.length <= 100,
  );
  return data.rounds.map(({ code, prediction, samples }, i) => {
    shape(data.rounds[i], ["code", "prediction", "samples"]);
    const task = decode(code);
    check(
      task &&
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
    return { task, prediction, results, source: "本地重算" };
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
