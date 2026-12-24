import { simulateCylinder } from "./v12.js";
import { validateV12 } from "./v12.js";
import { crownState, rotate, consume } from "../watch/crown.js";
import { releasedTime } from "../watch/motion.js";

export const labels = {
  count: "做功总次数",
  gap: "最大间隔",
  slot: "缺失角度",
  mark: "燃烧标记",
  angle: "前两秒小秒针转角",
  speed: "短时角速度",
  reserve: "调时前后余量",
  endurance: "长时余量",
  open: "证据还不够",
};
export const reasons = {
  count: "做功次数能定位失火缸",
  pin: "活塞销高度能证明燃烧",
  speed: "小秒针转速能说明续航",
  setting: "拨动分针就会补充储备",
  open: "还需要对照其他读数",
  free: "我想自己写理由",
};
const pairs = { V: [3, 8], Vx: [1, 7], M: [1, 2], Mx: [1, 2] };
function ensure(ok) {
  if (!ok) throw Error("盲测条件或证据无效");
}
export function practice(code) {
  return code === "train.V" ? "Vx" : code === "train.M" ? "Mx" : null;
}
export function trial(key, seed) {
  ensure(
    typeof key === "string" &&
      Object.hasOwn(pairs, key) &&
      [0, 1, 2, 3].includes(seed),
  );
  const v = key.startsWith("V"),
    pair = pairs[key].slice(),
    hidden = pair[seed % 2],
    order = seed >= 2 ? pair.slice().reverse() : pair;
  const read = simulate(key, hidden);
  return {
    key,
    seed,
    v,
    pair,
    order,
    hidden,
    window: key === "Mx" ? 75 : 65,
    initial: v ? { count: read.count, gap: read.gap } : { angle: read.angle },
    bases: v
      ? ["count", "pin", "open", "free"]
      : ["speed", "setting", "open", "free"],
    probes: v
      ? ["count", "gap", "slot", "mark"]
      : ["speed", "reserve", "endurance"],
  };
}
function simulate(key, n) {
  ensure(Object.hasOwn(pairs, key) && pairs[key].includes(n));
  if (key.startsWith("V")) {
    const frames = simulateCylinder(n),
      { evidence: e } = validateV12(frames);
    const flag = frames[1].events.find((ev) => ev.n === pairs[key][0]);
    return {
      count: e.count,
      gap: e.gap,
      slot: e.missing,
      mark: Number(!flag.missing),
    };
  }
  // Every observation starts from the same depleted state. A manual adjustment consumes no simulated time.
  const state = crownState();
  consume(state, state.reserve);
  rotate(state, n);
  const t = consume(state, 2),
    angle = 6 * (releasedTime(t) - releasedTime(0)),
    reserve = state.reserve;
  state.setting = true;
  rotate(state, 0.25);
  state.setting = false;
  ensure(state.reserve === reserve && state.minutes === 15);
  consume(state, (key === "Mx" ? 75 : 65) - t);
  return { angle, speed: angle / t, reserve, endurance: state.reserve };
}
export function sample(key, n, p) {
  const readings = simulate(key, n);
  ensure(Object.hasOwn(readings, p));
  return readings[p];
}
export function remainingCandidates(key, observed) {
  ensure(typeof key === "string" && Object.hasOwn(pairs, key));
  return pairs[key].filter((n) =>
    Object.entries(observed).every(([p, value]) => sample(key, n, p) === value),
  );
}
export function grade(r) {
  const t = trial(r.key, r.seed);
  ensure(
    [0, 1, 2].includes(r.first) &&
      typeof r.hint === "boolean" &&
      t.bases.includes(r.basis) &&
      [...t.pair, 0].includes(r.final),
  );
  ensure(
    r.observed &&
      typeof r.observed === "object" &&
      !Array.isArray(r.observed) &&
      Object.keys(r.observed).length > 0,
  );
  for (const [p, value] of Object.entries(r.observed))
    ensure(t.probes.includes(p) && sample(r.key, t.hidden, p) === value);
  ensure(r.proof === "open" || Object.hasOwn(r.observed, r.proof));
  const decisive =
    r.proof !== "open" &&
    remainingCandidates(r.key, { [r.proof]: r.observed[r.proof] }).length === 1;
  const solved = r.final === t.hidden && decisive;
  const status = !r.final
    ? "保留判断"
    : r.final !== t.hidden
      ? "尚未定位"
      : !decisive
        ? "猜中但依据不足"
        : r.hint
          ? "提示后定位"
          : r.first !== 2 || !["open", "free"].includes(r.basis)
            ? "自行修正"
            : "独立定位";
  const weak =
    r.basis === "count"
      ? "只看总次数"
      : r.basis === "pin"
        ? "把运动当成燃烧"
        : r.basis === "setting"
          ? "把拨针当成补能"
          : r.basis === "speed"
            ? "只看转速"
            : r.basis === "free"
              ? "待复核"
              : !solved || r.first !== 2
                ? "依据不足"
                : r.basis === "open"
                  ? null
                  : "待复核";
  return { solved, status, weak };
}
