import { order } from "../engine.js";
import {
  modes,
  expectedReading,
  assessDesign,
  revealRule,
  validateSpec,
} from "./measurement.js";
import { reasons } from "./diagnosis.js";
const by = (id) => document.getElementById("md" + id);
const pick = (id, items) =>
  '<div class="mdChoices">' +
  items
    .map(
      ([n, title]) =>
        '<button id="md' +
        id +
        n +
        '" data-field="' +
        id +
        '" data-choice="' +
        n +
        '" aria-pressed="false">' +
        title +
        "</button>",
    )
    .join("") +
  "</div>";
function options(r) {
  const m = modes[r.mode];
  return (
    m.names ||
    r.pair.map((n) => (m.subject === "V" ? n + " 缸失火" : "上链 " + n + " 圈"))
  );
}
const pointLabel = (r) =>
  modes[r.mode].options?.[r.point] ?? r.point + modes[r.mode].unit;
const title = (r) =>
  (modes[r.mode].subject === "V" ? "V12" : "M01") +
  "　 /　" +
  modes[r.mode].label;
function reference(r) {
  if (r.mode === "slot")
    return (
      '<div class="mdRefs">' +
      order
        .map(
          (n, i) =>
            "<div><b>" + i * 60 + "°</b><span>" + n + " 缸</span></div>",
        )
        .join("") +
      "</div>"
    );
  if (r.mode === "clock")
    return (
      '<div class="mdLine">' +
      [0, 30, 60, 90, 120, 150, 180]
        .map((t) => "<span>" + t + "</span>")
        .join("") +
      "</div>"
    );
  return "";
}
export function designSheet(r) {
  const g = assessDesign(r),
    m = modes[r.mode],
    names = options(r);
  const verdict = [
    ["测点", g.effective, "能区分", "不能区分"],
    ["双预测", g.predicted, "吻合", "需修正"],
    ["推理", g.reasoned, "成立", "不成立"],
  ]
    .map(
      ([l, v, t, f]) =>
        "<div><small>" +
        l +
        '</small><b class="' +
        (v ? "alOn" : "mdWarn") +
        '">' +
        (v ? t : f) +
        "</b></div>",
    )
    .join("");
  return (
    '<section class="alSheet">' +
    '<div class="alTag">' +
    title(r) +
    "　·　" +
    (g.assisted ? "已使用提示" : "未使用提示") +
    (r.parent ? "　·　换题复练" : "") +
    "</div><h2>" +
    g.status +
    '</h2><div class="mdScore">' +
    verdict +
    "</div><p>锁定 " +
    pointLabel(r) +
    "　·　读数为「" +
    m.states[r.reading] +
    "」　·　你的结论　" +
    (names[r.answer] ?? "仍无法判断") +
    "</p>" +
    "<table><thead><tr><th>可能条件</th><th>测量前预测</th><th>模型重算</th></tr></thead><tbody>" +
    names
      .map(
        (n, i) =>
          "<tr><td>" +
          n +
          (i === r.hidden ? " · 实际" : "") +
          "</td><td>" +
          (m.states[r.predictions[i]] ?? "不确定") +
          "</td><td>" +
          m.states[g.values[i]] +
          "</td></tr>",
      )
      .join("") +
    "</tbody></table>" +
    '<div class="alVerdict"><b>' +
    (g.effective ? "两种结果不同。" : "两种结果相同，应保留判断。") +
    "</b> " +
    revealRule(r) +
    "</div></section>"
  );
}
export function startDesign(spec, ui) {
  validateSpec(spec);
  const { screen, clear, step, btn, tag, finish } = ui;
  clear();
  const signal = step(),
    m = modes[spec.mode],
    names = options(spec),
    v = m.subject === "V";
  const r = {
    protocol: "one.v1",
    roundId: crypto.randomUUID(),
    ...spec,
    hidden: crypto.getRandomValues(new Uint8Array(1))[0] % 2,
    support: "none",
    aids: [],
    review: null,
    basis: "open",
    parent: ui.parent || null,
    attempt: ui.attempt || 0,
  };
  const sub = tag(
    "只测一次　/　" + title(r) + (r.parent ? "　·　换题复练" : ""),
  );
  let locked = false,
    submitted = false;
  document.addEventListener(
    "visibilitychange",
    () => {
      if (!document.hidden || signal.aborted || submitted) return;
      clear();
      screen(
        '<section class="alPage"><h2>本轮已中断</h2><p>切到后台后，未交卷的读数已清除。已提交记录不受影响。</p>' +
          btn("New", "返回实验室", true) +
          "</section>",
      );
    },
    { signal },
  );
  const form = (left, right) =>
    screen(
      '<div class="alGrid dgGrid mdGrid"><section>' +
        sub +
        left +
        "</section><section>" +
        right +
        '<p id="mdMsg" class="mdWarn" role="status"></p></section></div>',
    );
  const points =
    spec.mode === "clock"
      ? '<label for="mdTime">观察时刻　·　0 至 180 模拟秒</label><input id="mdTime" inputmode="numeric" type="number" min="0" max="180" step="1" placeholder="输入整数">' +
        reference(r)
      : spec.mode === "slot"
        ? '<p>每个按钮标有计划角度和缸号。选一个槽。</p><div class="mdSlots">' +
          pick(
            "Point",
            order.map((n, i) => [
              i * 60,
              i * 60 + "°<small>" + n + " 缸</small>",
            ]),
          ) +
          "</div>"
        : pick(
            "Point",
            m.options.map((n, i) => [i, n]),
          );
  const predictions = names
    .map(
      (name, i) =>
        "<h3>若为 " +
        name +
        "，预计看到</h3>" +
        pick("P" + i, [...m.states.map((n, j) => [j, n]), [2, "不确定"]]),
    )
    .join("");
  function bind(fields) {
    for (const b of document.querySelectorAll("#aiLab [data-field]"))
      b.onclick = () => {
        const k = b.dataset.field;
        document
          .querySelectorAll('#aiLab [data-field="' + k + '"]')
          .forEach((el) => el.setAttribute("aria-pressed", String(b === el)));
        fields[k] = Number(b.dataset.choice);
        by("Msg").textContent = "";
      };
  }
  const fields = {};
  form(
    "<h2>" +
      m.label +
      "</h2><h3>" +
      m.task +
      '</h3><div class="mdPair">' +
      names.join("　或　") +
      "</div>" +
      points +
      '<p class="alNote">' +
      (r.mode === "clock"
        ? "每圈增加 60 模拟秒。在指定秒消耗完成后观察，仅返回运行或耗尽。"
        : r.mode === "slot"
          ? "已知只有一个失火缸。仅读取计划槽的实际燃烧事件。"
          : "两个候选的其余条件相同，只读取所选传感器。") +
      "<br>教学模型加速推演。锁定前可修改。切后台将中断本轮。</p>" +
      btn("New", "退出本轮"),
    tag("01　/　提前写下两种预测") +
      predictions +
      '<details class="mdWhy"><summary>当前判断依据（可选）</summary>' +
      pick("Basis", [
        v ? [0, reasons.count] : [0, reasons.speed],
        v ? [1, reasons.pin] : [1, reasons.setting],
        [2, "尚未确定"],
      ]) +
      '</details><div class="alActions">' +
      btn("LockPoint", "锁定并测量一次 →", true) +
      btn("Method", "请求方法提示") +
      '</div><div id="mdHint" role="status"></div>',
  );
  bind(fields);
  document.getElementById("alMethod").onclick = () => {
    r.support = "rule";
    r.aids = ["method"];
    by("Hint").textContent =
      "本地方法提示 · 假设两种情况都能产生相同的读数，你还可以排除其中一种吗？本轮计为有辅助。";
  };
  document.getElementById("alLockPoint").onclick = () => {
    if (locked || signal.aborted) return;
    const time = by("Time"),
      point = time
        ? time.value.trim() !== ""
          ? Number(time.value)
          : NaN
        : fields.Point;
    if (!Number.isInteger(point) || point < 0 || (time && point > 180)) {
      by("Msg").textContent = "请先选定有效的测量位置或整数时刻。";
      return;
    }
    if (fields.P0 == null || fields.P1 == null) {
      by("Msg").textContent = "先对两种候选分别预测。";
      return;
    }
    r.point = point;
    r.predictions = [fields.P0, fields.P1];
    r.basis =
      (v ? ["count", "pin"] : ["speed", "setting"])[fields.Basis] ?? "open";
    r.reading = expectedReading(r, r.pair[r.hidden], point);
    locked = true;
    form(
      '<h2>测量已锁定</h2><div class="dgGauge"><div><small>' +
        pointLabel(r) +
        '</small><strong id="mdReading">' +
        m.states[r.reading] +
        "</strong><span>本次唯一读数</span></div></div><p>你对两个条件的预测依次为「" +
        r.predictions.map((i) => m.states[i] ?? "不确定").join("、") +
        "」。</p>" +
        btn("New", "放弃本轮"),
      tag("02　/　根据读数作出判断") +
        "<h2>能排除哪种可能？</h2><p>请选择你认为实际发生的情况。</p>" +
        pick("Answer", [
          [0, names[0]],
          [1, names[1]],
          [2, "仍无法判断"],
        ]) +
        '<div class="alActions">' +
        btn("SubmitDesign", "提交判断，查看对照", true) +
        "</div>",
    );
    bind(fields);
    document.getElementById("alSubmitDesign").onclick = () => {
      if (submitted || signal.aborted) return;
      if (fields.Answer == null) {
        by("Msg").textContent = "请先选择结论。";
        return;
      }
      r.answer = fields.Answer;
      submitted = true;
      assessDesign(r);
      finish(r);
    };
  };
}
