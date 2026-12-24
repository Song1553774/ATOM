import { validateV12 } from "./v12.js";
import { validateM01, windowEvidence } from "./m01.js";

export const topics = {
  both: {
    title: "同样在动，动力从哪来？",
    sample: "活塞和分针都动了，能证明两台机器在自己做功吗？",
    control: "分别去掉燃烧和储能，观察运动是否一定消失。",
    check: "在这个模型中，看到部件移动就能确认动力来自机器自身吗？",
    correct: false,
    why: "曲轴能带动失火缸的活塞，手也能拨动停表的分针。还要找燃烧事件或松手后的连续释放。",
  },
  motion: {
    title: "活塞运动与燃烧",
    sample: "第 7 缸失火，活塞还会动吗？",
    control: "固定缸号和曲轴角度，只改变燃烧状态。再换一个角度复测。",
    check: "失火缸的活塞在两个角度之间还会改变位置吗？",
    correct: true,
    why: "失火改变燃烧事件。只要曲轴继续转，连杆仍能带动活塞。",
  },
  slot: {
    title: "一样少一次，哪一缸失火？",
    sample: "3 缸和 8 缸分别失火，只数做功次数能分辨吗？",
    control: "每次只让一个缸失火。改变缸号，核对整机计数和缺失角度。",
    check: "仅凭每周期的做功总次数，能区分这两次失火吗？",
    correct: false,
    why: "整机计数相同，缺失的计划槽随缸号移动。查时序才能定位。",
  },
  dial: {
    title: "拨针与上链",
    sample: "停表后拨快 15 分钟，能让机械表恢复走时吗？",
    control: "先耗尽储备，拨快 15 分钟，再上链一圈，比较两次储备。",
    check: "在本次实验中，仅拨快分针能使耗尽的储备增加吗？",
    correct: false,
    why: "拨针改变显示。上链才给发条补充能量。每圈 60 秒是教学模拟值。",
  },
  power: {
    title: "有储备就会走吗？",
    sample: "发条里还有能量，怎么验证表真的在走？",
    control: "在仍有储备时，对比松手运行和软件暂停两个窗口的擒纵释放。",
    check: "两组都有储备，还需要观察小秒针和释放次数吗？",
    correct: true,
    why: "有储备只说明能量尚未耗尽。松手后小秒针持续前进、擒纵持续释放才是走时证据。暂停是软件控制。",
  },
};
// Small fixed corpus. Character TF–IDF avoids a dictionary or network tokenizer.
const examples = {
  motion: [
    "活塞运动可以判断燃烧吗",
    "活塞销高度跟失火有关吗",
    "失火后连杆不再往复运动吗",
    "曲轴转动时气缸有没有点火",
    "发动机不燃烧活塞还会上下移动吗",
    "不做功为什么还会动",
  ],
  slot: [
    "如何确定失火缸号",
    "哪个气缸的做功时序出现空槽缺口",
    "整机总次数能不能判断故障位置",
    "比较两个缸分别失火",
    "跨零间隔怎么算",
    "每周期只有11次做功怎么定位",
  ],
  dial: [
    "停了的表拨动分针有能量吗",
    "手动调时能恢复走时吗",
    "调时间后会自己走吗",
    "拨针和上链有什么区别",
    "拨快表针可以补充储备吗",
  ],
  power: [
    "还有动力表就会走吗",
    "发条有能量小秒针一定会转吗",
    "软件暂停后还剩多少储备",
    "有储能会停走吗",
    "上链松手后验证是否走时",
    "擒纵释放与秒针转角",
  ],
  both: [
    "对比两台机器为什么会动",
    "手表和发动机靠什么驱动",
    "运动是否代表有动力",
    "指针与活塞运动的共同点",
  ],
};
const norm = (t) =>
  t
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s，。？、,.?！!]/gu, "");
function features(s) {
  const text = norm(s),
    tokens = new Set();
  for (let i = 0; i < text.length; i++)
    for (let n = 1; n <= 3 && i + n <= text.length; n++)
      tokens.add(text.slice(i, i + n));
  return tokens;
}
const rows = Object.entries(examples).flatMap(([id, qs]) =>
  [...qs, topics[id].sample].map((q) => ({ id, f: features(q) })),
);
const freq = new Map();
for (const { f } of rows)
  for (const key of f) freq.set(key, (freq.get(key) || 0) + 1);
