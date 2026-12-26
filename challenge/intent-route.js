import { extract, materialize } from "./physics-agent.js";
import { specialTask } from "./experiment-decision.js";
export { driftAt, downEvidence } from "./experiment-decision.js";
export function routeIntent(text, context = "lab") {
  const t = String(text ?? "")
    .normalize("NFKC")
    .trim();
  if (!t) return { kind: "lab" };
  if (context === "lab") {
    const route = specialTask(t);
    if (route) return route;
  }
  const physical =
    /缸压|压缩比|热效率|日差|校表|走时精度|压力曲线|放热不足|低充量|进气压|进气温|温升|峰压|(?:起初|初始|每天|日均)(?:偏差|误差|快|慢)|走时诊断|传感器误差|测量误差|调校|校准|偏差.{0,5}秒|盲测诊断/.test(
      t,
    );
  if (context !== "physics" && !physical) {
    if (/(走得准|越走越快|走时准|对得很准)/.test(t))
      return { kind: "case", model: "M" };
    if (/失火/.test(t) && /最多.{0,4}次测量/.test(t))
      return {
        kind: "clarify",
        model: "V",
        cylinder: Number(t.match(/第\s*(\d+)\s*缸/)?.[1] || 1),
      };
    return { kind: "lab" };
  }
  const req = extract(t);
  if (!req) return { kind: "guard" };
  return { kind: "physics", plan: materialize(req) };
}
