import { MathUtils } from "three";
export const steps = [
  ["整机定位", "曲轴静止，观察两列气缸和外部附件。"],
  ["断开点火线束", "松开固定件，解锁插头并移开线束。"],
  ["移出进气总成", "供给轨与进气喇叭口一同抬起。"],
  ["拆卸排气歧管", "法兰螺栓退出后，两侧管组向外移开。"],
  ["分离前端传动", "松开张紧轮，移出皮带与轮系。"],
  ["旋出气门室盖螺栓", "从外端向中央交替松开，沿轴线取出。"],
  ["取下气门室盖", "沿安装轴抬起盖体，露出凸轮轴。"],
  ["抬升气缸盖", "松开缸盖紧固件，连同配气机构抬起。"],
  ["内部结构展示", "分开展示缸体和曲柄连杆机构。"],
];
export const lastStep = steps.length - 1;
export function phase(e, start, end) {
  return MathUtils.smootherstep(e * lastStep, start, end);
}
// Model units. The threaded tip engages for three revolutions below the guide bore.
export const pitch = 0.0348,
  shank = 0.33;
export function jointPose(time, { start, end, travel }) {
  const u = (time - start) / (end - start);
  const release = MathUtils.smootherstep(u, 0, 0.18);
  const turns = 0.06 * release + 2.94 * MathUtils.smootherstep(u, 0.18, 0.72);
  const lift =
    turns * pitch + (travel - 3 * pitch) * MathUtils.smootherstep(u, 0.72, 1);
  // Relative teaching curve only, independent of playback direction.
  const resistance = MathUtils.clamp(
    1 - 0.88 * release - 0.12 * MathUtils.smootherstep(u, 0.62, 0.72),
    0,
    1,
  );
  return { turns, lift, resistance, clear: lift >= shank };
}
export function layout(e, locks = {}) {
  return {
    loom: locks.loom ? 0 : phase(e, 0.66, 1),
    unplug: locks.loom ? 0 : phase(e, 0.46, 0.66),
    latch: phase(e, 0.27, 0.45),
    tension: phase(e, 3, 3.24),
    belt: phase(e, 3.25, 3.54),
    intake: phase(e, 1, 2),
    exhaust: locks.exhaust ? 0 : phase(e, 2.5, 3),
    drive: phase(e, 3.55, 4),
    cover: locks.cover ? 0 : phase(e, 5, 6),
    head: locks.head ? 0 : phase(e, 6.47, 7),
    base: phase(e, 7, 8),
  };
}
