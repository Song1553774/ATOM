import { parts } from "./context.js";
const views = [
  "auto",
  "front",
  "side",
  "link",
  "clasp",
  "balance",
  "gear",
  "power",
  "back",
];
export function validSteps(steps) {
  return (
    Array.isArray(steps) &&
    steps.length <= 6 &&
    steps.every((s) => {
      if (typeof s !== "string") return false;
      if (["clear", "film", "pause", "resume"].includes(s)) return true;
      if (/^seek:(100|[1-9]?\d)$/.test(s)) return true;
      const [op, id, ...extra] = s.split(":");
      return (
        !extra.length &&
        ((op === "mark" && Object.hasOwn(parts, id)) ||
          (op === "view" && views.includes(id)))
      );
    })
  );
}
export const commandsPrompt = [
  "明确要求操作时加 steps 字符串数组，按顺序最多6步。纯提问、假设、否定或无关用 steps=[]。不要因讲解中提及某部件而擅自高亮。",
  "seek:整数 表示总拆开百分比0至100，装回整表0、机芯剖视64、分层全拆100。film 完整拆装往返并同步讲解。pause 暂停，resume 继续。clear 清除高亮。",
  "view:镜头键 切换镜头，各特写先回装整表，自动视角auto保持进度。镜头键为 " +
    views.join(","),
  "mark:零件键 持续高亮，零件键如下 " +
    Object.entries(parts)
      .map(([k, v]) => k + "=" + v[0])
      .join("，"),
  '例如“拆到70%高亮夹板并讲解”返回 {"action":"none","answer":"夹板支承轮轴，先松开固定螺钉再移开夹板。","steps":["seek:70","mark:bridges"]}。解释机械原因，不要复述指令。',
].join("\n");

const names = {
  motionWorks: "拨针轮系|跨轮|时轮",
  clutch: "离合轮",
  yoke: "拨叉",
  body: "表壳|中壳",
  crown: "表冠|柄轴",
  bezel: "表圈",
  glass: "表镜",
  back: "底盖|背盖",
  link: "链节|钢带|表带",
  pin: "生耳",
  clasp: "表扣",
  base: "主夹板",
  screw: "螺钉|螺丝",
  jewel: "宝石",
  bridges: "夹板",
  mainspring: "动力发条|发条带",
  barrel: "发条",
  centre: "二轮|中心轮",
  third: "三轮",
  fourth: "四轮",
  escape: "擒纵轮",
  fork: "擒纵叉",
  spring: "游丝",
  bal: "摆轮",
  hands: "指针轴",
  hour: "时针",
  minute: "分针",
  small: "小秒针|秒针",
  sub: "小秒盘",
  dial: "刻度|时标|表盘",
};
const shots = {
  power: "动力|传动路径",
  balance: "摆轮|游丝",
  gear: "轮系|齿轮",
  clasp: "表扣",
  back: "背面|背透|底盖",
  side: "侧面|表冠|壳肩",
  link: "链节|钢带",
  front: "读时|正面|表盘",
  auto: "自动",
};
function match(map, text) {
  return Object.keys(map).find((k) => new RegExp(map[k]).test(text));
}
export function isCommand(text) {
  if (
    /不要|不用|不必|不想|别(?:动|再|去|把|给|高亮|切|拆|装)|不需要|不能|请勿|禁止|假如|如果|假设|如何|怎么|为什么|什么是|会怎样|会发生|是否|能否|[?？]|吗$/.test(
      text,
    )
  )
    return false;
  for (const m of text.matchAll(/(-?\d+(?:\.\d+)?)\s*[%％]/g))
    if (!Number.isInteger(+m[1]) || +m[1] < 0 || +m[1] > 100) return false;
  return /高亮|标出|点亮|突出显示|切换|切到|转到|换到|拉近|放大|聚焦|定位到|拆成|边拆边讲|边装边讲|拆一下|帮我拆|我想看|看看|看一下|给我看|展示|带我看|拆开|拆解|拆到|分解|分层|剖视|回装|装回|装到|复位|还原|暂停|继续播放|继续演示|^继续$|播放|演示|进度.{0,4}\d/.test(
    text,
  );
}
export function localSteps(text, part) {
  if (!isCommand(text)) return [];
  const out = [];
  for (const chunk of text.split(
    /[,，。；;]|然后|接着|之后|再(?=切|看|高亮|拆|装|回)/,
  )) {
    if (!chunk) continue;
    const mark = /高亮|标出|点亮|突出显示/.test(chunk);
    const pct = chunk.match(/(-?\d+(?:\.\d+)?)\s*[%％]/);
    if (pct && (!Number.isInteger(+pct[1]) || +pct[1] < 0 || +pct[1] > 100))
      return [];
    if (/拆到一半|拆开一半/.test(chunk)) out.push("seek:50");
    else if (pct) out.push("seek:" + Number(pct[1]));
    else if (/完整演示|拆装演示|演示.*拆装|边拆边装/.test(chunk))
      out.push("film");
    else if (/暂停/.test(chunk)) out.push("pause");
    else if (/继续/.test(chunk)) out.push("resume");
    else if (/边装边讲|回装|装回|复位|还原/.test(chunk)) out.push("seek:0");
    else if (/剖视/.test(chunk)) out.push("seek:64");
    else if (/边拆边讲|拆一下|帮我拆|拆开|拆解|分层|分解/.test(chunk))
      out.push("seek:100");
    const view = match(shots, chunk.split(/高亮|标出|点亮/)[0]);
    if (
      view &&
      /镜头|切换|切到|转到|换到|拉近|放大|聚焦|定位到|看|展示|演示|微距/.test(
        chunk,
      )
    )
      out.push("view:" + view);
    if (mark) {
      if (/取消|清除|关闭|去掉/.test(chunk)) out.push("clear");
      else {
        const id =
          match(names, chunk.split(/高亮|标出|点亮|突出显示/).at(-1)) ||
          match(names, chunk) ||
          (/它|这个|该零件/.test(chunk) ? part : null);
        if (!id) return [];
        out.push("mark:" + id);
      }
    }
  }
  return validSteps(out) ? out : [];
}
