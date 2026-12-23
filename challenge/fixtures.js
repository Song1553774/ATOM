import { createExperiment } from "../experiment.js";
import { crownState, rotate, consume } from "../watch/crown.js";
export function collect(n = 7) {
  const lab = createExperiment();
  lab.command({ action: "select", n });
  return ["restore", "misfire", "restore", "misfire"].map((action, i) => {
    lab.command({ action });
    return {
      ...lab.read((lab.read(0).start + (i < 2 ? 30 : 90)) % 720),
      runId: 1,
      seq: i + 1,
    };
  });
}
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
