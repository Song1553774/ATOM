import { secondsPerTurn } from "../watch/crown.js";
import { releasedTime } from "../watch/motion.js";
const near = (x, y) => Math.abs(x - y) < 0.001;
const pending = (reason) => ({ status: "pending", reason });
export function validateM01(a, b, c, d, minutes = 15) {
  if (
    !a?.runId ||
    [a, b, c, d].some(
      (s, i) =>
        !s ||
        s.runId !== a.runId ||
        s.seq !== i + 1 ||
        s.busy ||
        s.progress !== 0 ||
        s.running !== true ||
        ![s.time, s.wound, s.reserve, s.minutes].every(Number.isFinite),
    )
  )
    return pending("请先结束拆装或暂停，再重新观察");
  if (
    a.reserve !== 0 ||
    b.reserve !== 0 ||
    a.setting ||
    !b.setting ||
    ![5, 15].includes(minutes) ||
    !near(b.minutes - a.minutes, minutes) ||
    !near(b.time, a.time) ||
    b.wound !== a.wound
  )
    return pending("动力耗尽后，在调时档拨快 " + minutes + " 分钟");
  if (
    [c, d].some(
      (s) =>
        s.setting ||
        !near(s.wound - a.wound, 1) ||
        !near(s.minutes, b.minutes) ||
        s.time < a.time ||
        s.reserve <= 0 ||
        !near(s.reserve + s.time - a.time, secondsPerTurn),
    )
  )
    return pending("请在上链档完整转动一圈");
  const beats = Math.floor(d.time * 5) - Math.floor(c.time * 5);
  if (
    d.time - c.time < 0.4 ||
    beats < 2 ||
    releasedTime(d.time) <= releasedTime(c.time) ||
    d.reserve >= c.reserve
  )
    return pending("松手后请继续观察小秒针");
  return {
    status: "verified",
    evidence: {
      minutes: Math.round(b.minutes - a.minutes),
      reserve: b.reserve,
      added: secondsPerTurn,
      elapsed: d.time - c.time,
      angle: (releasedTime(d.time) - releasedTime(c.time)) * 6,
      beats,
      remaining: d.reserve,
    },
  };
}

// Compare two consecutive settled readings only. Wall time cannot be inferred
// from a paused mechanism, so the caller records both clocks independently.
export function windowEvidence(a, b, wallMs) {
  if (
    !a?.runId ||
    !b ||
    a.runId !== b.runId ||
    !Number.isInteger(a.seq) ||
    b.seq !== a.seq + 1 ||
    !Number.isFinite(wallMs) ||
    a.hiddenEpoch !== b.hiddenEpoch ||
    wallMs < 800 ||
    wallMs > 5000 ||
    typeof a.running !== "boolean" ||
    a.running !== b.running ||
    [a, b].some(
      (s) =>
        s.visible !== true ||
        s.busy ||
        s.setting ||
        s.progress !== 0 ||
        s.reserve <= 0 ||
        ![s.time, s.reserve, s.wound, s.minutes].every(Number.isFinite),
    ) ||
    a.minutes !== b.minutes ||
    a.wound !== b.wound
  )
    return null;
  const delta = b.time - a.time,
    beats = Math.floor(b.time * 5) - Math.floor(a.time * 5);
  if (
    a.running
      ? delta < 0.7999 || beats < 3 || !near(a.reserve - b.reserve, delta)
      : delta !== 0 || b.reserve !== a.reserve
  )
    return null;
  return {
    reserveStart: a.reserve,
    reserveEnd: b.reserve,
    delta,
    beats,
    wallMs,
    angle: (releasedTime(b.time) - releasedTime(a.time)) * 6,
  };
}
