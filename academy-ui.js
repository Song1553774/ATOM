import { analysis, clearAnalysis } from "./analysis-ui.js";
import { requestAI } from "./ai-fetch.js";
import {
  diagnosis,
  defense,
  watchReading,
  training,
  stages,
} from "./academy.js";
import { remember, memoryIntent } from "./memory-client.js";
import { style } from "./academy-style.js";

const el = (id) => document.getElementById(id);
const btn = (id, title, primary = false) =>
  '<button type="button" id="' +
  id +
  '"' +
  (primary ? ' class="acPrimary"' : "") +
  ">" +
  title +
  "</button>";
function choice(id, title, values) {
  return (
    "<label>" +
    title +
    '<select id="' +
    id +
    '"><option value="">请选择</option>' +
    values
      .map(([v, s]) => '<option value="' + v + '">' + s + "</option>")
      .join("") +
    "</select></label>"
  );
}
const intervals = [60, 120, 180].map((i) => [i, i + "°"]);
const note = '<p id="acResult" role="status"></p><div id="acExtra"></div>';
const modes = {
  fault: ["acFault", "诊断挑战"],
  defense: ["acDefense", "实验答辩"],
  watch: ["acWatch", "传动实验"],
  train: ["acTrain", "拆装训练"],
  compare: ["acCompare", "跨模型"],
};
export function mountAcademy(model, tools) {
  const watch = model === "m01";
  const online = document.documentElement.hasAttribute(
    watch ? "data-watch-online" : "data-deepseek",
  );
  const css = document.createElement("style");
  css.textContent = style;
  document.head.append(css);
  const box = document.createElement("dialog");
  box.id = "academy";
  box.setAttribute("aria-labelledby", "acTitle");
  const tabs = watch
    ? ["watch", "train", "compare"]
    : ["fault", "defense", "compare"];
  box.innerHTML =
    '<div class="acTop"><strong>' +
    model.toUpperCase() +
    "　/　探究课堂</strong>" +
    btn("acClose", "关闭 ×") +
    '</div><div class="acTabs">' +
    tabs.map((k) => btn(...modes[k])).join("") +
    '</div><div id="acBody"></div>';
  document.body.append(box);
  const body = el("acBody");
  const click = (id, fn) => (el(id).onclick = fn);
  const result = (s) => (el("acResult").textContent = s);
  let request,
    dispose,
    topic = "power";
  function cancel() {
    request?.abort();
    request = null;
  }
  function cleanup() {
    cancel();
    dispose?.();
    dispose = null;
  }
  function close() {
    cleanup();
    box.close();
  }
  box.oncancel = cleanup;
  click("acClose", close);
  function coach(data, local, save) {
    cancel();
    const output = el("acExtra");
    output.replaceChildren();
    function evidenceTrace() {
      const trace = analysis(output);
      if (data.kind === "compare") {
        trace.add("对比机构","V12 发动机 / M01 机械腕表");
        trace.add("选取维度",data.topic === "power" ? "能量来源与传动" : "曲轴转角与摆轮振荡");
      } else if (data.kind === "train") {
        trace.add("核对顺序",(data.reverse?"回装":"拆解")+" · 下一步 "+data.step);
        trace.add("记录尝试",data.mistakes+" 次顺序错误");
      } else if (data.kind === "watch") {
        trace.add("读取时长",data.seconds.toFixed(1)+" 模拟秒");
        trace.add("换算周期","摆轮每秒振荡 2.5 次 · 每秒释放 5 次");
      } else {
        trace.add("读取工况",data.n+" 缸 · 最大间隔 "+data.gap+"°");
        if (data.angle != null) trace.add("取样转角",data.angle+"°");
        trace.add("核对评分","本机判定 "+data.score+" 分");
      }
      return trace;
    }
    function show(source, text) {
      output.textContent = source + " · " + text;
      save?.(source, text);
    }
    show("本地讲解", local);
    evidenceTrace().finish();
    if (!online) return;
    const ask = document.createElement("button");
    ask.type = "button";
    ask.id = "acCoach";
    ask.textContent = "请在线 AI 点评";
    if (data.kind === "defense") ask.textContent += "（发送作答理由）";
    output.append(ask);
    ask.onclick = async () => {
      const job = (request = new AbortController());
      const trace = evidenceTrace();
      ask.disabled = true;
      ask.textContent = "导师正在阅读证据…";
      try {
        const res = await requestAI("/api/academy", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
          signal: AbortSignal.any([job.signal, AbortSignal.timeout(20000)]),
        },trace);
        const failure = res.headers.get("X-ATOM-Failure");
        if (job === request && failure) {
          show(
            failure === "timeout"
              ? "本地回退 · 在线超时"
              : "本地回退 · 无法连接导师服务",
            local,
          );
          return;
        }
        const reply = res.ok ? await res.json() : null;
        if (!reply?.answer || typeof reply.answer !== "string") throw Error();
        if (job === request) {
          const source = reply.basis === "model" ? "在线 AI 选题 · 模型验证"
            : reply.basis === "calculation" ? "在线 AI 选题 · 理论计算"
            : "在线 AI · 原理推演";
          trace.finish("结果校验",reply.basis ? "已匹配允许的追问" : "讲解已通过格式检查",true);
          show(source, reply.answer);
        }
      } catch {
        if (job === request) show("本地回退", local);
      } finally {
        trace.finish("保留讲解","使用本机计算结果");
      }
    };
  }
  function page(k, title, basis, content) {
    cleanup();
    for (const t of tabs)
      el(modes[t][0]).setAttribute("aria-pressed", String(t === k));
    body.innerHTML =
      "<small>" +
      basis +
      '</small><h2 id="acTitle">' +
      title +
      "</h2>" +
      content;
    box.scrollTop = 0;
  }
  let previousCylinder;
  function fault() {
    // For targeted practice use a different cylinder without exposing its identity.
    const draw=1+Math.floor(Math.random()*11);
    const task = diagnosis(previousCylinder ? draw+Number(draw>=previousCylinder) : undefined);
    previousCylinder=undefined;
    let hints = 0;
    page(
      "fault",
      "哪一缸没有做功？",
      "待采集　/　随机单缸失火",
      "<p>检查一个 720° 周期。按计划每 60° 有一次做功，末端与起点相连。找出缺失事件和最大间隔。</p>" +
        btn("acScan", "采集做功脉冲", true) +
        '<div id="acPulse"></div><div id="acAnswers" hidden><div class="acFlex">' +
        choice(
          "acN",
          "故障气缸",
          Array.from({ length: 12 }, (_, i) => [i + 1, i + 1 + " 缸"]),
        ) +
        choice("acGap", "最大间隔", intervals) +
        '</div><div class="acFlex">' +
        btn("acHint", "提示 0 / 2") +
        btn("acGrade", "提交诊断", true) +
        "</div></div>" +
        note +
        '<div class="acFlex" id="acNext"></div>',
    );
    click("acScan", () => {
      body.querySelector("small").textContent = "模型验证　/　随机单缸失火";
      el("acScan").hidden = true;
      el("acAnswers").hidden = false;
      el("acPulse").innerHTML = task.view.order
        .map(
          (n, i) =>
            "<div " +
            (task.view.pulses[i] ? "" : 'data-missing="' + n + '"') +
            "><b>" +
            n +
            " 缸</b><i></i>" +
            i * 60 +
            "°</div>",
        )
        .join("");
    });
    click("acHint", () => {
      result(
        [
          "读图时找到没有橙色柱的时序槽。",
          "从缺口前一个亮柱数到下一个亮柱，跨过 0° 时加上一个周期。",
        ][hints++],
      );
      el("acHint").textContent = "提示 " + hints + " / 2";
      el("acHint").disabled = hints === 2;
    });
    click("acGrade", () => {
      const n = +el("acN").value,
        gap = +el("acGap").value;
      if (!n || !gap) return result("请先选出缸号和间隔。");
      const g = task.grade(n, gap);
      const outcome=ok=>!ok?"retry":hints?"help":"solo";
      remember({op:"grade",attempts:[
        {skill:"location",n:g.n,choice:String(n),outcome:outcome(n===g.n)},
        {skill:"rhythm",n:g.n,choice:String(gap),outcome:outcome(gap===g.gap)}
      ]});
      el("acAnswers").hidden = true;
      result(
        "答对 " +
          g.score +
          " / 2　·　提示 " +
          hints +
          " 次\n你选了 " +
          n +
          " 缸、" +
          gap +
          "°。" +
          g.n +
          " 缸在 " +
          g.missing +
          "° 缺少做功，前后事件从 " +
          g.neighbors[0] +
          "° 到 " +
          g.neighbors[1] +
          "°，间隔 " +
          g.gap +
          "°。",
      );
      coach(
        { kind: "diagnosis", n: g.n, gap: g.gap, score: g.score },
        g.score === 2
          ? "定位正确。换一缸后，缺口位置和最大间隔会怎样变？"
          : "先在时序里找空槽，按槽上方的缸号定位，再算相邻有效事件之差。",
      );
      el("acNext").innerHTML =
        btn("acVerify", "进入失火实验复核", true) + btn("acAgain", "换一题");
      click("acVerify", () => {
        close();
        tools.verify(g.n);
      });
      click("acAgain", fault);
    });
  }
  function viva() {
    const d = defense(tools.records.current(), tools.read().target);
    if (!d) {
      page(
        "defense",
        "先取得一对样本",
        "实验答辩　/　尚无有效对照",
        "<p>在同一缸、同一曲轴角度依次记录正常和失火。采样后暂停在失火工况，原始读数将进入实验报告。</p>" +
          btn("acSample", "记录同角度对照", true) +
          note,
      );
      click("acSample", () => {
        tools.collect();
        viva();
      });
      return;
    }
    const question =
      d.n + " 缸在 " + d.angle + "° 的销高有何变化？失火后最大做功间隔是多少？";
    page(
      "defense",
      "能从数据推出什么？",
      "模型验证　/　同缸同角度",
      "<p>" +
        question +
        '</p><div class="acData">正常销高　' +
        d.normal.toFixed(4) +
        "<br>失火销高　" +
        d.failed.toFixed(4) +
        "<br>失火工况　" +
        d.count +
        ' 次做功 / 720°</div><div class="acFlex">' +
        choice("acPin", "销高", [
          ["same", "相同"],
          ["higher", "升高"],
          ["lower", "降低"],
        ]) +
        choice("acInterval", "最大间隔", intervals) +
        '</div><textarea id="acReason" placeholder="试着解释原因。请勿填写个人信息。" aria-label="答辩理由" maxlength="180"></textarea>' +
        btn("acSubmit", "提交答辩", true) +
        note +
        '<div id="acNext"></div>',
    );
    click("acSubmit", () => {
      const pin = el("acPin"),
        gap = +el("acInterval").value,
        reason = el("acReason").value.trim();
      if (!pin.value || !gap) return result("请完成两项选择。");
      if (defense(tools.records.current(), tools.read().target)?.key !== d.key)
        return viva();
      const score = Number(pin.value === "same") + Number(gap === d.gap);
      remember({op:"grade",attempts:[
        {skill:"height",n:d.n,choice:pin.value,outcome:pin.value==="same"?"solo":"retry"},
        {skill:"rhythm",n:d.n,choice:String(gap),outcome:gap===d.gap?"solo":"retry"}
      ]});
      const answer =
        pin.selectedOptions[0].text +
        " / " +
        gap +
        "°　" +
        (reason || "未填写理由");
      const feedback =
        "答对 " +
        score +
        " / 2。销高相同，最大间隔 " +
        d.gap +
        "°。本模型由曲轴带动活塞，单个角度只证明该位置相同。";
      result(feedback);
      for (const id of ["acPin", "acInterval", "acReason", "acSubmit"])
        el(id).disabled = true;
      coach(
        { kind: "defense", n: d.n, angle: d.angle, gap: d.gap, reason, score },
        "再取第二个相位验证是否仍在运动。单靠事件数能推算实车功率吗？",
        (source, text) => {
          if (
            defense(tools.records.current(), tools.read().target)?.key === d.key
          ) {
            tools.records.meta({
              defense: {
                key: d.key,
                question,
                answer,
                feedback: feedback + " " + text,
                source,
              },
            });
            tools.archive.complete();
          }
        },
      );
      el("acNext").innerHTML = btn("acPrint", "查看含答辩的报告", true);
      click("acPrint", () => {
        close();
        tools.report();
      });
    });
  }
  function bench() {
    page(
      "watch",
      "摆轮往返一次，释放几次？",
      "理论计算　/　与机芯同步",
      '<p>摆轮每秒振荡 2.5 次。先预测，再单步观察一个完整往返。每步 0.2 秒。</p><div class="acFlex">' +
        btn("acOne", "一次") +
        btn("acTwo", "两次") +
        btn("acFive", "五次") +
        "</div>" +
        note +
        '<div class="acData" id="acReadout"></div><div class="acFlex">' +
        btn("acStep", "单次释放", true) +
        btn("acPlay", "0.1× 慢放") +
        btn("acReset", "归零") +
        '</div><div class="acFlex">' +
        btn("acBalance", "摆轮微距") +
        btn("acGear", "轮系微距") +
        btn("acMinute", "观察 60 秒") +
        "</div><p>转速比取绝对值。二轮到三轮为 72 ÷ 12，三轮到四轮为 80 ÷ 8，合计 60 倍。半齿步进为教学示意。</p>" +
        '<div class="acFlex">' + btn("acExplain", "解释当前读数") +
        btn("acWatchReport", "实验报告", true) + "</div>",
    );
    const clock = tools.clock();
    let t = 0,
      frame = 0,
      last;
    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      el("acPlay").textContent = "0.1× 慢放";
    }
    dispose = () => {
      stop();
      tools.archive.end();
      clock.end();
    };
    function render(value) {
      t = Math.min(60, value);
      const r = watchReading(t);
      clock.set(t);
      if(t>0) tools.track(t,prediction);
      el("acReadout").innerHTML =
        t.toFixed(2) +
        " s　/　已释放 " +
        r.beats +
        " 次<br>二轮 " +
        r.degrees[1] +
        "°　 三轮 " +
        r.degrees[2] +
        "°<br>四轮与小秒针 " +
        r.degrees[3] +
        "°<br>擒纵轮 " +
        r.degrees[4] +
        "°";
      el("acStep").disabled = t >= 60;
    }
    function tick(now) {
      render(t + Math.max(0, now - last) / 10000);
      last = now;
      if (t >= 60) stop();
      else frame = requestAnimationFrame(tick);
    }
    const resetEvidence = () => {
      cancel();
      clearAnalysis(el("acExtra"));
      el("acExtra").replaceChildren();
    };
    click("acPlay", () => {
      if (frame) return stop();
      resetEvidence();
      if (t >= 60) render(0);
      last = performance.now();
      el("acPlay").textContent = "暂停";
      frame = requestAnimationFrame(tick);
    });
    for (const [id, value] of [
      ["acReset", 0],
      ["acMinute", 60],
      ["acStep", null],
    ])
      click(id, () => {
        stop();
        resetEvidence();
        if (value===0) tools.archive.end();
        render(value ?? Math.round((t + 0.2) * 1e9) / 1e9);
      });
    click("acBalance", () => tools.view("balance"));
    click("acGear", () => tools.view("gear"));
    let answered=false, prediction;
    for (const id of ["acOne", "acTwo", "acFive"])
      click(id, () => {
        if (!answered) {
          answered=true;
          prediction = {acOne:1, acTwo:2, acFive:5}[id];
          tools.track(t,prediction);
          remember({op:"grade",attempts:[{skill:"beat",choice:({acOne:"1",acTwo:"2",acFive:"5"})[id],outcome:id!=="acTwo"?"retry":t>0?"help":"solo"}]});
        }
        result(
          (id === "acTwo" ? "正确。" : "再看一次。") +
            "一次往返包含两个半振，每个半振释放一次。",
        );
      });
    click("acExplain", () => {
      stop();
      coach(
        { kind: "watch", seconds: t },
        "每秒五次释放，每次推进小秒针 1.2°。一分钟累计 300 次，恰好一圈。",
      );
    });
    click("acWatchReport", () => {
      stop();
      tools.report(t, prediction);
    });
    render(0);
  }
  function train() {
    page(
      "train",
      "按顺序拆开，再装回",
      "模型验证　/　机芯工序",
      '<p>从针盘移开后开始。依次选择要操作的部件，拆至轮系分离后逆序回装。这里只考核教学模型工序。</p><div class="acData" id="acProgress"></div><div class="acFlex">' +
        stages.map(([id, name]) => btn("ac-" + id, name)).join("") +
        "</div>" +
        note +
        btn("acRetry", "重新训练"),
    );
    let reverse = false,
      mistakes = 0,
      done = false,
      arrival = null,
      raf = 0;
    const move = tools.practice();
    dispose = () => {
      cancelAnimationFrame(raf);
      move.end();
    };
    function sync() {
      const { t, busy } = move.state();
      if (!busy && arrival) {
        const finish = arrival;
        arrival = null;
        finish(t);
      }
      el("acProgress").textContent =
        (done ? "训练完成" : reverse ? "回装" : "拆解") +
        "　" +
        Math.round(t * 100) +
        "%　·　错序 " +
        mistakes +
        " 次";
      for (const [key] of stages) el("ac-" + key).disabled = done || busy;
      if (busy) raf = requestAnimationFrame(sync);
    }
    sync();
    for (const [id, name] of stages)
      click("ac-" + id, () => {
        const s = move.state();
        if (s.busy || done) return;
        const r = training(s.t, id, reverse);
        cancel();
        clearAnalysis(el("acExtra"));
      el("acExtra").replaceChildren();
        if (!r.ok) {
          mistakes++;
          if(mistakes===1)remember({op:"grade",attempts:[{skill:"sequence",choice:id,outcome:"retry"}]});
          result("先操作" + r.name + "。已保留当前状态。");
          coach(
            {
              kind: "train",
              step: r.name,
              reverse,
              mistakes: Math.min(mistakes, 999),
            },
            reverse
              ? "先让轮系归位，再装夹板并锁紧螺钉。"
              : "先旋出螺钉，夹板抬离后才能移开轮系。",
          );
        } else {
          result((reverse ? "正在装回" : "正在拆开") + name + "…");
          arrival = (actual) => {
            if (actual !== r.next) return result("操作中断，请按当前进度继续。");
            done = reverse && actual === 0.64;
            if(done && !mistakes)remember({op:"grade",attempts:[{skill:"sequence",outcome:"solo"}]});
            if (actual === 1) reverse = true;
            result(
              done
                ? "六步完成。错序 " + mistakes + " 次。" +
                  (mistakes ? "请复习部件之间的固定关系。" : "已独立掌握顺序。")
                : actual === 1
                  ? "轮系分离后，按相反顺序装回。"
                  : "顺序正确 · " + name,
            );
          };
          move.to(r.next);
        }
        sync();
      });
    click("acRetry", train);
  }
  function compare() {
    const power = topic === "power";
    page(
      "compare",
      power ? "能量从哪里来？" : "两种节奏怎样形成？",
      "原理推演　/　V12 × M01",
      '<div class="acFlex">' +
        btn("acPower", "动力传递", power) +
        btn("acRhythm", "周期与节奏", !power) +
        "</div><h3>V12　发动机</h3><p>" +
        (power
          ? "燃烧推动活塞，连杆把力传给曲轴。失火时曲轴仍能带动活塞。"
          : "720° 内有 12 个计划做功起点。单缸失火时，相邻有效做功的最大间隔变为 120°。") +
        "</p><h3>M01　机械表</h3><p>" +
        (power
          ? "发条储能，轮系传递运动，擒纵机构控制释放。摆轮调节节奏，不提供持续动力。"
          : "摆轮每秒振荡 2.5 次，每次往返释放两次。小秒针一分钟走一圈。") +
        "</p>" +
        note +
        '<div class="acFlex">' +
        btn("acHere", "观察当前模型") +
        (window.atomTransfer
          ? btn("acSwitch", "切到 " + (watch ? "V12" : "M01") + " 观察", true)
          : "") +
        "</div>",
    );
    click("acPower", () => {
      topic = "power";
      compare();
    });
    click("acRhythm", () => {
      topic = "rhythm";
      compare();
    });
    click("acHere", () => {
      close();
      tools.observe(topic);
    });
    if (el("acSwitch")) click("acSwitch", () => window.atomTransfer(topic));
    coach(
      { kind: "compare", topic },
      power
        ? "试着指出两套机构各自的储能或供能部件，再找出传动部件。"
        : "曲轴角度与每秒振荡次数的单位不同。需要知道什么才能换算？",
    );
  }
  const pages = { fault, defense: viva, compare, watch: bench, train };
  for (const key of tabs) click(modes[key][0], pages[key]);
  function open(key) {
    tools.prepare();
    pages[key]();
    if (!box.open) box.showModal();
  }
  const study = document.querySelector(".atStudy");
  (study || el(watch ? "commandHint" : "context")).insertAdjacentHTML(
    study ? "beforeend" : "beforebegin",
    '<div class="acEntry">' +
      btn(
        "academyOpen",
        watch
          ? "传动实验 · 拆装训练 · 跨模型 →"
          : "诊断挑战 · 实验答辩 · 跨模型 →",
      ) +
      "</div>",
  );
  el("academyOpen").title=el("academyOpen").textContent;
  el("academyOpen").textContent="探究课堂 ↗";
  click("academyOpen", () => open(tabs[0]));
  if (!watch) {
    el("startLesson").insertAdjacentHTML("afterend", btn("academyLab", "答辩"));
    click("academyLab", () => open("defense"));
  }
  window.atomPractice = (route,n) => {
    if(!tabs.includes(route)||route==="compare")return;
    if(route==="fault")previousCylinder=n;
    open(route);
  };
  window.atomStudy = (value) => {
    if (!["power", "rhythm"].includes(value)) return;
    topic = value;
    tools.observe(topic);
    open("compare");
  };
  const form = el(watch ? "question" : "assistant"),
    input = el(watch ? "query" : "question");
  form.addEventListener(
    "submit",
    (ev) => {
      const s = input.value.trim();
      if (memoryIntent(s) || /不要|取消|(?<!区|分|特|识|差|类)别(?!的)/.test(s)) return;
      const k =
        /跨模型|发动机.{0,10}(机械表|腕表)|(机械表|腕表).{0,10}发动机|V12.{0,10}M01|M01.{0,10}V12/i.test(
          s,
        )
          ? "compare"
          : watch
            ? /拆装训练|拆装考核/.test(s)
              ? "train"
              : /传动实验|擒纵实验|单次释放|慢放摆轮/.test(s)
                ? "watch"
                : null
            : /诊断挑战|诊断训练|故障挑战/.test(s)
              ? "fault"
              : /实验答辩|报告答辩/.test(s)
                ? "defense"
                : null;
      if (!k) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      input.value = "";
      if (k === "compare")
        topic = /周期|节奏|频率/.test(s) ? "rhythm" : "power";
      open(k);
    },
    true,
  );
}
