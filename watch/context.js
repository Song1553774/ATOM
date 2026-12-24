import { pose } from "./motion.js";
import { describeCrown, validCrown, displayTime, capacity, percent, remaining } from "./crown.js";
export const stages = [
  [0, "整表", "表冠位于三点，六点为小秒盘"],
  [0.001, "表带舒展", "折叠扣打开，链节沿销轴依次伸展"],
  [0.16, "释放生耳", "两端销头收回，解除表耳连接"],
  [0.205, "分离表带", "两段表带向外移开"],
  [0.29, "退出表冠", "柄轴沿三点方向退出"],
  [0.38, "表镜与底盖", "沿表壳轴线分离前后组件"],
  [0.52, "针组与刻度环", "时分针与小秒针沿轴拔出"],
  [0.64, "机芯剖视", "表镜与针盘移开，查看机芯内部"],
  [0.655, "旋出螺钉", "先松开固定件，再移开夹板"],
  [0.75, "移开夹板", "露出宝石支承下方的传动轮系"],
  [0.87, "分离轮系", "发条盒、传动轮与摆轮错层排列"],
  [0.9999, "侧向分层", "从左到右 · 表镜 / 针盘 / 中壳 / 机芯 / 底盖"],
];

// Label, viewing command, assembly variable and a fact shared by both guides.
export const parts = {
  motionWorks: ["拨针轮系", "front", "dial", "跨轮把分针的转动按 12∶1 传给时针。教学拆装时拨针轮系随表盘移开。"],
  clutch: ["离合轮", "side", "train", "离合轮沿柄轴滑动，按入时接通上链传动，拉出时接通拨针轮系。"],
  yoke: ["拨叉", "front", "train", "拉出或按回表冠时，拨叉绕支点摆动，推动离合轮切换档位。"],
  body: ["中壳", "side", null, "中壳支承表耳和机芯，拆装时作为定位基准。"],
  crown: [
    "表冠与柄轴",
    "side",
    "crown",
    "按入表冠可上链，拉出一档可调时。拆解时柄轴从三点方向完全退出。",
  ],
  bezel: ["表圈", "explode", "bezel", "表圈环绕前镜，沿表壳轴线分离。"],
  glass: [
    "前表镜",
    "explode",
    "glass",
    "透明表镜保护表盘和指针，拆开后让出针组上方空间。",
  ],
  back: [
    "透视底盖",
    "back",
    "back",
    "底盖从背面保护机芯，透过后窗可以观察上链轮系。",
  ],
  link: [
    "钢带链节",
    "link",
    "detach",
    "链节由销轴连接，可绕销转动以贴合手腕。",
  ],
  pin: ["生耳", "link", "pin", "销端连接表耳与钢带，先回缩再分离表带。"],
  clasp: ["折叠表扣", "clasp", "open", "打开扣翼可让两侧表带舒展。"],
  base: [
    "机芯主夹板",
    "back",
    "train",
    "主夹板为轮系和上链组件提供支承与定位。",
  ],
  bridges: [
    "机芯夹板",
    "cut",
    "plates",
    "夹板和宝石轴承支承轮轴，松开固定螺钉后才能移开。",
  ],
  jewel: [
    "宝石轴承",
    "cut",
    "plates",
    "宝石座随夹板移动，轮轴尖留在轮系一侧。",
  ],
  screw: [
    "夹板固定螺钉",
    "cut",
    "screws",
    "螺钉将夹板固定到机芯上。先旋出螺钉，才能抬起夹板。",
  ],
  barrel: ["发条盒", "power", "train", "发条储存能量，发条盒带动二轮。"],
  mainspring: ["动力发条","power","train","上链时发条向轴心收紧并储能，走时过程中逐渐展开，通过发条盒驱动轮系。"],
  centre: ["二轮", "gear", "train", "二轮每小时转一圈，与分针同步，带动三轮。"],
  third: ["三轮", "gear", "train", "三轮连接二轮和四轮，传递动力并提高转速。"],
  fourth: [
    "四轮",
    "power",
    "train",
    "四轮每分钟转一圈，与六点小秒针同步，带动擒纵轮。",
  ],
  escape: [
    "擒纵轮",
    "power",
    "train",
    "擒纵轮有15齿，每秒释放五个半齿，平均六秒一圈。",
  ],
  fork: [
    "擒纵叉",
    "power",
    "train",
    "擒纵叉随摆轮的节奏交替锁止、释放擒纵轮。接触过程为示意。",
  ],
  bal: [
    "摆轮",
    "balance",
    "train",
    "摆轮和游丝每秒振荡2.5次，通过擒纵叉调节释放节奏。",
  ],
  spring: [
    "游丝",
    "balance",
    "train",
    "游丝向摆轮提供回复力，内端随摆轴转动，外端固定。",
  ],
  hands: ["中央指针轴", "front", "hands", "时针和分针同轴，转速不同。"],
  hour: ["时针", "front", "hands", "短针每12小时转一圈，显示小时。"],
  minute: ["分针", "front", "hands", "长针每小时转一圈，与二轮同步。"],
  small: ["小秒针", "front", "hands", "小秒针与四轮同轴，每分钟转一圈。"],
  sub: ["小秒盘", "front", "dial", "六点小秒盘有60格，用于读取秒数。"],
  dial: [
    "表盘与时标",
    "front",
    "dial",
    "刻度环提供读时基准，针组抬起后才能取出。",
  ],
};
const phases = {
  open: "表扣展开",
  pin: "生耳回缩",
  detach: "钢带分离",
  crown: "柄轴退出",
  bezel: "表圈抬起",
  glass: "表镜移开",
  back: "底盖移开",
  hands: "针组抬起",
  dial: "表盘移开",
  screws: "螺钉旋出",
  plates: "夹板移开",
  train: "轮系分层",
};
export const returning = [
  "整表",
  "合拢表扣",
  "生耳伸出",
  "装回钢带",
  "装回表冠",
  "合回表镜与底盖",
  "装回针盘",
  "对准针盘",
  "旋紧螺钉",
  "装回夹板",
  "轮系归位",
  "侧向分层",
];
const reversePhases = {
  open: "合拢表扣",
  pin: "伸出生耳",
  detach: "装回钢带",
  crown: "装回柄轴",
  bezel: "合回表圈",
  glass: "合回表镜",
  back: "合回底盖",
  hands: "装回针组",
  dial: "装回表盘",
  screws: "旋紧螺钉",
  plates: "装回夹板",
  train: "装回轮系",
};
export function describeEnergy(ctx){
  const {reserve,paused,barrel,accelerating}=ctx.energy;
  return {
    状态:ctx.t>0?"拆装停表":reserve===0?"动力耗尽":paused?"手动暂停":accelerating?"加速释放":"走时中",
    动力储备:percent(reserve)+"%",
    模拟剩余:remaining(reserve),
    模拟剩余秒:Math.ceil(reserve),
    发条特写:barrel,
    手动暂停:paused,
    规则:"教学模拟满链10分钟，按入表冠正向每圈增加60秒，反转和调时不储能。耗尽后正向上链即可起走。手动暂停需点继续，拆装需先回装。"
  };
}
export function describe(ctx) {
  const { t, part, band, running, reverse } = ctx;
  const i = stages.findLastIndex(([start]) => t >= start);
  const selected = parts[part];
  const status = {};
  for (const [key, amount] of Object.entries(pose(t))) {
    if (!band && ["open", "pin", "detach"].includes(key)) continue;
    const name = reverse ? reversePhases[key] : phases[key];
    const v = reverse ? 1 - amount : amount;
    status[key] =
      name +
      (v === 0
        ? "未开始"
        : v === 1
          ? "完成"
          : "进度" + Math.max(1, Math.min(99, Math.round(v * 100))) + "%");
  }
  const state = Object.values(status);
  if (reverse) state.reverse();
  const stage =
    !band && i > 0 && i <= 3
      ? "表带隐藏"
      : reverse
        ? returning[i]
        : stages[i][1];
  const summary = [
    stage,
    Math.round(t * 100) + "%",
    ctx.energy ? describeEnergy(ctx).状态+" · 动力 "+percent(ctx.energy.reserve)+"%" : t > 0 ? "拆装停表" : running ? "走时中" : "已暂停",
    reverse ? "回装方向" : "",
    ctx.crown ? (ctx.crown.setting?"调时档 ":"上链档 ")+displayTime(ctx.crown.seconds) : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const next = reverse
    ? "逆序回装，下一阶段为" +
      returning[!band && i <= 4 ? 0 : Math.max(0, i - 1)] +
      "。"
    : i === stages.length - 1
      ? "已完全展开，可逆序回装。"
      : "下一阶段为" + stages[!band && i < 4 ? 4 : i + 1][1] + "。";
  return {
    summary,
    stage,
    ...(ctx.energy ? {energy:describeEnergy(ctx)} : {}),
    ...(ctx.crown ? {crown:describeCrown(ctx.crown)} : {}),
    selectedState: status[selected?.[2]],
    selected: selected?.[0] || "未点选",
    fact: selected?.[3],
    state,
    band: band ? (t >= 0.29 ? "已分离并隐藏" : "显示") : "手动隐藏",
    next,
  };
}
export function validScene(ctx) {
  return (
    ctx &&
    typeof ctx.t === "number" &&
    ctx.t >= 0 &&
    ctx.t <= 1 &&
    (ctx.part === null ||
      (typeof ctx.part === "string" && Object.hasOwn(parts, ctx.part))) &&
    (ctx.crown===undefined || (ctx.t===0 && validCrown(ctx.crown))) &&
    (ctx.energy===undefined || (ctx.energy && Number.isFinite(ctx.energy.reserve) &&
      ctx.energy.reserve>=0 && ctx.energy.reserve<=capacity &&
      ["accelerating","paused","barrel"].every(k=>typeof ctx.energy[k]==="boolean") &&
      ctx.running===(!ctx.energy.paused&&ctx.energy.reserve>0))) &&
    ["running", "band", "reverse"].every((k) => typeof ctx[k] === "boolean")
  );
}
export function validThread(scene, history) {
  return (
    validScene(scene) &&
    Array.isArray(history) &&
    history.length <= 4 &&
    history.every(
      (h) =>
        validScene(h?.scene) &&
        typeof h.text === "string" &&
        h.text.length <= 180 &&
        typeof h.answer === "string" &&
        h.answer.length <= 240,
    )
  );
}
