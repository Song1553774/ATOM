import { goals, evidence, decideDesign } from "./lesson.js";
import {
  hypothesisLabel,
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
export function mountLesson({ read, command }) {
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
      hypothesis: "unknown",
      design: null,
      runs: [],
      history: [],
      rows: [],
      hint: 0,
      attempts: [],
      source: "离线引导",
      reason: "先记录你的判断，再只改变燃烧条件。",
      rejected: "",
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
      return command(n ? { action, n } : { action }) ? read() : null;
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
    pending?.abort();
    pending = null;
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
      waitingFor = () => {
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
  function waitingView() {
    $("lessonText").textContent = "正在结合你的回答分析…";
    choices.replaceChildren();
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = "停止等待";
    b.onclick = () => takeOver();
    choices.append(b);
  }
  function planCard(design) {
    const preview = planPreview(design);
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
  function clearPlan() {
    stepsList.hidden = true;
    stepsList.replaceChildren();
    $("planWhy").hidden = true;
    $("planWhy").textContent = "";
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
  // One decision entry for buttons and free text. Model output is adopted whole or dropped.
  async function answer(text) {
    if (!text) return;
    cancel();
    safe("pause");
    record("你", text);
    if (
      !session.prediction &&
      /^(活塞会停|活塞还会动|间隔不变|间隔变长|影响相同|不同缸不一样)$/.test(
        text,
      )
    )
      session.prediction = text;
    const controller = (pending = new AbortController());
    const transport = provider ?? (online() ? requestDesign : null);
    busy = true;
    waitingView();
    const ctx = {
      ...session,
      text,
      lab: read(),
      observed: session.runs.map((r) => r.id),
    };
    const result = await decideDesign(
      ctx,
      transport,
      controller.signal,
      transport === requestDesign ? 12000 : 5000,
    );
    busy = false;
    if (pending !== controller || !open) return;
    pending = null;
    controller.abort();
    session.source = sourceLabel(result.source);
    session.rejected = result.rejected ?? "";
    if (session.rejected) record("回退", session.rejected);
    adopt(result.design, text);
  }
  function online() {
    return document.documentElement.hasAttribute("data-lesson");
  }
  function sourceLabel(source) {
    if (source !== "模拟模型") return source;
    return provider ? "模拟模型" : "在线适配器";
  }
  async function requestDesign(request, signal) {
    const res = await fetch("/api/lesson", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: request.text, ctx: request }),
      signal,
    });
    if (res.status === 204) return { rejected: "导师未启用" };
    if (!res.ok) return { rejected: "服务端未采用" };
    return res.json();
  }
  function adopt(design, text) {
    session.design = design;
    session.goal = design.goal;
    session.hypothesis = design.hypothesis;
    session.reason = planPreview(design).why;
    if (design.n !== read().target) run("select", design.n);
    if (["limits", "clarify", "explain", "hint"].includes(design.move))
      return textOnly(design, text);
    return preview(design);
  }
  function preview(design) {
    const p = planPreview(design);
    planCard(design);
    show(
      "plan",
      "计划：" +
        p.steps.join(" → ") +
        "\n" +
        "先看这些现象，再决定下一步。",
      [
        ["开始验证", () => runDesign(design)],
        ["修改预测", predict],
        ["直接讲原理", explain],
      ],
    );
  }
  function textOnly(design) {
    clearPlan();
    if (design.move === "limits")
      return show(
        "review",
        "本实验只支持 1–12 缸中一缸失火。事件数无法换算成功率、缸压、振动或转速。",
        [["验证单缸", predict]],
      );
    if (design.move === "clarify") return clarify();
    if (design.move === "explain") return explain();
    return hint();
  }
  function ensureLayers() {
    for (const id of ["burn", "flow"]) if (!$(id).checked) $(id).click();
  }
  async function observe(id, plan) {
    ensureLayers();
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
      };
    }
    if (id === "pulse_timeline") {
      run("overview");
      if (!read().failed) run("misfire");
      const r = read();
      return {
        id,
        angle: r.start,
        n: r.target,
        missing: r.events.filter((e) => e.missing).map((e) => e.n),
        count: r.count,
        gap: r.gap,
      };
    }
    if (id === "adjacent_events") {
      run("overview");
      if (!read().failed) run("misfire");
      const r = run("sample");
      return {
        id,
        angle: r.angle,
        n: r.target,
        previous: r.previous,
        next: r.next,
        previousStart: (r.start + 600) % 720,
        nextStart: (r.start + 120) % 720,
        gap: r.gap,
      };
    }
    if (id === "piston_height") {
      run("overview");
      if (!read().failed) run("misfire");
      const a = run("sample");
      const b = run("still");
      return {
        id,
        n: a.target,
        angleA: a.angle,
        angleB: b.angle,
        pinA: a.pin,
        pinB: b.pin,
        moving: Math.abs(a.pin - b.pin) > 1e-6,
      };
    }
    // paired_motion: real animation when motion is allowed, two static phases otherwise.
    if (reduced()) {
      const a = run("sample"),
        b = run("still");
      return {
        id: "piston_height",
        substitutedFrom: "paired_motion",
        n: a.target,
        angleA: a.angle,
        angleB: b.angle,
        pinA: a.pin,
        pinB: b.pin,
        moving: Math.abs(a.pin - b.pin) > 1e-6,
      };
    }
    run("overview");
    if (!read().failed) run("misfire");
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
    };
  }
  async function runDesign(design) {
    const mine = token;
    session.runs = [];
    if (stepsList.children.length)
      for (const li of stepsList.children) li.dataset.state = "active";
    for (const id of design.observations) {
      if (mine.cancelled) return;
      show(
        "normal",
        "正在观察：" + (labels[id] || id) + "\n" + session.reason,
        [["停止", () => takeOver()]],
      );
      let r = null;
      try {
        r = await observe(id, design);
      } catch {
        r = null;
      }
      if (mine.cancelled) return;
      if (!r) {
        session.reason = "观察没有完成，已交还控制。";
        return takeOver();
      }
      session.runs.push(r);
      session.rows.push(evidence(read()));
      markStep(id);
      record("引导", id);
    }
    if (mine.cancelled) return;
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
            (r.moving ? "（在动）" : "（未位移）")
          );
        if (r.id === "event_gap")
          return (
            "· " +
            labels.event_gap +
            "：每周期 " +
            r.count +
            " 次，最大间隔 " +
            r.gap +
            "°"
          );
        if (r.id === "pulse_timeline")
          return (
            "· " +
            labels.pulse_timeline +
            "：缺失缸 " +
            (r.missing.join("、") || "无") +
            "，间隔 " +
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
            "°"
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
          (r.comparing ? "，右侧无燃烧" : "")
        );
      })
      .join("\n");
  }
  function review(design) {
    const q = questionFor(design.questionFocus);
    show(
      "review",
      describe() + "\n\n" + q.text,
      q.options.map((label) => [label, () => judge(label, design)]),
    );
  }
  function judge(label, design) {
    const s = read();
    if (design.questionFocus === "gap_arithmetic") {
      if (label === String(s.gap) + "°") {
        session.hypothesis = "rhythm_gap_doubles";
        return transfer();
      }
      return hint();
    }
    if (design.questionFocus === "motion_source") {
      if (/曲轴/.test(label)) {
        session.hypothesis = "crank_drives_piston";
        session.reasoned = true;
        return transfer();
      }
      return hint();
    }
    if (design.questionFocus === "evidence_of_combustion") {
      if (/不能/.test(label)) {
        session.hypothesis = "crank_drives_piston";
        return transfer();
      }
      return hint();
    }
    if (design.questionFocus === "transfer_difference") {
      if (/次数与最大间隔/.test(label)) return transfer();
      return hint();
    }
    if (design.questionFocus === "limits") return explain();
    return clarify();
  }
  function hint() {
    session.hint++;
    clearPlan();
    const s = read();
    const goal = session.design?.goal ?? session.goal;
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
          ["再提示", hint],
          ["直接讲原理", explain],
        ],
      );
    if (session.hint === 2)
      return show(
        "review",
        "把画面停在同一角度：左侧有橙光，右侧没有；两侧活塞销高度相同。这说明机构仍被曲轴带着。",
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
    safe("overview");
    if (!read().failed) safe("misfire");
    safe("still");
    session.assisted = true;
    session.reason = "用同一时刻的两组机构定位传动关系，右侧蓝色标出连杆。";
    show(
      "review",
      "下方旋转的是曲轴，右侧蓝色斜杆是连杆。其他缸做功和系统惯性维持曲轴旋转，连杆仍带动失火缸的活塞。活塞运动不能证明燃烧发生。",
      [
        ["换缸验证", transfer],
        ["看节奏", () => answer("想看做功间隔")],
        ["实验复盘", report],
      ],
    );
  }
  function clarify() {
    clearPlan();
    show("review", "我还不能确定你的意思。想看哪个现象？", [
      ["活塞为什么还在动", () => answer("想看活塞为什么还在动")],
      ["做功间隔怎么变", () => answer("想看做功间隔")],
      ["换缸是否一样", () => answer("想换缸比较")],
    ]);
  }
  function transfer() {
    clearPlan();
    const old = read().target;
    const n = order[(order.indexOf(old) + 2) % 12];
    safe("overview");
    safe("restore");
    safe("select", n);
    const t = transferFor(session.goal, n);
    session.reason =
      "换一个缸，先答再核对；答错可以重试。跨缸只比较可比较的量。";
    show(
      "transfer",
      t.text,
      t.options.map((label) => [label, () => verify(label, t)]),
    );
  }
  function verify(label, t) {
    const s = read();
    safe("overview");
    if (!read().failed) safe("misfire");
    const gap = read().gap;
    const count = read().count;
    let ok, truth = "";
    if (t.numeric) {
      ok = parseInt(label, 10) === gap;
      truth = "缺口前后相隔 " + gap + "°";
    } else if (session.goal === "repeat") {
      ok = /一样/.test(label);
      truth = count + " 次 / 最大 " + gap + "°";
    } else {
      const a = run("sample"),
        b = run("still");
      ok = /还会动/.test(label) && Math.abs(a.pin - b.pin) > 1e-6;
      truth = "销高 " + a.pin.toFixed(3) + " → " + b.pin.toFixed(3);
      session.rows.push(evidence(a));
    }
    session.attempts.push({ n: s.target, num: gap, ok, label });
    session.rows.push(evidence(read()));
    show(
      "review",
      (ok ? "预测吻合。" : "记录你的答案：" + label + "。") +
        s.target +
        " 缸失火后，每周期 " +
        count +
        " 次做功，最大间隔 " +
        gap +
        "°。" +
        truth +
        "。",
      [
        ["实验复盘", report],
        ["再换一缸", transfer],
      ],
    );
  }
  function report() {
    clearPlan();
    const a = session.attempts;
    session.reason = "记录本次实际采样和换缸作答。提示次数不代表掌握程度。";
    const runs = session.runs.length ? describe() : "还没有完成观察";
    show(
      "report",
      "最初判断 · " +
        (session.prediction || "未记录") +
        "\n学习假设 · " +
        hypothesisLabel(session.design?.hypothesis ?? "unknown") +
        "\n实际采样 · " +
        runs +
        "\n提示 · " +
        session.hint +
        " 次" +
        "\n换缸作答 · " +
        (a.length
          ? a
              .map((x) => x.n + " 缸 " + x.label + " " + (x.ok ? "吻合" : "需复习"))
              .join("，")
          : "未验证") +
        "\n仍未验证 · " +
        (session.assisted
          ? "已看过讲解，未独立复述传动关系"
          : "尚未独立解释曲轴如何带动活塞"),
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
      ],
    );
  }
  function takeOver(manual = false) {
    cancel();
    clearPlan();
    if (!manual) safe("pause");
    show("review", "已交还控制。可以拖动转角、换缸，或继续提问。", [
      ["重新对照", () => (session.design ? runDesign(session.design) : predict())],
      ["看原理", explain],
      ["换缸验证", transfer],
    ]);
  }
  function start(text = "") {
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
    clearPlan();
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
      record("手动", name);
      if (open) takeOver(true);
    },
    tick() {
      if (waitingFor) waitingFor();
    },
  };
}