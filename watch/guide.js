import { validSteps } from "./directives.js";
import { describe, parts } from "./context.js";
// Only these camera and assembly commands can be offered by the guide.
export const topics = {
  power: [
    "动力路径",
    "发条盒储存能量，依次带动二轮、三轮、四轮和擒纵轮。擒纵机构控制释放节奏，指针从传动分支取时。",
    /动力|能量|发条|传动|怎么走/,
  ],
  balance: [
    "摆轮与游丝",
    "摆轮与游丝每秒振荡 2.5 次。擒纵叉配合摆轮，每秒释放五次。本模型用半齿步进示意。",
    /摆轮|游丝|频率|振动|擒纵|节奏/,
  ],
  gear: [
    "轮系微距",
    "相邻齿轮反向转动。二轮每小时一圈，四轮每分钟一圈，擒纵轮平均六秒一圈。",
    /齿轮|轮系|速比|几圈/,
  ],
  front: [
    "正面读时",
    "中央短针指小时，长针指分钟。六点位置是小秒盘，小秒针与四轮同步，每分钟转一圈。",
    /读时|时针|分针|秒针|小秒|表盘/,
  ],
  clasp: [
    "背面表扣",
    "折叠扣位于表带背面。拆解时先打开扣翼，舒展链节，再收回生耳。",
    /表扣|扣翼/,
  ],
  link: [
    "链节微距",
    "三排链节沿连接销转动。先收回生耳、移开表带，才能腾出表头两侧的拆装空间。",
    /生耳|表带|链节|钢带/,
  ],
  back: [
    "透视底盖",
    "透视底盖保护机芯，透过底盖可以观察主夹板、摆轮支承和上链轮系。",
    /透视底盖|底盖|主夹板/,
  ],
  side: [
    "表冠与壳肩",
    "三点位置的表冠与柄轴相连。按入正转上链，反转空转。拉出一档调时，表冠转一圈对应调时一小时，分针转360°，时针转30°。本教学机芯不设停秒。",
    /表冠|柄轴|上链/,
  ],
  cut: [
    "机芯剖视",
    "移开表镜和针盘后，可以看到夹板、宝石支承与固定螺钉。先旋出螺钉，再移开夹板。",
    /夹板|螺|剖视|宝石/,
  ],
  explode: [
    "分层拆解",
    "先释放钢带，再退出表冠，分离前后盖和针盘，最后拆开夹板与轮系。",
    /拆|分层|爆炸/,
  ],
  home: [
    "装回整表",
    "按拆解的逆序回装。归位后恢复之前的走时或暂停状态。",
    /回装|装回|复位|还原/,
  ],
};
export function localAnswer(text, scene, history = []) {
  const context = scene && describe(scene);
  const power=context?.energy;
  if(power && scene.t>0 && scene.energy.reserve>0 && /还有动力.*停表/.test(text)){
    const lead="拆装时，M01 会自动停表。";
    const body=(context.stage==="合拢表扣"?"合拢表扣是回装的最后一步。":"当前步骤为「"+context.stage+"」。")+"此时指针停住，动力储备也保持不变。";
    const after="回装完成后，腕表会恢复原来的走时状态。";
    return {answer:lead+body+after,action:"none",lead,body,after};
  }
  if(power && /动力储备|还剩|能走多久|还能走|剩余|多少动力|动力.*多少|续航|发条.*(紧|松|展开|储能)|上满|为什么.*停|停了|停表|不走|不动|没动|没电|耗尽|重启|重新启动|重新走|恢复走时|怎么上链|怎么启动|为什么.*(上链|上弦)|上链.*(多少动力|增加|没反应)/.test(text)){
    const fact="动力储备 "+power.动力储备+"，模拟剩余 "+power.模拟剩余+"（分:秒）。";
    let detail="上链时金色发条向轴心收紧，释放时逐渐展开。按入表冠正转一圈增加 60 秒，满链 10 分钟，仅为教学参数。";
    if(scene.t>0)detail="正在拆装，走时与动力消耗已冻结。先装回整表。"+(scene.energy.reserve===0?"随后按入表冠正向上链。":"");
    else if(!scene.energy.reserve)detail="动力耗尽，轮系和摆轮停止。按入表冠，向右拖动滚花条或点「转一圈」重新上链。"+(power.手动暂停?"再点「继续」取消手动暂停。":"小秒针会重新走动。");
    else if(power.手动暂停)detail="你已手动暂停。上链仍能储能，但不会解除暂停。点「继续」或「继续走时」恢复运动。";
    else if(scene.crown?.setting&&/上链|储能|不动/.test(text))detail="当前为调时档，只能拨动时分针。按入表冠再正转一圈，储备增加 60 秒。";
    return {answer:fact+detail,action:"none"};
  }
  if(context?.crown && /现在|刚才|多少|当前|调时|调表|拨针|表冠|上链|离合|换档|时针|分针|小秒|不停秒|传动|为什么|怎么操作/.test(text)){
    const c=context.crown;
    let detail=c.原理;
    if(/秒针|停秒|摆轮/.test(text))detail="本机芯没有停秒杆。拨针只改变时分针的位置，小秒针仍由四轮带动，走时暂停时它也暂停。";
    else if(/上链.*(圈|多少)/.test(text))detail="正向有效上链共 "+c.正向上链圈数+" 圈。反向空转不储能，走时会消耗动力。";
    else if(/多少|几分|几度|刚才|转角|比值|一圈/.test(text))detail="本轮手调 "+c.手动调整分钟+" 分钟，分针 "+c.分针手动角度+"°，时针 "+c.时针手动角度+"°。分针转一圈，时针转 30°，转角比是 12∶1。";
    else if(/离合|换档|传动|上链/.test(text))detail=c.传动路径+"。拉出表冠，拨叉推动离合轮切换到拨针轮。按回则接入上链轮系，正转使发条收紧。";
    return {answer:context.summary+"。"+detail,action:"none"};
  }
  const selected = parts[scene?.part];
  if (context && /现在|下一步|当前|这一步|接下来|为什么停/.test(text)) {
    const state = context.state.filter((item) => item.includes("进度"));
    const last = context.state.filter((item) => item.endsWith("完成")).at(-1);
    return {
      action: scene.reverse || scene.t === 1 ? "home" : "explode",
      answer: [
        context.summary,
        selected
          ? [context.selected, context.selectedState]
              .filter(Boolean)
              .join(" · ")
          : "",
        state.filter((x) => x !== context.selectedState).join("，") ||
          (!state.length && context.selectedState !== last ? last : ""),
        scene.t > 0 ? "拆装时走时机构冻结，归位后恢复原来的走时设置。" : "",
        context.next,
      ]
        .filter(Boolean)
        .join(" "),
    };
  }
  if (
    selected &&
    /多久|多长时间|转一圈|多快/.test(text) &&
    /它|这个/.test(text)
  ) {
    const period = {
      fourth: "一分钟，也就是60秒。",
      small: "一分钟，也就是60秒。",
      centre: "一小时。",
      escape: "平均六秒。",
      minute: "一小时。",
      hour: "十二小时。",
    }[scene.part];
    if (period)
      return {
        action: selected[1],
        answer:
          selected[0] +
          "正常走时转一圈需要" +
          period +
          (scene.t > 0 ? "当前拆装中，轮系已停转。" : ""),
      };
  }
  if (
    selected &&
    /它|这个|这是什么|选中|干什么|有什么用/.test(text) &&
    !Object.values(topics).some((t) => t[2].test(text))
  ) {
    return {
      action: selected[1],
      answer: selected[0] + " · " + selected[3] + " " + context.summary,
    };
  }
  if (/游丝有什么作用/.test(text))
    return {action:"balance", answer:parts.spring[3]};
  if (/摆轮为什么会振动/.test(text))
    return {action:"balance", answer:"游丝提供回复力，摆轮靠惯性越过平衡位置。擒纵机构定期补充能量，让它持续往复振荡。"};
  if(scene?.part) {
    const followup=suggestions(scene.part).find(item=>item.question===text);
    if(followup) return {action:parts[scene.part][1],answer:followup.answer};
  }
  const action = /装回|复位|回装|还原/.test(text)
    ? "home"
    : Object.keys(topics).find((key) => topics[key][2].test(text));
  if (!action && history.length && /它|那|继续|为什么|还有/.test(text)) {
    const last = history.at(-1);
    const previous = parts[last.scene.part]?.[1] || last.action;
    if (Object.hasOwn(topics, previous))
      return {
        action: previous,
        answer: topics[previous][1] + " " + context.summary,
      };
  }
  return action
    ? { action, answer: topics[action][1] }
    : {
        action: "none",
        answer:
          "我可以介绍这只 M01 的结构和拆装。试试问「为什么秒针在六点？」或「先拆哪个部件？」",
      };
}
export function validGuide(value) {
  const { answer, action, steps = [] } = value ?? {};
  if (
    !validSteps(steps) ||
    typeof answer !== "string" ||
    !answer.trim() ||
    answer.length > 240 ||
    typeof action !== "string" ||
    !(action === "none" || Object.hasOwn(topics, action))
  )
    return null;
  return { answer: answer.trim(), action, steps };
}

