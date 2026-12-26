import { makeCase, compare, change, readPoint } from "./guided-case.js";
import { classroom } from "./classroom.js";
import { generate, witness } from "./case-search.js";
const seen = new Set(),
  paused = new Map();
import {
  inspectTrace,
  tally,
  makeTrace,
  skillFocus,
  lessonExamples,
} from "./learning-trace.js";
import { choices, decision, probe } from "./physics-policy.js";
import { defaults } from "./physics-model.js";
import { linkScene } from "./physics-scene.js";
import {
  reviewExample,
  verifyEvolution,
  examples,
  cloud,
  recommend,
} from "./decision-review.js";
import { num, sign } from "./physics-plot.js";
const desk = document.createElement("dialog");
desk.id = "caseDesk";
desk.setAttribute("aria-label", "双机探究");
document.body.append(desk);
const $ = (k) => desk.querySelector("#gd" + k),
  on = (k, f) => {
    if ($(k)) $(k).onclick = f;
  };
const btn = (id, text, cls = "") =>
  '<button type="button" id="gd' +
  id +
  '" class="' +
  cls +
  '">' +
  text +
  "</button>";
const name = (m) => (m === "V" ? "V12" : "M01");
const other = (m) => (m === "V" ? "M" : "V");
const unit = (m) => (m === "V" ? " bar" : " 秒");
const label = (m, x) => (m === "V" ? sign(x, 0) + "°" : "第 " + x + " 小时");
const value = (m, y) => (m === "V" ? num : sign)(y, 3) + unit(m);
const select = (arr) =>
  arr[crypto.getRandomValues(new Uint32Array(1))[0] % arr.length];
const src = {
  cloud: "在线 AI 选点 · 本机已核验",
  fallback: "在线未采用 · 本机重新规划",
  local: "本机规划 · 物理复算",
  manual: "自主测量",
};
let demoRows = [],
  showDemo = false;
let ctx,
  round,
  book = [],
  archive = "V",
  stage,
  job,
  loaded = [],
  err = "",
  last = null;
