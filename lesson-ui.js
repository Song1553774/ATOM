import { analysis, clearAnalysis } from "./analysis-ui.js";
import { requestAI } from "./ai-fetch.js";
import { remember, tutorHeaders } from "./memory-client.js";
import { goals, evidence, checkPair, decideDesign, localPlan } from "./lesson.js";
import {
  adjacentFrom,
  compareCylinders,
  gradeFocus,
  hypothesisLabel,
  hypothesisFor,
  questionFor,
  transferFor,
  planPreview,
} from "./lesson-protocol.js";
import { order } from "./engine.js";
const $ = (id) => document.getElementById(id);
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const labels = {
  combustion_marker: "同角度燃烧标记",
  paired_motion: "同缸并排运动",
  piston_height: "两个相位的活塞销高度",
  event_gap: "缺失事件与最大间隔",
  pulse_timeline: "脉冲缺口位置",
  adjacent_events: "缺口前后有效事件",
  valve_state: "目标缸气门状态",
};
// Same mechanical site, different student answers, different observation order.
export function mountLesson({ read, command, records, export: exportApi = {} }) {
  // 当前引导观察的起录标记：观察被打断/超时后取消该批采样，不计证据。
  let pendingMark = null, designTrace;
  function traceDesign(lab, goal) {
    const trace = analysis($("lessonText"));
    trace.add("读取实验",lab.target+" 缸 · "+Math.round(lab.angle)+"° · "+(lab.failed?"失火":"正常"));
    trace.add("确定目标",goals[goal]);
    return trace;
  }
  const panel = $("lesson"),
    choices = $("responses"),
    input = $("student"),
    stepsList = $("planSteps");
  let open = false,
    session,
    provider,
    pending,
    waitingFor,
    waitTimer,
    busy = false,
    acting = false,
    token = { cancelled: false };
  const steps = {
    predict: "提出假设",
    plan: "实验设计",
    normal: "观察正常",
    observe: "对照实验",
    review: "分析现象",
    transfer: "换缸验证",
    report: "实验复盘",
  };
  function reset() {
    session = {
      stage: "predict",
      goal: "motion",
      prediction: "",
      predictionOriginal: "",
      hypothesis: "unknown",
      design: null,
      runs: [],
      history: [],
      rows: [],
      hint: 0,
      attempts: [],
      transferBase: null,
      completed: [],
      rounds: [],
      verified: [],
      missing: [],
      clarifyCount: 0,
      source: "离线引导",
      reason: "先记录你的判断，再只改变燃烧条件。",
      rejected: "",
      phase: "",
      meta: null,
    };
  }
  reset();
  const names = {
    open: "打开实验",
    select: "切换气缸",
    restore: "恢复正常",
    misfire: "注入失火",
    pause: "暂停",
    play: "播放",
    sample: "整机采样",
    still: "局部静帧",
    observe: "慢放本缸",
    overview: "整机剖面",
    replay: "同步对照",
    step: "单步",
    angle: "拖动曲轴",
    locate: "定位起点",
  };
  function record(kind, text) {
    const s = read();
    if (text === "angle" && session.history.at(-1)?.text === "angle")
      session.history.pop();
    session.history.push({
      kind,
      text,
      n: s.target,
      angle: Math.floor(s.angle),
      failed: s.failed,
    });
    if (session.history.length > 60) session.history.shift();
    $("lessonLog").textContent = session.history
      .map(
        (x) =>
          x.kind +
          " · " +
          (["手动", "引导"].includes(x.kind)
            ? (names[x.text] || x.text) + " / " + x.n + " 缸 " + x.angle + "°"
            : x.text),
      )
      .join("\n");
  }
  function safe(action, n) {
    acting = true;
    try {
      return command(n ? { action, n, via: "guide" } : { action, via: "guide" })
        ? read()
        : null;
    } catch {
      return null;
    } finally {
      acting = false;
    }
  }
  function run(action, n) {
    const s = safe(action, n);
    if (!s) throw Error("实验指令被拒绝：" + action);
    return s;
  }
  function cancel() {
    token.cancelled = true;
    token = { cancelled: false };
    designTrace?.cancel();
    pending?.abort();
    pending = null;
    waitingFor?.(true);
    waitingFor = null;
    clearTimeout(waitTimer);
    busy = false;
  }
  function waitFor(predicate, ms = 6000) {
    if (predicate()) return Promise.resolve(read());
    return new Promise((resolve) => {
      const done = (value) => {
        waitingFor = null;
        clearTimeout(waitTimer);
        resolve(value);
      };
      waitTimer = setTimeout(() => done(null), ms);
      waitingFor = (cancelled = false) => {
        if (cancelled) return done(null);
        if (predicate()) done(read());
      };
    });
  }
  function action(label, fn, primary = false) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    if (primary) b.dataset.primary = "1";
    b.onclick = () => {
      if (busy) return;
      cancel();
      record("操作", label);
      fn();
    };
    choices.append(b);
    return b;
  }
  function show(stage, text, buttons = []) {
    if (["report", "review", "transfer", "predict"].includes(stage)) setPhase("");
    session.stage = stage;
    $("topics").hidden = stage !== "predict";
    for (const b of $("topics").children)
      b.setAttribute("aria-pressed", b.dataset.goal === session.goal);
    $("labPanel").scrollTop = 0;
    $("lessonStep").textContent =
      steps[stage] + "  /  " + read().target + " 缸";
    $("lessonSource").textContent = session.source;
    $("lessonText").textContent = text;
    $("whyLesson").textContent = session.reason;
    $("lessonInfo").open = false;
    $("lessonProgress").value =
      [
        "predict",
        "plan",
        "normal",
        "observe",
        "review",
        "transfer",
        "report",
      ].indexOf(stage) + 1;
    choices.replaceChildren();
    for (const [label, fn, primary] of buttons) action(label, fn, primary);
    record("导师", text);
  }
  function setPhase(text) {
    session.phase = text;
    const el = $("lessonPhase");
    if (el) el.textContent = text;
  }
  function waitingView() {
    $("lessonText").textContent =
      session.phase || "正在结合你的回答分析…";
    choices.replaceChildren();
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = "停止等待";
    b.onclick = () => takeOver();
    choices.append(b);
  }
  function planCard(design) {
    const preview = planPreview(design);
    const fold = $("planFold");
    $("planSummary").textContent = "计划步骤";
    fold.open = !matchMedia("(max-width: 600px)").matches;
    stepsList.hidden = false;
    stepsList.replaceChildren();
    for (const label of preview.steps) {
      const li = document.createElement("li");
      li.textContent = label;
      li.dataset.state = "pending";
      stepsList.append(li);
    }
    $("planWhy").textContent = preview.why;
    $("planWhy").hidden = false;
  }
  function collapsePlan() {
    $("planSummary").textContent = "已完成计划 · 查看依据";
    $("planFold").open = false;
  }
  function clearPlan() {
    stepsList.hidden = true;
    stepsList.replaceChildren();
    $("planWhy").hidden = true;
    $("planWhy").textContent = "";
    $("planSummary").textContent = "计划步骤";
    $("planFold").open = false;
  }
  function markStep(id) {
    const index = session.design?.observations.indexOf(id) ?? -1;
    const li = stepsList.children[index];
    if (li && li.dataset.state !== "done") li.dataset.state = "done";
  }
  for (const b of $("topics").children)
    b.onclick = () => {
      cancel();
      reset();
      session.goal = b.dataset.goal;
      predict();
    };
  function predict() {
    traceDesign(read(),session.goal).finish();
    session.reason = "只模拟无法燃烧，机构仍然连接。先预测，再用同一缸验证。";
    clearPlan();
    const g = session.goal;
    const opts =
      g === "motion"
        ? ["活塞会停", "活塞还会动", "不确定"]
        : g === "rhythm"
          ? ["间隔不变", "间隔变长", "不确定"]
          : ["影响相同", "不同缸不一样", "不确定"];
    show(
      "predict",
      goals[g],
      opts.map((label) => [label, () => answer(label)]),
    );
  }
  // Pause, restore and exit are local: they cancel the request and any animation first.
  function localIntent(text) {
    const t = String(text).trim();
    if (/^(请|帮我)?(暂停|停一下|先停|先暂停)$/.test(t)) return "pause";
    if (/^(请|帮我)?(恢复正常|恢复|还原)$/.test(t)) return "restore";
    if (/^(请|帮我)?(退出|退出实验|结束实验|关闭|离开)$/.test(t)) return "exit";
    return "";
  }
  function localAction(intent) {
    if (intent === "pause") {
      safe("pause");
      session.reason = "已暂停，画面停在你看到的角度。";
      return show("review", "已暂停。可以继续观察、换缸，或直接看原理。", [
        ["继续观察", () => (session.design ? runDesign(session.design) : predict())],
        ["换缸验证", transfer],
        ["实验复盘", report],
      ]);
    }
    if (intent === "restore") {
      safe("restore");
      session.reason = "已恢复正常：每周期 12 次做功，最大间隔 60°。";
      return show("review", "已恢复正常。现在每周期 12 次、间隔 60°。", [
        [
          "再注入失火",
          () => {
            reset();
            safe("overview");
            safe("misfire");
            safe("sample");
            predict();
          },
        ],
        ["实验复盘", report],
      ]);
    }
    if (intent === "exit") {
      // Same path as the panel × button: clear fault, comparison, animation,
      // pending work and experiment flags through lab.command("exit").
      command({ action: "exit" });
      return close();
    }
    return close();
  }
  const predictionText =
    /^(活塞会停|活塞还会动|间隔不变|间隔变长|影响相同|不同缸不一样|不确定)$/;
  // One decision entry for buttons and free text. Model output is adopted whole or dropped.
  async function answer(text) {
    if (!text) return;
    const intent = localIntent(text);
    if (intent) {
      cancel();
      record("你", text);
      return localAction(intent);
    }
    cancel();
    safe("pause");
    const next = localPlan({text, stage: session.stage, goal: session.goal, lab: read()});
    if (next.goal !== session.goal || (next.n && next.n !== read().target)) {
      reset();
      session.goal = next.goal;
    }
    record("你", text);
    // Keep only the latest two answered rounds for the decision maker.
    rememberAnswer(text);

    setPhase("正在理解问题");
    // Keep both the first view and the latest one; changing a prediction must not erase history.
    if (predictionText.test(text) ||
        (session.stage === "predict" && hypothesisFor(text, "unknown", next.goal) !== "unknown")) {
      if (!session.predictionOriginal) session.predictionOriginal = text;
      session.prediction = text;
    }
    const controller = (pending = new AbortController());
    const transport = provider ?? (online() ? requestDesign : null);
    busy = true;
    setPhase(transport ? "正在设计实验" : "正在核对机械状态");
    waitingView();
    const ctx = {
      ...session,
      text,
      lab: read(),
      observed: session.runs.map((r) => r.id),
    };
    const trace = designTrace = traceDesign(ctx.lab,next.goal);
    const result = await decideDesign(
      ctx,
      transport,
      controller.signal,
      transport === requestDesign ? 12000 : 5000,
    );
    if (pending !== controller || !open) return;
    busy = false;
    pending = null;
    controller.abort();
    session.source = sourceLabel(result.source);
    session.rejected = result.rejected ?? "";
    setPhase(result.rejected ? "正在核对机械状态（回退）" : "正在核对机械状态");
    if (session.rejected) record("回退", session.rejected);
    const design = result.design;
    if (design.hypothesis !== "unknown") trace.add("识别预测",hypothesisLabel(design.hypothesis));
    if (result.rejected) trace.add("未予采用",session.rejected);
    if (design.observations.length) trace.add("规划观测",design.observations.map(id=>labels[id]).join(" → "));
    trace.finish("方案来源",session.source, transport === requestDesign && result.source === "模拟模型");
    adopt(design, text);
  }
  function online() {
    return document.documentElement.hasAttribute("data-lesson");
  }
  function sourceLabel(source) {
    if (source !== "模拟模型") return source;
    return provider ? "模拟模型" : "在线适配器";
  }
  async function requestDesign(request, signal) {
    const res = await requestAI("/api/lesson", {
      method: "POST",
      headers: tutorHeaders(),
      body: JSON.stringify({ text: request.text, ctx: request, needMeta: true }),
      signal,
    },designTrace);
    session.meta = {
      model: res.headers.get("X-ATOM-Model") ?? "",
      tokens: res.headers.get("X-ATOM-Tokens") ?? "",
      ms: res.headers.get("X-ATOM-Ms") ?? "",
      status: res.headers.get("X-ATOM-Status") ?? "",
    };
    if (res.status === 204) return { rejected: "导师未启用" };
    if (!res.ok) return { rejected: "服务端未采用" };
    return res.json();
  }
  function adopt(design, text) {
    if (session.goal !== design.goal) {
      const latest = session.rounds.at(-1);
      const source = session.source;
      const meta = session.meta;
      const rejected = session.rejected;
      reset();
      Object.assign(session, {source, meta, rejected, rounds: latest ? [latest] : []});
    }
    session.design = design;
    session.goal = design.goal;
    session.hypothesis = design.hypothesis;
    session.reason = planPreview(design).why;
    records?.meta?.({
      goal: session.goal,
      hypothesis: session.hypothesis,
      prediction: session.prediction ?? "",
    });
    // Free-text predictions keep the student's own wording for the review,
    // even when no button phrase matched ("不点火活塞也能动" etc.).
    if (
      session.stage === "predict" &&
      design.hypothesis &&
      design.hypothesis !== "unknown" &&
      !session.predictionOriginal
    )
      session.predictionOriginal = text;

    updateEvidence();
    if (design.n !== read().target) run("select", design.n);
    if (["limits", "clarify", "explain", "hint", "transfer"].includes(design.move))
      return textOnly(design, text);
    return preview(design);
  }
  // Completed observations versus the plan's remaining evidence. Runs may be
  // substituted (paired_motion -> piston_height), so map both identifiers.
  function updateEvidence() {
    const done = new Set(session.runs.map((r) => r.id));
    for (const r of session.runs) if (r.substitutedFrom) done.add(r.substitutedFrom);
    session.verified = session.runs.map((r) => r.id);
    session.missing = (session.design?.observations ?? []).filter(
      (id) => !done.has(id),
    );
  }
  function preview(design) {
    setPhase("准备开始验证");
    const p = planPreview(design);
    planCard(design);
    show(
      "plan",
      p.steps.join(" → "),
      [
        ["开始验证", () => runDesign(design)],
        ["修改预测", predict],
        ["直接讲原理", explain],
      ],
    );
  }
  function textOnly(design, text) {
    clearPlan();
    setPhase("");
    if (design.move === "limits")
      return show(
        "review",
        "本实验只支持 1–12 缸中一缸失火。事件数无法换算成功率、缸压、振动或转速。",
        [["验证单缸", predict]],
      );
    if (design.move === "transfer") return transfer();
    if (design.move === "clarify" && /看清.*(不懂|不明白|不理解)/.test(text)) {
      return show("review", {motion: "你判断燃烧的依据是活塞位置，还是燃烧标记？", rhythm: "你量的是相邻计划点，还是缺口两侧的有效峰？", repeat: "你比较的是缺口的位置，还是每周期的总次数？"}[session.goal], [["直接讲原理", explain], ["重新探究", predict]]);
    }
    if (design.move === "clarify") return clarify();
    if (design.move === "explain") return explain();
    return hint();
  }
  function ensureLayers() {
    for (const id of ["burn", "flow"]) if (!$(id).checked) $(id).click();
  }
  // A short, cancellable gap after each frame so two phases can actually be seen.
  async function frame(ms = 650) {
    const current = token;
    await new Promise((resolve) => setTimeout(resolve, ms));
    return !current.cancelled;
  }
  function pairOf(normal, failed) {
    return {
      pair: {
        normal: evidence(normal),
        failed: evidence(failed),
        valid: checkPair(evidence(normal), evidence(failed)),
      },
    };
  }
  async function observe(id, plan) {
    ensureLayers();
    pendingMark = records?.mark?.() ?? null;
    if (id === "combustion_marker") {
      run("overview");
      if (!read().failed) run("misfire");
      const r = run("sample");
      return {
        id,
        angle: r.angle,
        n: r.target,
        failed: r.failed,
        phase: r.phase,
        count: r.count,
        gap: r.gap,
      };
    }
    if (id === "valve_state") {
      run("overview");
      if (!read().failed) run("misfire");
      const r = run("sample");
      return {
        id,
        angle: r.angle,
        n: r.target,
        intake: r.intake,
        exhaust: r.exhaust,
        pin: r.pin,
      };
    }
    if (id === "event_gap") {
      run("overview");
      if (!read().failed) run("misfire");
      const r = run("sample");
      return {
        id,
        angle: r.angle,
        n: r.target,
        count: r.count,
        gap: r.gap,
        start: r.start,
        phase: r.phase,
      };
    }
    if (id === "pulse_timeline") {
      run("overview");
      if (!read().failed) run("misfire");
      const r = read();
      return {
        id,
        angle: r.angle,
        n: r.target,
        missing: r.events.filter((e) => e.missing).map((e) => e.n),
        count: r.count,
        gap: r.gap,
        start: r.start,
      };
    }
    if (id === "adjacent_events") {
      run("overview");
      if (!read().failed) run("misfire");
      const s = run("sample");
      const a = adjacentFrom(s);
      if (!a) throw Error("无法定位缺失事件");
      // Sample angle, event start and in-cylinder phase are reported separately.
      return { id, n: s.target, ...a };
    }
    // Motion evidence: a real normal/misfire pair at one angle, then a second misfire phase.
    if (id === "piston_height" || reduced()) {
      run("overview");
      if (read().failed) run("restore");
      const normal = run("sample");
      if (!(await frame())) return null;
      run("misfire");
      const a = run("sample");
      if (!(await frame())) return null;
      const b = run("still");
      return {
        id: "piston_height",
        ...(id === "paired_motion" ? { substitutedFrom: id } : {}),
        n: a.target,
        ...pairOf(normal, a),
        angleA: a.angle,
        angleB: b.angle,
        pinA: a.pin,
        pinB: b.pin,
        normalPin: normal.pin,
        failed: a.failed,
        moving: a.failed && Math.abs(a.pin - b.pin) > 1e-6,
        samples: [evidence(normal), evidence(a), evidence(b)],
      };
    }
    run("overview");
    if (read().failed) run("restore");
    const normal = run("sample");
    run("misfire");
    const before = run("sample");
    run("replay");
    const done = await waitFor(() => !read().demo, 6000);
    if (!done) return null;
    return {
      id,
      angle: done.angle,
      n: done.target,
      phase: done.phase,
      comparing: done.comparing,
      failed: done.failed,
      pin: done.pin,
      ...pairOf(normal, before),
      moving: Math.abs(done.pin - before.pin) > 1e-6,
      samples: [evidence(normal), evidence(before), evidence(done)],
    };
  }
  async function runDesign(design) {
    const mine = token;
    session.runs = [];
    updateEvidence();
    if (stepsList.children.length)
      for (const li of stepsList.children) li.dataset.state = "active";
    for (const id of design.observations) {
      if (mine.cancelled) return;
      show(
        "normal",
        "正在观察：" + (labels[id] || id) + "\n" + session.reason,
        [["停止", () => takeOver()]],
      );
      setPhase("正在核对机械状态");
      let r = null;
      try {
        r = await observe(id, design);
      } catch {
        r = null;
      }
      if (mine.cancelled) return;
      if (!r || (r.pair && (!r.pair.valid || !r.moving))) {
        session.reason = "观察没有完成，已交还控制。";
        return takeOver();
      }
      session.runs.push(r);
      const trace = traceDesign(read(),design.goal);
      trace.add("已获证据",session.runs.map(run=>labels[run.id]).join("、"));
      trace.finish("核对读数","有效做功 "+read().count+" 次 · 最大间隔 "+read().gap+"°");
      updateEvidence();
      if (Array.isArray(r.samples)) session.rows.push(...r.samples);
      else session.rows.push(evidence(read()));
      pendingMark = null;
      markStep(id);
      record("引导", id);
    }
    if (mine.cancelled) return;
    session.completed.push(read().target + " 缸\n" + describe());
    collapsePlan();
    review(design);
  }
  function describe() {
    return session.runs
      .map((r) => {
        if (r.pinA !== undefined)
          return (
            "· " +
            labels.piston_height +
            "：" +
            Math.round(r.angleA) +
            "° 销高 " +
            r.pinA.toFixed(3) +
            "，" +
            Math.round(r.angleB) +
            "° 销高 " +
            r.pinB.toFixed(3) +
            (r.moving ? "（在动）" : "（未位移）") +
            "；同角度对照 " +
            (r.pair?.valid
              ? Math.round(r.angleA) +
                "° 正常 " +
                r.normalPin.toFixed(3) +
                " / 失火 " +
                r.pinA.toFixed(3) +
                "，工况一致"
              : "未采到正常/失火成对证据")
          );
        if (r.id === "event_gap")
          return (
            "· " +
            labels.event_gap +
            "：每周期 " +
            r.count +
            " 次，最大间隔 " +
            r.gap +
            "°（缺口起点 " +
            r.start +
            "°）"
          );
        if (r.id === "pulse_timeline")
          return (
            "· " +
            labels.pulse_timeline +
            "：缺失缸 " +
            (r.missing.join("、") || "无") +
            "，缺口起点 " +
            r.start +
            "°，间隔 " +
            r.gap +
            "°"
          );
        if (r.id === "adjacent_events")
          return (
            "· " +
            labels.adjacent_events +
            "：" +
            r.previous +
            " 缸 " +
            r.previousStart +
            "° → " +
            r.next +
            " 缸 " +
            r.nextStart +
            "°（缺失 " +
            r.missing +
            " 缸 " +
            r.missingStart +
            "°；采样角 " +
            Math.round(r.sampleAngle) +
            "°，本缸相位 " +
            Math.round(r.phase) +
            "°）"
          );
        if (r.id === "valve_state")
          return (
            "· " +
            labels.valve_state +
            "：进气升程 " +
            r.intake.toFixed(3) +
            "，排气升程 " +
            r.exhaust.toFixed(3)
          );
        if (r.id === "combustion_marker")
          return (
            "· " +
            labels.combustion_marker +
            "：" +
            r.n +
            " 缸 " +
            Math.round(r.angle) +
            "° " +
            (r.failed ? "无燃烧" : "有燃烧")
          );
        return (
          "· " +
          labels.paired_motion +
          "：" +
          Math.round(r.angle) +
          "° 停帧" +
          (r.comparing ? "，右侧无燃烧" : "") +
          (r.failed ? "（失火缸）" : "（正常缸）")
        );
      })
      .join("\n");
  }
  function review(design) {
    const q = questionFor(design.questionFocus);
    const options = q.options.map((o) => [o.label, () => judge(o.id, design)]);
    if (!q.options.some((o) => o.label === "没看清"))
      options.push(["没看清", hint]);
    show("review", describe() + "\n\n" + q.text, options);
  }
  function focusFacts(design) {
    const s = read();
    return {
      gap: s.gap,
      count: s.count,
      failed: s.failed,
      angle: s.angle,
      n: s.target,
    };
  }
  function wrongAnswer(label, design) {
    session.hint++;
    const q = questionFor(design.questionFocus);
    const hints = {
      evidence_of_combustion: [
        "橙光只说明有没有燃烧，活塞会不会停是另一个量。",
        "把两次画面停在同一角度：橙光没了，销高却变了。",
      ],
      motion_source: [
        "看两侧连杆的下端：它们连在同一根曲轴上。",
        "同一角度下两侧销高相同，右侧只是没有橙光。",
      ],
      gap_arithmetic: [
        "先找缺口两侧的峰，再分别量到缺口的距离。",
        "缺口前 60°、缺口后 60°，同一角度下数一遍。",
      ],
      transfer_difference: [
        "把两缸的缺失缸号、角度、次数、间隔逐项写下来再比。",
        "次数和间隔是周期统计；缺失缸号和角度是位置。",
      ],
    };
    const list = hints[design.questionFocus] ?? ["回到画面找证据。", "换一个角度再看一次。"];
    session.reason = "答案还没对上证据，先缩小到一个角度再看一次。";
    return show(
      "review",
      "记录你的答案：" +
        label +
        "。先别急，回到画面找证据。\n提示：" +
        list[Math.min(session.hint, list.length) - 1],
      [
        ...q.options.map((o) => [o.label, () => judge(o.id, design)]),
        ["直接讲原理", explain],
        ["实验复盘", report],
      ],
    );
  }
  function rememberAnswer(answer) {
    session.rounds.push({ answer, reason: answer.match(/因为(.+)/)?.[1] ?? "" });
    session.rounds = session.rounds.slice(-2);
  }
  function judge(id, design) {
    rememberAnswer(labelOf(questionFor(design.questionFocus), id));
    if (id === "unsure") return hint();
    const facts = focusFacts(design);
    if (design.questionFocus === "transfer_difference") {
      // This one is a prediction; real mastery is only recorded after the cross-cylinder samples.
      if (id !== "gap_only") return wrongAnswer(labelOf(questionFor("transfer_difference"), id), design);
      session.hypothesis = "fault_cylinder_specific";
      return transfer();
    }
    if (!gradeFocus(design.questionFocus, id, facts))
      return wrongAnswer(labelOf(questionFor(design.questionFocus), id), design);
    if (design.questionFocus === "gap_arithmetic")
      session.hypothesis = "rhythm_gap_doubles";

    return transfer();
  }
  function labelOf(q, id) {
    return q.options.find((o) => o.id === id)?.label ?? id;
  }
  function hint() {
    session.hint++;
    clearPlan();
    const s = read();
    const goal = session.design?.goal ?? session.goal;
    if (s.failed) safe(goal === "motion" && (s.comparing || session.hint > 1) ? "still" : "sample");
    if (session.goal === "repeat") return show("review", session.hint === 1 ? "定位缺口，记下当前缸号和角度。" : "换缸后分别比较缺口位置、次数和最大间隔。", [["没看清", hint], ["换缸验证", transfer], ["直接讲原理", explain]]);
    if (session.hint === 1)
      return show(
        "review",
        goal === "rhythm"
          ? "先找缺口两侧的峰：缺口前一个峰到缺口是 60°，缺口到后一个峰还有一段。"
          : s.comparing
            ? "看右侧蓝色连杆的下端。它在跟着谁转？"
            : "先看橙光和活塞销高度，它们是两个独立的观察对象。",
        [
          ["再看一次", () => rerun()],
          ["没看清", hint],
          ["直接讲原理", explain],
        ],
      );
    if (session.hint === 2)
      return show(
        "review",
        goal === "rhythm"
          ? "把画面停在缺口同一角度：缺口前的峰仍按 60° 出现，缺口让下一个有效峰多等了一段。看缺口两侧的峰和它们之间的间隔。"
          : "在同一角度比较燃烧标记和活塞销高度，再换一个相位检查机构是否仍在运动。",
        [
          ["再看一次", () => rerun()],
          ["直接讲原理", explain],
        ],
      );
    explain();
  }
  function rerun() {
    if (session.design) return runDesign(session.design);
    return hint();
  }
  function explain() {
    clearPlan();
    session.assisted = true;
    session.reason = "原理讲解";
    show(
      "review",
      session.goal === "motion" ? "其他缸做功和系统惯性维持曲轴旋转，连杆仍带动失火缸的活塞。活塞运动不能证明燃烧发生。" : session.goal === "rhythm" ? "相邻计划事件相隔 60°。跳过一次做功后，两侧有效峰相隔 120°。" : "换缸改变缺口位置。单缸持续失火时，每周期仍有 11 次有效事件，最大间隔仍为 120°。",
      [
        ["换缸验证", transfer],
        ["看节奏", () => answer("想看做功间隔")],
        ["实验复盘", report],
      ],
    );
  }
  function clarify() {
    clearPlan();
    session.clarifyCount++;
    if (session.clarifyCount > 1)
      return show(
        "review",
        "你想核对哪条证据？可以先定位缺口，也可以观察目标缸的燃烧标记。",
        [
          ["看整机缺口", () => answer("想看做功间隔")],
          ["看目标缸橙光", () => answer("想看活塞为什么还在动")],
        ],
      );
    show("review", "我还不能确定你的意思。想看哪个现象？", [
      ["活塞为什么还在动", () => answer("想看活塞为什么还在动")],
      ["做功间隔怎么变", () => answer("想看做功间隔")],
      ["换缸是否一样", () => answer("想换缸比较")],
    ]);
  }
  function transfer() {
    clearPlan();
    safe("overview");
    if (!read().failed) safe("misfire");
    // Capture the first cylinder's real sample before switching; never reuse it afterwards.
    const before = read();
    session.transferBase = {
      n: before.target,
      start: before.start,
      count: before.count,
      gap: before.gap,
    };
    const n = order[(order.indexOf(before.target) + 2) % 12];
    safe("select", n);
    run("overview");
    session.runs = [];
    session.verified = [];
    session.missing = [];
    const t = transferFor(session.goal, n);
    session.reason =
      "换一个缸，先答再核对；答错可以重试。跨缸只比较可比较的量。";
    show(
      "transfer",
      t.text,
      t.options.map((o) => [o.label, () => verify(o.id, t, labelOf(t, o.id))]),
    );
  }
  function verify(id, t, label) {
    rememberAnswer(label);
    const before = session.transferBase;
    const s = read();
    safe("overview");
    if (!read().failed) safe("misfire");
    let ok = false,
      truth = "",
      extra = null;
    if (session.goal === "motion") {
      // Normal and misfire at one angle, then a second misfire phase: movement without combustion.
      safe("restore");
      const normal = run("sample");
      safe("misfire");
      const a = run("sample");
      const b = run("still");
      const pair = pairOf(normal, a).pair;
      const moved = a.failed && Math.abs(a.pin - b.pin) > 1e-6;
      ok = id === "moving" && pair.valid && moved;
      truth =
        "同角度 " +
        Math.round(a.angle) +
        "° 正常销高 " +
        normal.pin.toFixed(3) +
        "、失火销高 " +
        a.pin.toFixed(3) +
        "；另一相位 " +
        Math.round(b.angle) +
        "° 销高 " +
        b.pin.toFixed(3) +
        "。机构仍在动，燃烧却没有发生。";
      extra = { pair, moved, angleA: a.angle, angleB: b.angle };
      session.rows.push(evidence(normal), evidence(a), evidence(b));
    } else if (session.goal === "rhythm") {
      const after = run("sample");
      const adj = adjacentFrom(after);
      ok = gradeFocus("gap_arithmetic", id, { gap: after.gap });
      truth =
        "缺口前后相隔 " +
        after.gap +
        "°（" +
        (adj ? adj.previous + " 缸 " + adj.previousStart : "?") +
        "° → " +
        (adj ? adj.next + " 缸 " + adj.nextStart : "?") +
        "°，缺失 " +
        (adj ? adj.missing + " 缸 " + adj.missingStart : "?") +
        "°）。";
      extra = adj ? { ...adj } : null;
      session.rows.push(evidence(read()));
    } else {
      const after = read();
      const facts = compareCylinders(before, after);
      ok = gradeFocus("transfer_difference", id, facts);
      truth =
        (before ? before.n + " 缸缺口 " + before.start + "°" : "前一缸") +
        "，" +
        after.target +
        " 缸缺口 " +
        after.start +
        "°；两次都是 " +
        after.count +
        " 次、最大 " +
        after.gap +
        "°。变的只有缺失缸号和角度。";
      extra = { ...facts, after: { n: after.target, start: after.start } };
      session.rows.push(evidence(after));
    }
    session.attempts.push({ n: s.target, id, label, ok, before, extra, truth, assisted: session.assisted, hints: session.hint });
    remember({op:"grade", attempts:[{skill:session.goal,choice:id,n:s.target,
      outcome:!ok?"retry":session.assisted||session.hint?"help":"solo"}]});
    if (!ok) {
      session.hint++;
      return show(
        "review",
        "记录你的答案：" +
          label +
          "。先别急，回到画面再核对一次。\n" +
          (session.goal === "motion" ? "提示：比较同缸两个相位的销高，再检查燃烧标记。" : session.goal === "rhythm" ? "提示：从缺口前一个有效峰数到下一个有效峰。" : session.hint === 1
            ? "提示：把两缸的证据并排看，逐项比较缺失缸号、角度、次数和间隔。"
            : "提示：次数和间隔是周期统计，缺失缸号和角度是位置。"),
        [
          ...t.options.map((o) => [o.label, () => verify(o.id, t, o.label)]),
          ["直接讲原理", explain],
          ["实验复盘", report],
        ],
      );
    }
    show(
      "review",
      "核对结果：" + truth + "你的判断与两次采样吻合。",
      [
        ["实验复盘", report],
        ["再换一缸", transfer],
      ],
    );
  }
  function report() {
    clearPlan();
    const a = session.attempts;
    const last = a.at(-1);
    if(!last)remember({op:"review",goal:session.goal,n:read().target,outcome:"pending"});
    session.reason = "记录本次实际采样和换缸作答。提示次数不代表掌握程度。";
    const runs = [...session.completed, ...a.map(x => x.truth)].filter(Boolean).join("\n") || "还没有完成观察";
    const first = session.predictionOriginal || session.prediction || "未记录";
    const latest = session.prediction || first;
    const rs = records?.stats?.();
    const recordLine = rs
      ? "\n结构化记录 · " +
        rs.exp +
        " · 有效采样 " +
        rs.kept +
        "（同缸同角对照 " +
        rs.pairs +
        " 对）" +
        (rs.cancelled ? " · 已取消 " + rs.cancelled : "") +
        (rs.expired ? " · 已过期 " + rs.expired : "")
      : "";
    show(
      "report",
      "最初判断 · " +
        first +
        (latest !== first ? "\n最新预测 · " + latest : "") +
        "\n学习假设 · " +
        hypothesisLabel(session.hypothesis) +
        "\n实际采样 · " +
        runs +
        "\n提示 · " +
        session.hint +
        " 次" +
        "\n换缸作答 · " +
        (a.length
          ? a
              .map(
                (x) =>
                  x.n +
                  " 缸 " +
                  (x.label || x.id) +
                  " " +
                  (x.ok ? (x.assisted ? "讲解后" : x.hints ? "提示后" : "独立") + "答对，与采样吻合" : "需复习"),
              )
              .join("，")
          : "未验证") +
        recordLine + "\n仍未验证 · " +
        (session.assisted
          ? (session.goal === "motion" ? "已看过讲解，未独立复述传动关系" : "已看过本课讲解，未独立复述原因")
          : session.goal === "repeat"
            ? "还没有独立说明换缸后哪些量保持、哪些量改变"
             : session.goal === "rhythm" ? "尚未独立解释缺口两侧的间隔" : "尚未独立解释曲轴如何带动活塞"),
      [
        [
          "恢复正常",
          () => {
            safe("restore");
            close();
          },
        ],
        [
          "重新探究",
          () => {
            reset();
            safe("overview");
            safe("restore");
            safe("sample");
            predict();
          },
        ],
        ["查看报告", () => exportApi.report?.()],
        ["导出 CSV", () => exportApi.csv?.()],
      ],
    );
    exportApi.archive.complete();
  }
  function takeOver(manual = false) {
    cancel();
    if (records?.cancelSince && pendingMark) records.cancelSince(pendingMark);
    pendingMark = null;
    clearPlan();
    setPhase("");
    if (!manual) safe("pause");
    show("review", "已交还控制。可以拖动转角、换缸，或继续提问。", [
      ["重新对照", () => (session.design ? runDesign(session.design) : predict())],
      ["看原理", explain],
      ["换缸验证", transfer],
    ]);
  }
  function start(text = "") {
    clearAnalysis($("lessonText"));
    if (!read().active) run("open");
    safe("pause");
    session.source = "离线引导";
    open = true;
    document.body.classList.add("teaching");
    $("ask").setAttribute("aria-expanded", "true");
    if (text) {
      session.stage = "predict";
      answer(text);
    } else if (read().failed)
      show(
        "review",
        "当前 " + read().target + " 缸失火。你觉得它的活塞还会动吗？",
        [
          ["还动", () => answer("它还动")],
          ["会停", () => answer("它停了")],
          ["先看计划", predict],
        ],
      );
    else predict();
  }
  function close() {
    cancel();
    clearAnalysis($("lessonText"));
    clearPlan();
    setPhase("");
    input.value = "";
    open = false;
    document.body.classList.remove("teaching");
    $("ask").setAttribute("aria-expanded", "false");
  }
  $("startLesson").onclick = () => start();
  $("leaveLesson").onclick = () => {
    safe("pause");
    close();
  };
  $("lessonReport").onclick = () => {
    cancel();
    safe("pause");
    report();
  };
  $("lessonExplain").onclick = () => {
    cancel();
    safe("pause");
    explain();
  };
  panel.onsubmit = (e) => {
    e.preventDefault();
    const t = input.value.trim();
    input.value = "";
    answer(t);
  };
  window.ATOMTeaching = Object.freeze({
    useMock(fn) {
      if (fn !== null && typeof fn !== "function") return false;
      cancel();
      provider = fn;
      return true;
    },
    snapshot: () => structuredClone({ ...session, open }),
  });
  return {
    start,
    toggle() {
      if (open) {
        safe("pause");
        close();
      } else start();
    },
    change(name) {
      if (name === "exit") {
        close();
        reset();
        return;
      }
      if (acting) {
        record("引导", name);
        return;
      }
      cancel();
      if (name === "select") reset();
      record("手动", name);
      if (open) takeOver(true);
    },
    tick() {
      if (waitingFor) waitingFor();
    },
  };
}
