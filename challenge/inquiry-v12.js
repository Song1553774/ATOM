import { createExperiment } from "../experiment.js";
export function vTrack(cylinder, initial, steps) {
  const x = createExperiment();
  x.command({ action: "select", n: cylinder });
  let angle = initial;
  const frames = [];
  function snap() {
    const r = x.read(angle),
      delta = x.read(angle + 1).pin - r.pin;
    return {
      angle,
      phase: r.phase,
      pin: r.pin,
      direction: Math.abs(delta) < 1e-8 ? 0 : Math.sign(delta),
      intake: r.intake,
      exhaust: r.exhaust,
      stage: r.stroke,
      count: r.count,
      gap: r.gap,
      ignition: Number(!r.events[r.start / 60].missing),
    };
  }
  frames.push(snap());
  for (const [op, n] of steps) {
    if (op === "advance") angle = (((angle + n) % 720) + 720) % 720;
    else x.command({ action: n ? "misfire" : "restore" });
    frames.push(snap());
  }
  return { valid: true, frames, last: frames.at(-1) };
}
export function readV(n, sensor, { point, width }) {
  const x = createExperiment();
  x.command({ action: "select", n });
  x.command({ action: "misfire" });
  const r = x.read(point);
  if (sensor === "count") return r.count;
  const missing = r.events
    .slice(point / 60, point / 60 + width)
    .some((s) => s.missing);
  return Number(sensor === "window" ? missing : !missing);
}