// Each pair names a visible mechanical relationship. Scripts stay local even
// when the explanation is supplied by the online tutor.
const related = {
  mainspring: ["barrel","发条如何把储存的能量交给发条盒？"],
  motionWorks: ["hour","时针和分针的转角有什么关系？"],
  clutch: ["yoke","哪个零件推动离合轮换档？"],
  yoke: ["clutch","拨叉摆动会带动什么？"],
  body: ["crown", "表冠从哪一侧穿过中壳？"],
  crown: ["body", "退出柄轴时，中壳会跟着动吗？"],
  bezel: ["glass", "表圈和表镜怎样分离？"],
  glass: ["hands", "移开表镜后为什么还要拔出指针？"],
  back: ["base", "透过底盖能看到什么支承结构？"],
  link: ["pin", "钢带和表耳是怎样连接的？"],
  pin: ["link", "生耳为什么要先于表带回缩？"],
  clasp: ["link", "打开表扣后，链节怎样舒展？"],
  base: ["bridges", "主夹板和上方夹板怎样支承轮轴？"],
  bridges: ["screw", "为什么不能先移开夹板？"],
  screw: ["bridges", "松开固定件后能移开什么？"],
  jewel: ["bridges", "移开夹板时宝石座跟谁走？"],
  barrel: ["centre", "发条盒先带动哪一级齿轮？"],
  centre: ["minute", "哪根指针和二轮同步？"],
  third: ["fourth", "三轮把动力传给谁？"],
  fourth: ["small", "四轮和小秒针为什么同步？"],
  escape: ["fork", "谁控制擒纵轮的释放时机？"],
  fork: ["bal", "擒纵叉跟随谁的节奏？"],
  bal: ["spring", "摆轮靠什么回到平衡位置？"],
  spring: ["bal", "游丝如何调节摆轮的往返？"],
  hands: ["hour", "中央两根针为何走得不一样快？"],
  hour: ["minute", "时针和分针各多久转一圈？"],
  minute: ["centre", "分针与哪一级轮同步？"],
  small: ["fourth", "小秒针为什么在六点位置？"],
  sub: ["small", "怎样用小秒盘读秒？"],
  dial: ["hands", "为什么拆刻度环之前要先拔针？"],
};
function focusPart(id) {
  const mode = parts[id][1];
  if (mode === "cut") return "seek:64";
  if (mode === "explode") return "seek:52";
  if (id === "pin") return "seek:16";
  return "view:" + mode;
}
export function suggestions(id) {
  if (!Object.hasOwn(related, id)) return [];
  const [name, , , fact] = parts[id];
  const [peer, question] = related[id];
  const here = [focusPart(id), "mark:" + id];
  const there = [focusPart(peer), "mark:" + peer];
  return [
    { question: name + "有什么作用？", answer: fact, steps: here },
    {
      question,
      answer: ["fourth", "small"].includes(id)
        ? "四轮的轴位于六点位置，小秒针装在这根轴上。四轮转一圈需要一分钟，小秒针也随它转一圈。"
        : fact + parts[peer][3],
      steps: id === "bridges" ? [...there, ...here] : [...here, ...there],
    },
  ];
}
