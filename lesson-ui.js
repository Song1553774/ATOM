import { goals, decide, evidence, checkPair, summarize } from "./lesson.js";
import { order } from "./engine.js";
const $ = (id) => document.getElementById(id);
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export function mountLesson({ read, command }) {
  const panel = $("lesson"),
    choices = $("responses"),
    input = $("student");
  let open = false,
    session,
    provider,
    pending,
    waiting,
    acting = false;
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
      history: [],
      rows: [],
      hint: 0,
      attempts: [],
      source: "离线引导",
      reason: "先记录你的判断，再只改变燃烧条件。",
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
  function run(action, n) {
    acting = true;
    try {
      if (!command(n ? { action, n } : { action }))
        throw Error("实验指令被拒绝");
      return read();
    } finally {
      acting = false;
    }
  }
  function cancel() {
    pending?.abort();
    pending = null;
    waiting = null;
  }
  function action(label, fn) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.onclick = () => {
      cancel();
      record("操作", label);
      fn();
    };
    choices.append(b);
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
    for (const [label, fn] of buttons) action(label, fn);
    record("导师", text);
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
      opts.map((label) => [label, () => plan(label)]),
    );
  }
  function plan(text) {
    session.prediction = text;
    session.rows = [];
    session.attempts = [];
    session.hint = 0;
    session.reasoned = session.assisted = false;
    session.reason =
      "你的预测「" +
      text +
      "」。固定缸号和曲轴角度，比较恢复与失火两次读数，避免把相位差误当成故障。";
    const focus = {
      motion: "活塞位置与橙色燃气",
      rhythm: "缺失的脉冲与相邻间隔",
      repeat: "各缸的有效次数与最大间隔",
    }[session.goal];
    show(
      "plan",
      "先看 " +
        read().target +
        " 缸正常做功，再模拟失火。\n重点比较" +
        focus +
        "。",
      [
        ["开始验证", baseline],
        ["修改预测", predict],
      ],
    );
  }
  function baseline() {
    run("overview");
    run("restore");
    for (const id of ["flow", "burn"]) if (!$(id).checked) $(id).click();
    const s = run("sample");
    session.normal = evidence(s);
    session.rows = [session.normal];
    show(
      "normal",
      s.target +
        " 缸 · 曲轴 " +
        s.angle +
        "°\n观察活塞上方的橙光和金线。每轮 " +
        s.count +
        " 次做功，最大间隔 " +
        s.gap +
        "°。",
      [["模拟失火", () => observe(false)]],
    );
  }
  function animate(action, done) {
    if (reduced()) {
      run(action === "observe" ? "sample" : "still");
      done(read());
      return;
    }
    run(action);
    waiting = done;
    show(
      "observe",
      action === "observe"
        ? "留意目标缸应当亮起的瞬间。"
        : "比较左右两侧活塞的运动方向。",
      [["暂停接管", takeOver]],
    );
  }
  function observe(again) {
    run("overview");
    run("misfire");
    animate("observe", (s) => {
      if (!session.normal || !checkPair(session.normal, evidence(s)))
        return takeOver();
      session.rows = [session.normal, evidence(s)];
      if (!again && session.goal === "repeat") return repeat();
      if (!again && session.goal === "rhythm") return rhythm();
      review(
        "同一曲轴角度 " +
          s.angle +
          "°。" +
          (/会停|不动/.test(session.prediction)
            ? "你预测活塞会停。刚才红叉有没有移动？"
            : "燃烧消失了，谁还在带动活塞？"),
      );
    });
  }
  function review(text) {
    show("review", text, [
      ["还动，说明没失火", () => answer("还动，说明没有失火")],
      ["曲轴带动活塞", () => answer("曲轴带动活塞")],
      ["没看清", hint],
    ]);
  }
  function compare() {
    session.goal = "motion";
    run("misfire");
    session.reason =
      "活塞的位置只能说明机构在哪。把燃烧和运动分开观察，检查你的推测。";
    animate("replay", () =>
      show(
        "review",
        "左侧燃气推动，右侧没有燃烧。两侧活塞同高，右侧下方的连杆由谁带动？",
        [
          ["曲轴带动", () => answer("曲轴带动")],
          ["还是燃气", () => answer("还有汽油")],
          ["看原理", explain],
        ],
      ),
    );
  }
  function rhythm() {
    session.goal = "rhythm";
    run("overview");
    run("misfire");
    const s = run("sample");
    session.reason =
      "用相邻两次有效做功的起点比较节奏。脉冲高度不表示实际转矩。";
    show(
      "review",
      s.target +
        " 缸在 " +
        s.start +
        "° 缺了一次做功。从 " +
        s.previous +
        " 缸到 " +
        s.next +
        " 缸要跨过几个 60°？",
      [
        ["一个", () => hint()],
        [
          "两个",
          () => {
            session.rhythm = true;
            transfer();
          },
        ],
        ["再慢放", () => animate("observe", rhythm)],
      ],
    );
  }
  function repeat() {
    session.goal = "repeat";
    const n = read().target;
    const targets = [...new Set([n, 1, 7, 12])].slice(0, 3);
    run("overview");
    run("select", n);
    run("restore");
    session.rows = [evidence(run("sample"))];
    for (const k of targets) {
      run("select", k);
      run("misfire");
      session.rows.push(evidence(run("sample")));
    }
    run("select", n);
    run("sample");
    session.reason = "本地逐缸切换并采样，每次只让一缸失火。比较一个完整周期。";
    show("review", summarize(session.rows) + "\n换缸后，最大间隔变了吗？", [
      [
        "没有变化",
        () => {
          session.repeated = true;
          transfer();
        },
      ],
      ["看脉冲", rhythm],
    ]);
  }
  function hint() {
    session.hint++;
    const s = read();
    if (session.goal === "rhythm" && s.failed && session.hint === 1)
      return show(
        "review",
        "找出缺口两侧的峰。从前一个峰到缺口是 60°，从缺口到下一个峰还有一段。",
        [
          ["再试一次", rhythm],
          ["换缸验证", transfer],
        ],
      );
    if (session.hint === 1 && s.comparing)
      return show("review", "看右侧蓝色连杆的下端。它在跟着谁转？", [
        ["再提示", hint],
        ["直接讲原理", explain],
      ]);
    if (session.hint === 1)
      return show(
        "review",
        s.failed
          ? "先看脉冲图的空缺，再看红叉下方的活塞。两者分别代表什么？"
          : "先看橙光和活塞。把它们当作两个独立的观察对象。",
        [
          ["慢放对比", baseline],
          ["再提示", hint],
        ],
      );
    if (session.hint === 2) return compare();
    explain();
  }
  function explain() {
    session.assisted = true;
    run("misfire");
    run("still");
    session.reason = "用同一时刻的两组机构定位传动关系，右侧蓝色标出连杆。";
    show(
      "review",
      "下方旋转的是曲轴，右侧蓝色斜杆是连杆。其他缸做功和系统惯性维持曲轴旋转，连杆仍带动失火缸的活塞。活塞运动不能证明燃烧发生。",
      [
        ["看局部", compare],
        ["换缸验证", transfer],
        ["看节奏", rhythm],
      ],
    );
  }
  function transfer() {
    const old = read().target;
    const n = order[(order.indexOf(old) + 2) % 12];
    run("overview");
    run("restore");
    run("select", n);
    const s = run("sample");
    session.reason =
      "先恢复正常，再换一个缸预测。用本地实验结果核对，答错也可以重试。";
    show(
      "transfer",
      "现在是 " +
        n +
        " 缸。若它失火，" +
        s.previous +
        " 缸到 " +
        s.next +
        " 缸的有效做功间隔会是多少？",
      [60, 120, 180].map((num) => [num + "°", () => verify(num)]),
    );
  }
  function verify(num) {
    run("misfire");
    animate("observe", (s) => {
      const ok = num === s.gap;
      session.attempts.push({ n: s.target, num, ok });
      session.rows.push(evidence(s));
      show(
        "review",
        (ok ? "预测吻合。" : "你预测 " + num + "°。") +
          s.target +
          " 缸缺失后，" +
          s.previous +
          " 缸到 " +
          s.next +
          " 缸相隔 " +
          s.gap +
          "°。两段 60° 连在了一起。",
        [
          ["实验复盘", report],
          ["再换一缸", transfer],
        ],
      );
    });
  }
  function report() {
    const a = session.attempts;
    session.reason = "记录本次实际采样和换缸作答。提示次数不代表掌握程度。";
    show(
      "report",
      "最初预测 · " +
        (session.prediction || "未记录") +
        "\n" +
        (summarize(session.rows.slice(-5)) || "还没有完成取样") +
        "\n传动解释 · " +
        (session.assisted
          ? "已查看讲解"
          : session.reasoned
            ? "已提及曲轴传动"
            : "未验证") +
        "\n换缸验证 · " +
        (a.length
          ? a
              .map(
                (x) => x.n + " 缸 " + x.num + "° " + (x.ok ? "吻合" : "需复习"),
              )
              .join("，")
          : "未验证") +
        "\n提示 " +
        session.hint +
        " 次 · " +
        (a.at(-1)?.ok
          ? "试着解释曲轴如何带动活塞。"
          : "建议重看相邻做功间隔。"),
      [
        [
          "恢复正常",
          () => {
            run("restore");
            close();
          },
        ],
        [
          "重新探究",
          () => {
            reset();
            run("overview");
            run("restore");
            run("sample");
            predict();
          },
        ],
      ],
    );
  }
  function takeOver(manual = false) {
    cancel();
    if (!manual) run("pause");
    show("review", "已交还控制。可以拖动转角、换缸，或继续提问。", [
      ["重新对照", baseline],
      ["看原理", explain],
      ["换缸验证", transfer],
    ]);
  }
  async function answer(text) {
    if (!text) return;
    cancel();
    run("pause");
    record("你", text);
    if (
      session.stage === "predict" &&
      /^(间隔变长|间隔不变|影响相同|不同缸不一样|不确定)$/.test(text)
    )
      return plan(text);
    if (
      session.stage === "review" &&
      session.goal === "rhythm" &&
      /^(两个|2|120[度°]?)$/.test(text)
    )
      return transfer();
    if (session.stage === "transfer" && /^\d+\s*[度°]?$/.test(text))
      return verify(parseInt(text));
    if (provider) $("lessonText").textContent = "正在分析回答…";
    const controller = (pending = new AbortController());
    const ctx = { ...session, text, lab: read() };
    const p = await decide(ctx, provider, controller.signal);
    if (pending !== controller || !open) return;
    pending = null;
    controller.abort();
    session.source = p.source;
    if (p.move === "limits")
      return show(
        "review",
        "本实验只支持 1–12 缸中一缸失火。事件数无法直接换算实际功率或振动。",
        [["验证单缸", predict]],
      );
    if (p.n !== read().target) run("select", p.n);
    if (
      p.move === "design" ||
      (session.stage === "predict" && ["rhythm", "repeat"].includes(p.move))
    ) {
      session.goal = p.goal;
      return predict();
    }
    if (
      session.stage === "predict" &&
      /停|转|运动|会动|不动|一样|不确定/.test(text) &&
      !/[？?]|为什么|怎么/.test(text)
    )
      return plan(text);
    if (p.move === "transfer" && session.stage !== "review") return plan(text);
    if (p.move === "transfer" && /曲轴|连杆/.test(text))
      session.reasoned = true;
    if (p.move === "clarify")
      return show("review", "我还不能确定你的意思。想看哪个现象？", [
        ["活塞为什么动", compare],
        ["做功间隔", rhythm],
        ["换缸比较", repeat],
      ]);
    ({ compare, rhythm, repeat, explain, hint, transfer })[p.move]();
  }
  function start(text = "") {
    if (!read().active) run("open");
    run("pause");
    session.source = "离线引导";
    open = true;
    document.body.classList.add("teaching");
    $("ask").setAttribute("aria-expanded", "true");
    if (text) {
      session.stage = "predict";
      answer(text);
    } else if (read().failed)
      review("当前 " + read().target + " 缸失火。你觉得它的活塞还会动吗？");
    else predict();
  }
  function close() {
    cancel();
    input.value = "";
    open = false;
    document.body.classList.remove("teaching");
    $("ask").setAttribute("aria-expanded", "false");
  }
  $("startLesson").onclick = () => start();
  $("leaveLesson").onclick = () => {
    run("pause");
    close();
  };
  $("lessonReport").onclick = () => {
    cancel();
    run("pause");
    report();
  };
  $("lessonExplain").onclick = () => {
    cancel();
    run("pause");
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
        run("pause");
        close();
      } else start();
    },
    change(name) {
      if (!acting) {
        cancel();
        if (name === "exit") {
          close();
          reset();
          return;
        }
      }
      record(acting ? "引导" : "手动", name);
      if (open && !acting) takeOver(true);
    },
    tick() {
      if (waiting && !read().observing && !read().demo) {
        const fn = waiting;
        waiting = null;
        fn(read());
      }
    },
  };
}
