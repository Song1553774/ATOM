import { analysis, clearAnalysis } from "../analysis-ui.js";
import { requestAI } from "../ai-fetch.js";
import {
  claimRequest,
  interpretClaim,
  publicClaim,
  validInterpretation,
  verifyClaim,
  findCounterexample,
  alternate,
} from "./claim.js";
import { modes } from "./measurement.js";
import { reasons } from "./diagnosis.js";

import archive from "./claim-examples.json";
function replay(v, escape) {
  const mode = v ? "slot" : "clock",
    m = modes[mode],
    rows = archive.cases.filter((x) => x.evidence.mode === mode);
  const table = rows
    .map(({ text, evidence: e, raw, meta }, i) => {
      const claim = claimRequest(text, e);
      if (!validInterpretation(claim, raw)) return "";
      return (
        (i % 2 === 0 ? "<h3>“" + escape(text) + "”</h3>" : "") +
        "<p><b>" +
        e.point +
        m.unit +
        "　" +
        m.states[e.reading] +
        "</b>　" +
        verdicts[verifyClaim(raw, e)] +
        "<br><small>AI 摘录「" +
        escape(raw.cue) +
        "」 · " +
        (raw.affirm ? "主张" : "否定") +
        " · " +
        (raw.relation === "active" ? (v ? "有燃烧" : "仍在走") : "足以区分") +
        " · " +
        meta.ms +
        " ms</small></p>"
      );
    })
    .join("");
  return (
    '<details id="mdArchive"><summary>同一句换读数 · 4 次真实 AI 回包</summary><p>脚本示例 · ' +
    (v
      ? "固定 3 缸失火，候选为 3 缸和 8 缸。"
      : "固定上链一圈，候选为一圈和两圈。") +
    "只改测点。模型提取主张，结论在本机重新验证。</p>" +
    table +
    '<p class="alNote">' +
    escape(rows[0].meta.model) +
    " · " +
    archive.created.slice(0, 10) +
    " 历史档案 · 本次未联网，不计入个人成绩。</p></details>"
  );
}
const meanings = {
  ...reasons,
  active: "这个测点有燃烧或手表在走",
  distinguish: "这次测量足以区分两种情况",
};
const verdicts = {
  supported: "模型支持这项判断",
  contradicted: "与模型观测冲突",
  insufficient: "当前读数仍不能区分",
  clarify: "需要澄清",
};
const sourceName = {
  cloud: "在线 AI 解析",
  local: "本机规则",
  fallback: "在线未采用 · 本机回退",
  manual: "手动更正",
};
const $ = (id) => document.getElementById("md" + id);
export function mountCoach(r, { signal, online, escape, editable }) {
  const m = modes[r.mode],
    v = m.subject === "V",
    types = v ? ["count", "pin"] : ["speed", "setting"],
    other = alternate(r);
  const at = m.options?.[other.point] ?? other.point + m.unit;
  $("Coach").innerHTML =
    '<section class="alSheet mdCritique"><div class="alTag">交卷后　/　寻找反例</div><h3>换一个条件，结论还成立吗？</h3><p>只换测点为「' +
    at +
    "」，两种预测读数依次为 " +
    other.values.map((x) => m.states[x]).join("、") +
    "。" +
    (other.different ? "可以分辨。" : "此时无法区分。") +
    "</p>" +
    replay(v, escape) +
    '<div class="alActions">' +
    types
      .map((t) => '<button id="mdClaim' + t + '">' + meanings[t] + "</button>")
      .join("") +
    '</div><label for="mdReason">写下你的解释，或点选上面的主张</label><textarea id="mdReason" rows="2" maxlength="120" placeholder="例如，这个测点足够区分吗？请用陈述句说明。"></textarea><p class="alNote">' +
    (online
      ? "点检验会将本句、题目条件与公开读数发给在线模型。请勿填写隐私。"
      : "离线使用本机规则识别和重算。") +
    ' 自由文字只供复核，不写入导出文件，不参与计分。</p><button id="mdCheck">' +
    (online ? "用 AI 检验解释" : "用模型检验解释") +
    '</button><div id="mdFinding" aria-live="polite"></div></section>';
  let seq = 0;
  function render(c, source, example = false, trace = analysis($("Finding"))) {
    const claim = meanings[c.relation],
      status = verifyClaim(c, r),
      proof = findCounterexample(c, r);
    const label =
      c.relation === "active" ? (v ? "此处发生燃烧" : "此时手表仍在走") : claim;
    if (!example && editable && !r.review)
      r.review = {
        relation: c.relation,
        affirm: c.affirm,
        source,
        evidenceIds: ["reading"],
      };
    if (
      !example &&
      editable &&
      source === "manual" &&
      r.review?.relation === c.relation
    )
      r.review.affirm = c.affirm;
    trace.add("提取主张",claim ? (c.affirm?"主张":"否定")+"「"+label+"」" : "尚未识别单一主张");
    trace.add("核对读数",m.states[r.reading]);
    trace.finish("本机验证",verdicts[status],source === "cloud");
    $("Finding").innerHTML =
      '<div class="alVerdict"><small>' +
      sourceName[source] +
      " · 本机验证" +
      (example ? " · 示例主张" : "") +
      "</small><h3>" +
      verdicts[status] +
      "</h3>" +
      (example ? "" : "摘录　“" + escape(c.cue) + "”<br>") +
      (claim
        ? "理解为　" + (c.affirm ? "主张" : "否定") + "「" + label + "」"
        : "请只说一条有关本次测量或能量关系的判断，或选择上方示例。") +
      "<br>当前读数　" +
      m.states[r.reading] +
      (proof ? "。另起两个教学副本，寻找相同表象下的差别。" : "。") +
      (proof
        ? "<table><tbody>" +
          proof.rows
            .map(
              (row) =>
                "<tr>" +
                row.map((x) => "<td>" + x + "</td>").join("") +
                "</tr>",
            )
            .join("") +
          "</tbody></table><b>" +
          proof.ask +
          "</b>"
        : status === "supported"
          ? "在本次模型和限定条件内成立。试着只换上面的测点，检查推理是否仍然成立。"
          : status === "insufficient"
            ? "两种候选都能产生该读数。换到上面的测点再预测。"
            : status === "contradicted"
              ? "请对照上表的两项模拟读数，重新检查推断。"
              : "") +
      "</div>" +
      (claim && !example ? '<button id="mdFlip">你理解反了</button>' : "");
    if ($("Flip"))
      $("Flip").onclick = () => render({ ...c, affirm: !c.affirm }, "manual");
  }
  function show(t) {
    ++seq;
    $("Check").disabled = false;
    render({ relation: t, affirm: true, cue: meanings[t] }, "local", true);
  }
  for (const t of types) $("Claim" + t).onclick = () => show(t);
  show(
    types.includes(r.basis)
      ? r.basis
      : r.mode === "pin" || r.mode === "setting"
        ? types[1]
        : types[0],
  );
  $("Check").onclick = async () => {
    const reason = $("Reason").value.trim(),
      body = claimRequest(reason, r);
    if (!publicClaim(body)) {
      clearAnalysis($("Finding"));
      $("Finding").textContent =
        "请用一句陈述说明这次观察，避免指令、隐私或反问。";
      return;
    }
    const id = ++seq;
    const trace = analysis($("Finding"));
    trace.add("读取样本",v?"V12 实验记录":"M01 实验记录");
    let c = interpretClaim(reason, r),
      source = online ? "fallback" : "local";
    if (online) {
      $("Check").disabled = true;
      $("Finding").textContent = "AI 正在提取你的判断，本机将独立重算…";
      try {
        const stop = AbortSignal.any([signal, AbortSignal.timeout(7400)]);
        const response = await requestAI("/api/academy", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: stop,
        },trace);
        if (response.ok) {
          const reply = await response.json();
          if (!stop.aborted && validInterpretation(body, reply)) {
            c = reply;
            source = "cloud";
          }
        }
      } catch {}
    }
    if (signal.aborted || seq !== id) return;
    $("Check").disabled = false;
    render(c, source, false, trace);
  };
  $("Reason").oninput = () => {
    seq++;
    $("Check").disabled = false;
    clearAnalysis($("Finding"));
    $("Finding").textContent = "";
  };
}
