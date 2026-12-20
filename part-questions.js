import { steps } from "./assembly.js";
import { state, stages } from "./engine.js";
import { catalog } from "./catalog.js";

// One part-specific question stays available as the working phase changes.
const observations = {
  springSeat: [
    "为什么要固定弹簧底部？",
    "弹簧反复压缩时需要稳定的支点。下座限制横向偏移，让弹簧沿气门杆方向受力。",
  ],
  camCap: [
    "轴承盖夹紧后轴还能转吗？",
    "盖子固定的是支承位置。轴颈与支承面之间留有工作间隙，凸轮轴可以在其中旋转。",
  ],
  retainer: [
    "弹簧怎样推回气门？",
    "弹簧向上推上座，上座通过锁片带动气门杆，气门随之关闭。",
  ],
  keepers: [
    "锁片为什么成对出现？",
    "两半锁片从两侧扣入气门杆槽，合在一起就能把弹簧上座锁在杆上。",
  ],
  pin: [
    "活塞销为什么能让连杆摆动？",
    "销穿过活塞销座和连杆小头，形成转动连接。活塞直线移动时，连杆可以绕销改变角度。",
  ],
  circlip: [
    "挡圈掉了会怎样？",
    "活塞销可能沿轴向窜出，接触并划伤缸壁。当前模型没有模拟磨损。",
  ],
  rodCap: [
    "连杆大头为什么要分开？",
    "拆下大头盖后，连杆可以从侧面套到曲柄销上。盖子装回后，两半共同包住曲柄销。",
  ],
  mainCap: [
    "它和连杆大头盖有什么区别？",
    "主轴承盖固定在机体上，支承曲轴主轴颈。连杆大头盖则跟着曲柄销一起运动。",
  ],
  bolt: [
    "为什么要先松螺栓再拆件？",
    "拧紧时螺栓把接合面压在一起。拆卸时先解除预紧和螺纹连接，部件才能分离。",
  ],
  seat: [
    "螺栓座承受什么力？",
    "螺栓拧紧后，头部向座面施加压力。座面将夹紧力传给被连接件。",
  ],
  loom: [
    "线束外面为什么有护套？",
    "护套把多根导线收在一起，减少振动时与周围金属边缘摩擦造成的损伤。",
  ],
  coil: [
    "接口和线圈是一回事吗？",
    "接口负责把线束接在线圈上。产生点火高压的是线圈，接口负责电连接。",
  ],
  bell: [
    "入口为什么做成喇叭形？",
    "圆滑的扩口让空气更平缓地转入管道，减少入口附近的流动分离。",
  ],
  inlet: [
    "沿着它能找到哪些支路？",
    "从总管沿发动机长度方向观察，可以看到分向各缸的支路。空气沿进气道到达进气门。",
  ],
  header: [
    "废气从哪里汇集过来？",
    "从集合器往回看，每条支管都通向一个气缸的排气口，废气在这里合流。",
  ],
  runner: [
    "支管和集合器有什么区别？",
    "支管从单缸排气口引出废气，集合器把多条支管接到一起。",
  ],
  cover: [
    "打开盖子能看到什么？",
    "下面是配气机构。观察凸轮轴和气门弹簧，可以追踪气门怎样被压开并回位。",
  ],
  block: [
    "活塞为什么不会左右摆？",
    "缸套的圆柱内壁为活塞导向。连杆可以摆动，活塞则沿缸孔轴线往复。",
  ],
  head: [
    "缸盖和缸体怎样配合？",
    "缸盖封住缸孔上端，与缸壁和活塞顶围成容积不断变化的空间。",
  ],
  case: [
    "曲轴箱里有什么？",
    "曲轴和连杆大头在这里运动。沿曲轴中心线可以找到支承主轴颈的位置。",
  ],
  crank: [
    "直线推力怎样变成旋转？",
    "曲柄销偏离曲轴中心。连杆推动它时，力的切向分量使曲轴转动。",
  ],
  piston: [
    "活塞下行一定在做功吗？",
    "进气和做功时活塞都会下行。进气时进气门开启，做功时两门关闭，燃气膨胀推动活塞。",
  ],
  rod: [
    "为什么它会左右摆动？",
    "连杆小头跟随活塞直线运动，大头跟随曲柄销绕轴转动。两端轨迹不同，所以连杆角度一直在变。",
  ],
  fly: [
    "两次做功之间靠什么维持旋转？",
    "飞轮随曲轴旋转，储存转动动能。输入转矩减小时，它释放部分动能，减小转速波动。",
  ],
  drive: [
    "怎样沿着轮系追踪传动？",
    "先找曲轴端的主动轮，再沿传动带找到从动轮。张紧轮负责维持带的张力。",
  ],
  pulley: [
    "带轮大小会影响转速吗？",
    "忽略打滑时，传动带的线速度相同。轮子直径越小，同样时间内转过的圈数越多。",
  ],
  idler: [
    "传动带太松会怎样？",
    "松边容易振动，还可能打滑。张紧轮压住带，使传动带保持合适的张力。",
  ],
  belt: [
    "为什么要绕过张紧轮？",
    "张紧轮改变带的路径，维持张力，让传动带贴合带轮。",
  ],
  cam: [
    "为什么比曲轴转得慢？",
    "四冲程循环中曲轴转两圈，每个气门只需开启一次。凸轮轴转一圈就能完成这组动作。",
  ],
  spring: [
    "谁把气门关回去？",
    "凸轮压开气门时弹簧储能。凸轮凸起转过后，弹簧通过上座和锁片带动气门回位。",
  ],
  intakeValve: [
    "进气门什么时候打开？",
    "模型中，进气冲程的活塞下行，进气门打开，新鲜气体进入气缸。",
  ],
  exhaustValve: [
    "废气是怎样排出去的？",
    "排气冲程中排气门打开，活塞向上运动，废气经排气口进入歧管。",
  ],
  hose: [
    "为什么这里用软管？",
    "相邻管段可能有轻微相对运动，软管能弯曲，减小振动向接头传递。",
  ],
  oil: [
    "硬管与软管各有什么特点？",
    "硬管能保持固定的走向，适合沿机体布置。软管能适应接头之间的相对运动。",
  ],
};
const groups = {
  piston: ["piston", "pin", "circlip", "block"],
  rod: ["rod", "rodCap", "crank", "mainCap", "case", "fly"],
  intake: ["intakeValve", "bell", "inlet", "hose"],
  exhaust: ["exhaustValve", "header", "runner"],
  valve: [
    "springSeat",
    "spring",
    "keepers",
    "retainer",
    "camCap",
    "cam",
    "head",
    "cover",
  ],
  ignition: ["loom", "coil"],
  drive: ["drive", "pulley", "idler", "belt"],
  fixed: ["oil", "bolt", "seat"],
};
const groupOf = (key) =>
  Object.keys(groups).find((g) => groups[g].includes(key));
