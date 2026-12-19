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
export function layout(e) {
  return {
    loom: phase(e, 0.45, 1),
    intake: phase(e, 1, 2),
    exhaust: phase(e, 2.5, 3),
    drive: phase(e, 3.28, 4),
    cover: phase(e, 5, 6),
    head: phase(e, 6.47, 7),
    base: phase(e, 7, 8),
  };
}
