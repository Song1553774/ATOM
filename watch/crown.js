import { releasedTime } from "./motion.js";

// M01 teaching gearing. One turn of the 12-tooth clutch advances
// the 12-tooth cannon pinion by one turn through two intermediates.
export const initialSeconds = 36632;
// Demonstration seconds, not a measured calibre specification.
export const capacity = 600;
export const secondsPerTurn = 60;
export const initialReserve = capacity * 0.6;
export const percent = (seconds) =>
  seconds === 0
    ? 0
    : seconds === capacity
      ? 100
      : Math.max(
          0.1,
          Math.min(99.9, Math.round((seconds * 1000) / capacity) / 10),
        );
export function remaining(seconds) {
  const s = Math.ceil(seconds);
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
// Only the interval for which power actually exists may advance the train.
export function consume(state, seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  const spent = Math.min(seconds, state.reserve);
  state.reserve -= spent;
  return spent;
}
export const modulo = (x, n) => ((x % n) + n) % n;
export const clockSeconds = (t) => initialSeconds + releasedTime(t);
export function displayTime(seconds) {
  const v = modulo(Math.floor(seconds), 43200);
  return [Math.floor(v / 3600) || 12, Math.floor(v / 60) % 60, v % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
export function crownState() {
  return {
    setting: false,
    turns: 0,
    wound: 0,
    minutes: 0,
    reserve: initialReserve,
  };
}
export function rotate(state, turns) {
  if (!Number.isFinite(turns)) return;
  if (state.setting) state.minutes += turns * 60;
  else if (turns > 0) {
    turns = Math.min(turns, (capacity - state.reserve) / secondsPerTurn);
    state.reserve = Math.min(capacity, state.reserve + turns * secondsPerTurn);
    state.wound += turns;
  }
  state.turns += turns;
}
export function targetDelta(seconds, minutes) {
  return modulo(minutes - Math.floor(seconds / 60) + 360, 720) - 360;
}
const cn = "零一二三四五六七八九";
function number(s) {
  if (/^\d+$/.test(s)) return Number(s);
  if (s.length === 1 && s !== "十") return cn.indexOf(s);
  const m = s.match(/^([一二三四五六七八九]?)十([一二三四五六七八九]?)$/);
  return m ? (m[1] ? cn.indexOf(m[1]) : 1) * 10 + cn.indexOf(m[2]) : NaN;
}
// Only explicit, bounded local actions can move the crown. Never execute
// a target proposed by generated prose.
export function crownCommand(raw) {
  const s = raw
    .replace(/[\s。！!]/g, "")
    .replace(/两/g, "二")
    .replace(/^请/, "")
    .replace(/^(帮我|给我|让我|我想)/, "");
  if (
    /^(开始|进入|打开|做一次)?(表冠实验|调时实验|表冠实验室|表冠挑战)$/.test(s)
  )
    return { op: "quiz" };
  if (/^(拉出|拔出|向外拉)(一档)?表冠(一档)?$|^切(换)?到调时档$/.test(s))
    return { op: "pull" };
  if (/^(推回|按回|按下|推入)表冠$|^切(换)?到上链档$/.test(s))
    return { op: "push" };
  if (
    /^(?:把|将|演示|模拟|加速)?(?:动力|动力储备|发条|能量)(?:耗尽|用完|放空)(?:停表)?$|^(?:演示|模拟)停表$|^(?:加速耗尽|耗尽动力|耗尽动力储备)$/.test(
      s,
    )
  )
    return { op: "drain" };
  if (
    /^(?:打开|开始|观察|看看|展示|看|演示)(?:发条|发条盒|发条收紧|动力储备|动力实验|发条特写)$/.test(
      s,
    )
  )
    return { op: "barrel" };
  if (
    /^(?:把发条|给机械表|给手表)?(?:上满链|上满弦|上满|满链|补满动力)$/.test(s)
  )
    return { op: "full" };
  if (
    /^(?:重新上链|上链启动|重新上链启动|重新上弦|重新上链让它走起来)$/.test(s)
  )
    return { op: "wind" };
  if (
    /^(看看|看|观察|展示|打开|演示|切到)(表冠传动|透视传动|拨针机构|离合轮|调时路径|调时过程)$/.test(
      s,
    )
  )
    return { op: "path" };
  if (/^(给机械表|给手表|演示|模拟)?上(链|弦)(一圈)?$/.test(s))
    return { op: "wind" };
  if (/^(演示|让)?分针(旋)?转一圈$/.test(s)) return { op: "turn", minutes: 60 };
  const rel = s.match(
    /^(?:把时间)?(?:向|往)?(前|后|快|慢)(?:调|拨)(\d{1,3})分钟$/,
  );
  if (rel && +rel[2] > 0 && +rel[2] <= 720)
    return {
      op: "turn",
      minutes: (/[后慢]/.test(rel[1]) ? -1 : 1) * Number(rel[2]),
    };
  const match = s.match(
    /^(?:把|将)?(?:手表|机械表|腕表|时间|表盘)?(?:时间)?(?:调到|调至|调成|设为|设置为|拨到)(上午|下午|晚上|早上|中午|凌晨)?([\d零一二三四五六七八九十]{1,2})(?:点|时|[:：](?=\d))([\d零一二三四五六七八九十]{1,3}|半|整)?分?$/,
  );
  if (!match) return;
  const h = number(match[2]),
    m =
      match[3] === "半"
        ? 30
        : !match[3] || match[3] === "整"
          ? 0
          : number(match[3]);
  if (
    h >= 0 &&
    h < 24 &&
    (!match[1] || (h >= 1 && h <= 12)) &&
    m >= 0 &&
    m < 60
  )
    return { op: "set", minutes: (h % 12) * 60 + m };
}
export const route = (setting) =>
  setting
    ? "柄轴 → 离合轮 → 拨针轮 → 跨轮 → 分轮与时轮"
    : "柄轴 → 离合轮 → 上链轮系 → 大钢轮 → 发条";
export function validCrown(c) {
  return (
    c &&
    typeof c.setting === "boolean" &&
    typeof c.xray === "boolean" &&
    [c.seconds, c.minutes, c.total, c.turns, c.wound].every(
      (v) => Number.isFinite(v) && Math.abs(v) < 1e9,
    ) &&
    c.wound >= 0 &&
    c.seconds >= 0 &&
    c.seconds < 43200
  );
}
export function describeCrown(c) {
  return {
    档位: c.setting ? "调时" : "上链",
    表盘: displayTime(c.seconds),
    透视: c.xray,
    表冠累计净圈数: c.turns,
    正向上链圈数: c.wound,
    手动调整分钟: c.minutes,
    累计调整分钟: c.total,
    分针手动角度: +(c.minutes * 6).toFixed(2),
    时针手动角度: c.minutes / 2,
    传动路径: route(c.setting),
    原理: "按入正向上链收紧发条，反向空转。拉出一档只调时，表冠一圈对应60分钟，分针与时针角度比12:1。调时不补充动力，不改变走时轮系速度。",
  };
}
