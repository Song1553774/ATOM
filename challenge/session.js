import { validateV12 } from "./v12.js";
import { capturePause, transferStep } from "./transfer.js";
import { validateM01, windowEvidence } from "./m01.js";
const blank = () => ({
  first: null,
  evidence: null,
  retries: 0,
  hint: false,
  sources: [],
  mistakes: [],
  wrong: null,
  answer: null,
  independent: false,
});
export function nextObservation(state) {
  const [model] = state.stage.split("-"),
    page = state[model];
  const actionId =
    model === "v12"
      ? page.wrong === "pulse"
        ? "pulse"
        : "compare"
      : page.wrong === "reserve"
        ? "reserve"
        : "seconds";
  return { actionId, promptId: page.wrong || page.first };
}
export function createChallenge(id = 1, random = Math.random) {
  let data = {
    runId: id,
    stage: "v12-predict",
    transfer: null,
    v12: blank(),
    m01: blank(),
  };
  const read = () => data && structuredClone(data);
  function dispatch({ type, value, runId, stage }) {
    if (!data || data.stage !== stage || runId !== data.runId) return false;
    const [model, phase] = stage.split("-"),
      v = model === "v12",
      p = data[model];
    if (
      type === "redo" &&
      stage === "summary" &&
      ["v12", "m01"].includes(value)
    ) {
      data.runId++;
      data[value] = blank();
      if (value === "m01") data.transfer = null;
      data.stage = value + "-predict";
      return true;
    }
    if (type === "retry" && p) {
      data.runId++;
      data[model] = blank();
      data.stage = model + "-predict";
      return true;
    }
    if (type === "cross" && stage === "v12-done") {
      data.runId++;
      data.v12 = {
        ...blank(),
        prior: { first: p.first, independent: p.independent },
      };
      data.stage = "v12-predict";
      return true;
    }
    if (
      type === "predict" &&
      phase === "predict" &&
      ["yes", "no", "unsure"].includes(value)
    ) {
      p.first = value;
      data.stage = model + "-observe";
      return true;
    }
    if (
      type === "evidence" &&
      phase === "observe" &&
      Array.isArray(value) &&
      value[0]?.runId === runId
    ) {
      const result = v ? validateV12(value) : validateM01(...value);
      if (result.status !== "verified") return false;
      p.evidence = result.evidence;
      if (!v) {
        const [, , a, b] = value;
        p.moving = windowEvidence(a, b, b.stamp - a.stamp);
        p.endStamp = b.stamp;
        p.final = {
          time: b.time,
          minutes: b.minutes,
          wound: b.wound,
          reserve: b.reserve,
        };
      }
      data.stage = model + "-answer";
      return true;
    }
    if (
      type === "hintSource" &&
      phase === "answer" &&
      p.hint &&
      ["online", "fallback", "local"].includes(value)
    ) {
      if (!p.sources.includes(value)) p.sources.push(value);
      return true;
    }
    if (type === "hint" && phase === "answer") {
      if (!p.sources.includes("local")) p.sources.push("local");
      p.hint = true;
      return true;
    }
    if (
      type === "answer" &&
      phase === "answer" &&
      (v ? ["burn", "pulse", "pin"] : ["seconds", "hands", "reserve"]).includes(
        value,
      )
    ) {
      if (value !== (v ? "burn" : "seconds")) {
        p.retries++;
        if (!p.sources.includes("local")) p.sources.push("local");
        p.mistakes.push(value);
        p.wrong = value;
        p.hint = true;
        return true;
      }
      p.answer = value;
      p.independent = p.first === "no" && !p.retries && !p.hint;
      data.stage = model + "-done";
      return true;
    }
    if (stage === "m01-done" && (type === "extra" || type === "still"))
      return capturePause(p, type, value, runId);
    if (["m01-done", "transfer", "review"].includes(stage))
      return transferStep(data, type, value, random);
    if (type === "continue" && phase === "done") {
      data.stage = data.m01.answer ? "summary" : "m01-predict";
      return true;
    }
    return false;
  }
  return {
    read,
    dispatch,
    dispose() {
      data = null;
    },
  };
}
