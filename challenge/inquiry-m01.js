import {
  crownState,
  consume,
  rotate,
  capacity,
  secondsPerTurn,
  initialSeconds,
  modulo,
} from "../watch/crown.js";
import { releasedTime } from "../watch/motion.js";
export function mTrack(initial, steps) {
  const s = crownState();
  consume(s, s.reserve);
  rotate(s, capacity / secondsPerTurn);
  consume(s, capacity - initial);
  let elapsed = 0,
    time = 0,
    valid = true;
  function snap() {
    const t = releasedTime(elapsed);
    return {
      time,
      reserve: s.reserve,
      elapsed,
      minutes: s.minutes,
      running: Number(s.reserve > 0),
      released: Math.round(t * 5),
      angle: t * 6,
      display: modulo(initialSeconds + t + s.minutes * 60, 43200),
    };
  }
  const frames = [snap()];
  for (const [op, n] of steps) {
    if (op === "wait" || op === "run") {
      const spent = consume(s, n);
      elapsed += spent;
      time += n;
      if (op === "run" && spent !== n) valid = false;
    } else {
      s.setting = op === "dial";
      rotate(s, op === "dial" ? n / 60 : n);
    }
    frames.push(snap());
  }
  return { valid, frames, last: frames.at(-1) };
}
export function readM(turns, point) {
  const s = crownState();
  consume(s, s.reserve);
  rotate(s, turns);
  consume(s, point);
  return Number(s.reserve > 0);
}
