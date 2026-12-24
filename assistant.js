import { analysis, clearAnalysis } from "./analysis-ui.js";
import { requestAI } from "./ai-fetch.js";
import { createExperiment } from "./experiment.js";
import { cycle } from "./stroke.js";
import { homeTutor } from "./home-tutor.js";
import { tutorAtlas } from "./tutor-atlas.js";
import { remember, tutorHeaders, memoryIntent, memoryReply } from "./memory-client.js";
import { prompts } from "./part-questions.js";
import { experimentQuery, parseTarget } from "./lesson.js";
import { cylinderQuery, describeCylinder } from "./cylinders.js";
import { invalidCylinder, coach, validReply, experiment } from "./tutor.js";
import { catalog } from "./catalog.js";
import { validate, local, parts } from "./commands.js";
import { order, state, stages, R, L } from "./engine.js";
import { steps } from "./assembly.js";
const $ = (id) => document.getElementById(id);
export function assistant({
  getPart,
  highlight,
  canZoom,
  teachLab,
  current,
  begin,
  stop,
  focus,
  project,
  snapshot,
  locate,
  guide,
  assembly,
  freeze,
}) {
  const panel = $("assistant"),
    input = $("question"),
    answer = $("answer"),
    live = $("pair"),
    pins = $("pins");
  const connected =
    location.protocol === "http:" &&
    document.documentElement.hasAttribute("data-deepseek");
  // Connection condition only: a request still has to succeed and pass validation.
  $("source").textContent = connected ? "在线就绪" : "离线";
  const basis = document.createElement("small");
  basis.id = "acEvidence";
  $("context").after(basis);
  let ticket = 0,
    job,
    pair,
    waiting = false;
  const strip=homeTutor({
    form:panel, input, online:connected, cancel,
    clear:()=>$("fresh").click(),
    demo:()=>assembly(),
    suggestions(key){
      if(!key)return [
        ["失火了，活塞还会动吗？"],
        ["四冲程是怎么工作的？"],
        ["带我看看曲轴",()=>locate("crank",current())],
      ];
      const item=prompts(key,{...snapshot(),n:current()})[1];
      return [[item[0],()=>{
        suggested=item;
        try{strip.send(item[0])}finally{suggested=null}
      }]];
    },
  });
  const tour = document.createElement("button");
  tour.id = "startStrokes";
  tour.type = "button";
  tour.innerHTML = "<span>四冲程</span>分步演示";
  tour.setAttribute("aria-label", "四冲程分步演示");
  tour.onclick = () => {
    cancel();
    clearPair();
    guide.start(cycle, current());
  };
  $("homeTutor").append(tour);
  let inlineReply=false, request, activeTrace;
  function cancel() {
    request?.abort();
    request = null;
    activeTrace?.cancel();
    if(waiting && inlineReply)strip.reset();
    ticket++;
    guide.stop();
    if (job) stop();
    if (waiting) $("source").textContent = "本轮已取消";
    if (job || waiting) answer.textContent = "已中止自动操作。";
    waiting = false;
    job = null;
  }
  $("askPart").onclick = () => {
    if (panel.hidden) $("ask").click();
  };
  $("ask").onclick = () => {
    if (guide.active) {
      cancel();
      if (!panel.hidden) {
        input.focus();
        return;
      }
    } else if (panel.hidden && waiting) cancel();
    panel.hidden = !panel.hidden;
    $("ask").setAttribute("aria-expanded", !panel.hidden);
    if (!panel.hidden) {
      updateTopic();
      $("hideAI").focus({preventScroll:true});
    } else {
      cancel();
      atlas.clear();
      showing = "";
    }
  };
  $("hideAI").onclick = () => {
    $("ask").click();
    $("ask").focus();
  };
  for (const b of panel.querySelectorAll("[data-query]"))
    b.onclick = () => {
      input.value = b.dataset.query;
      panel.requestSubmit();
    };
  const atlas = tutorAtlas({getPart, highlight, zoom: () => $("partZoom").click()});
  let showing = "", lastSelection = "";
  function updateTopic() {
    if (panel.hidden) return;
    const picked = !$("inspection").hidden;
    const id = picked ? $("inspection").dataset.part : "cycle";
    const expanded = snapshot().mode === "expand";
    const name = picked ? $("name").textContent : expanded ? "发动机拆装" : "四冲程循环";
    const key = [name, expanded, canZoom()].join();
    if (showing === key) return;
    const reading = atlas.reading && (!picked || job || pair || name === lastSelection);
    lastSelection = name;
    showing = key;
    atlas.configure({
      id, name, canZoom: picked && canZoom(),
      copy: picked ? $("role").textContent + "\n材质 · " + $("material").textContent
        : expanded ? "按顺序拆下外围部件，观察活塞、连杆与曲轴之间的连接。"
        : "曲轴转两圈，活塞完成四个冲程。\n观察进气、压缩、做功和排气。",
      demo: expanded ? "演示发动机拆装" : picked ? "" : "演示四冲程",
      count: expanded ? steps.length - 1 : 4,
      action: expanded ? assembly : () => tour.click(),
      placeholder: picked ? "询问这个零件，或输入指令" : "询问发动机原理，或输入指令",
    });
    if (reading) atlas.showReply(true);
  }
  function interrupt(ev) {
    if (ev.target.closest?.("#strokeGuide,#sgMarks,#dtPanel")) return;
    // Pointing at the cutaway during a presentation must not dismiss it.
    if (guide.active && (ev.type !== "click" || !ev.target.closest?.("button:not(#full),a"))) return;
    if (ev.type === "pointerdown" && ev.target.closest?.("#auto")) return;
    if (panel.contains(ev.target) || ev.target.closest?.("#ask")) return;
    // A reset can move the close button. Finish the click before relaying
    // part actions, and don't interrupt an answer on scroll or text selection.
    if (ev.target.closest?.("#homeTutor") &&
        !(ev.type === "click" && ev.target.closest(".htSlot button,.htDemo"))) return;
    if (ev.type === "click" && ev.target.closest?.("#auto") && job) {
      job = null;
      answer.textContent = "已切换为手动控制。";
    }
    cancel();
    if (pair && ev.target.closest?.("nav,#film,#cylinders")) {
      answer.textContent = "已退出双缸对比。";
      pair = null;
      live.replaceChildren();
    }
  }
  for (const event of ["pointerdown", "change", "wheel", "click"])
    document.addEventListener(event, interrupt, true);
  const log = $("log"),
    choices = $("choices"),
    history = [];
  let topic = null,
    lastQuestion = "",
    seen = "";
  function entry(kind, text) {
    const el = document.createElement("div");
    el.className = kind;
    el.textContent = text;
    log.insertBefore(el, answer);
  }
  function bottom() {
    log.scrollTop = log.scrollHeight;
  }
  new ResizeObserver(bottom).observe(log);
  function option(label, fn) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.onclick = fn;
    choices.append(b);
  }
  function ask(text) {
    const draft = input.value;
    input.value = text;
    panel.requestSubmit();
    input.value = draft;
  }
  function clearPair() {
    pair = null;
    live.replaceChildren();
  }
  function teach(r, n, demoView) {
    choices.replaceChildren();
    if (r.topic) {
      topic = r.topic;
      option("定位 " + catalog[topic][0], () => {
        cancel();
        clearPair();
        locate(r.topic, n);
      });
    }
    if (r.lesson) {
      const run = () => {
        cancel();
        clearPair();
        guide.start(r.lesson, n, demoView);
      };
      option(
        "▶ " + (r.lesson.length === 1 ? r.lesson[0] + "冲程" : "分步演示"),
        run,
      );
      if (demoView) run();
    }
    if (r.contrast) {
      const test = experiment(r.contrast, r.a ?? n, r.b);
      if (!test) answer.textContent += " 当前缸对无法同时满足这两个冲程。";
      else {
        const run = () => {
          cancel();
          apply({ action: "compare", a: test.a, b: test.b });
          freeze(test.angle);
          answer.textContent =
            r.answer + "\n实验停在 " + test.angle + "°。拖动曲轴观察变化。";
          bottom();
        };
        option(
          "验证 · " + test.a + " / " + test.b + " 缸 · " + test.angle + "°",
          run,
        );
      }
    }
    if (r.next) option(r.next, () => panel.hidden ? strip.send(r.next) : ask(r.next));
  }
  $("fresh").onclick = () => {
    cancel();
    clearPair();
    basis.textContent = "";
    lastQuestion = "";
    topic = null;
    history.length = 0;
    choices.replaceChildren();
    clearAnalysis(answer);
    log.replaceChildren(answer);
    atlas.reset();
    answer.textContent = "可以点选零件，也可以直接问原理。";
    input.value = "";
    input.focus();
  };
  let suggested = null;
  panel.onsubmit = async (ev) => {
    ev.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    const inline=strip.inline;
    const intent = memoryIntent(text);
    if (!intent && !invalidCylinder(text) && experimentQuery.test(text)) {
      cancel();
      clearPair();
      input.value = "";
      if (inline) {
        strip.begin(text);
        const trace = analysis(document.querySelector("#homeTutor .htAnswer"));
        const test = createExperiment();
        test.command({action:"select", n:parseTarget(text,window.ATOMLab?.read?.()?.target ?? 7)});
        const angle = (test.read(0).start + 90) % 720;
        const normal = test.read(angle);
        test.command({action:"misfire"});
        const failed = test.read(angle);
        trace.add("设定对照", normal.target+" 缸 · 曲轴 "+angle+"° · 同一转角");
        trace.add("计算间隔", "正常 "+normal.gap+"° → 失火 "+failed.gap+"°");
        trace.finish("比对位置", normal.pin === failed.pin ? "两次模拟的活塞销高度相同" : "活塞销高度不同");
        strip.reply("失火时，这一缸没有正常燃烧。把正常和失火画面停在相同的曲轴转角，对比活塞位置，就能验证你的判断。",
          [["进入失火对照实验",()=>teachLab(text)]],"本地实验");
      } else teachLab(text);
      return;
    }
    const wasGuiding = !!job;
    cancel();
    inlineReply=inline;
    if(inline) strip.begin(text);
    const id = ticket,
      n = current(),
      snap = snapshot(),
      labRaw = window.ATOMLab?.read?.() ?? null,
      lab = labRaw
        ? {
            active: !!labRaw.active,
            target: labRaw.target,
            angle: labRaw.angle,
            phase: labRaw.phase,
            stroke: labRaw.stroke,
            pin: labRaw.pin,
            intake: labRaw.intake,
            exhaust: labRaw.exhaust,
            failed: !!labRaw.failed,
            count: labRaw.count,
            gap: labRaw.gap,
            start: labRaw.start,
          }
        : null,
      ctx = {
        ...snap,
        n,
        topic: $("inspection").hidden ? topic : $("inspection").dataset.part,
        history: history.slice(-6),
        lab,
        stageName:
          steps[
            Math.min(steps.length - 1, Math.max(0, Math.floor(snap.step ?? 0)))
          ][0],
      };
    if (lastQuestion) {
      entry("reply", answer.textContent);
      history.push({
        question: lastQuestion,
        answer: answer.textContent.slice(0, 600),
      });
    }
    ctx.history = history.slice(-6);
    lastQuestion = text;
    entry("question", text);
    atlas.archive();
    atlas.respond(snap.mode === "expand"
      ? [["提问时的步骤", ctx.stageName], ["拆解进度", Math.round(snap.step / (steps.length - 1) * 100) + "%"]]
      : [["提问时的曲轴转角", Math.floor(snap.angle) + "°"], [n + " 缸冲程", stages[state(snap.angle,n).stage]]]);
    input.value = "";
    choices.replaceChildren();
    basis.textContent = "";
    waiting = true;
    answer.textContent = "";
    $("sourceMeta").textContent = "";
    clearAnalysis(answer);
    const trace = activeTrace = analysis(inline ? document.querySelector("#homeTutor .htAnswer") : answer, !inline);
    bottom();
    if (intent) {
      lastQuestion = "";
      const reply = await memoryReply(intent);
      if (id !== ticket) return;
      waiting = false;
      $("source").textContent = "本机档案";
      $("sourceMeta").textContent = "";
      trace.finish("查阅档案", intent.op === "save" ? "学习偏好保存请求" : "学习记录查询请求");
      answer.textContent = reply;
      if(inline) strip.reply(reply,[],"本机档案");
      bottom();
      return;
    }
    const q = state(snap.angle,n);
    if (snap.mode === "expand") {
      trace.add("读取进度", ctx.stageName+" · "+Math.round(snap.step/(steps.length-1)*100)+"%");
    } else {
      trace.add("读取模型", "曲轴 "+Math.floor(snap.angle)+"° · "+n+" 缸相位 "+Math.floor(q.phase)+"°");
      trace.add("计算冲程", stages[q.stage]+" · 进气门"+(q.intake?"开":"关")+" · 排气门"+(q.exhaust?"开":"关"));
    }
    if (ctx.topic && catalog[ctx.topic] && !$("inspection").hidden) trace.add("当前点选",catalog[ctx.topic][0]);
    const recommendation = suggested;
    // A phase question is a calculation, not a command to move the camera.
    const phaseQuery = !recommendation && !invalidCylinder(text) && cylinderQuery(text);
    let r;
    if (!phaseQuery && !recommendation && connected && !invalidCylinder(text))
      try {
        $("source").textContent = "正在连接在线导师…";
        request = new AbortController();
        const res = await requestAI("/api/plan", {
          method: "POST",
          headers: tutorHeaders(),
          body: JSON.stringify({ text, n, ctx, needMeta: true }),
          signal: AbortSignal.any([request.signal,AbortSignal.timeout(20000)]),
        },trace);
        if (id !== ticket) return;
        const metaEl = $("sourceMeta");
        if (res.ok) {
          r = validReply(await res.json());
          if (id !== ticket) return;
          if (metaEl) {
            const ms = res.headers.get("X-ATOM-Ms");
            const tokens = res.headers.get("X-ATOM-Tokens");
            const model = res.headers.get("X-ATOM-Model");
            metaEl.textContent = [model, tokens ? tokens + " tok" : "", ms ? (Number(ms) / 1000).toFixed(1) + "s" : ""]
              .filter(Boolean)
              .join(" · ");
          }
        } else if (metaEl) metaEl.textContent = "";
      } catch {
        if (id !== ticket) return;
        const metaEl = $("sourceMeta");
        if (metaEl) metaEl.textContent = "";
      }
    if (id !== ticket) return;
    waiting = false;
    request = null;
    const verified = !!r;
    $("source").textContent = r
      ? "DeepSeek"
      : connected && !invalidCylinder(text)
        ? "本地回退"
        : "本地课程";
    if (phaseQuery) {
      r = { answer: describeCylinder(phaseQuery,trace.add) };
      $("source").textContent = "本地课程";
      $("sourceMeta").textContent = "";
    } else if (recommendation) {
      const [, answer, demo] = recommendation;
      r = { answer, lesson: demo?.list };
      $("source").textContent = "本地课程";
    }
    basis.textContent = phaseQuery ? "理论计算 · 本地冲程相位" : "原理推演 · 讲解供参考";
    r ??= coach(text, ctx);
    if (r.topic) trace.add("定位主题",catalog[r.topic][0]+(r.topic === "crank" && /配重|平衡重/.test(text) ? " · 配重与旋转平衡" : ""));
    if (r.contrast) trace.add("对照冲程",r.contrast.join(" / "));
    if (r.lesson?.length) trace.add("选择演示",r.lesson.join(" → "));
    if (verified) trace.finish("格式校验", r.tool?"讲解与操作指令通过校验":"讲解通过格式检查", true);
    else if (r.tool) {
      const names = {compare:"对比两缸",inspect:"查看零件",home:"恢复整机",cut:"切换剖视",pause:"暂停",play:"开始运行"};
      trace.finish("匹配操作",names[r.tool.action]);
    }
    else if (invalidCylinder(text)) trace.finish("检查缸号","超出 1 至 12 缸范围");
    else if (recommendation) trace.finish("查阅课程", "选中零件的推荐问答");
    else if (!r.contrast && !r.lesson && !r.topic && !phaseQuery)
      trace.finish("本地匹配",/无法确认|暂时无法/.test(r.answer)?"未匹配到明确主题":"V12 机械原理与零件资料");
    else trace.finish();
    if (r.answer && !r.tool) remember({op:"question",model:"V12",text});
    answer.textContent = r.answer;
    if (r.tool) {
      if (wasGuiding && r.tool.action === "pause")
        answer.textContent = "已暂停拆解。";
      else {
        apply(r.tool);
        if (r.answer) answer.textContent = r.answer + "\n" + answer.textContent;
      }
    }
    teach(r, n, recommendation?.[2]?.view);
    if(inline) {
      if(pair || job){
        trace.mount(answer);
        strip.reset();
        if(panel.hidden)$("ask").click();
      }else{
        const links=Array.from(choices.children).slice(0,2).map(button=>
          [button.textContent.replace(/^▶\s*/,""),()=>button.click()]);
        strip.reply(answer.textContent,links,$("source").textContent==="DeepSeek"?"在线 AI":connected?$("source").textContent:"离线讲解");
      }
    }
    bottom();
  };
  function apply(p) {
    const result = begin(p);
    answer.textContent = result.message;
    if (!result.ok) return;
    input.value = "";
    if (["pause", "play"].includes(p.action)) return;
    pair = null;
    live.replaceChildren();
    if (p.action === "inspect") job = { ...result, step: parts[p.part] };
    if (p.action === "compare") {
      pair = [p.a, p.b];
      const lag = ((order.indexOf(p.b) - order.indexOf(p.a) + 12) % 12) * 60;
      answer.textContent =
        (Math.abs(p.a - p.b) === 6
          ? "两缸共用曲柄销，缸轴夹角为 60°。"
          : "四冲程循环 720°，每隔 60° 点火。") +
        "按点火顺序，" +
        p.b +
        " 缸比 " +
        p.a +
        " 缸晚 " +
        lag +
        "°。活塞随曲轴运动，气门按各缸相位开闭。";
      for (const [i, n] of pair.entries()) {
        pins.children[i].textContent = String(n).padStart(2, "0");
        const row = document.createElement("div");
        row.innerHTML =
          '<b></b><span></span><meter min="0" max="1" aria-label="活塞相对高度"></meter><span></span>';
        live.append(row);
      }
    }
  }
  let seenPhase = "";
  return (t, a, position, mode, dt) => {
    const picked = $("inspection").hidden ? "" : $("name").textContent;
    updateTopic();
    const linked = picked && mode!=="expand" ? $("inspection").dataset.part : null;
    if(picked!==seen || linked!==strip.part) {
      if(linked && document.body.classList.contains("monitoring")) $("monitor").click();
      strip.select(linked);
      if (!picked && seen)topic=null;
    }
    const localPhase = picked ? state(a, current()).phase : 0;
    const phaseKey = picked
      ? [
          current(),
          mode,
          Math.ceil(position),
          Math.floor(localPhase / 90),
          localPhase % 90 === 0,
        ].join()
      : "";
    if (picked !== seen || phaseKey !== seenPhase) {
      const changed = picked !== seen;
      seenPhase = phaseKey;
      seen = picked;
      const box = $("partQuestions");
      box.replaceChildren();
      box.hidden = !picked;
      if (picked) {
        topic = $("inspection").dataset.part;
        if (changed) choices.replaceChildren();
        if (pair) clearPair();
        const key = topic;
        const context = () => ({ ...snapshot(), n: current() });
        for (const [i, [text, , demo]] of prompts(key, context()).entries()) {
          const b = document.createElement("button");
          b.type = "button";
          b.textContent = text;
          if (demo) {
            atlas.motion(b,demo.list.length);
            b.setAttribute("aria-label", "演示 · " + text);
          }
          b.onclick = () => {
            if ($("inspection").hidden || $("inspection").dataset.part !== key)
              return;
            suggested = prompts(key, context())[i];
            try {
              ask(suggested[0]);
            } finally {
              suggested = null;
            }
          };
          box.append(b);
        }
      }
    }
    if (job && position === job.step && mode === "expand") {
      if (!job.until) {
        if (!focus(job.part, false)) {
          cancel();
          return;
        }
        job.until = t + 1500;
      } else if (t >= job.until) {
        if (!focus(job.part, true)) {
          cancel();
          return;
        }
        answer.textContent =
          $("name").textContent +
          " · " +
          (job.part.userData.part === "rod"
            ? "连杆小头通过活塞销连接活塞，大头套在曲柄销上。做功时，活塞推动连杆，让曲轴旋转。压缩时，曲轴通过连杆把活塞推向上止点。"
            : $("role").textContent);
        job = null;
        bottom();
      }
    }
    const hidden = !pair || panel.hidden || mode !== "cut" || position !== 0;
    if (hidden !== pins.hidden) pins.hidden = live.hidden = hidden;
    if (hidden) return;
    pair.forEach((n, i) => {
      project(n, pins.children[i]);
      const q = state(a, n),
        [title, motion, bar, valves] = live.children[i].children;
      title.textContent =
        n + " 缸 · " + Math.floor(q.phase) + "° · " + stages[q.stage];
      motion.textContent =
        "活塞 " +
        (q.phase % 180 === 0 ? "止点" : q.phase % 360 < 180 ? "↓" : "↑");
      bar.value = (q.pin - L + R) / (2 * R);
      const lift = (x) =>
        x < 1e-10 ? "闭" : Math.max(1, Math.round((x / 0.16) * 100)) + "%";
      valves.textContent =
        "进气门 " + lift(q.intake) + "　排气门 " + lift(q.exhaust);
    });
  };
}
