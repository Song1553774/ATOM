import { windowEvidence } from "./m01.js";
export function capturePause(p, type, samples, runId) {
  if (!Array.isArray(samples) || samples.length !== 2 || p.still) return false;
  const [a, b] = samples;
  if (
    [a, b].some(
      (s) =>
        !s ||
        s.running !== false ||
        s.visible !== true ||
        s.minutes !== p.final.minutes ||
        s.time < p.final.time ||
        s.hiddenEpoch !== a.hiddenEpoch ||
        s.busy ||
        s.setting ||
        s.progress !== 0 ||
        s.runId !== runId ||
        ![s.reserve, s.time, s.wound, s.stamp].every(Number.isFinite) ||
        s.reserve <= 0 ||
        s.stamp < p.endStamp,
    )
  )
    return false;
  // A pause can spend earlier reserve before the stop. Only the optional
  // extra wind may add energy, and manual adjustment must stay unchanged.
  const extra = p.extra ? 1 : 0;
  const expected = p.final.reserve + extra * p.evidence.added;
  if (
    Math.abs(a.wound - p.final.wound - extra) > 0.001 ||
    Math.abs(a.reserve + a.time - p.final.time - expected) > 0.001 ||
    b.stamp < a.stamp
  )
    return false;
  if (type === "extra") {
    if (
      p.extra ||
      a.time !== b.time ||
      Math.abs(b.wound - a.wound - 1) > 0.001 ||
      Math.abs(b.reserve - a.reserve - p.evidence.added) > 0.001
    )
      return false;
    p.extra = { added: b.reserve - a.reserve, clock: b.time - a.time };
    return true;
  }
  const sample = windowEvidence(a, b, b.stamp - a.stamp);
  if (!sample || !p.moving) return false;
  p.still = sample;
  return true;
}
export function transferStep(data, type, value, random) {
  const { stage, m01: p, transfer: t } = data;
  if (
    type === "skipTransfer" &&
    ["m01-done", "transfer", "review"].includes(stage)
  ) {
    data.transfer = { ...t, skipped: true, independent: false };
    data.stage = "summary";
    return true;
  }
  if (type === "continue" && stage === "m01-done") {
    if (!p.moving || !p.still) return false;
    const [A, B] = random() < 0.5 ? [p.moving, p.still] : [p.still, p.moving];
    data.transfer = {
      groups: { A, B },
      attempts: 0,
      first: null,
      latest: null,
      skipped: false,
    };
    data.stage = "transfer";
    return true;
  }
  if (type === "retryTransfer" && stage === "review") {
    data.stage = "transfer";
    return true;
  }
  if (
    type !== "transfer" ||
    stage !== "transfer" ||
    !["A", "B"].includes(value?.group) ||
    !["reserve", "motion", "position"].includes(value.reason)
  )
    return false;
  const correct = t.groups[value.group].beats > 0 && value.reason === "motion";
  t.latest = { group: value.group, reason: value.reason, correct };
  t.first ??= t.latest;
  t.attempts++;
  t.independent = correct && t.attempts === 1 && !p.extra && !p.hint;
  data.stage = correct ? "summary" : "review";
  return true;
}
