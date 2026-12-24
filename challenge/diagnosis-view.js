import { analysis } from "../analysis-ui.js";
import { requestAI } from "../ai-fetch.js";
import {
  trial,
  labels,
  reasons,
  sample,
  grade,
  remainingCandidates,
} from "./diagnosis.js";
import { coachRequest, localCoach, validCoach } from "./diagnostic-coach.js";
const subject = (t) => (t.v ? "V12　失火定位" : "M01　上链辨识");
const name = (t, n) => (!n ? "暂不判断" : t.v ? n + " 缸" : n + " 圈");
const read = (p, n) =>
  p === "mark"
    ? n
      ? "有燃烧"
      : "无燃烧"
    : p === "reserve"
      ? n + " → " + n + " 秒"
      : p === "speed"
        ? n + "°/秒"
        : p === "endurance"
          ? n
            ? "运行，余 " + n + " 秒"
            : "停止，余 0 秒"
          : n + (p === "count" ? " 次" : "°");
const probeName = (t, p) =>
  p === "mark"
    ? t.pair[0] + " 缸燃烧标记"
    : p === "endurance"
      ? "从上链起 " + t.window + " 秒"
      : labels[p];
function gauge(t, obs = {}) {
  const field = t.v ? "count" : "angle";
  const dots = Array.from(
    { length: 12 },
    (_, i) =>
      '<i class="' + (t.v && obs.slot === i * 60 ? "miss" : "") + '"></i>',
  ).join("");
  return (
    '<div class="dgGauge"><div><small>' +
    (t.v ? "720° 周期" : "松手后 2 模拟秒") +
    "</small><strong>" +
    read(field, t.initial[field]) +
    "</strong><span>" +
    (t.v ? "最大间隔 " + t.initial.gap + "°" : "小秒针累计转角") +
    "</span></div>" +
    (t.v
      ? '<div class="dgStrip" aria-hidden="true">' +
        dots +
        "<small>" +
        (obs.slot != null ? "缺口 " + obs.slot + "°" : "时序未展开") +
        "</small></div>"
      : '<svg viewBox="0 0 100 100" width="100" aria-hidden="true"><circle cx="50" cy="50" r="43" fill="none" stroke="#87b9c1" stroke-width="5" stroke-dasharray="1 3.503"/><path d="M50 12V50" stroke="#637d87" stroke-width="2"/><path d="M50 12V55" stroke="#ffb072" stroke-width="3" transform="rotate(' +
        t.initial.angle +
        ' 50 50)"/><circle cx="50" cy="50" r="3.5" fill="#ffb072"/></svg>') +
    "</div>"
  );
}
const squares = (key, opts) =>
  '<div class="dgChoices">' +
  opts
    .map(
      ([id, label]) =>
        '<button id="dg' +
        key +
        id +
        '" type="button" data-pick="' +
        key +
        '" data-value="' +
        id +
        '" aria-pressed="false">' +
        label +
        "</button>",
    )
    .join("") +
  "</div>";
const table = (t, observed, show = false) =>
  "<table><thead><tr><th>观测</th><th>本次读数</th>" +
  (show ? t.pair.map((n) => "<th>若为 " + name(t, n) + "</th>").join("") : "") +
  "</tr></thead><tbody>" +
  Object.entries(observed)
    .map(
      ([p, value]) =>
        "<tr><td>" +
        probeName(t, p) +
        "</td><td>" +
        read(p, value) +
        "</td>" +
        (show
          ? t.pair
              .map((n) => "<td>" + read(p, sample(t.key, n, p)) + "</td>")
              .join("")
          : "") +
        "</tr>",
    )
    .join("") +
  "</tbody></table>";