const online = pages === null;
let connected = online;
const traceLabel = {
  skipped: "跳过首选",
  assisted: "查看提示",
  repeat: "改题复练",
  independent: "独立选择",
};
function stop() {
  stage?.abort();
  job?.abort();
  stage = new AbortController();
}
function shell(title, contents, nav = "") {
  stop();
  if (!desk.open) desk.showModal();
  desk.innerHTML =
    '<div class="gdNav"><a class="gdWord" id="gdLobby" href="#experiments">‹ 实验室</a><span>' +
    title +
    "</span><div>" +
    (nav ||
      (round
        ? '<a class="gdBack" href="#case-' +
          round.c.spec.model.toLowerCase() +
          '">返回实验</a>'
        : "")) +
    '<a href="#case-archive" id="gdHistory">AI 原案</a><a href="#case-learn" id="gdTeach">学习记录</a><a href="#home" id="gdHome">回展厅 ×</a></div></div><div class="gdMain">' +
    contents +
    "</div>";
  desk.scrollTop = 0;
}
function focus(k) {
  const e = $(k);
  if (e) {
    e.tabIndex = -1;
    e.focus({ preventScroll: true });
    if (
      e.getBoundingClientRect().bottom > innerHeight ||
      e.getBoundingClientRect().top < 0
    )
      e.scrollIntoView({ block: "start" });
  }
}
function plate(m) {
  return document
    .querySelector(m === "V" ? ".engine img" : ".watch img")
    .cloneNode();
}
function refresh(m, prior = null, c = null, repeat = false) {
  if (round && round.c.spec.model !== m && !round.answer)
    paused.set(round.c.spec.model, round);
  paused.delete(m);
  const from = ctx?.model === m ? ctx : null;
  round = {
    c:
      c ||
      makeCase(
        m,
        m === "V" ? select([0, 1, 2]) : select([0, 1]),
        from?.cylinder || 1,
      ),
    pick: null,
    firstPick: null,
    hint: false,
    hinted: false,
    source: "manual",
    prior,
    repeat,
    from,
  };
  ctx = null;
  draw();
}
function sendToPhysics(t) {
  window.atomPhysicalDraft = t;
  location.hash = "inquiry";
}
function scene(m, r) {
  const v = m === "V",
    x = r.out?.read?.point;
  if (!r.out?.result || !r.answer || r.answer === "skip") return;
  const q = v
    ? { ...defaults(m), ...r.c.spec, phase: x, mode: r.out.result }
    : {
        ...defaults(m),
        seconds: x * 3600,
        offset: ["ahead", "slow"].includes(r.out.result) ? 6 : 0,
        rate: { fast: 12, slow: -12, ahead: 0, steady: 0 }[r.out.result],
      };
  const el = $("Art"),
    info = $("SceneNote");
  let zoom = true;
  info.textContent = "载入三维细节…";
  const host = document.createElement("div");
  host.className = "gdScene";
  el.append(host);
  const drive = linkScene(host, info, q, stage.signal);
  drive(q, zoom);
  const update = () => {
    if (
      info.dataset.ready === "unavailable" ||
      info.dataset.ready === "mismatch"
    ) {
      el.classList.remove("ready");
      $("Macro").hidden = true;
      if ($("Compare")) $("Compare").hidden = true;
    }
    if (info.dataset.ready === "yes") {
      el.classList.add("ready");
      $("Macro").hidden = false;
    }
  };
  const obs = new MutationObserver(update);
  obs.observe(info, { attributes: true });
  stage.signal.addEventListener("abort", () => obs.disconnect(), {
    once: true,
  });
  on("Macro", () => {
    zoom = !zoom;
    drive(q, zoom);
    $("Macro").textContent = zoom ? "全景" : "局部特写";
  });
  if (v) {
    let control = false;
    on("Compare", () => {
      control = !control;
      drive(
        {
          ...q,
          mode: control ? (q.mode === "normal" ? "miss" : "normal") : q.mode,
        },
        zoom,
      );
      $("Compare").textContent = control
        ? "还原本次"
        : q.mode === "normal"
          ? "对照失火"
          : "对照正常";
      $("PhaseTag").textContent = control
        ? "对照 · " + (q.mode === "normal" ? "失火" : "正常放热")
        : "本次读数";
    });
  }
}
function draw() {
  const r = round,
    c = r.c,
    m = c.spec.model,
    v = m === "V",
    d = compare(c),
    otherM = other(m),
    res = r.out,
    done = !!r.answer;
  const names = choices[m],
    available = d.rows;
  const title = c.generated
    ? "换一组读数，再判断一次"
    : v
      ? "活塞还在动，这一缸点着了吗？"
      : "手表快了 3 秒，还会越走越快吗？";
  const range = label(m, c.first.point);
  const opts = c.generated
    ? []
    : v
      ? [
          ["standard", "全部角度"],
          ["exclude", "禁测 +10°"],
          ["before", "仅放热前"],
          ["mirror", "同容积"],
        ]
      : [
          ["standard", "±0.5 秒"],
          ["wide", "±1.5 秒"],
          ["only", "±1.5 秒 · 仅 9 h"],
        ];
  const conditions = v
    ? "第 " +
      c.spec.cylinder +
      " 缸　·　压缩比 " +
      c.spec.ratio +
      "　·　" +
      c.spec.pressure +
      " bar　·　" +
      c.spec.temp +
      " K　·　温升 " +
      c.spec.rise +
      " K"
    : "连续供能　·　校表记录　·　有效时长按小时计算";
  const prior =
    r.from && !v
      ? "表冠记录　拨针 " +
        r.from.minutes +
        " 分 · 剩余 " +
        r.from.power +
        " 秒　" +
        btn("UseClock", "带入走时推演")
      : "";
  const data = res ? res.read : c.first;
  const action = res
    ? answerPane(r, d)
    : '<div class="gdEyebrow"><span>02　选择测点</span><span>剩余 1 次</span></div><h3 id="gdStep">' +
      (v ? "再测一次，哪个角度更有用？" : "最早查哪次记录，能可靠区分？") +
      "</h3>" +
      '<div class="gdTools" id="gdPoints">' +
      available
        .map((x, i) =>
          btn(
            "Pick" + i,
            label(m, x.point),
            x.point === r.pick ? "selected" : "",
          ),
        )
        .join("") +
      "</div>" +
      '<div class="gdHint" id="gdHint" aria-live="polite"></div>' +
      '<div class="gdActions">' +
      btn("Read", "读取测点　→", "primary") +
      btn("Suggest", connected ? "请 AI 建议" : "看本机建议") +
      btn("Skip", "跳过首选", "plain") +
      "</div>" +
      '<div class="gdLimits">' +
      (c.generated
        ? (c.origin === "cloud"
            ? "AI 提案" +
              (c.revised ? "（重拟）" : "") +
              " · 采纳 " +
              c.adopted.map((x) => label(m, x)).join("、")
            : c.origin === "fallback"
              ? "AI 未采用 · 本机出题"
              : "本机出题") +
          (c.goal === "precision" ? " · 比较误差" : " · 比较选点") +
          " · 误差 ±" +
          c.spec.epsilon +
          unit(m)
        : '<p>改条件，再规划</p><div class="gdTools">' +
          opts
            .map(([k, l]) => btn("Set" + k, l, k === c.kind ? "selected" : ""))
            .join("") +
          "</div>") +
      "</div>";
  shell(
    "证据实验室",
    '<div class="gdLead"><div><sup>' +
      name(m) +
      "　 /　" +
      (c.generated ? "针对性复练" : "引导实验") +
      (r.resumed ? " · 继续上次" : " · 首读多解") +
      '</sup><h2 id="gdTitle">' +
      title +
      "</h2><p>" +
      (r.focus
        ? '<b id="gdFocus">' +
          r.focus.title +
          "　/　" +
          r.focus.hint +
          "</b><br>"
        : "") +
      (demoRows.some((x) => x.id === r.prior) ? "模拟复练 · 单独保存　" : "") +
      conditions +
      '</p></div><div class="gdMode">' +
      (online
        ? btn("Online", connected ? "在线 AI 已启用" : "仅本机计算")
        : "离线 · 本机实验") +
      "</div></div>" +
      '<div class="gdWork"><section class="gdRig"><div class="gdFrame" id="gdArt"><span id="gdPhaseTag">' +
      (res ? "本次读数" : "01　已知读数") +
      '</span><div id="gdLens"><button id="gdMacro" hidden>全景</button>' +
      (done && res.result && v && r.answer !== "skip"
        ? btn("Compare", res.result === "normal" ? "对照失火" : "对照正常")
        : "") +
      '</div></div><div class="gdRead"><p>' +
      label(m, data.point) +
      " · " +
      (v ? "绝对缸压" : "相对标准时间") +
      "</p><strong>" +
      value(m, data.value) +
      '</strong><span id="gdSceneNote">' +
      (res
        ? "初测 " + range + " · " + value(m, c.first.value)
        : "已排除 " +
          Object.keys(names).filter((id) => !d.remaining.includes(id)).length +
          " 种解释 · 尚有 " +
          d.remaining.length +
          " 种可能") +
      '</span></div></section><section class="gdChoice">' +
      action +
      "</section></div>" +
      '<div class="gdLower"><span>' +
      (prior ||
        "教学模拟　·　" +
          (v ? "空气标准循环" : "恒定日差") +
          "　·　数值显示已舍入") +
      "</span><div>" +
      btn("Retry", "重做本题") +
      '<a id="gdData" href="#case-data">课堂读数</a><a id="gdDeep" href="#inquiry">自主研究 ↗</a>' +
      btn("Open", "物理诊断室 ↗") +
      "</div></div>",
    '<a href="#case-' +
      otherM.toLowerCase() +
      '" id="gdSwitch">' +
      name(otherM) +
      " ↗</a>",
  );
  $("Art").prepend(plate(m));
  on("UseClock", () =>
    sendToPhysics(
      "M01 拨针" +
        r.from.minutes +
        "分钟，储备" +
        r.from.power +
        "秒，观察60秒，计算走时偏差",
    ),
  );
  on("Open", () =>
    sendToPhysics(
      v
        ? "V12 第" +
            c.spec.cylinder +
            "缸，压缩比" +
            c.spec.ratio +
            "，进气压力" +
            c.spec.pressure +
            "bar，进气温度" +
            c.spec.temp +
            "K，温升" +
            c.spec.rise +
            "K，计算缸压"
        : "M01 日差12秒，连续供能，观察12小时，走时偏差",
    ),
  );
  on("Retry", () => refresh(m, r.prior, c, true));
  on("Online", () => {
    connected = !connected;
    if (r.busy && !r.reason) r.hint = false;
    r.busy = false;
    draw();
  });
  if (res) {
    if (!done) {
      for (const id of [...d.remaining, "unknown", "skip"])
        on("Answer" + id, () => finish(id));
      focus("AnswerTitle");
    } else {
      on("Transfer", () => {
        last = r.trace.id;
        location.hash = "case-" + otherM.toLowerCase();
      });
      on("Branch", () => {
        refresh(
          m,
          r.prior,
          change(
            c,
            c.kind === "standard" ? (v ? "exclude" : "wide") : "standard",
          ),
          true,
        );
        round.prev = d.probe;
        $("Suggest").click();
      });
      on("Extra", () => practice(m, r.trace, "Extra"));
      focus("Result");
      scene(m, r);
    }
  } else {
    const update = () => {
      const row = available.find((z) => z.point === r.pick);
      $("Read").disabled = !row || !!r.busy;
      $("Suggest").disabled = !!r.busy;
      $("Skip").disabled = !!r.busy;
      $("Read").textContent = row
        ? "读取 " + label(m, row.point) + "　→"
        : "先选择测点";
      available.forEach((z, i) => {
        const e = $("Pick" + i);
        e.classList.toggle("selected", z.point === r.pick);
        e.setAttribute("aria-pressed", String(z.point === r.pick));
      });
      $("Hint").innerHTML = hintPane(r, d, row || available[0]);
    };
    available.forEach((z, i) =>
      on("Pick" + i, () => {
        if (r.busy) return;
        if (!r.hint && r.firstPick === null) r.firstPick = z.point;
        r.pick = z.point;
        update();
      }),
    );
    opts.forEach(([k]) =>
      on("Set" + k, () => {
        if (k === c.kind) return;
        const prev = d.probe;
        refresh(m, r.prior, change(c, k), true);
        round.from = r.from;
        round.prev = prev;
        $("Suggest").click();
      }),
    );
    on("Suggest", () => suggest());
    on("Skip", () => {
      if (r.firstPick === null) r.skipped = true;
      suggest();
    });
    on("Read", () => {
      if (!r.busy && r.pick !== null) {
        r.out = readPoint(c, r.pick);
        draw();
      }
    });
    update();
    focus("Title");
  }
  async function suggest(auto = false) {
    if (res || round !== r) return;
    job?.abort();
    const ctrl = (job = new AbortController());
    r.hint = true;
    r.busy = true;
    r.reason = "";
    drawHint();
    try {
      const plan = await recommend(c, connected ? cloud : null, ctrl.signal);
      if (ctrl.signal.aborted || r !== round) return;
      r.source = plan.source;
      r.pick = plan.probe ?? r.pick ?? available[0].point;
      r.reason = plan.probe === null ? "none" : "plan";
      r.rejected = plan.rejected;
    } catch {
      if (!ctrl.signal.aborted) {
        r.source = "fallback";
        r.reason = "plan";
        r.pick = d.probe ?? available[0].point;
      }
    } finally {
      if (!ctrl.signal.aborted && r === round) {
        r.busy = false;
        draw();
        if (innerWidth < 815) $("Step").scrollIntoView({ block: "start" });
      }
    }
    function drawHint() {
      $("Hint").innerHTML =
        "<b>" +
        (auto ? "正在根据新条件重新比较…" : "正在核对候选预测与测量权限…") +
        "</b>" +
        btn("Local", "立即用本机");
      $("Read").disabled = $("Suggest").disabled = $("Skip").disabled = true;
      on("Local", () => {
        connected = false;
        suggest();
      });
    }
  }
  function finish(id) {
    if (r.answer) return;
    r.answer = id;
    r.trace = makeTrace(
      c,
      res.read,
      r.firstPick,
      r.hint,
      r.repeat,
      id === "skip" ? null : id,
      r.source,
      r.prior,
    );
    const simulation = demoRows.some((x) => x.id === r.prior);
    (simulation ? demoRows : book).push(r.trace);
    showDemo = simulation;
    draw();
  }
}
function hintPane(r, d, row) {
  const { spec: q } = r.c,
    m = q.model,
    v = m === "V";
  const names = choices[m];
  if (!r.hint)
    return (
      '<p class="gdCaption">符合首条读数的解释</p>' +
      d.remaining
        .map(
          (k, i) =>
            '<div class="gdHyp"><i>' +
            String.fromCharCode(65 + i) +
            "</i>" +
            names[k] +
            "</div>",
        )
        .join("") +
      '<p class="gdFoot">' +
      (r.pick === null
        ? "先选一个测点，或查看建议。"
        : "已选 " + label(m, r.pick) + "。读数后再作结论。") +
      " 查看建议将计为辅助练习。</p>"
    );
  const no = d.probe === null;
  const rationale = no
    ? v
      ? "这些角度都在放热前，三种压力仍然相同。"
      : "两种区间仍有交集，单次不能保证区分。"
    : v
      ? r.c.kind === "mirror"
        ? "两个角度对应相同容积，可以比较放热前后。"
        : "优先选最小压力间隔更大的角度，避免预测重合。"
      : "在允许的记录中，优先选择最早能分开的时刻。";
  const prev =
    r.prev != null && r.prev !== d.probe
      ? "原建议 " + label(m, r.prev) + " · "
      : "";
  const title = no ? "暂不能保证区分" : "建议 " + label(m, d.probe);
  return (
    '<div class="gdReason"><b>' +
    prev +
    title +
    "</b><p>" +
    rationale +
    '</p></div><div class="gdCaption">' +
    src[r.source] +
    "　·　" +
    label(m, row.point) +
    " 预测</div>" +
    prediction(row, m, q.epsilon) +
    '<p class="gdFoot">' +
    (row.safe
      ? "最小间隔 " +
        num(row.gap, 3) +
        unit(m) +
        "，大于误差带宽 " +
        num(2 * q.epsilon) +
        unit(m) +
        "。"
      : "区间重合或接触，仍可能有多个答案。") +
    (r.rejected != null ? " AI 选点未满足优先条件。" : "") +
    (online ? "" : ' <a href="#case-archive">另看实网选点原案 ↗</a>') +
    "</p>"
  );
}
function prediction(row, m, e) {
  const min = Math.min(0, ...row.values.map((a) => a[1] - e)),
    max = Math.max(0.01, ...row.values.map((a) => a[1] + e)),
    v = m === "V";
  return row.values
    .map(([k, y]) => {
      const a = e ? y - e : Math.min(0, y),
        b = e ? y + e : Math.max(0, y);
      return (
        '<div class="gdPrediction"><span>' +
        choices[m][k] +
        '</span><div><i style="left:' +
        (100 * (a - min)) / (max - min) +
        "%;width:" +
        (100 * (b - a)) / (max - min) +
        '%"></i></div><strong>' +
        (e ? num(a, 2) + " 至 " + num(b, 2) : num(y, 2)) +
        unit(m) +
        "</strong></div>"
      );
    })
    .join("");
}
function answerPane(r, d) {
  const { spec: q } = r.c,
    m = q.model,
    v = m === "V",
    x = r.out.read.point,
    names = choices[m],
    row = d.rows.find((z) => z.point === x);
  if (!r.answer)
    return (
      '<div class="gdEyebrow">03　判断读数　 /　' +
      (r.hint ? src[r.source] : "自主测量") +
      '</div><h3 id="gdAnswerTitle">哪种解释能成立？</h3><div class="gdReadCue">' +
      label(m, x) +
      "　实读 " +
      value(m, r.out.read.value) +
      "　±" +
      q.epsilon +
      unit(m) +
      "</div>" +
      prediction(row, m, q.epsilon) +
      '<div class="gdAnswers">' +
      [...d.remaining, "unknown"]
        .map((id) => btn("Answer" + id, names[id] || "证据不足，保留多种解释"))
        .join("") +
      "</div>" +
      btn("Answerskip", "直接看结论", "plain")
    );
  const a = r.out,
    truth = a.result ?? "unknown",
    right = r.answer === truth,
    skip = r.answer === "skip",
    id = a.result;
  const reason = r.c.generated
    ? !id
      ? "实读落在多个预测范围内，应保留相容解释。"
      : "实读仅与这一种预测相容。首条读数本身仍不足以定案。"
    : !id
      ? v
        ? "放热前的压缩压力与接下来的放热状态无关。"
        : "两个测量区间在实读值处相交，不能强行归因。"
      : v
        ? id === "miss"
          ? "失火时，曲轴仍能带动活塞。运动本身不能证明气体放热。"
          : id === "normal"
            ? "压缩阶段看不出差别，放热后的缸压才支持正常放热。"
            : "实际压力低于正常放热的预测，同时高于失火预测。"
        : id === "fast"
          ? "起初对时，日快 12 秒。一次快 3 秒的读数无法单独证明速率。"
          : "起初快 6 秒，日慢 12 秒。此刻显示快，走时仍可能偏慢。";
  return (
    '<div class="gdEyebrow">04　核对证据　 /　' +
    (skip ? "未作答" : right ? "判断吻合" : "需要复练") +
    '</div><h3 id="gdResult">' +
    (id
      ? "唯一符合 · " + names[id]
      : "还剩 " + a.remaining.length + " 种解释") +
    '</h3><div class="gdReason"><b>' +
    label(m, x) +
    "　实读 " +
    value(m, a.read.value) +
    "　·　" +
    d.remaining.length +
    " → " +
    a.remaining.length +
    " 种解释</b><p>" +
    reason +
    "</p></div>" +
    '<div class="gdActions">' +
    btn("Transfer", "换到 " + name(other(m)) + " 再试　→", "primary") +
    (r.c.generated ? "" : btn("Branch", "改条件复算")) +
    "</div>" +
    '<div class="gdCaption">' +
    (r.firstPick != null ? "首次选择 " + label(m, r.firstPick) : "跳过首选") +
    "　/　" +
    (r.hint ? src[r.source] : "自主测量") +
    "</div>" +
    prediction(row, m, q.epsilon) +
    (r.c.generated ? showWitness(r.c) : "") +
    btn("Extra", connected ? "请 AI 设计复练题" : "换一组读数复练", "plain")
  );
}
function showArchive() {
  const item = examples.find((x) => x.model === archive),
    v = archive === "V",
    m = archive;
  let report;
  try {
    report = reviewExample(item);
  } catch {
    shell("原案复核", "原始条件无法核对，已停止复验");
    return;
  }
  const { spec, read, model, ms } = report;
  shell(
    "真实 AI 选点记录",
    '<div class="gdLead"><div><sup>历史调用　 /　408525　 ·　第 ' +
      item.id +
      ' 题</sup><h2 id="gdTitle">AI 选了哪里，证据支持吗？</h2><p>保留当时的真实返回。本次只在本机重算，未发送新请求。</p></div><div class="gdTools">' +
      btn("ArchiveV", "V12", v ? "selected" : "") +
      btn("ArchiveM", "M01", v ? "" : "selected") +
      "</div></div>" +
      '<div class="gdWork"><section class="gdRig"><div class="gdFrame" id="gdArt"></div><div class="gdRead"><p>真实 AI 选择 · ' +
      label(m, read.point) +
      "</p><strong>" +
      value(m, read.value) +
      "</strong><span>" +
      model +
      "　·　3 次请求共 " +
      ms +
      ' ms</span></div></section><section class="gdChoice"><div class="gdEyebrow">历史 AI 原案　/　HTTP 200</div><h3>' +
      item.text +
      '</h3><p class="gdReadCue">备选　' +
      spec.points.map((x) => label(m, x)).join("　") +
      '</p><div id="gdReplayReport"><p class="gdFoot">检查题意、三个备选点、原测量权限和观测的一致性。</p></div><div class="gdActions">' +
      btn("Replay", "本机复验原案　→", "primary") +
      btn("ReplayChange", "限制选点") +
      '</div><div class="gdCaption">开发复验</div><p class="gdFoot">' +
      (v
        ? "V12 曾被解析成第 12 缸。修复提交 0f2c78c。"
        : "AI 曾给出 [19,168] 两个点。提交 703f97c 区分了备选数与可测次数。") +
      "</p>" +
      btn("Verify", "运行当前回归", "plain") +
      '<p id="gdProof" role="status"></p></section></div>',
  );
  $("Art").append(plate(m));
  for (const k of ["V", "M"])
    on("Archive" + k, () => {
      archive = k;
      showArchive();
    });
  on("Replay", () => {
    $("ReplayReport").innerHTML =
      '<div class="gdReason" role="status"><b>本机复验通过 · ' +
      choices[m][reviewExample(item).result] +
      "</b><p>当前公式在原误差范围内支持这次判断。</p></div>" +
      prediction(
        { values: report.before.options[0].predictions },
        m,
        spec.epsilon,
      );
  });
  on("ReplayChange", () => {
    const next = {
        ...spec,
        points: spec.points.filter((x) => x !== read.point),
      },
      d = decision(next, []);
    $("ReplayReport").innerHTML =
      '<div class="gdReason" role="status"><b>本机重新规划 · 排除 ' +
      label(m, read.point) +
      "</b><p>" +
      (d.probe === null
        ? "剩余测点无法保证区分。"
        : "新建议 " +
          label(m, d.probe) +
          "。不沿用原读数，最坏剩 " +
          d.worst +
          " 种解释。") +
      "</p></div>";
  });
  on("Verify", () => {
    $("Proof").textContent = verifyEvolution(m)
      ? v
        ? "当前通过 · 未指定缸号，采用默认第 1 缸。"
        : "当前通过 · 两点提案被拒，三个备选点通过。"
      : "当前复验未通过";
  });
}
async function practice(m, r, id, transfer = false) {
  job?.abort();
  const ctrl = (job = new AbortController()),
    el = $(id),
    original = el.textContent;
  el.disabled = true;
  el.innerText = connected ? "AI 提案与核验中…" : "核验新题…";
  try {
    const prev = inspectTrace(r);
    const focus = skillFocus(r);
    const targeted = id.startsWith("Focus");
    const goal = prev.valid === false ? "choice" : "precision";
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    const next = await generate(
      m,
      seed,
      { seen, goal },
      connected ? cloud : null,
      ctrl.signal,
    );
    if (ctrl.signal.aborted) return;
    if (!next) {
      el.textContent = "未找到新题，再试";
      return;
    }
    refresh(m, r.id, next, !transfer);
    if (targeted) {
      round.focus = focus;
      if (focus.id === "reason") {
        const chosen = compare(next).rows.find((x) => x.safe);
        if (chosen) {
          round.pick = chosen.point;
          round.hint = true;
          round.source = "local";
          round.out = readPoint(next, round.pick);
        }
      }
      draw();
    }
    const target = "#case-" + m.toLowerCase();
    if (location.hash !== target) location.hash = target;
  } catch {
    if (!ctrl.signal.aborted) el.textContent = "未通过复算，重试";
  } finally {
    el.disabled = false;
    if (ctrl.signal.aborted) el.textContent = original;
  }
}
function showWitness(c) {
  const w = witness(c),
    m = c.spec.model;
  return (
    '<div class="gdReason"><b>为什么这样出题</b><p>' +
    label(m, w.good.point) +
    " 能区分全部候选。" +
    label(m, w.bad.point) +
    " 的最小间隔为 " +
    num(w.bad.gap, 5) +
    unit(m) +
    "，不超过两倍误差 " +
    num(2 * c.spec.epsilon) +
    unit(m) +
    "，不能保证成功。</p></div>"
  );
}
function records() {
  const rows = tally(showDemo ? demoRows : [...book, ...loaded]);
  const downstream = new Map();
  for (const { r, right, valid } of rows.rows) {
    if (r.parent)
      downstream.set(
        r.parent,
        (valid ? "测点有效" : "选点待复核") +
          " · " +
          (right === null ? "未答" : right ? "判断吻合" : "判断不符"),
      );
  }
  shell(
    "本次学习记录",
    '<div class="gdLead"><div><sup>仅本次会话　 /　匿名复核</sup><h2 id="gdTitle">哪一次判断值得再做？</h2><p>共 ' +
      rows.rows.length +
      " 轮　·　独立选择并答对 " +
      rows.success +
      " 轮　·　其中跨机通过 " +
      rows.transfer +
      " 轮</p></div>" +
      '<div class="gdTools"><a id="gdData" href="#case-data">课堂读数 ↗</a>' +
      btn("Sample", showDemo ? "返回本次记录" : "试用两份模拟记录", "plain") +
      btn("Save", showDemo ? "导出模拟记录" : "导出复核记录") +
      "</div>" +
      '</div><div class="gdNotebook">' +
      (showDemo
        ? '<p class="gdSample">教学模拟 · 独立于本次学习记录，复练也单独保存，不代表真人试用。</p>'
        : "") +
      "<p>先看建议、跳过首选、未作答和改题复练分别标记。只核验记录一致性，不证明学习效果或来源。</p>" +
      (rows.rows.length
        ? rows.rows
            .slice()
            .reverse()
            .map(
              ({ r, level, model: m, valid, right, after }, i) =>
                "<article><div><b>" +
                name(m) +
                "　" +
                traceLabel[level] +
                " · " +
                (right === null ? "未作答" : right ? "判断吻合" : "判断不符") +
                "</b><p>" +
                (r.firstPick === null
                  ? "未独立选择"
                  : "首选 " + label(m, r.firstPick)) +
                "　实测 " +
                label(m, r.read.point) +
                "　" +
                value(m, r.read.value) +
                "　·　剩 " +
                after.length +
                " 种解释</p><span>" +
                (valid === false
                  ? "建议比较不同测点的区分能力"
                  : right
                    ? "下一题换机检验独立判断"
                    : "先对照两种可能的读数范围") +
                (r.hint ? " · 查看过提示" : "") +
                "</span>" +
                (downstream.has(r.id)
                  ? "<p>最近复练　" + downstream.get(r.id) + "</p>"
                  : "") +
                "</div><div class='gdFocusActions'>" +
                (skillFocus(r).id === "transfer"
                  ? ""
                  : btn("Focus" + i, skillFocus(r).title, "plain")) +
                btn("Again" + i, connected ? "AI 换机出题 →" : "换机复练 →") +
                "</div>" +
                "</article>",
            )
            .join("")
        : '<article>还没有作答。先从一道有歧义的读数开始。<a href="#case-v">V12 发动机 ↗</a><a href="#case-m">M01 机械表 ↗</a></article>') +
      '<div class="gdImport"><label>导入本页导出的引导实验记录　<input type="file" accept=".json" id="gdLoad"></label><a href="#inquiry">其他格式 · 进入实验室教师复核 ↗</a></div><p id="gdErr" role="status"></p></div>',
  );
  $("Err").textContent = err;
  rows.rows
    .slice()
    .reverse()
    .forEach(({ r, model }, i) => {
      on("Again" + i, () => practice(other(model), r, "Again" + i, true));
      on("Focus" + i, () => practice(model, r, "Focus" + i));
    });
  on("Sample", () => {
    if (!demoRows.length) demoRows = lessonExamples();
    showDemo = !showDemo;
    err = "";
    records();
  });
  $("Save").disabled = !rows.rows.length;
  on("Save", () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify({
            schema: showDemo ? "ATOM.guide.simulation.1" : "ATOM.guide.1",
            rounds: rows.rows.map((x) => x.r),
          }),
        ],
        {
          type: "application/json",
        },
      ),
    );
    a.download = showDemo
      ? "ATOM-教学模拟.guide.json"
      : "ATOM-学习记录.guide.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  });
  $("Load").onchange = async (e) => {
    const f = e.target.files[0],
      s = stage.signal;
    if (!f) return;
    try {
      if (f.size > 2e6) throw Error();
      const x = JSON.parse(await f.text());
      if (s.aborted) return;
      if (
        !["ATOM.guide.1", "ATOM.guide.simulation.1"].includes(x.schema) ||
        !Array.isArray(x.rounds) ||
        x.rounds.length > 500
      )
        throw Error();
      const sim = x.schema === "ATOM.guide.simulation.1";
      const all = tally([...(sim ? demoRows : book), ...x.rounds]);
      if (all.rows.length > 500) throw Error();
      showDemo = sim;
      if (sim) demoRows = all.rows.map((x) => x.r);
      else loaded = x.rounds;
      err = "复核完成，重复轮去重。共 " + all.rows.length + " 轮。";
    } catch {
      err = "文件无效或记录冲突，未计入。";
    }
    if (!s.aborted) records();
  };
}
function route() {
  const key = location.hash.slice(1);
  if (key === "case-data") {
    classroom(round?.c.spec.model || "V", {
      shell,
      btn,
      on,
      $,
      name,
      active: () => stage.signal,
    });
    return;
  }
  if (!["case-v", "case-m", "case-archive", "case-learn"].includes(key)) {
    stop();
    if (desk.open) desk.close();
    return;
  }
  if (key === "case-archive") {
    archive = round?.c.spec.model || "V";
    showArchive();
    return;
  }
  if (key === "case-learn") {
    records();
    return;
  }
  const m = key === "case-v" ? "V" : "M",
    prev = last;
  last = null;
  if (!prev && !ctx && paused.has(m)) {
    const item = paused.get(m);
    paused.delete(m);
    if (round && !round.answer) paused.set(round.c.spec.model, round);
    round = item;
  }
  if (!prev && round?.c.spec.model === m && !ctx) {
    round.resumed = true;
    if (round.busy && !round.reason) round.hint = false;
    round.busy = false;
    draw();
  } else refresh(m, prev);
}
desk.oncancel = (e) => {
  e.preventDefault();
  desk.close();
  location.hash = "experiments";
};
window.addEventListener("atomCase", (e) => {
  ctx = e.detail;
});
window.addEventListener("hashchange", route);
route();
