import { recipe, probe, choices } from "./physics-policy.js";
import { keys } from "./inquiry-spec.js";
const units = { V: "deg/bar(abs)", M: "h/s" };
export function sampleData(model) {
  return {
    model,
    unit: units[model],
    confirmed: true,
    continuous: true,
    epsilon: model === "V" ? 0.01 : 0.5,
    rows:
      model === "V"
        ? [
            [-30, 11.103],
            [10, 22.235],
          ]
        : [
            [0, 2],
            [12, 5],
            [24, 8],
          ],
  };
}
const fail = (t) => {
  throw Error(t);
};
export function evaluateData(a) {
  const { model: m, unit, confirmed, continuous, epsilon: e, rows } = a;
  if (
    !keys(a, "model unit confirmed continuous epsilon rows") ||
    !["V", "M"].includes(m) ||
    unit !== units[m] ||
    confirmed !== true ||
    continuous !== true
  )
    fail("请确认单位、零点和实验条件。");
  const v = m === "V";
  if (
    !Number.isFinite(e) ||
    e < 0 ||
    e > 20 ||
    Math.abs(100 * e - Math.round(100 * e)) > 1e-7
  )
    fail("误差限为 0 至 20，最多两位小数。");
  if (!Array.isArray(rows) || ![2, 3].includes(rows.length))
    fail("请给出两条或三条完整观测。");
  let last = -181;
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== 2 || !row.every(Number.isFinite))
      fail("请核对读数。");
    const [x, y] = row;
    if (
      !Number.isInteger(x) ||
      x < (v ? -180 : 0) ||
      x > (v ? 179 : 168) ||
      x <= last
    )
      fail("请按顺序输入范围内的整数角度或小时，不可重复。");
    if (v ? y <= 0 || y > 1000 : Math.abs(y) > 86400)
      fail("读数超出课堂范围，请核对单位与符号。");
    last = x;
  }
  const common = {
    model: m,
    source:
      JSON.stringify(a) === JSON.stringify(sampleData(m)) ? "sample" : "input",
    epsilon: e,
  };
  if (v) {
    const spec = { ...recipe(m), points: rows.map(([x]) => x), epsilon: e };
    const checks = Object.keys(choices.V).map((id) => {
      const expected = spec.points.map((x) => probe(spec, id, x));
      return {
        id,
        expected,
        errors: rows.map(([, y], i) => Math.abs(y - expected[i])),
      };
    });
    const possible = checks
      .filter((c) => c.errors.every((d) => d <= e + 1e-9))
      .map((z) => z.id);
    return { ...common, possible, checks };
  }
  const [[x, y], [t, z], third] = rows,
    k = 24 / (t - x),
    rate = [(z - y - 2 * e) * k, (z - y + 2 * e) * k],
    slope = (z - y) * k;
  if (!third) return { ...common, rate, slope, check: null };
  // The held-out reading has its own error. Do not use it to fit the rate.
  const u = (third[0] - x) / (t - x),
    pred = y + u * (z - y),
    spread = e * (Math.abs(1 - u) + u + 1);
  return {
    ...common,
    rate,
    slope,
    band: [pred - spread, pred + spread],
    check: Math.abs(pred - third[1]) <= spread + 1e-9,
  };
}
export function reviewData(r) {
  const out = evaluateData(r.input);
  if (JSON.stringify(out) !== JSON.stringify(r.output))
    fail("原始读数与结论不一致。");
  return out;
}
