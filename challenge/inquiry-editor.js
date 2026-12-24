import {
  actions,
  arity,
  sensors,
  probes,
  ops,
  prettyStep,
  assertQuestion,
} from "./inquiry-spec.js";
const label = (title, content) =>
  "<label><small>" + title + "</small>" + content + "</label>";
const select = (id, items, value) =>
  '<select id="ir' +
  id +
  '">' +
  Object.entries(items)
    .map(
      ([k, l]) =>
        '<option value="' +
        k +
        '"' +
        (value === k ? " selected" : "") +
        ">" +
        l +
        "</option>",
    )
    .join("") +
  "</select>";
const number = (id, n) =>
  '<input id="ir' + id + '" type="number" step="any" value="' + n + '">';
const input = (id, xs) =>
  '<input id="ir' + id + '" value="' + xs.join("、") + '">';
const by = (k) => document.getElementById("ir" + k);
const parse = (k) => {
  const v = by(k).value.trim();
  return v ? v.split(/[,，、\s]+/).map(Number) : [];
};
export function editor(q) {
  const v = q.model === "V",
    cols = (x) => '<div class="irFields">' + x + "</div>";
  if (q.goal === "identify")
    return (
      label(
        (v ? "候选失火缸号" : "从空储备上链的候选圈数") + " · 用顿号分隔",
        input("Candidates", q.candidates),
      ) +
      cols(
        label(
          "可观察量",
          select(
            "Probe",
            v
              ? {
                  slot: probes.slot,
                  window: probes.window,
                  count: probes.count,
                }
              : { clock: probes.clock },
            q.sensor,
          ),
        ) + label("测量上限", number("Budget", q.budget)),
      ) +
      (v
        ? label(
            "窗口最多覆盖几个槽 · 仅窗口模式生效",
            number("Width", q.sensor === "window" ? q.width : 6),
          )
        : label(
            "时间方向",
            select(
              "Reset",
              { 1: "允许从同初态重演", 0: "只许时间向前" },
              q.reset ? "1" : "0",
            ),
          )) +
      label(
        (v ? "可选起始角度 · 60° 的整倍数" : "可选时刻 · 整秒") + "，留空不限",
        input("Points", q.points),
      ) +
      '<p class="alNote">' +
      (v
        ? "恰好一缸失火。窗口不跨零，每次仅返回有无缺口。"
        : "动力每圈 60 模拟秒。观测只返回走或停，重演有额外成本。") +
      "</p>"
    );
  const table = actions[q.model],
    fields = sensors[q.model];
  const track = (side) =>
    '<div class="irTrack"><small>轨迹 ' +
    side.toUpperCase() +
    "</small><div>" +
    (q[side].length
      ? q[side]
          .map(
            (a, i) =>
              '<button data-remove="' +
              side +
              i +
              '" title="移除此步">' +
              prettyStep(a) +
              " ×</button>",
          )
          .join(" ")
      : "保留初态") +
    '</div><div class="irAppend">' +
    label(
      "操作",
      select(
        "Action" + side,
        Object.fromEntries(
          Object.entries(table).map(([k, x]) => [k, x[0] + x[1]]),
        ),
        v ? "advance" : "wind",
      ),
    ) +
    label("数值", number("Number" + side, v ? 30 : 1)) +
    '<button id="irAdd' +
    side +
    '">＋ 添加</button></div></div>';
  return (
    cols(
      (v ? label("缸号", number("Cylinder", q.cylinder)) : "") +
        label(
          v ? "起始角下界 °" : "初始储备下界 秒",
          number("Low", q.range[0]),
        ) +
        label(v ? "上界 °" : "上界 秒", number("High", q.range[1])),
    ) +
    track("a") +
    track("b") +
    "<details " +
    (q.same.length ? "open" : "") +
    '><summary>前提 · 只比较这些读数相同的状态</summary><div class="irChecks">' +
    Object.entries(fields)
      .map(
        ([k, l]) =>
          '<label><input type="checkbox" name="irSame" value="' +
          k +
          '" ' +
          (q.same.includes(k) ? "checked" : "") +
          ">" +
          l +
          "</label>",
      )
      .join("") +
    "</div></details>" +
    cols(
      label("检验的读数", select("Test", fields, q.test)) +
        label("A 相对 B 是否始终", select("Op", ops, q.op)),
    ) +
    '<div id="irLimits" hidden>' +
    cols(
      label("下界或阈值", number("Min", q.limits?.[0] ?? 0)) +
        '<span id="irUpper">' +
        label("上界", number("Max", q.limits?.[1] ?? 0)) +
        "</span>",
    ) +
    '<p class="alNote" id="irLimitNote"></p></div>' +
    '<p class="alNote">' +
    (v
      ? "曲轴每次增加 1° 扫描。失火开关用 1 或 0。"
      : "“经过”允许中途停表，“持续走满”会剔除动力不足的初态。") +
    "</p>"
  );
}
export function bindLimits() {
  const choice = by("Op");
  if (!choice) return;
  const update = () => {
    const n = arity(choice.value);
    by("Limits").hidden = !n;
    by("Upper").hidden = n !== 2;
    by("LimitNote").textContent =
      n === 1
        ? "按第几步首次达到或超过阈值比较，初态为第 0 步。任一未到达则不满足前提。"
        : "区间包含端点，单位与读数相同。差值保留正负号。";
  };
  choice.onchange = update;
  update();
}
export function readForm(original) {
  const q = structuredClone(original),
    v = q.model === "V",
    value = (id) => by(id).valueAsNumber;
  if (q.goal === "identify") {
    q.sensor = by("Probe").value;
    q.candidates = parse("Candidates");
    q.budget = value("Budget");
    q.points = parse("Points");
    q.width = q.sensor === "window" ? value("Width") : 1;
    q.reset = v || by("Reset").value === "1";
  } else {
    q.range = [value("Low"), value("High")];
    if (v) q.cylinder = value("Cylinder");
    q.same = Array.from(
      document.querySelectorAll('[name="irSame"]:checked'),
      (el) => el.value,
    );
    q.test = by("Test").value;
    q.op = by("Op").value;
    delete q.limits;
    if (arity(q.op))
      q.limits = [value("Min"), value("Max")].slice(0, arity(q.op));
    if (q.same.includes(q.test))
      throw Error("待验证的读数不能同时作为相等前提，请取消对应的勾选。");
  }
  return assertQuestion(q);
}
export function alter(q, btn) {
  const t = readForm(q);
  if (btn.dataset.remove) {
    const id = btn.dataset.remove;
    t[id[0]].splice(+id.slice(1), 1);
  } else {
    const side = btn.id.at(-1);
    t[side].push([
      by("Action" + side).value,
      by("Number" + side).valueAsNumber,
    ]);
  }
  return assertQuestion(t);
}