const contrasts = {
  piston: [
    "同样下行，怎样分辨进气和做功？",
    "比较两次下行。进气时进气门打开，做功时两门关闭，燃气膨胀推动活塞。",
    "pistonDetail",
    ["进气", "做功"],
  ],
  rod: [
    "活塞回升时，谁在推谁？",
    "看连杆两端。做功时活塞通过连杆驱动曲轴，排气时曲轴通过连杆把活塞推回去。",
    "rodDetail",
    ["做功", "排气"],
  ],
  intake: [
    "进气结束后，空气为什么不被推回去？",
    "看进气门怎样在下止点附近关闭。压缩时它保持关闭，气体留在缸内。",
    "camDetail",
    ["进气", "压缩"],
  ],
  exhaust: [
    "排气和压缩都上行，区别在哪里？",
    "排气时排气门打开，压缩时两门关闭。同样向上，气体的去向不同。",
    "camDetail",
    ["排气", "压缩"],
  ],
  valve: [
    "凸轮转过后，气门怎样关严？",
    "观察气门从开启到回座。凸轮凸起转过后，弹簧推动气门回位。",
    "camDetail",
    ["进气"],
  ],
  ignition: [
    "为什么要在压缩之后点火？",
    "压缩时两门关闭，活塞上行。模型在做功起点给出点火提示，膨胀燃气随后推动活塞。",
    "pistonDetail",
    ["压缩", "做功"],
  ],
  drive: [
    "曲轴转两圈，凸轮轴转几圈？",
    "观察配气机构。四个冲程各占曲轴半圈，凸轮轴在一个循环中只转一圈。",
    "camDetail",
    ["进气", "压缩", "做功", "排气"],
  ],
  fixed: [
    "哪些部件要固定，哪些需要往复？",
    "对照支承与运动件。发动机机体提供固定基准，活塞往复，连杆摆动，曲轴绕固定轴线旋转。",
    "reset",
    ["做功"],
  ],
};
const separated = {
  piston: [
    "拆开后什么约束消失了？",
    "缸孔为活塞导向，活塞销把活塞与连杆连接。抽出销后两者不再一起运动。",
  ],
  rod: [
    "为什么要先拆轴承盖？",
    "轴承盖与另一半支承合围轴颈。打开对应的盖，才能沿径向分离轴颈和支承。",
  ],
  valve: [
    "弹簧和锁片谁先失去约束？",
    "锁片把上座固定在气门杆上。模型按装配依赖拆分，实际弹簧预紧力没有求解。",
  ],
  drive: [
    "带轮能带着闭合的皮带直接取下吗？",
    "观察传动带绕行路径。先解除张紧并移开带，轮子才不再受它牵制。",
  ],
  intake: [
    "拆开后进气路径在哪里中断？",
    "从入口沿支路找到缸盖接口。分离处不再连续，进气道也无法保持密封。",
  ],
  exhaust: [
    "从哪个接口能追溯到单缸？",
    "沿集合器的支管反向观察，每一根都通向缸盖上的排气口。",
  ],
  ignition: [
    "为什么要先分离电连接？",
    "线束跨接在不同部件之间，先分离接口才能避免移动时拉扯导线。",
  ],
  fixed: [
    "如何判断还有哪些连接没解除？",
    "沿接合面寻找跨接管路或紧固件。仍跨在两侧的连接会限制部件分离。",
  ],
};
function current(key, c, g) {
  const n = c.n,
    q = state(c.angle, n),
    stroke = stages[q.stage],
    prefix = n + " 缸" + stroke + "时，";
  const up = q.stage % 2 === 1;
  const name = catalog[key][0];
  const phase = q.phase % 180;
  const pos = phase === 0 ? (up ? "下止点" : "上止点") : up ? "上行" : "下行";
  const direction =
    phase === 0
      ? "处在" + pos + "，即将" + (up ? "上行" : "下行")
      : "处于" + pos + "段";
  const note = c.playing ? "" : "画面已暂停。";
  let question, reason;
  if (key === "rod" || key === "rodCap" || key === "pin") {
    const tilt = (Math.atan2(Math.abs(q.z), q.pin - q.y) * 180) / Math.PI;
    question =
      phase === 0
        ? "连杆为什么恰好摆正？"
        : phase === 90
          ? "连杆摆角到最大了吗？"
          : phase < 90
            ? "连杆会越来越斜吗？"
            : "连杆为什么逐渐摆正？";
    reason =
      "连杆与缸轴夹角约 " +
      tilt.toFixed(1) +
      "°。曲柄销的横向偏移" +
      (phase === 0
        ? "此刻为零，所以两端在缸轴线上。"
        : phase === 90
          ? "达到最大，连杆接下来会逐渐摆正。"
          : phase < 90
            ? "还在增大，连杆会继续倾斜。"
            : "正在减小，到止点时连杆与缸轴对齐。");
  } else if (g === "intake" || g === "exhaust" || g === "valve") {
    const intake = g === "intake" || (g === "valve" && q.stage !== 1);
    const valve = intake ? "进气门" : "排气门",
      lift = intake ? q.intake : q.exhaust;
    question =
      valve +
      (lift > 0
        ? phase === 90
          ? "开到最大了吗？"
          : phase < 90
            ? "还会开得更大吗？"
            : "为什么开始回位？"
        : "为什么还关着？");
    reason =
      valve +
      (lift > 0
        ? "升程为峰值的 " +
          Math.round((lift / 0.16) * 100) +
          "%。" +
          (phase === 90
            ? "此处升程最大，接下来回位。"
            : phase < 90
              ? "继续转动，升程会增大。"
              : "凸轮已越过峰值，气门正回位。")
        : "升程为零。这个模型中，它只在" +
          (intake ? "进气" : "排气") +
          "冲程的两个止点之间开启。");
  } else if (g === "piston" || g === "rod") {
    question =
      phase === 0
        ? "活塞到止点，曲轴也停吗？"
        : up
          ? "谁在把活塞推上去？"
          : "活塞下行靠谁推动？";
    reason =
      "活塞" +
      direction +
      "。" +
      (phase === 0
        ? "止点处活塞瞬时速度为零，曲轴仍可继续旋转。"
        : q.stage === 0
          ? "膨胀的燃气推动活塞，连杆向曲轴传力。"
          : "曲轴通过连杆带动活塞，" +
            ["", "把废气推出气缸。", "吸入新鲜气体。", "压缩缸内气体。"][
              q.stage
            ]);
  } else if (g === "ignition") {
    question = "下次点火还要转多少度？";
    reason =
      q.phase === 0
        ? "正处于计划做功起点。"
        : "按模型时序，曲轴再转 " +
          Math.ceil(720 - q.phase) +
          "° 到下一次做功起点。线束传递信号，本模型不计算实际点火提前角。";
  } else if (g === "drive") {
    question = "凸轮轴跟曲轴转得一样快吗？";
    reason =
      "曲轴与凸轮轴的转速比为 2∶1。本冲程已经过约 " +
      Math.floor(phase) +
      "° 曲轴转角，对应凸轮轴约 " +
      Math.floor(phase / 2) +
      "°。";
  } else {
    question = "这个零件跟着活塞走吗？";
    reason = "活塞" + direction + "。这个零件装在机体或连接处，不随活塞往复。";
  }
  return [
    prefix + question,
    n +
      " 缸 · " +
      stroke +
      " · 本缸相位 " +
      Math.floor(q.phase) +
      "°。" +
      note +
      name +
      " · " +
      reason,
  ];
}
export function prompts(key, c = { n: 1, angle: 0 }) {
  const g = groupOf(key);
  if (c.mode === "expand" || c.step > 0)
    return [
      separated[g],
      observations[key],
      [
        "第 " + Math.ceil(c.step || 0) + " 步要观察什么？",
        steps[Math.ceil(c.step || 0)][1] + " 回到剖视后可以观察运转。",
      ],
    ];
  const stage = state(c.angle, c.n).stage;
  if (g === "piston" && stage % 2 === 1)
    return [
      current(key, c, g),
      observations[key],
      [
        "同样上行，怎样区分排气和压缩？",
        contrasts.exhaust[1],
        { view: "pistonDetail", list: ["排气", "压缩"] },
      ],
    ];
  if (g === "valve" && stage === 1)
    return [
      current(key, c, g),
      observations[key],
      [
        "排气结束时，谁让气门回座？",
        contrasts.valve[1],
        { view: "camDetail", list: ["排气"] },
      ],
    ];
  const [text, answer, view, list] = contrasts[g];
  return [
    current(key, c, g),
    observations[key],
    [text, answer, { view, list }],
  ];
}
export function partReply(text, key, c) {
  if (!Object.hasOwn(catalog, key)) return;
  const [name, material, role] = catalog[key];
  const q = text.trim().replace(/[?？。]+$/, "");
  const match = prompts(key, c).find(([label]) => label.slice(0, -1) === q);
  if (match) return match[1];
  const subject = q.startsWith(name) ? q.slice(name.length) : q;
  if (
    /^(它|这个|这个零件|该零件)?(是|用|采用|用的|用的是)?什么(材料|材质)(做的|制成的)?$/.test(
      subject,
    )
  )
    return (
      "这个模型中的" +
      name +
      "选用" +
      material +
      "。实际用料会随发动机设计变化。"
    );
  if (
    /^(它|这个|这个零件)?(有什么用|有什么作用|是干嘛的|是干什么的|作用是什么)$/.test(
      subject,
    )
  )
    return name + "的作用是" + role;
}
