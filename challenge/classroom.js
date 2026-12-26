import { evaluateData, reviewData, sampleData } from "./observation-input.js";
import { choices } from "./physics-policy.js";
import { num } from "./physics-plot.js";
const display = (x) => num(x, 4);
export function classroom(m, ui) {
  const { shell, btn, on, $, name, active } = ui;
  const a = sampleData(m),
    v = m === "V",
    unit = v ? "bar" : "秒";
  const field = (k, label) =>
    "<label>" +
    label +
    '<input autocomplete="off" id="gd' +
    k +
    '" type="number" step="any"></label>';
  const rows = [0, 1, 2]
    .map(
      (i) =>
        '<div class="gdPair">' +
        field(
          "X" + i,
          (i === 2 ? "选填 · " : "") + (v ? "相对角度 °" : "参考时刻 h"),
        ) +
        field("Y" + i, v ? "绝对压力 bar" : "快正慢负 s") +
        "</div>",
    )
    .join("");
  shell(
    "课堂观测",
    '<div class="gdLead"><div><sup>' +
      name(m) +
      '　/　仅本机计算</sup><h2 id="gdTitle">' +
      (v ? "这组压力符合哪种工况？" : "两次校表，能预测第三次吗？") +
      '</h2><p>填入两至三组课堂读数，或先试一组样例。不会计入学习成绩。</p></div><div class="gdTools">' +
      btn("DataV", "V12", v ? "selected" : "") +
      btn("DataM", "M01", v ? "" : "selected") +
      "</div></div>" +
      '<div class="gdWork gdClass"><section id="gdRows">' +
      rows +
      field("Uncertainty", "单次最大绝对误差 ±" + unit) +
      '<label class="gdCheck"><input type="checkbox" id="gdConfirm">我已确认单位、误差和本页所列条件</label><div class="gdActions">' +
      btn("Compute", "核对读数 →", "primary") +
      btn("Demo", "载入教学样例") +
      btn("Blank", "清空", "plain") +
      '</div></section><section><div class="gdEyebrow">计算条件</div><p>' +
      (v
        ? "第 1 缸 · 压缩比 10 · 1 bar · 300 K · 温升 1200 K。一个连续循环，以压缩上止点为 0°，按 −180 至 +179 的整数角度递增。"
        : "同一参考钟、连续供能、中途不调时，日差恒定。依次填入 0 至 168 的整数小时。仅前两次用于估计，第三次独立检验。") +
      '</p><div id="gdFinding" role="status" tabindex="-1"></div><div class="gdActions">' +
      btn("ExportData", "导出本次核对") +
      '<a href="#case-' +
      m.toLowerCase() +
      '">回到引导题 ↗</a></div><label class="gdReadFile">导入课堂记录复算 <input type="file" accept=".json" id="gdCheckFile"></label><p class="gdFoot">理想模型与恒定速率假设仅供课堂使用。测量若不符合，请核对基准、条件和单位。不能据此判定实物故障。</p></section></div>',
  );
  const signal = active();
  for (const k of ["V", "M"]) on("Data" + k, () => classroom(k, ui));
  let record = null;
  const fieldKeys = ["X0", "Y0", "X1", "Y1", "X2", "Y2", "Uncertainty"];
  function clear() {
    record = null;
    $("ExportData").disabled = true;
    $("Finding").innerHTML = "";
  }
  function fill(input) {
    clear();
    fieldKeys.forEach(
      (k, i) =>
        ($(k).value =
          i === 6
            ? (input?.epsilon ?? "")
            : (input?.rows[Math.floor(i / 2)]?.[i % 2] ?? "")),
    );
    $("Confirm").checked = false;
  }
  $("Rows").oninput = clear;
  on("Blank", () => fill());
  on("Demo", () => fill(a));
  fill();
  function show(input, output, imported = false) {
    record = { input, output };
    $("ExportData").disabled = false;
    const { check, rate, band, possible, checks } = output;
    const result = v
      ? possible.length
        ? possible.map((id) => choices.V[id]).join("、") + " 相容"
        : "四种工况都不符合"
      : "估计日差 " + rate.map(display).join(" 至 ") + " 秒/天";
    const details = v
      ? checks
          .map(
            (c) =>
              "<p>" +
              choices.V[c.id] +
              "　预测 " +
              c.expected.map(display).join(" / ") +
              " bar　" +
              (possible.includes(c.id) ? "符合" : "不符") +
              "</p>",
          )
          .join("")
      : "<p>中心估计 " +
        display(output.slope) +
        " 秒/天。" +
        (check === null
          ? "加上第三条读数检验。"
          : "第三条允许范围 " +
            band.map(display).join(" 至 ") +
            " 秒。" +
            (check
              ? "与恒定日差相容。"
              : "第三条冲突，不能沿用恒定日差结论。")) +
        "</p>";
    $("Finding").innerHTML =
      '<div class="gdReason"><div class="gdCaption">' +
      (imported ? "导入复算 · " : "") +
      (output.source === "sample" ? "教学样例" : "输入读数 · 来源未认证") +
      "</div><h3>" +
      result +
      "</h3>" +
      details +
      "</div>";
    if ($("Finding").getBoundingClientRect().bottom > innerHeight)
      $("Finding").scrollIntoView({ block: "center" });
  }
  function warn(message) {
    clear();
    $("Finding").textContent = message;
    $("Finding").focus();
  }
  on("Compute", () => {
    try {
      const data = [0, 1, 2].map((i) => [
        $("X" + i).valueAsNumber,
        $("Y" + i).valueAsNumber,
      ]);
      if (
        data[2].every(Number.isNaN) &&
        !$("X2").validity.badInput &&
        !$("Y2").validity.badInput
      )
        data.pop();
      const input = {
        ...a,
        confirmed: $("Confirm").checked,
        epsilon: $("Uncertainty").valueAsNumber,
        rows: data,
      };
      show(input, evaluateData(input));
    } catch (e) {
      warn(e.message);
    }
  });
  on("ExportData", () => {
    if (!record) return;
    const el = document.createElement("a");
    el.href = URL.createObjectURL(
      new Blob([JSON.stringify({ schema: "ATOM.class.1", ...record })], {
        type: "application/json",
      }),
    );
    el.download = "ATOM-" + name(m) + ".class.json";
    el.click();
    setTimeout(() => URL.revokeObjectURL(el.href), 3000);
  });
  $("CheckFile").onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      if (f.size > 30000) throw Error();
      const rec = JSON.parse(await f.text());
      if (signal.aborted) return;
      if (rec.schema !== "ATOM.class.1" || rec.input.model !== m) throw Error();
      const d = reviewData(rec);
      fill(rec.input);
      show(rec.input, d, true);
    } catch {
      if (!signal.aborted) warn("请核对机型、文件格式与原读数，未导入。");
    } finally {
      e.target.value = "";
    }
  };
}
