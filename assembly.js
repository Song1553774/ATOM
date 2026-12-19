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
  ["取出凸轮轴", "松开轴承盖，沿支承面法向提起四根凸轮轴。"],
  ["释放气门弹簧", "压下弹簧座，移开锁片，缓释后取下弹簧。"],
  ["移开下箱体与飞轮", "让出曲轴下方和后端的拆卸空间。"],
  ["拆下连杆盖", "松开大头紧固件，沿各连杆轴线分离端盖。"],
  ["推出活塞连杆组", "连杆随活塞沿缸孔向上退出。"],
  ["抽出活塞销", "移开挡圈，沿销孔轴线退出活塞销。"],
  ["分离连杆", "连杆小头从活塞裙部下方退出。"],
  ["拆下主轴承盖", "释放主轴颈下方的七道支承。"],
  ["移出曲轴", "沿主轴承座开口方向托出曲轴。"],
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
    base: phase(e, 9, 9.7),
    park: phase(e, 6.78, 7.18),
    stow: phase(e, 9, 9.72),
    camCaps: phase(e, 7.06, 7.39),
    cams: phase(e, 7.39, 7.96),
    compress: phase(e, 8, 8.19) - phase(e, 8.41, 8.61),
    keepers: phase(e, 8.19, 8.41),
    retainers: phase(e, 8.61, 8.77),
    springs: phase(e, 8.77, 9),
    fly: phase(e, 9.52, 10),
    rodBolts: phase(e, 10, 10.35),
    rodCaps: phase(e, 10.35, 11),
    pull: phase(e, 11, 11.9),
    clips: phase(e, 12.09, 12.3),
    pin: phase(e, 12.3, 13),
    split: phase(e, 13, 14),
    mains: phase(e, 14.28, 15),
    mainBolts: phase(e, 14, 14.28),
    crank: phase(e, 15, 16),
  };
}
