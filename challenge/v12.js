import { order, state } from "../engine.js";
const pending = (reason) => ({ status: "pending", reason });
export function validateV12(frames) {
  if (!Array.isArray(frames) || frames.length !== 4 || !frames[0]?.runId)
    return pending("还需采集两个角度的对照");
  const { target: n, runId } = frames[0],
    index = order.indexOf(n);
  if (index < 0) return pending("请选择有效气缸");
  const missing = index * 60;
  for (const [i, s] of frames.entries()) {
    const fault = !!(i % 2),
      angle = (missing + (i < 2 ? 30 : 90)) % 720;
    if (
      !s ||
      s.seq !== i + 1 ||
      s.runId !== runId ||
      s.target !== n ||
      s.failed !== fault ||
      s.active !== true ||
      s.playing
    )
      return pending("采样已切换，请重新对照");
    if (
      !Number.isFinite(s.angle) ||
      Math.abs(s.angle - angle) >= 1e-6 ||
      !Number.isFinite(s.pin) ||
      Math.abs(s.pin - state(angle, n).pin) >= 1e-9
    )
      return pending("位置尚未对齐");
    if (
      s.count !== (fault ? 11 : 12) ||
      s.gap !== (fault ? 120 : 60) ||
      !Array.isArray(s.events) ||
      s.events.length !== 12 ||
      order.some(
        (id, k) =>
          s.events[k]?.n !== id ||
          s.events[k].angle !== 60 * k ||
          s.events[k].missing !== (fault && id === n),
      )
    )
      return pending("请核对实际做功事件");
  }
  const [a, b, c, d] = frames;
  if (
    Math.abs(a.pin - b.pin) >= 1e-9 ||
    Math.abs(c.pin - d.pin) >= 1e-9 ||
    Math.abs(a.pin - c.pin) < 1e-9
  )
    return pending("还需不同相位的位移证据");
  return {
    status: "verified",
    evidence: {
      n,
      missing,
      neighbors: [
        b.events[(index + 11) % 12].angle,
        b.events[(index + 1) % 12].angle,
      ],
      angles: [a.angle, c.angle],
      normal: [a.pin, c.pin],
      failed: [b.pin, d.pin],
      normalCount: a.count,
      count: b.count,
      gap: b.gap,
    },
  };
}

import { createExperiment } from "../experiment.js";
export function simulateCylinder(n = 7) {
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