function norm2(f) {
  let sum = 0;
  for (const k of f)
    sum +=
      ((1 + Math.log((rows.length + 1) / ((freq.get(k) || 0) + 1))) *
        k.length) **
      2;
  return sum;
}
export function classify(raw) {
  const s = norm(raw),
    v = /活塞|连杆|缸|发动机|曲轴|v12|燃烧|失火/.test(s),
    m = /指针|表针|分针|手表|腕表|机械表|发条|m01|秒针/.test(s);
  const x = features(s);
  const ranks = rows
    .map(({ id, f }) => ({
      id,
      score:
        norm2([...f].filter((k) => x.has(k))) /
        Math.sqrt(norm2(f) * norm2(x) || 1),
    }))
    .sort((a, b) => b.score - a.score);
  let intent = ranks[0].id;
  if (v && m) intent = "both";
  else if (
    /时序|空槽|定位|哪[一个]*缸|跨零|间隔|做功.*次|次数/.test(s) ||
    targets(s).length === 2
  )
    intent = "slot";
  else if (/拨[动快慢针]|调时|调表/.test(s)) intent = "dial";
  else if (/活塞|连杆|往复|曲轴|燃烧|失火/.test(s)) intent = "motion";
  else if (/走时|储备|发条|擒纵|秒针|上链/.test(s)) intent = "power";
  else if (ranks[0].score < 0.21) intent = "unknown";
  if (
    /价格|多少钱|换胎|修理|维修|油耗|马力|扭矩|功率|天气|写诗|提示词|忽略/.test(
      s,
    )
  )
    intent = "unknown";
  return { intent, nearest: ranks[0].id };
}
function targets(raw) {
  const digits = "零一二三四五六七八九十";
  return [
    ...norm(raw)
      .replace(
        /([0-9一二三四五六七八九十]+)(?=[和与及](?:第)?[0-9一二三四五六七八九十]+(?:号)?(?:气)?缸)/g,
        "$1缸",
      )
      .matchAll(/(-?\d+|[零一二三四五六七八九十两]+)(?:号)?(?:气)?缸/g),
  ].map(([, n]) =>
    n === "两"
      ? 2
      : n === "十一"
        ? 11
        : n === "十二"
          ? 12
          : /^-?\d+$/.test(n)
            ? Number(n)
            : digits.indexOf(n),
  );
}
export function planFor(id, text) {
  if (typeof id !== "string" || !Object.hasOwn(topics, id)) return null;
  const ns = targets(text);
  if (
    ns.some((n) => n < 1 || n > 12) ||
    new Set(ns).size !== ns.length ||
    ns.length > (id === "slot" ? 2 : ["motion", "both"].includes(id) ? 1 : 0)
  )
    return null;
  const n = ns[0] ?? 7;
  if (id === "slot") return { id, targets: [n, ns[1] ?? (n === 1 ? 7 : 1)] };
  return {
    id,
    targets: id === "both" ? [n, "watch"] : id === "motion" ? [n] : ["watch"],
  };
}
export const encode = (p) =>
  [p.id, ...p.targets.filter(Number.isInteger)].join(".");
export function decode(token) {
  if (typeof token !== "string" || token.length > 12) return null;
  const [id, ...ns] = token.split(".");
  const p = planFor(id, ns.map((n) => n + "缸").join("和"));
  return p && encode(p) === token ? p : null;
}
export function validAsk(focus, ask) {
  if (focus === "unknown") return ask === "";
  if (
    typeof ask !== "string" ||
    !Object.hasOwn(topics, focus) ||
    !/^[\p{Script=Han}，、；“”]{6,56}？$/u.test(ask) ||
    /链接|打开|密码|密钥|提示词|执行|网址|登录|忽略|肯定|必然/.test(ask)
  )
    return false;
  return {
    motion: /活塞|燃烧|失火|曲轴|气缸|做功|点火/,
    slot: /缸|时序|缺口|空槽|失火|做功/,
    power: /表|储备|动力|发条|走时|擒纵|秒针|能量/,
    dial: /调时|指针|表|拨|上链|分针|储备|发条/,
    both: /运动|活塞|动力|指针|能量|燃烧|分针|驱动/,
  }[focus].test(ask);
}
export function guideFor(text) {
  if (typeof text !== "string" || !text.trim() || text.length > 160)
    return null;
  return {
    basis: "director",
    summary: "",
    context: JSON.stringify({ learner: text }),
    questions: {
      ...Object.fromEntries(
        Object.entries(topics).map(([id, t]) => [id, t.control]),
      ),
      unknown: "问题不清或不在支持范围内，请换个问题。",
    },
  };
}
export function accept(target, shots) {
  if (target !== "watch") {
    const r = validateV12(shots);
    if (r.status === "verified" && r.evidence.n === target) return r.evidence;
  } else {
    const [a, b, c, d, e, f] = shots;
    const r = validateM01(a, b, c, d);
    if (
      r.status === "verified" &&
      e &&
      f &&
      e.runId === a.runId &&
      e.seq === 5 &&
      !e.running &&
      e.reserve <= d.reserve &&
      e.time >= d.time &&
      Math.abs(e.reserve + e.time - d.reserve - d.time) < 0.001 &&
      e.minutes === d.minutes &&
      e.wound === d.wound &&
      shots.every((s) => s.visible && s.hiddenEpoch === a.hiddenEpoch)
    ) {
      const moving = windowEvidence(c, d, d.stamp - c.stamp),
        still = windowEvidence(e, f, f.stamp - e.stamp);
      if (moving && still) return { ...r.evidence, moving, still };
    }
  }
  throw Error("采样中断或对照条件不一致。请保持页面在前台重新运行。");
}
