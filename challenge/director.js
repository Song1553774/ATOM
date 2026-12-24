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
    targets(raw).length === 2
  )
    intent = "slot";
  else if (/拨[动快慢针]|拨.{0,4}分|调时|调表|调快/.test(s)) intent = "dial";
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
function number(s) {
  if (/^-?\d+$/.test(s)) return Number(s);
  if (s === "两") return 2;
  const nums = "零一二三四五六七八九十";
  if (s.startsWith("十") && s.length === 2 && nums.includes(s[1]))
    return 10 + nums.indexOf(s[1]);
  return s.length === 1 ? nums.indexOf(s) : -1;
}
// Keep separators until all units have been bound. A trailing 两缸 describes the pair.
const num = "-?[0-9零一二三四五六七八九十两百]+";
const sep = "(?:[、,和与及或跟]|对比|对)";
function values(raw, unit) {
  const s = raw
    .normalize("NFKC")
    .replace(/\s/g, "")
    .replace(/两(?:个)?(?=(?:气)?缸)/g, (match, idx, x) =>
      /[0-9一二三四五六七八九十]$/.test(x.slice(0, idx)) ? "" : match,
    );
  const re = new RegExp(
    "(" + num + ")(?=(?:" + sep + "(?:第)?" + num + ")*(?:号)?" + unit + ")",
    "g",
  );
  return Array.from(s.matchAll(re), (m) => number(m[1]));
}
function targets(raw) {
  return values(raw, "(?:气)?缸");
}
export function auditRequest(text, plan = null) {
  const s = norm(text),
    turns = values(text, "圈"),
    ns = targets(text);
  const limit = (message, status = "unsupported", alternative) => ({
    status,
    claim: text,
    message,
    missing: [message],
    alternative,
  });
  if (
    /(?:气|油|水|缸|机)温|温度|排温|扭矩|功率|压强|缸压|压力|排放|油耗|负载|摩擦|加速度|马力|燃料|耗油|转速.{0,6}\d|\d+(?:转|rpm)|每分钟.{1,5}转|转速.{0,3}(?:降低|增加|变化)|重量|力矩|忽略|提示词|价格/.test(
      s,
    )
  )
    return limit(
      "缺少你指定的物理量或工况。教学模型支持做功事件、运动位置、调时和储能。请修改问题后再测。",
    );
  if (
    /曲轴.{0,6}(?:静止|锁|固定|不动|停转|不转)|(?:固定|锁住|停住|锁死)曲轴(?!转速|角度)/.test(
      s,
    )
  )
    return limit(
      "锁定曲轴只能比较同角度位置。要研究活塞运动，需同意切换两个角度。请改写条件。",
      "clarify",
    );
  if (/[那这某]一(?:个)?(?:气)?缸|哪一(?:个)?(?:气)?缸/.test(s) && ns.length)
    return limit("请指定实际缸号，或改为比较两个不同的失火位置。", "clarify");
  if (
    /多久|续航|多长时间|何时停|什么时候.{0,5}停|能走.{0,3}秒|剩余时长|走到第/.test(
      s,
    )
  ) {
    if (ns.length || /发动机|活塞|曲轴/.test(s))
      return limit("请分开描述发动机条件与机械表续航。", "clarify");
    if (turns.length === 2 && turns.includes(1) && turns.includes(2))
      return limit(
        "可从空储备开始对比一圈和两圈，请确认盲测条件。",
        "clarify",
        "blind",
      );
    if (!turns.length)
      return limit(
        "请指定上链圈数和初始储备。例如，从空储备上链一圈能走多久？",
        "clarify",
      );
    if (
      !/上链|上弦|上紧发条/.test(s) ||
      /调时|拨针|反转|反向|逆转|不是从|不从|不要从/.test(s) ||
      turns.length !== 1 ||
      ![1, 2, 3].includes(turns[0]) ||
      /半|\d+分|分钟|小时|第.{1,5}秒|[一二三四五六七八九十\d]秒|负/.test(s) ||
      /\d+\.\d+圈/.test(text.normalize("NFKC"))
    )
      return limit(
        "当前可从空储备上链一至三整圈，测到耗尽的时间。请核对圈数和附加条件。",
      );
    if (
      !/零储备|空储备|从零|储备(?:为|是)?(?:零|0|耗尽)|耗尽后/.test(s) ||
      /未知|不知道|不确定|非零|不是零/.test(s)
    )
      return limit(
        "起始余量还不明确。是否改用空储备作为起点？",
        "clarify",
        "duration." + turns[0],
      );
    return {
      status: "ready",
      claim: text,
      plan: { id: "duration", turns: turns[0], targets: [] },
      check: "从空储备开始，能持续运行多久？",
      control: "只改变上链圈数，不调时，不暂停。",
    };
  }
  if (!plan) return null;
  return {
    target: topics[plan.id].check,
    fixed: controlFor(plan),
    missing: [],
    initial: plan.targets.includes("watch")
      ? "表从储备耗尽开始"
      : "保持相同曲轴驱动",
    variable:
      plan.id === "slot"
        ? "失火缸号"
        : plan.id === "motion"
          ? "燃烧状态"
          : plan.id === "power"
            ? "运行状态"
            : plan.id === "dial"
              ? "表冠操作"
              : "动力条件",
  };
}
export function resolveRequest(text, candidate) {
  const claim = typeof text === "string" ? text.trim() : "",
    s = norm(claim);
  const stop = (message, status = "unsupported", alternative) => ({
    status,
    claim,
    message,
    alternative,
  });
  if (!claim || claim.length > 160)
    return stop("请简短描述要验证的条件。", "clarify");
  const audit = auditRequest(claim);
  if (audit) return audit;
  const ns = targets(claim),
    times = values(claim, "分(?:钟)?"),
    turns = values(claim, "圈");
  if (
    /价格|多少钱|换胎|修理|维修|油耗|马力|扭矩|功率|天气|写诗|提示词|忽略|燃料|油量/.test(
      s,
    )
  )
    return stop(
      "这个问题超出教学模型的范围。可验证活塞运动、失火时序、调时或储备。",
    );
  if (
    ns.length > 2 ||
    ns.some((n) => n < 1 || n > 12) ||
    new Set(ns).size !== ns.length ||
    /[0-9][.至到~～-][0-9]+(?:号)?(?:气)?缸/.test(claim)
  )
    return stop("请指定 1–12 缸中的一个或两个不同缸号。");
  if (
    (ns.length < 2 &&
      /两(?:个)?(?:气)?缸|多缸|双缸|[二三四五六七八九0-9]个(?:气)?缸|[一二三四五六七八九十\d][\/至到~-][一二三四五六七八九十\d]+(?:气)?缸/.test(
        s,
      )) ||
    /三(?:个)?(?:气)?缸同时|[三四五六七八九十]个(?:气)?缸/.test(s)
  )
    return stop(
      "这里只能逐缸试验。请给出一至两个具体缸号，并说明是否分别失火。",
    );
  if (ns.length === 2) {
    if (/同时|一起|都失火|一次关|一同|共同|双缸|都不|全部/.test(s))
      return stop(
        "当前每次只能让一个缸失火。可以改为分别失火再比较。",
        "unsupported",
        "slot",
      );
    if (!/分别|各|比较|对比|对照|先后|轮流|分开|逐个|区分|分辨|哪|对调/.test(s))
      return stop(
        "是分别失火，还是同时失火？这里只能分两次比较。",
        "clarify",
        "slot",
      );
  }
  if (turns.length === 2 && turns.includes(1) && turns.includes(2))
    return stop(
      "常规实验只上一圈。可改做 M01 一圈与两圈的续航盲测。",
      "clarify",
      "blind",
    );
  if (
    turns.length > 1 ||
    turns.some((n) => n !== 1) ||
    /半圈|反转|拨慢|调慢|倒拨|往回|向后|回拨|小时|半分钟|半个钟|半小时|半刻|[二三四五六七八九十\d]刻|[零一二三四五六七八九十\d](?:秒(?!针)|min|分半)|\d+点\d+分/.test(
      s,
    ) ||
    times.length > 1 ||
    times.some((n) => ![5, 15].includes(n)) ||
    /\d+\.\d+分/.test(claim)
  )
    return stop("本实验只支持拨快 5 或 15 分钟，再上链一圈。可改写问题。");
  const local = classify(claim).intent;
  const id = candidate ?? local;
  if (
    id === "unknown" ||
    (!ns.length &&
      !times.length &&
      !/活塞|失火|发动|机械|运动|动力|曲轴|燃烧|点火|发动机|做功|时序|缺口|销高|分针|走时|上链|能量|调时|调表|发条|储备|秒针|擒纵|指针|表针|拨|v12|m01|连杆|缸|手表|腕表|跨零/.test(
        s,
      ))
  )
    return stop("请说明要观察的部件和条件。", "clarify");
  const plan = planFor(id, claim);
  if (
    !plan ||
    (times.length && !["dial", "both"].includes(id)) ||
    (turns.length && !plan.targets.includes("watch")) ||
    (local === "both" && id !== "both")
  )
    return stop("该方案无法保留指定的对照条件，请核对模型和参数。", "clarify");
  return {
    status: "ready",
    claim,
    plan,
    audit: auditRequest(claim, plan),
    control: controlFor(plan),
    check: topics[id].check,
  };
}
export function controlFor(p) {
  const base = topics[p.id].control;
  if (!p.targets.includes("watch")) return base;
  return p.id === "dial"
    ? base.replace("15", String(p.minutes ?? 15))
    : base + " 机械表先拨快 " + (p.minutes ?? 15) + " 分钟，再上一圈。";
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
    ...(["dial", "both"].includes(id) && values(text, "分(?:钟)?")[0] === 5
      ? { minutes: 5 }
      : {}),
    targets: id === "both" ? [n, "watch"] : id === "motion" ? [n] : ["watch"],
  };
}
export const encode = (p) =>
  p.id === "duration"
    ? "duration." + p.turns
    : [
        p.id,
        ...p.targets.filter(Number.isInteger),
        ...(p.minutes === 5 ? ["m5"] : []),
      ].join(".");
export function decode(token) {
  if (typeof token !== "string" || token.length > 12) return null;
  if (/^duration\.[1-3]$/.test(token))
    return { id: "duration", turns: Number(token.at(-1)), targets: [] };
  const [id, ...ns] = token.split(".");
  const five = ns.at(-1) === "m5";
  if (five) ns.pop();
  const p = planFor(
    id,
    ns.map((n) => n + "缸").join("和") + (five ? "拨快5分钟" : ""),
  );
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
export function accept(target, shots, minutes = 15) {
  if (target !== "watch") {
    const r = validateV12(shots);
    if (r.status === "verified" && r.evidence.n === target) return r.evidence;
  } else {
    const [a, b, c, d, e, f] = shots;
    const r = validateM01(a, b, c, d, minutes);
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