export function diagnosisSheet(r) {
  const t = trial(r.key, r.seed),
    { status } = grade(r);
  const p = t.v ? "slot" : "endurance";
  const reads = {
    ...t.initial,
    ...r.observed,
    [p]: sample(r.key, t.hidden, p),
  };
  return (
    '<section class="alSheet"><div class="alTag">' +
    subject(t) +
    "　/　" +
    (r.hint ? "使用过引导" : "无引导") +
    "　/　试题 " +
    r.key +
    " · 种子 " +
    r.seed +
    "</div><h2>" +
    (status === "独立定位" ? "未用提示完成" : status) +
    "　·　" +
    name(t, t.hidden) +
    "</h2><p>初判 " +
    (r.first === 2 ? "证据还不够" : name(t, t.order[r.first])) +
    "　→　复判 " +
    name(t, r.final) +
    "　｜　依据 " +
    (r.proof === "open" ? "尚未确定" : probeName(t, r.proof)) +
    "</p><p>初始理由　" +
    reasons[r.basis] +
    "　·　实际补测　" +
    Object.keys(r.observed)
      .map((p) => probeName(t, p))
      .join("、") +
    "</p>" +
    table(t, reads, true) +
    '<div class="alVerdict"><b>首轮证据不足。</b> ' +
    (t.v
      ? "两种单缸失火都少做功一次。对照计划时序，缺口在 " +
        reads.slot +
        "°，对应 " +
        t.hidden +
        " 缸。" +
        (reads.slot === 0 ? "本次间隔跨越 720° 零点。" : "")
      : "速度相同，续航不同。每圈增加 60 模拟秒，从上链起 " +
        t.window +
        " 秒时，只有两圈的表仍有储备。") +
    '</div><p class="alNote">表中包含揭晓后补齐的对照值。初判和所选依据均保留，文字理由只用于当轮追问。</p></section>'
  );
}
export function startDiagnosis(key, ui) {
  const { screen, clear, step, btn, tag, escape, online, finish } = ui;
  clear();
  const signal = step(),
    t = trial(key, crypto.getRandomValues(new Uint8Array(1))[0] % 4),
    { v } = t;
  document.addEventListener(
    "visibilitychange",
    () => {
      if (!document.hidden || signal.aborted) return;
      clear();
      screen(
        '<section class="alPage"><h2>本次盲测已中断</h2><p>页面转入后台，未提交的判断已清除。之前的记录不受影响。</p>' +
          btn("New", "返回实验室", true) +
          "</section>",
      );
    },
    { signal },
  );
  const r = {
    roundId: crypto.randomUUID(),
    key,
    seed: t.seed,
    observed: {},
    hint: false,
  };
  const get = (id) => document.getElementById("dg" + id);
  let reason = "",
    tip = "", tipTrace;
  const lead = () =>
    tag("盲测　 /　" + subject(t) + (key.length > 1 ? "　 /　变式复练" : "")) +
    gauge(t, r.observed) +
    '<p class="alNote">' +
    (v
      ? "恰有一个缸失火。正常时，" +
        t.pair
          .map((n) => n + " 缸应在 " + sample(key, n, "slot") + "° 做功")
          .join("，") +
        "。"
      : "从空储备开始，只上链一次，转动一圈或两圈。每圈提供 60 模拟秒。") +
    "<br>教学模型加速推演，使用独立副本。全程可离线完成。</p>";
  function render(left, right) {
    screen(
      '<div class="alGrid dgGrid"><section>' +
        left +
        btn("New", "退出盲测") +
        "</section><section>" +
        right +
        '<p id="dgNote" role="status"></p></section></div>',
    );
    document.querySelectorAll("#aiLab [data-pick]").forEach(
      (b) =>
        (b.onclick = () => {
          const k = b.dataset.pick;
          document
            .querySelectorAll('#aiLab [data-pick="' + k + '"]')
            .forEach((el) => el.setAttribute("aria-pressed", String(b === el)));
          r[k] = ["first", "final"].includes(k)
            ? Number(b.dataset.value)
            : b.dataset.value;
          get("Note").textContent = "";
          if (k === "basis") {
            get("Free").hidden = r.basis !== "free";
            if (!get("Free").hidden) get("Text").focus();
          }
        }),
    );
  }
  render(
    lead(),
    '<div class="alTag">01　/　独立初判</div><h2>' +
      (v ? "哪个缸失火了？" : "表冠转了几圈？") +
      "</h2>" +
      squares("first", [
        ...t.order.map((n, i) => [i, name(t, n)]),
        [2, "证据还不够"],
      ]) +
      "<h3>你依据什么？</h3>" +
      squares(
        "basis",
        t.bases.map((b) => [b, reasons[b]]),
      ) +
      '<div id="dgFree" hidden><textarea aria-label="你的理由" id="dgText" rows="2" maxlength="120" placeholder="写一句判断依据，请勿填写个人信息"></textarea></div><div class="alActions">' +
      btn("Lock", "锁定初判，选择补测 →", true) +
      "</div>",
  );
  document.getElementById("alLock").onclick = () => {
    reason = r.basis === "free" ? get("Text").value.trim() : reasons[r.basis];
    if (r.first == null || !reason) {
      get("Note").textContent = "请先选择判断并补充理由。";
      return;
    }
    probes();
  };
  function probes() {
    const seen = Object.keys(r.observed),
      left = t.probes.filter((p) => !seen.includes(p));
    const available = left
      .map((p) => btn("Probe" + p, probeName(t, p)))
      .join("");
    render(
      lead() + (seen.length ? table(t, r.observed) : ""),
      tag("02　/　自主取证") +
        "<h2>再测哪一项？</h2><p>" +
        (v
          ? "从相同的失火条件再取样。"
          : "每次都从同样的空储备上链。调时只拨快 15 分钟，比较同一时刻的储备。") +
        '</p><div class="alActions">' +
        available +
        "</div>" +
        (seen.length
          ? '<p id="dgRemain" role="status">与读数相符的候选还剩 ' +
            remainingCandidates(key, r.observed).length +
            " 种。</p>" +
            btn("Decide", "提交复判与依据 →", true)
          : "") +
        (tip
          ? '<div class="alBand" id="dgTip">' + tip + "</div>"
          : !seen.length
            ? '<div class="alActions">' +
              btn("Hint", online ? "向 AI 请求追问" : "请求本地追问") +
              '</div><p class="alNote">' +
              (online
                ? "只发送本题公开读数、初判序号、理由和可选观测。"
                : "本地规则引导，输入不上传。") +
              "请求后该轮记为使用引导。</p>"
            : ""),
    );
    for (const p of left)
      document.getElementById("alProbe" + p).onclick = () => {
        r.observed[p] = sample(key, t.hidden, p);
        probes();
      };
    if (tip) tipTrace.mount(get("Tip"));
    if (seen.length) document.getElementById("alDecide").onclick = decide;
    else if (!tip) document.getElementById("alHint").onclick = hint;
  }
  async function hint() {
    r.hint = true;
    const body = coachRequest(t, r.first, reason);
    const trace = tipTrace = analysis(get("Note"));
    trace.add("读取初判",subject(t)+" · "+Object.keys(t.initial).length+" 项公开读数");
    let reply = localCoach(body),
      source = "本地引导";
    if (online) {
      get("Note").textContent = "正在根据你的理由生成追问…";
      document
        .querySelectorAll("#aiLab .dgGrid button:not(#alNew)")
        .forEach((b) => (b.disabled = true));
      try {
        const stop = AbortSignal.any([signal, AbortSignal.timeout(7600)]);
        const res = await requestAI("/api/academy", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: stop,
        },trace);
        const data = await res.json();
        if (!res.ok || stop.aborted || !validCoach(body, data)) throw Error();
        reply = data;
        source = "在线 AI 追问";
      } catch {
        source = "在线不可用或未通过核验 · 本地引导";
      }
    }
    if (signal.aborted) return;
    trace.add("核对依据",reply.evidenceIds.map(id=>labels[id]+" "+read(id,t.initial[id])).join("、"));
    trace.finish("选择观测",probeName(t,reply.nextProbe),source === "在线 AI 追问");
    tip =
      tag(source) +
      "<p>你说“" +
      escape(reply.cue) +
      "”</p><p>" +
      reply.evidenceIds
        .map((id) => labels[id] + " " + read(id, t.initial[id]))
        .join("，") +
      "</p><h3>" +
      escape(reply.ask) +
      "</h3><p>建议观察　" +
      probeName(t, reply.nextProbe) +
      "</p>";
    probes();
  }
  function decide() {
    delete r.final;
    delete r.proof;
    render(
      lead() + table(t, r.observed),
      tag("03　/　对照证据") +
        "<h2>现在能定位吗？</h2>" +
        squares("final", [
          ...t.order.map((n) => [n, name(t, n)]),
          [0, "暂不判断"],
        ]) +
        "<h3>哪项读数能排除另一种可能？</h3>" +
        squares("proof", [
          ...Object.keys(r.observed).map((p) => [p, probeName(t, p)]),
          ["open", "没有充分依据"],
        ]) +
        '<div class="alActions">' +
        btn("Reveal", "核对结论", true) +
        btn("More", "继续补测") +
        "</div>",
    );
    document.getElementById("alMore").onclick = probes;
    document.getElementById("alReveal").onclick = () => {
      if (r.final == null || !r.proof) {
        get("Note").textContent = "请同时选择结论和依据。";
        return;
      }
      grade(r);
      finish(r);
    };
  }
}
