import { analysis } from "../analysis-ui.js";
import { requestAI } from "../ai-fetch.js";
import {
  auditRequest,
  resolveRequest,
  controlFor,
  validAsk,
  topics,
  planFor,
  classify,
  encode,
  decode,
} from "./director.js";
import { pack, inspect } from "./audit.js";
import { inspectBatch, describeGroup } from "./evidence-batch.js";
import examples from "./examples.json";
import { measure } from "./run.js";

import { startDiagnosis, diagnosisSheet } from "./diagnosis-view.js";
import { practice } from "./diagnosis.js";
import archive from "./coach-examples.json";
import { trial, labels } from "./diagnosis.js";
import { coachRequest, validCoach, localCoach } from "./diagnostic-coach.js";
function showCoaching(key) {
  clear();
  const v = key === "V";
  const renderCard = ({ subject, text, reply, meta }, i) => {
    const body = coachRequest(trial(subject, 0), 0, text);
    if (meta.status !== 200 || !validCoach(body, reply))
      return "<p>本条记录未通过核验。</p>";
    const local = localCoach(body).nextProbe;
    return (
      "<article>" +
      tag(
        "理由 " +
          (i + 1) +
          "　/　" +
          (local === reply.nextProbe ? "两路建议一致" : "两路建议不同"),
      ) +
      "<h3>“" +
      escape(text) +
      "”</h3><p>本地规则建议　" +
      labels[local] +
      "</p><p>在线 AI 建议　<b>" +
      labels[reply.nextProbe] +
      "</b></p><blockquote>" +
      escape(reply.ask) +
      '</blockquote><div class="alNote">原话摘录　“' +
      escape(reply.cue) +
      "”<br>依据　" +
      reply.evidenceIds.map((id) => labels[id]).join("、") +
      "<br>" +
      meta.ms +
      " ms　/　" +
      meta.totalTokens +
      " tokens</div></article>"
    );
  };
  screen(
    '<section class="alPage alWide">' +
      tag("真实追问档案　 /　 " + archive.date.slice(0, 10) + "　/　离线回放") +
      '<h2>初判相同，为什么追问不同？</h2><div class="alActions">' +
      btn("HistoryV", "V12 · 失火定位", v) +
      btn("HistoryM", "M01 · 续航辨识", !v) +
      btn("Edit", "返回实验室") +
      "</div><p>" +
      (v
        ? "每周期做功 11 次，最大间隔 120°。"
        : "小秒针在前 2 模拟秒转过 12°。") +
      '两次均先选第一个候选，只改变理由。下列为脚本构造的学生说法。</p><div class="alCards">' +
      archive.cases
        .filter((r) => r.subject === key)
        .map(renderCard)
        .join("") +
      '</div><p class="alNote">' +
      escape(archive.cases[0].meta.model) +
      "　·　版本 " +
      archive.commit +
      "。在线结果取自历史请求。本机重新运行规则，核对引文和可区分的观测。此处不发请求，不计入盲测记录。</p>" +
      btn(v ? "BlindV" : "BlindM", "用新条件亲自补测 →", true) +
      "</section>",
  );
}
import { startDesign, designSheet } from "./design-view.js";
import { makeSpec, modes } from "./measurement.js";
import { mountCoach } from "./claim-view.js";
import { practiceSpec, codeFor, describeDesign } from "./practice-design.js";
const exported = new WeakSet();
import { describeTransfer } from "./inquiry-transfer.js";
import { startResearch } from "./inquiry-view.js";
import { derivePractice, describeResearch } from "./inquiry-review.js";
import {showEvidence} from "./decision-view.js";
import {routeIntent} from "./intent-route.js";
import {startPhysics} from "./physics-view.js";
import {describePhysics,practiceSpecPhysics} from "./physics-review.js";
let physicsLog=[];
function physics(text="",practice=null){clear();startPhysics({main,signal:step(),escape,online:online&&useCloud,back:intro,records:physicsLog,practice},text)}
let researchLog = [];
function research(initial) {
  startResearch(
    {
      clear,
      step,
      screen,
      btn,
      escape,
      online: online && useCloud,
      room: () =>
        researchLog.length + designs.length + diagnoses.length + log.length <
        100,
      save: (r) => researchLog.push(r),
    },
    initial,
  );
}
let designs = [];
function design(spec, parent = null) {
  if (
    log.length + diagnoses.length + designs.length + researchLog.length >=
    100
  ) {
    screen(
      '<section class="alPage"><h2>已达到 100 轮</h2>' +
        btn("Data", "导出记录") +
        "</section>",
    );
    return;
  }
  startDesign(spec, {
    screen,
    clear,
    step,
    btn,
    tag,
    parent,
    attempt: parent ? 1 + designs.filter((x) => x.parent === parent).length : 0,
    finish(r) {
      designs.push(r);
      reportDesign();
    },
  });
}
function reportDesign() {
  clear();
  const r = designs.at(-1),
    v = modes[r.mode].subject === "V";
  const origin = r.parent ? designs.find((x) => x.roundId === r.parent) : r,
    code = codeFor(origin);
  screen(
    '<div class="alPage alWide mdResult">' +
      designSheet(r) +
      '<div id="mdCoach"></div><div class="alActions">' +
      btn(
        "NextDesign",
        (r.parent ? "同条件再练" : "换题复验") +
          " · " +
          modes[practiceSpec(code).mode].label +
          " →",
        true,
      ) +
      btn("SwapDesign", v ? "M01 · 选时刻" : "V12 · 选角度") +
      btn("SceneDesign", "延伸三维对照") +
      btn("New", "返回实验室") +
      '</div><div id="mdTools"></div></div>',
  );
  mountCoach(r, {
    signal: step(),
    online: online && useCloud,
    escape,
    editable: !exported.has(r),
  });
  $("NextDesign").onclick = () => design(practiceSpec(code), origin.roundId);
  document.getElementById("mdTools").innerHTML =
    '<div class="alNote">复练码　' +
    code +
    "　·　只有在本轮点复练才会关联原题。独立打开短码会开始新组。首次复练与后续分开统计。<br>共 " +
    designs.length +
    ' 轮自主设计。匿名记录只含结构化动作和首次解释检验标记，导出后该轮记录固定。</div><div class="alActions">' +
    btn("Data", "导出匿名记录") +
    btn("Save", "打印实验单") +
    "</div>";
  $("SwapDesign").onclick = () => design(makeSpec(v ? "clock" : "slot"));
  $("SceneDesign").onclick = () =>
    use(
      v
        ? r.mode === "slot"
          ? planFor("slot", r.pair.join("缸和") + "缸")
          : planFor("motion", "7缸")
        : planFor(r.mode === "clock" ? "power" : "dial", ""),
      "延伸三维对照 · 重新采样",
    );
}
let diagnoses = [];
function blind(key) {
  if (
    log.length + diagnoses.length + designs.length + researchLog.length >=
    100
  ) {
    screen(
      '<section class="alPage"><h2>已达到 100 轮</h2>' +
        btn("Data", "先导出记录") +
        "</section>",
    );
    return;
  }
  startDiagnosis(key, {
    screen,
    clear,
    step,
    btn,
    tag,
    escape,
    online: online && useCloud,
    finish(r) {
      diagnoses.push(r);
      reportBlind();
    },
  });
}
function reportBlind() {
  clear();
  const r = diagnoses.at(-1),
    v = r.key.startsWith("V");
  screen(
    '<div class="alPage">' +
      diagnosisSheet(r) +
      '<div class="alActions">' +
      btn("Cross", "换到 " + (v ? "M01" : "V12") + " 验证同一思路 →", true) +
      btn("Variant", "换条件复练") +
      btn("Bridge", v ? "用三维复查两缸时序" : "用三维复查调时和储能") +
      btn("New", "返回实验室") +
      '</div><div class="alActions">' +
      btn("Data", "导出匿名证据") +
      btn("Save", "打印 / 存 PDF") +
      '</div><p class="alNote">导出本次所有已提交的实验与盲测轮次，匿名文件不含原话。PDF 会保留常规实验问题。退出实验室前请保存。</p>' +
      (diagnoses.length > 1
        ? "<details><summary>回看前 " +
          (diagnoses.length - 1) +
          " 轮盲测</summary>" +
          diagnoses.slice(0, -1).map(diagnosisSheet).join("") +
          "</details>"
        : "") +
      "</div>",
  );
  $("Cross").onclick = () => blind(v ? "M" : "V");
  $("Variant").onclick = () =>
    blind(r.key.length === 1 ? r.key + "x" : r.key[0]);
  $("Bridge").onclick = () =>
    use(
      v
        ? planFor("slot", r.key === "V" ? "3缸和8缸" : "1缸和7缸")
        : planFor("dial", ""),
      "延伸对照 · 三维复查",
    );
}
import { crownState, consume, rotate } from "../watch/crown.js";
function durationPlan(p, text = "") {
  clear();
  screen(
    '<section class="alPage">' +
      tag("M01　/　续航推演 · " + encode(p)) +
      "<h2>从空储备上链 " +
      p.turns +
      " 圈能走多久？</h2><blockquote>" +
      escape(text) +
      "</blockquote><p>起始余量为零。表冠上链后松手，不调时、不暂停。只验证教学模型从上链到耗尽的模拟时长。</p>" +
      btn("Duration", "确认条件，开始推演", true) +
      btn("Edit", "返回修改") +
      '<div id="alSpent" role="status"></div></section>',
  );
  const trace = analysis($("Duration"));
  trace.add("初始条件","M01 · 空储备");
  trace.finish("控制变量","正向上链 "+p.turns+" 圈 · 连续走时");
  $("Duration").onclick = () => {
    const s = crownState();
    consume(s, s.reserve);
    rotate(s, p.turns);
    const added = s.reserve;
    const spent = consume(s, 600);
    $("Spent").innerHTML =
      '<div class="alBand"><h2>' +
      spent +
      " 模拟秒</h2><p>上链后储备 " +
      added +
      " 秒，连续运行 " +
      spent +
      " 秒后剩余 " +
      s.reserve +
      " 秒。每圈增加 60 模拟秒，不能据此推断实体表的续航。</p></div>";
    const measured = analysis($("Duration"));
    measured.add("模拟上链",p.turns+" 圈 · 储备 "+added+" 秒");
    measured.finish("连续走时","消耗 "+spent+" 秒 · 剩余 "+s.reserve+" 秒");
    $("Duration").disabled = true;
  };
}
const root = document.createElement("dialog");
root.id = "aiLab";
root.setAttribute("aria-label", "AI 反证实验室");
root.innerHTML =
  '<div class="alHead"><b>ATOM　<span> / </span>　反证实验室</b><button id="alExit">回展厅</button></div><div class="alMain"></div>';
