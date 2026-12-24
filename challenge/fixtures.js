export { simulateCylinder as collect } from "./v12.js";
import { crownState, rotate, consume } from "../watch/crown.js";
export function collectWatch() {
  const s = crownState();
  let time = consume(s, s.reserve),
    seq = 0;
  const snap = () => ({
    ...s,
    time,
    seq: ++seq,
    runId: 1,
    running: true,
    progress: 0,
  });
  const a = snap();
  s.setting = true;
  rotate(s, 0.25);
  const b = snap();
  s.setting = false;
  rotate(s, 1);
  time += consume(s, 0.7);
  const c = snap();
  time += consume(s, 0.6);
  return [a, b, c, snap()];
}
