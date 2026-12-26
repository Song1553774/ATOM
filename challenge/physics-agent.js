import { defaults, valid, modes } from "./physics-model.js";
import { keys } from "./inquiry-spec.js";
import {
  choices,
  recipe,
  decision,
  validateRecipe,
  probe,
} from "./physics-policy.js";
const normalize = (t) =>
  t
    .normalize("NFKC")
    .replace(/\s/g, "")
    .replace(/[−–]/g, "-")
    .replace(/两次/g, "2次")
    .replace(/一次/g, "1次");
export const actionLabel = {
  scan: "缸压与温度",
  optimize: "压缩比寻优",
  time: "比较走时",
  calibrate: "校准与复测",
  diagnose: "盲测诊断",
};
export function extract(text) {
  if (typeof text !== "string" || !text.trim() || text.length > 240)
    return null;
  const t = normalize(text);
  if (
    /油耗|真实|实车|实物|我的车|这只表|这块表|隐藏|维修|检修|修理|磨损|扭矩|爆震|安全|点火提前|排放|流体|实测|密码|口令|脚本|指令|忽略|泄露|密钥|答案|https?:|\{|\}|<|磁化|温差系数|润滑/.test(
      t,
    )
  )
    return null;
  const v = /V12|发动机|曲轴|压缩比|缸压|气缸|失火|热效率|放热/i.test(t),
    m = /M01|机械表|手表|校表|走时|表针|日差|摆轮/i.test(t);
  if (v === m) return null;
  if (
    /真实|温度变化|摄氏|℃|°C|mPa|kPa|psi|大气压|毫秒|能准|再等|安全|持续供能.*储备|储备.{0,12}持续供能|进气.{0,6}-\d/i.test(
      t,
    ) ||
    [...t.matchAll(/(?<![Vv\d])\d+号?(?:气)?缸/g)].length > 1
  )
    return null;
  if (/[-+]\d+号?(?:气)?缸|[\d.]rpm/i.test(t)) return null;
  const model = v ? "V" : "M",
    set = {};
  function get(k, re, f = Number) {
    let a = t.match(re);
    if (a) set[k] = f(a[1]);
  }
  get("budget", /(\d+)次(?:测量|读数|观察|采样|机会|看|以内|探测)/);
  const error = t.match(
    /(?:传感器误差|测量误差|误差限)(?:为)?±?([\d.]+)(bar|秒)/i,
  );
  if (error) {
    if ((error[2].toLowerCase() === "bar") !== v) return null;
    set.epsilon = +error[1];
  } else if (/±|传感器误差|测量误差/.test(t)) return null;
  if (set.budget === 0) return null;
  if (v) {
    get("cylinder", /(?<![Vv\d])(\d+)号?(?:气)?缸/);
    get("ratio", /压缩比(?:为|取|设为|=)?([\d.]+)/);
    get("phase", /([+-]?[\d.]+)(?:度|°)/);
    if (/上止点前|压缩上止点前/.test(t) && set.phase)
      set.phase = -Math.abs(set.phase);
    get(
      "pressure",
      /进气(?:绝对)?(?:压强|压力|气压|压)?(?:为|取|=)?([\d.]+)bar/i,
    );
    get("temp", /进气(?:温度|温)?(?:为|取|=)?([\d.]+)K/i);
    get("rise", /(?:温升|升温)(?:为|取|=)?([\d.]+)K/i);
    get("cap", /(?:上限|不超过|限制在|限压|≤)(?:为|取|=)?([\d.]+)bar/i);
    if (/低充量|充量不足/.test(t)) set.mode = "charge";
    else if (/放热不足|半量放热/.test(t)) set.mode = "weak";
    else if (/失火|断火/.test(t) && !/是否|判断|诊断|区分/.test(t))
      set.mode = "miss";
    else if (/正常/.test(t)) set.mode = "normal";
  } else {
    get(
      "offset",
      /(?:初始偏差|初始误差|起始偏差|起始误差)(?:为|=)?([+-]?[\d.]+)秒/,
    );
    const initial = t.match(/(?:起初|初始|开始时)(快|慢)([\d.]+)秒/);
    if (initial)
      set.offset = (initial[1] === "慢" ? -1 : 1) * Number(initial[2]);
    get("rate", /(?:日差|每天)(?:为|=)?([+-]?[\d.]+)秒/);
    const slow = t.match(/每天(快|慢)([\d.]+)秒/);
    if (slow) set.rate = (slow[1] === "慢" ? -1 : 1) * Number(slow[2]);
    get("power", /(?:储备|供能)(?:为|=)?([\d.]+)秒/);
    if (/持续供能|连续供能/.test(t)) {
      if ("power" in set) return null;
      set.power = -1;
    }
    get("minutes", /拨(?:快|针)([+-]?[\d.]+)分钟/);
    const d =
      t.match(
        /(?:观察|经过|运行|测量|间隔|走满|等待|校验|连续走|过了|走了)([\d.]+)(小时|秒|天|分钟)/,
      ) ?? t.match(/([\d.]+)(小时|天)(?:后|内)/);
    if (d)
      set.seconds = +d[1] * { 小时: 3600, 秒: 1, 天: 86400, 分钟: 60 }[d[2]];
  }
  // Each explicit number must correspond to a single physical condition.
  const rawNumbers = t.replace(/V12|M01/gi, "").match(/\d*\.?\d+/g) ?? [];
  const parsed = Object.keys(set).filter(
    (k) => typeof set[k] === "number" && !(k === "power" && set.power === -1),
  );
  if (parsed.length !== rawNumbers.length) return null;
  if (
    !Object.keys(set).length &&
    !/诊断|区分|辨识|盲测|辨认|查明|故障|定位|分辨|缸压|压力|压缩比|热效率|温度|容积|走时|日差|校表|校准|调校|误差/.test(
      t,
    )
  )
    return null;
  const action =
    /诊断|区分|辨识|盲测|辨认|查明|故障|定位|分辨/.test(t) || set.budget
      ? "diagnose"
      : v
        ? set.cap != null || /寻优|最大压缩比|优化|最优/.test(t)
          ? "optimize"
          : "scan"
        : /校表|校准|调校|校正/.test(t)
          ? "calibrate"
          : "time";
  if (
    action === "diagnose" &&
    ("mode" in set ||
      "rate" in set ||
      "offset" in set ||
      "power" in set ||
      "seconds" in set ||
      "phase" in set ||
      "minutes" in set ||
      "cap" in set)
  )
    return null;
  if ("epsilon" in set && action !== "diagnose") return null;
  if (action === "optimize" && (!set.cap || set.mode === "miss")) return null;
  if (
    action !== "diagnose" &&
    (/未知|不清楚|不知道|不能确定|没有告诉/.test(t) ||
      /摄氏|℃|°C|MPa|kPa|psi|毫秒/i.test(t))
  )
    return null;
  try {
    materialize({ model, action, set });
    return { model, action, set };
  } catch {
    return null;
  }
}
export function materialize({ model, action, set }) {
  const { budget = 2, epsilon = 0, ...rest } = set,
    q = valid({ ...defaults(model), ...rest }, model);
  const spec = validateRecipe({ ...recipe(model, q), budget, epsilon });
  return { q, spec, action };
}
export const requestNext = (spec, history) => ({
  kind: "physics",
  phase: "next",
  spec: structuredClone(spec),
  history: structuredClone(history),
});
export function publicPhysics(b) {
  try {
    if (b?.kind !== "physics") return false;
    if (b.phase === "invent" || b.phase === "revise")
      return keys(b, "kind phase spec") && !!validateRecipe(b.spec);
    if (b.phase === "draft")
      return keys(b, "kind phase text") && !!extract(b.text);
    return (
      b.phase === "next" &&
      keys(b, "kind phase spec history") &&
      decision(b.spec, b.history).probe !== null
    );
  } catch {
    return false;
  }
}
// Report only continuous ranges of maximal pair separation, never a hidden measurement.
function regions(spec) {
  validateRecipe(spec);
  const ids = Object.keys(choices[spec.model]);
  return (
    spec.model === "V"
      ? [
          [-180, -1],
          [0, 179],
        ]
      : [[0, 168]]
  ).map(([lo, hi]) => {
    let separatedPairs = -1,
      intervals = [];
    for (let x = lo; x <= hi; x++) {
      const q = { ...spec, points: [x] },
        values = ids.map((id) => probe(q, id, x));
      let score = 0;
      for (let i = 1; i < values.length; i++)
        for (let j = 0; j < i; j++)
          if (Math.abs(values[i] - values[j]) > 2 * spec.epsilon + 1e-9)
            score++;
      if (score > separatedPairs) {
        separatedPairs = score;
        intervals = [];
      }
      if (score === separatedPairs) {
        const last = intervals.at(-1);
        if (last && last[1] === x - 1) last[1] = x;
        else intervals.push([x, x]);
      }
    }
    return { separatedPairs, intervals };
  });
}
export function physicsContext(b) {
  if (b.phase === "invent" || b.phase === "revise") {
    const { points, budget, ...conditions } = b.spec;
    return {
      conditions,
      requiredCount: 3,
      ...(b.phase === "revise"
        ? {
            feedback:
              "上轮未通过，检查数组长度、取值范围、互异性与误差下的分辨率。先设计三处备选，再根据实际读数至多测量" +
              budget +
              "次。",
          }
        : {}),
      possibilities: choices[conditions.model],
      regions: regions(b.spec),
    };
  }
  if (b.phase === "draft") return b;
  const { remaining, options } = decision(b.spec, b.history);
  return {
    spec: b.spec,
    history: b.history,
    possible: remaining.map((id) => [id, choices[b.spec.model][id]]),
    predictions: options
      .map(({ point, predictions }) => ({ point, predictions }))
      .sort((a, b) => a.point - b.point),
  };
}
export function physicsPrompt(phase) {
  if (phase === "revise")
    return "重新设计传感器位置，只返回JSON对象，键为points，值为长度严格等于3的一维整数数组。请自行定出3个互异测点。M的三个值均取自regions中允许的整小时区间，选择不同的前、中、后时刻，不能只给两个端点。V选择一个最靠近上止点的压缩角和两个不同的膨胀角，使用相应区间内整度。不能附加说明。";
  if (phase === "invent")
    return '为盲测自主设计三处不同的备选传感器测点。只给JSON {"points":[整数,整数,整数]}。每个数组必须正好有三个不同整数，与实际测量次数无关。regions列出各阶段可区分最多候选对的闭区间。优先在每段区间内自主挑选点，不要直接输出区间。无需推测答案。V模型为奥托循环上止点前后相对角，范围-180到179整度。需要一个压缩点和两个膨胀点，至少有一个在放热后紧靠上止点的高压区域。需让所有待区分工况在至少一个测点的预测读数相差严格大于两倍误差epsilon，端点接触也算重合。M模型为可回看独立校表记录的整小时，从0至168，包含不同中长期时刻，避免所有候选产生重合。';
  return phase === "draft"
    ? '你是机械模型实验设计师。仅返回JSON {"model":"V或M","action":"动作名","set":{}}。依据用户原话，只给明确指定参数，空集用{}。禁止输出结果、解释、附加字段。V为V12，scan气体曲线或热效率，optimize在峰压上限下优选压缩比；参数cylinder缸号,ratio压缩比,phase相对做功上止点整度前负后正,pressure进气bar,temp进气K,rise温升K,cap上限bar,mode正常normal、失火miss、低充量charge、放热不足weak。M为M01，time走时偏差，calibrate仅用于明确要求调校或校准时，普通观察即便给了日差也必须用time；参数offset初始偏差秒,rate日差秒每天慢为负,seconds观测时长换算成秒,power储备秒连续供能填-1,minutes拨针分钟。两机盲测诊断或区分故障用diagnose及budget测量次数、epsilon传感器误差绝对值。每个数字仅对应一个字段。未说明初始偏差就省略offset，即使rate为零也不能补offset。不要计算或补全默认值。保留日差的小数，小时乘3600写入seconds。'
    : '你是实验诊断员。根据剩余候选和各测点预期读数，选取能最大程度区分假设的测点并指明两个读数可区分的候选ID。考虑误差时区间不能接触。尽可能一次完全区分；并列时V优先最小间隔最大的点，M优先最早可区分时刻。仅给JSON {"point":数字,"pair":["ID","ID"]}。不输出秘密、结论、代码。';
}
export function validPhysics(b, r) {
  try {
    if (!publicPhysics(b)) return false;
    if (b.phase === "invent" || b.phase === "revise") {
      if (
        !keys(r, "points") ||
        !Array.isArray(r.points) ||
        r.points.length !== 3
      )
        return false;
      const d = decision({ ...b.spec, points: r.points }, []);
      return d.worst === 1;
    }
    if (b.phase === "draft") {
      const z = extract(b.text);
      return (
        keys(r, "model action set") &&
        z.model === r.model &&
        z.action === r.action &&
        r.set &&
        typeof r.set === "object" &&
        !Array.isArray(r.set) &&
        Object.keys(z.set).length === Object.keys(r.set).length &&
        Object.keys(z.set).every((k) => z.set[k] === r.set[k])
      );
    }
    if (
      !keys(r, "point pair") ||
      !Array.isArray(r.pair) ||
      r.pair.length !== 2 ||
      r.pair[0] === r.pair[1]
    )
      return false;
    const d = decision(b.spec, b.history, r.point);
    if (d.probe !== r.point || !r.pair.every((id) => d.remaining.includes(id)))
      return false;
    const data = Object.fromEntries(d.options[0].predictions);
    return (
      Math.abs(data[r.pair[0]] - data[r.pair[1]]) >
      2 * (b.spec.epsilon || 0) + 1e-9
    );
  } catch {
    return false;
  }
}
async function ask(b, send, signal) {
  signal?.throwIfAborted();
  if (!send) return null;
  let r;
  try {
    r = await send(b, signal);
  } catch {
    signal?.throwIfAborted();
    return undefined;
  }
  signal?.throwIfAborted();
  return validPhysics(b, r) ? r : null;
}
export async function invent(spec, send, signal) {
  let r = await ask({ kind: "physics", phase: "invent", spec }, send, signal);
  const revised = !!send && r === null;
  if (revised)
    r = await ask({ kind: "physics", phase: "revise", spec }, send, signal);
  return {
    revised,
    spec: r ? { ...spec, points: r.points } : spec,
    source: r ? "cloud" : send ? "fallback" : "local",
  };
}
export async function planPhysics(text, send, signal) {
  const local = extract(text);
  if (!local) return { source: "guard" };
  const reply = await ask(
    { kind: "physics", phase: "draft", text },
    send,
    signal,
  );
  return {
    ...materialize(reply || local),
    source: reply ? "cloud" : send ? "fallback" : "local",
  };
}
export async function nextPhysics(q, h, send, signal) {
  const d = decision(q, h);
  if (d.probe === null) return { ...d, source: "local" };
  const r = await ask(requestNext(q, h), send, signal);
  return r
    ? { ...decision(q, h, r.point), pair: r.pair, source: "cloud" }
    : { ...d, source: send ? "fallback" : "local" };
}
