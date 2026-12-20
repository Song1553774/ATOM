import { order, state, stages } from "./engine.js";

// Only combustion events change. The crankshaft drives the same kinematics.
export function createExperiment() {
  let target = 7,
    failed = false,
    active = false;
  function command(cmd) {
    if (!cmd || typeof cmd !== "object" || Array.isArray(cmd)) return false;
    const keys = Object.keys(cmd).sort().join();
    if (keys === "action,n" && cmd.action === "select" && order.includes(cmd.n))
      target = cmd.n;
    else if (keys === "action" && cmd.action === "exit") {
      active = failed = false;
      return true;
    } else if (keys === "action" && cmd.action === "misfire") failed = true;
    else if (keys === "action" && cmd.action === "restore") failed = false;
    else if (
      keys !== "action" ||
      ![
        "open",
        "observe",
        "sample",
        "still",
        "replay",
        "overview",
        "locate",
        "play",
        "pause",
      ].includes(cmd.action)
    )
      return false;
    active = true;
    return true;
  }
  function read(angle) {
    if (!Number.isFinite(angle)) throw new RangeError("无效转角");
    const q = state(angle, target),
      index = order.indexOf(target);
    return {
      active,
      target,
      failed,
      angle,
      phase: q.phase,
      stroke: stages[q.stage],
      pin: q.pin,
      intake: q.intake,
      exhaust: q.exhaust,
      start: index * 60,
      event: order[Math.floor((((angle % 720) + 720) % 720) / 60)],
      previous: order[(index + 11) % 12],
      next: order[(index + 1) % 12],
      count: failed ? 11 : 12,
      gap: failed ? 120 : 60,
      events: order.map((n, i) => ({
        n,
        angle: i * 60,
        missing: failed && target === n,
      })),
    };
  }
  return {
    command,
    read,
    get active() {
      return active;
    },
    get fault() {
      return failed ? target : 0;
    },
  };
}