document.body.append(root);
const main = root.lastElementChild;
const $ = (id) => root.querySelector("#al" + id);
const online = pages === null;
let task,
  active,
  log = [],
  user = "",
  suggestion,
  source,
  excerpt,
  ask = "",
  useCloud = true;
const escape = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const btn = (key, text, primary = false) =>
  '<button id="al' +
  key +
  '" class="' +
  (primary ? "alGo" : "") +
  '">' +
  text +
  "</button>";
const tag = (t) => '<div class="alTag">' + t + "</div>";
const name = (n) => (n === "watch" ? "M01 · 机械表" : "V12 · " + n + " 缸");
function clear() {
  active?.abort();
  main.replaceChildren();
  main.scrollTop = 0;
}
function screen(html) {
  main.innerHTML = html;
  main.scrollTop = 0;
  const title = main.querySelector("h2");
  if (title) {
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  }
}
function step() {
  active?.abort();
  active = new AbortController();
  return active.signal;
}
function questionBox(value, follow = false) {
  return (
    '<label for="alInput">' +
    (follow
      ? "你怎么解释这个结果？写下理由，再设计一项复验。"
      : "想验证什么？可以改写问题、换缸号。") +
    '</label><textarea id="alInput" maxlength="160" rows="2" placeholder="例如，为什么活塞还在动却没有燃烧？">' +
    escape(value) +
    '</textarea><div class="alActions">' +
    btn("Plan", follow ? "按解释设计复验 →" : "生成实验方案 →", true) +
    '</div><div class="alNote">' +
    (online
      ? '<label><input id="alCloud" type="checkbox" ' +
        (useCloud ? "checked" : "") +
        "> 在线 AI 规划</label>　只发送输入文字和上一题类型，请勿填写隐私。可取消勾选。"
      : "离线模式 · 本地文本匹配与规则规划，不上传输入。") +
    '</div><div id="alMsg" role="status"></div>'
  );
}
function intro() {
  clear();
  task = null;
  screen(
    '<div class="alGrid"><section>' +
      tag("01　/　提出假设") +
      "<h2>用一句话，<br>让机器做个实验。</h2><p>提出一个判断。系统选择对照条件，驱动三维教学模型，再把读数交给你检验。</p>" +
      questionBox(user || topics.both.sample) +
      '<div class="axExamples"><span>换一道题</span><button id="alQuickV">V12 · 只测一次</button><button id="alQuickM">M01 · 等待与上链</button><button id="alQuickD">校表 · 换测点</button></div>' +
      '<div class="alActions">' +
      btn("ExamplesBtn", "5 次 AI 规划回放") +
      btn("CoachHistory", "对照 4 次真实 AI 追问") +
      "</div>" +
      '<details><summary>已有实验码或复练码？</summary><input id="alCode" placeholder="slot.3.8 或 train.M" maxlength="12">' +
      btn("Open", "载入方案") +
      '</details><details><summary>教师复核 · 导入匿名实验记录</summary><p>本机重算，支持最多 30 份 .atom.json 文件，每份最多 2 MB。不上传。</p><input type="file" id="alImport" accept=".json" multiple></details>' +
      (designs.length ? btn("LastDesign", "返回自主设计记录") : "") +
      (diagnoses.length ? btn("LastBlind", "返回盲测记录") : "") +
      (log.length ? btn("Back", "返回本轮记录") : "") +
      '</section><section class="alExamples">' +
      btn("Physics","物理诊断室　/　V12 缸压 · M01 校表")+
      btn("Research", "AI 自主研究　/　自定条件 · 找反例 · 动态规划") +
      '<div class="dgEntrance mdTop">' +
      tag("自主设计　 /　只测一次") +
      '<div class="alActions">' +
      btn("DesignV", "V12 · 选角度 →") +
      btn("DesignM", "M01 · 选时刻 →") +
      "</div></div>" +
      '<div class="dgEntrance">' +
      tag("自由探索　 /　允许多次补测") +
      '<div class="alActions">' +
      btn("BlindV", "V12 · 哪个缸失火？", true) +
      btn("BlindM", "M01 · 上了几圈链？") +
      "</div></div>" +
      tag("从一个争议开始") +
      Object.entries(topics)
        .map(
          ([k, t], i) =>
            '<button data-topic="' +
            k +
            '"><span>0' +
            (i + 1) +
            "　" +
            t.title +
            "</span>" +
            t.sample +
            "</button>",
        )
        .join("") +
      "</section></div>",
  );
}
async function propose() {
  const input = $("Input");
  const text = input.value.trim(),
    cloud = $("Cloud")?.checked;
  const msg = $("Msg");
  if (!text) {
    msg.textContent = "先输入一句话，或点选一个例子。";
    return;
  }
  const previous = input.closest(".alReflect") ? log.at(-1)?.task.id : null;
  useCloud = Boolean(cloud);
  ask = "";
  const signal = step();
  const local = classify(text);
  const early = auditRequest(text);
  const trace = analysis(msg);
  trace.add("匹配主题",topics[local.intent]?.title || "未找到明确的本地主题");
  if (early?.plan?.id === "duration") {
    user = text;
    return durationPlan(early.plan, text);
  }
  const buttons = main.querySelectorAll("button,input,textarea");
  buttons.forEach((b) => (b.disabled = true));
  let id = local.intent;
  source = "本地匹配";
  excerpt = "";
  suggestion = null;
  if (cloud && !early) {
    msg.textContent = "正在理解问题，选择要控制的变量…";
    try {
      const stop = AbortSignal.any([signal, AbortSignal.timeout(7000)]);
      const res = await requestAI("/api/academy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "director",
          reason: text,
          ...(previous ? { topic: previous } : {}),
        }),
        signal: stop,
      },trace);
      if (res.status !== 200) throw Error();
      const r = await res.json();
      if (
        stop.aborted ||
        r.basis !== "director" ||
        typeof r.focus !== "string" ||
        !(Object.hasOwn(topics, r.focus) || r.focus === "unknown") ||
        typeof r.cue !== "string" ||
        !r.cue.trim() ||
        !text.includes(r.cue) ||
        !validAsk(r.focus, r.ask)
      )
        throw Error();
      id = r.focus;
      excerpt = r.cue;
      ask = r.ask;
      source = "在线 AI 规划";
      trace.add("核对原话","“"+r.cue+"” · 追问格式通过");
      if (local.intent !== id && Object.hasOwn(topics, local.intent))
        suggestion = local.intent;
    } catch {
      source = "在线未返回有效方案 · 本地回退";
    }
  }
  if (signal.aborted) return;
  buttons.forEach((b) => (b.disabled = false));
  user = text;
  if (id === "unknown" && suggestion) {
    id = suggestion;
    suggestion = null;
    excerpt = ask = "";
    source = "在线未识别 · 本地建议，请核对";
  }
  const resolved = resolveRequest(text, id);
  if (
    resolved.status !== "ready" &&
    !(suggestion && resolveRequest(text, suggestion).plan)
  ) {
    trace.finish("核对条件",resolved.message,source === "在线 AI 规划");
    msg.textContent = "未启动实验 · " + resolved.message;
    if (resolved.alternative?.startsWith("duration.")) {
      msg.insertAdjacentHTML("beforeend", btn("Zero", "查看空储备方案"));
      $("Zero").onclick = () =>
        durationPlan(decode(resolved.alternative), text);
    }
    if (resolved.alternative === "blind")
      msg.insertAdjacentHTML("beforeend", btn("BlindM", "进入 M01 续航盲测"));
    if (resolved.alternative === "slot") {
      const alt = planFor("slot", text);
      if (alt) {
        msg.insertAdjacentHTML(
          "beforeend",
          btn("Separate", "查看分两次比较的替代方案"),
        );
        $("Separate").onclick = () => use(alt, "已改为分别失火");
      }
    }
    return;
  }
  if (id === "unknown") {
    trace.finish("核对条件","需补充具体的观测对象");
    msg.textContent =
      source +
      " · 暂时无法确定对照条件。请说明活塞、失火、调时或储备方面的具体问题。";
    return;
  }
  if (suggestion && resolveRequest(text, suggestion).plan) {
    const a = resolved.plan,
      b = resolveRequest(text, suggestion).plan;
    screen(
      '<section class="alPage">' +
        tag("两种理解　/　请确认") +
        "<h2>你更想验证哪件事？</h2><blockquote>" +
        escape(user) +
        "</blockquote>" +
        (a
          ? btn("PickAI", "在线 AI · " + topics[id].title, true)
          : "<p>在线方案无法满足指定缸号。</p>") +
        btn("PickLocal", "本地匹配 · " + topics[suggestion].title) +
        btn("Edit", "修改问题") +
        "</section>",
    );
    trace.finish("核对方案","本地与在线理解不同，等待选择",true);
    trace.mount($("PickLocal"));
    if (a)
      $("PickAI").onclick = () => {
        task = a;
        suggestion = null;
        proposal();
      };
    $("PickLocal").onclick = () => {
      task = b;
      suggestion = null;
      excerpt = ask = "";
      source = "手动选择本地建议";
      proposal();
    };
    return;
  }
  task = resolved.plan;
  if (!task) {
    trace.finish("核对条件","请核对目标缸号");
    msg.textContent =
      "请核对方案与缸号。可指定 1–12 缸，定位实验最多比较两个不同气缸。";
    return;
  }
  proposal(trace);
}
function proposal(trace = analysis()) {
  const t = topics[task.id];
  screen(
    '<section class="alPage">' +
      tag("02　/　选择对照　 · 　" + source) +
      "<h2>" +
      t.title +
      "</h2>" +
      (user ? "<blockquote>" + escape(user) + "</blockquote>" : "") +
      (excerpt
        ? "<p>AI 关注的原话　<b>“" + escape(excerpt) + "”</b></p>"
        : "") +
      (ask ? "<p><b>AI 追问</b>　" + escape(ask) + "</p>" : "") +
      '<div class="alBand">' +
      tag(task.targets.map(name).join("　→　")) +
      "<h3>" +
      controlFor(task) +
      "</h3><p>初态　" +
      auditRequest("", task).initial +
      "　·　改变　" +
      auditRequest("", task).variable +
      "</p><h3>本次测量　" +
      t.check +
      "</h3><p>请确认这是你想验证的问题。AI 可提出追问与对照方案，缸号取自输入或默认值，读数由本机生成。</p></div><h3>你的预测" +
      '</h3><div class="alActions">' +
      btn("Yes", "是，开始验证", true) +
      btn("No", "否，开始验证") +
      btn("Maybe", "不确定，先观察") +
      '</div><div class="alActions">' +
      btn("Edit", "修改问题") +
      (suggestion && planFor(suggestion, user)
        ? btn("Alt", "改用本地建议 · " + topics[suggestion].title)
        : "") +
      (log.length ? btn("Back", "返回记录") : "") +
      "</div></section>",
  );
  const audit = auditRequest("",task);
  trace.mount(main.querySelector(".alBand"));
  trace.add("确认对象",task.targets.map(name).join(" → "));
  trace.add("控制变量",audit.initial+" · "+audit.variable);
  trace.finish("选取读数",t.check,source === "在线 AI 规划");
}
async function run(prediction) {
  const roundId = crypto.randomUUID();
  const signal = step(),
    results = [],
    samples = [];
  screen(
    '<div class="alRun"><div id="alScene"></div><aside>' +
      tag("03　/　三维模型实测") +
      "<h2>" +
      topics[task.id].title +
      '</h2><div id="alTrail"></div><div class="alBand" role="status"><h3 id="alNow"></h3><p id="alRead"></p></div>' +
      btn("Cancel", "中止实验") +
      "</aside></div>",
  );
  try {
    for (const target of task.targets) {
      $("Trail").innerHTML = task.targets
        .map(
          (n, i) =>
            '<p class="' +
            (i === results.length ? "alOn" : "") +
            '">' +
            (i < results.length ? "✓ " : "0" + (i + 1) + "　") +
            name(n) +
            "</p>",
        )
        .join("");
      const update = (action, read) => {
        if (!signal.aborted) {
          $("Now").textContent = action;
          $("Read").textContent = read;
        }
      };
      update("加载 " + name(target), "正在准备三维场景…");
      const result = await measure(
        target,
        $("Scene"),
        signal,
        update,
        task.minutes,
      );
      if (signal.aborted) return;
      results.push(result.result);
      samples.push(result.shots);
    }
    if (
      log.length + diagnoses.length + designs.length + researchLog.length >=
      100
    )
      throw Error("单次最多保存 100 轮。请返回记录，导出后退出。");
    log.push({
      roundId,
      task,
      results,
      samples,
      user,
      prediction,
      source,
      excerpt,
      ask,
    });
    review();
  } catch (e) {
    if (signal.aborted) return;
    screen(
      '<section class="alPage"><h2>这组数据不能作为证据</h2><p role="alert">' +
        escape(e.message) +
        "</p>" +
        btn("Cancel", "回到方案，重新验证", true) +
        "</section>",
    );
  }
}
function evidence(r) {
  if (r.n) {
    const strip = Array.from(
      { length: 12 },
      (_, i) =>
        '<span class="' +
        (i * 60 === r.missing ? "alMiss" : "") +
        '">' +
        (i * 60 === r.missing ? "×" : i * 60 + "°") +
        "</span>",
    ).join("");
    return (
      "<article>" +
      tag("V12　/　" + r.n + " 缸") +
      "<h3>" +
      r.normalCount +
      " → " +
      r.count +
      " 次做功　·　缺口 " +
      r.missing +
      '°</h3><div class="alPulse">' +
      strip +
      "</div><p>缺口前后 " +
      r.neighbors.join("° → ") +
      "°，间隔 " +
      r.gap +
      "°。" +
      (r.missing === 0 ? " 跨越周期零点。" : "") +
      "</p><table><thead><tr><th>销高</th><th>正常</th><th>失火</th></tr></thead><tbody>" +
      r.angles
        .map(
          (a, i) =>
            "<tr><td>" +
            a +
            "°</td><td>" +
            r.normal[i].toFixed(4) +
            "</td><td>" +
            r.failed[i].toFixed(4) +
            "</td></tr>",
        )
        .join("") +
      "</tbody></table></article>"
    );
  }
  return (
    "<article>" +
    tag("M01　/　松手后") +
    "<h3>调时 +" +
    r.minutes +
    " 分钟　·　储备仍为 " +
    r.reserve +
    " 秒</h3><p>上链一圈补充 " +
    r.added +
    " 模拟秒。分别采集运行和软件暂停两个窗口。</p><table><thead><tr><th>状态</th><th>观测时长</th><th>余量 / 秒</th><th>释放</th><th>转角</th></tr></thead><tbody>" +
    [r.moving, r.still]
      .map(
        (s, i) =>
          "<tr><td>" +
          (i ? "暂停" : "运行") +
          "</td><td>" +
          (s.wallMs / 1000).toFixed(2) +
          " s</td><td>" +
          s.reserveStart.toFixed(1) +
          "→" +
          s.reserveEnd.toFixed(1) +
          "</td><td>" +
          s.beats +
          " 次</td><td>" +
          s.angle.toFixed(1) +
          "°</td></tr>",
      )
      .join("") +
    "</tbody></table><p>暂停是软件对照，不代表真实故障。</p></article>"
  );
}
const answers = ["否", "是", "尚不确定"];
function sheet(x, i) {
  const t = topics[x.task.id];
  const status =
    x.prediction === 2
      ? "已观察"
      : x.prediction === Number(t.correct)
        ? "与观察一致"
        : "出现反例";
  return (
    '<section class="alSheet">' +
    tag(
      "实验 " +
        (i + 1) +
        "　/　" +
        x.source +
        "　 · 　复验码 " +
        encode(x.task),
    ) +
    "<h2>" +
    t.title +
    "</h2>" +
    (x.user ? "<blockquote>" + escape(x.user) + "</blockquote>" : "") +
    (x.ask ? "<p>AI 追问　" + escape(x.ask) + "</p>" : "") +
    "<p>" +
    t.check +
    "　预测 <b>" +
    answers[x.prediction] +
    '</b></p><div class="alCards">' +
    x.results.map(evidence).join("") +
    '</div><div class="alVerdict"><b>' +
    status +
    "　·　" +
    (t.correct ? "是" : "否") +
    "</b>　" +
    t.why +
    "</div></section>"
  );
}
function review() {
  clear();
  const x = log.at(-1);
  const next = {
    both: x.prediction === 1 ? "power" : "slot",
    motion: "slot",
    slot: "motion",
    power: "dial",
    dial: "power",
  }[x.task.id];
  const n = x.results[0].n;
  const choice =
    next === "slot"
      ? planFor(next, n + "缸")
      : next === "motion"
        ? planFor(next, x.results[1].n + "缸")
        : planFor(next, "");
  const wrong =
    x.prediction !== 2 && x.prediction !== Number(topics[x.task.id].correct);
  screen(
    '<div class="alPage alWide">' +
      sheet(x, log.length - 1) +
      '<div class="alActions">' +
      btn(
        "Transfer",
        (wrong ? "换个条件再试" : "继续验证") +
          " · " +
          topics[next].title +
          " →",
        true,
      ) +
      btn("Again", "重跑本题") +
      btn("Save", "打印 / 存 PDF") +
      btn("Data", "导出匿名证据") +
      btn("New", "新问题") +
      '</div><p class="alNote">在实验室输入复验码即可重建条件，重新采样。复验码不含读数。匿名证据含本次各轮读数与预测，PDF 包含输入原话。退出后清空。</p>' +
      (log.length > 1
        ? '<details id="alHistory"><summary>查看之前的 ' +
          (log.length - 1) +
          " 轮实验</summary>" +
          log.slice(0, -1).map(sheet).join("") +
          "</details>"
        : "") +
      '<section class="alReflect">' +
      questionBox("", true) +
      "</section></div>",
  );
  $("Transfer").onclick = () => use(choice, "根据本轮预测推荐");
}
function use(p, origin) {
  task = p;
  source = origin;
  ask = "";
  user = "";
  excerpt = "";
  suggestion = null;
  proposal();
}
main.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b || b.disabled) return;
  if (b.dataset.topic) {
    $("Input").value = topics[b.dataset.topic].sample;
    $("Input").focus();
    return;
  }
  if(b.id.startsWith("px"))return;
  const id = b.id.slice(2);
  if (id === "CoachHistory" || id === "HistoryV" || id === "HistoryM")
    return showCoaching(id === "HistoryM" ? "M" : "V");
  if (id === "ExamplesBtn") {
    screen(
      '<section class="alPage">' +
        tag("AI 规划档案　/　2026.12.24") +
        "<h2>同一句话，机器会怎么验证？</h2><p>下列追问来自五次真实接口测试。选择一条载入历史方案。系统不会重新请求模型，三维场景会在你的设备上重新采样。</p>" +
        btn("Edit", "返回输入") +
        examples
          .map(
            ({ request, data, model, ms, tokens }, i) =>
              "<article>" +
              tag("0" + (i + 1) + "　/　" + topics[data.focus].title) +
              "<h3>" +
              escape(request.reason) +
              "</h3><p>AI 追问　" +
              escape(data.ask) +
              '</p><p class="alNote">' +
              escape(model) +
              "　 · 　" +
              ms +
              " ms　 · 　" +
              tokens +
              " tokens</p>" +
              btn("Example" + i, "复验这组条件 →", true) +
              "</article>",
          )
          .join("") +
        "</section>",
    );
    examples.forEach(({ request, data }, i) => {
      $("Example" + i).onclick = () => {
        task = planFor(data.focus, request.reason);
        source = "历史 AI 规划 · 2026.12.24 / 本次重新采样";
        user = request.reason;
        excerpt = data.cue;
        ask = data.ask;
        suggestion = null;
        proposal();
      };
    });
    return;
  }
  if (id === "BlindV" || id === "BlindM") return blind(id.at(-1));
  if (id === "DesignV" || id === "DesignM")
    return design(makeSpec(id === "DesignV" ? "slot" : "clock"));
  if (id === "LastDesign") return reportDesign();
  if (id === "Open") {
    const spec = practiceSpec($("Code").value.trim());
    if (spec) return design(spec);
    const variant = practice($("Code").value.trim());
    if (variant) return blind(variant);
    const p = decode($("Code").value.trim());
    if (p?.id === "duration") return durationPlan(p);
    if (p) use(p, "复验码");
    else $("Msg").textContent = "实验码无效，请检查类型与缸号。";
  }
  if(id==="Physics")return physics();
  if (id === "Research") return research();
  if(["QuickV","QuickM","QuickD"].includes(id)){
   $("Input").value=({QuickV:"V12 的 3 缸或者 8 缸失火，只能测一次燃烧，选什么角度能分清？",QuickM:"M01 从零开始，先上链一圈再等30秒，与先等30秒再上链一圈，剩余储备相同吗？",QuickD:"M01 初始快3秒与每天快12秒，第六小时读数一样，还能怎么区分？"})[id];
   $("Input").focus();return;
  }
  if (id === "Plan") {
    const t = $("Input").value.trim();
 user=t;
 useCloud=Boolean($("Cloud")?.checked);
 const intent=routeIntent(t);
 if(intent.kind==="research")return research({text:t});
 if(intent.kind==="down"||intent.kind==="drift"){clear();return showEvidence(intent,t,{screen,btn,escape,physics})}
 if(intent.kind==="case"){location.hash="case-m";return}
 if(intent.kind==="clarify"){
   $("Msg").innerHTML='要隐藏故障做盲测，还是观察已知失火？<button id="pickSim">观察失火</button><button id="pickTest">隐藏工况</button>';
   $("Msg").querySelector("#pickSim").onclick=()=>physics("V12 第"+intent.cylinder+"缸，失火，计算缸压");
   $("Msg").querySelector("#pickTest").onclick=()=>physics(t);
   return;
 }
 if(intent.kind==="guard"){$("Msg").textContent=intent.reason||"未启动实验 · 请核对机型、数值和单位。实物数据或冲突条件无法推断。";return}
 if(intent.kind==="physics")return physics(t);
    if (
      /活塞.{0,25}方向.{0,15}冲程|(?:最多|只|四次|两次).{0,18}(?:次|保证).{0,18}(?:走停|失火|确定|保证)|初始储备.{0,30}(?:上链|拨快).{0,28}(?:先|再)|观察.{0,6}走停.{0,20}几圈/.test(
        t,
      )
    )
      return research({ text: t });
    propose();
  }
  if (id === "Edit") intro();
  if (id === "Alt") {
    const alt = suggestion;
    task = planFor(alt, user);
    source = "手动选择本地建议";
    suggestion = null;
    excerpt = "";
    proposal();
  }
  if (id === "Cancel") {
    clear();
    proposal();
  }
  if (id === "LastBlind") reportBlind();
  if (id === "Back") review();
  if (["Yes", "No", "Maybe"].includes(id)) run({ Yes: 1, No: 0, Maybe: 2 }[id]);
  if (id === "Again") use(log.at(-1).task, "重跑实验");
  if (id === "New") {
    user = document.getElementById("irText")?.value.trim()||"";
    intro();
  }
  if (id === "Data") {
    const data = pack(log, diagnoses, designs, researchLog);
    try {
      inspect(data);
    } catch {
      const m = main.querySelector(".alNote");
      m.textContent = "记录校验失败，请重新采样。";
      return;
    }
    const a = document.createElement("a");
    a.download =
      "ATOM-" +
      (researchLog.length
        ? "research"
        : designs.length
          ? "design"
          : diagnoses.length
            ? "diagnosis"
            : encode(log.at(-1).task)) +
      ".atom.json";
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(data)], { type: "application/json" }),
    );
    designs.forEach((r) => exported.add(r));
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
  if (id === "Save") {
    const paper = document.createElement("div");
    paper.id = "alPaper";
    paper.innerHTML = log
      .map(
        (x, i) =>
          "<div>" +
          tag("ATOM　 /　 反证实验室　·　教学模拟") +
          sheet(x, i) +
          "<p>复验方法　打开反证实验室，输入上方复验码。各轮重新运行，不保存个人信息。</p></div>",
      )
      .join("");
    paper.innerHTML += diagnoses
      .map((r) => "<div>" + diagnosisSheet(r) + "</div>")
      .join("");
    paper.innerHTML += designs
      .map((r) => "<div>" + designSheet(r) + "</div>")
      .join("");
    root.append(paper);
    try {
      window.print();
    } finally {
      paper.remove();
    }
  }
});
main.addEventListener("change", async (e) => {
  if (e.target.id === "alCloud") useCloud = e.target.checked;
  if (e.target.id !== "alImport") return;
  const files = [...e.target.files];
  if (!files.length) return;
  if (files.length > 30) {
    $("Msg").textContent = "一次最多导入 30 份。";
    return;
  }
  const signal = step(),
    contents = [];
  for (const f of files) {
    contents.push(f.size > 2e6 ? null : await f.text().catch(() => null));
    if (signal.aborted || !e.target.isConnected) return;
  }
  const {
    stats,
    designs: practiceGroups,
    physics:physical, research: studies,
    transfer,
    groups,
    bad,
    experiments: rows,
    rows: responses,
  } = inspectBatch(contents);
  screen(
    '<section class="alPage">' +
      tag("教师复核　/　仅本机重算") +
      '<h2>哪些判断值得再做一次？</h2><p id="alStats">' +
      stats +
      "</p>" +
      (bad.length ? "<p>未计入文件序号　" + bad.join("、") + "</p>" : "") +
      '<p class="alNote">按轮次统计。旧版没有轮次编号，等值记录先计首份，余项待确认。同一编号有不同记录时全部隔离。只核验内部一致性，不能证明来源、人数或学习效果。</p>' +
(physical.length?"<h3>物理诊断 · 跨机预测</h3>":"")+physical.map((r,i)=>'<article><p>'+escape(describePhysics(r))+'</p><p>'+escape(r.physics.history.map(z=>z.point+(r.physics.spec.model==="V"?"°":" h")+" → "+z.value).join("　"))+'　± '+r.physics.spec.epsilon+(r.physics.spec.model==="V"?" bar":" 秒")+'</p><button id="pxTeach'+i+'">换机复练</button></article>').join("")+
      (studies.length
        ? "<h3>开放实验　·　学生预测和研究观摩分开核对</h3><p>" +
          describeTransfer(transfer) +
          "</p>"
        : "") +
      studies
        .map(
          (x, i) =>
            "<article><p>" +
            describeResearch(x) +
            "</p>" +
            btn("Study" + i, "载入条件") +
            btn("StudyNew" + i, "布置变式") +
            "</article>",
        )
        .join("") +
      (practiceGroups.length
        ? "<h3>自主设计 · 首次复练</h3><p>逐轮重算。独立输入短码仅布置题目，原题和后续练习需在同次会话内关联。缺失、重复序号或不匹配的复练单列。</p>"
        : "") +
      practiceGroups
        .map(
          (g, i) =>
            '<article><p id="mdSummary' +
            i +
            '">' +
            describeDesign(g) +
            "</p><p>建议任务　" +
            modes[practiceSpec(g.code).mode].task +
            '</p><input aria-label="自主设计复练码" id="mdToken' +
            i +
            '" readonly value="' +
            g.code +
            '">' +
            btn("Issue" + i, "复制复练码") +
            btn("Practice" + i, "打开练习", true) +
            "<details><summary>逐轮证据 · " +
            g.traces.length +
            " 轮</summary>" +
            g.traces
              .map((t) => "<h3>" + t.label + "</h3>" + designSheet(t.r))
              .join("") +
            "</details></article>",
        )
        .join("") +
      groups
        .map(
          (g, i) =>
            "<article><h3>" +
            g.model +
            "　/　" +
            g.label +
            "</h3><p>" +
            describeGroup(g) +
            '</p><p class="alNote">' +
            (g.model === "V12"
              ? "变式改为 1、7 缸，检查跨零点时序。"
              : "观察窗口延长到 75 模拟秒。") +
            '每次重新抽取隐藏条件。复练码只指定题型。</p><input aria-label="复练码" id="alToken' +
            i +
            '" readonly value="' +
            g.code +
            '">' +
            btn("Copy" + i, "复制复练码") +
            btn("Train" + i, "立即复练", true) +
            btn("Transfer" + i, "只测一次 · " + g.precise) +
            btn("Inspect" + i, "逐轮看依据") +
            '<div id="alTrace' +
            i +
            '"></div>' +
            "</article>",
        )
        .join("") +
      rows
        .map(
          (r) =>
            "<article><h3>" +
            r.title +
            "</h3><p>预测一致 " +
            r.consistent +
            "　出现反例 " +
            r.different +
            "　先观察 " +
            r.observed +
            "</p>" +
            btn("Repeat" + r.id, "载入对照 · " + r.code) +
            "</article>",
        )
        .join("") +
      btn("New", "返回实验室") +
      "</section>",
  );
  physical.forEach((r,i)=>document.getElementById("pxTeach"+i).onclick=()=>physics("",practiceSpecPhysics(r)));
  studies.forEach(({ inquiry: r }, i) => {
    $("Study" + i).onclick = () => research({ plan: r.plan, source: "edited" });
    $("StudyNew" + i).onclick = () =>
      research({ plan: derivePractice(r.plan), source: "practice" });
  });
  practiceGroups.forEach((g, i) => {
    $("Practice" + i).onclick = () => design(practiceSpec(g.code));
    $("Issue" + i).onclick = async (event) => {
      const b = event.currentTarget,
        f = document.getElementById("mdToken" + i);
      try {
        await navigator.clipboard.writeText(g.code);
        b.textContent = "已复制";
      } catch {
        f.select();
        b.textContent = "已选中，请手动复制";
      }
    };
  });
  groups.forEach((g, i) => {
    $("Transfer" + i).onclick = () => design(practiceSpec(g.precise));
    const rounds = responses.filter(
      (x) =>
        x.blind &&
        x.blind.key.startsWith(g.model[0]) &&
        (x.result.weak || "无明确误解") === g.label,
    );
    const trace = $("Trace" + i),
      toggle = $("Inspect" + i);
    function detail(n) {
      trace.innerHTML =
        '<div class="alActions">' +
        tag("本组第 " + (n + 1) + " / " + rounds.length + " 轮") +
        (n > 0 ? btn("PrevTrace" + i, "上一轮") : "") +
        (n + 1 < rounds.length ? btn("NextTrace" + i, "下一轮") : "") +
        "</div>" +
        diagnosisSheet(rounds[n].blind);
      if (n > 0) $("PrevTrace" + i).onclick = () => detail(n - 1);
      if (n + 1 < rounds.length)
        $("NextTrace" + i).onclick = () => detail(n + 1);
    }
    toggle.onclick = () => {
      if (trace.childElementCount) {
        trace.replaceChildren();
        toggle.textContent = "逐轮看依据";
      } else {
        detail(0);
        toggle.textContent = "收起记录";
      }
    };
    $("Train" + i).onclick = () => blind(practice(g.code));
    $("Copy" + i).onclick = async (event) => {
      const b = event.currentTarget,
        field = $("Token" + i);
      try {
        await navigator.clipboard.writeText(g.code);
        b.textContent = "已复制";
      } catch {
        field.select();
        b.textContent = "已选中，请手动复制";
      }
    };
  });
  for (const r of rows)
    $("Repeat" + r.id).onclick = () => use(decode(r.code), "教师复核");
});
function route() {
  if (location.hash !== "#inquiry") {
    if (root.open) {
      clear();
      root.close();
      log = [];
      diagnoses = [];
      designs = [];
      researchLog = [];physicsLog=[];
      ask = "";
      user = "";
      task = null;
      suggestion = null;
      excerpt = "";
    }
  } else if (!root.open) {
    root.showModal();
    const incoming=window.atomPhysicalDraft;
    delete window.atomPhysicalDraft;
    if(incoming)physics(incoming);else intro();
  }
}
$("Exit").onclick = () => {
  location.hash = "home";
};
root.oncancel = (e) => {
  e.preventDefault();
  $("Exit").click();
};
window.addEventListener("hashchange", route);
route();
