import {
  sensors,
  presets,
  assertQuestion,
  pointName,
  readingName,
  validateExperiment,
} from "./inquiry-spec.js";
import { transferFor } from "./inquiry-transfer.js";
import { scanAsync, compareAt } from "./inquiry-search.js";
import { planPolicy } from "./inquiry-policy.js";
import { observe } from "./inquiry-public.js";
import { conditionSummary } from "./condition-audit.js";
import { pointComparison } from "./experiment-decision.js";
import {
  validateProposal,
  planInquiry,
  refine,
  narrow,
} from "./inquiry-agent.js";
import { makeRound, derivePractice, verdict } from "./inquiry-review.js";
import { editor, readForm, alter, bindLimits } from "./inquiry-editor.js";
import {
  showValue,
  compareReport,
  policyReport,
  witnessView,
  synopsis,
  nameOf,
} from "./inquiry-report.js";
import { replayTrace } from "./inquiry-replay.js";
import archive from "./inquiry-history.json";
import { suggestChange } from "./follow-experiment.js";
import paired from "./paired-examples.json";
const histories = [...archive, ...paired];
const explanationOf = {
  range: "初始范围",
  angle: "转角",
  same: "前提",
  test: "读数",
  order: "操作或次序",
  budget: "测量次数",
  goal: "目标",
  op: "比较方式",
  model: "机型",
  sensor: "传感器",
  points: "测点",
  width: "窗口",
  reset: "重演权限",
  candidates: "候选",
  cylinder: "气缸",
};
const issuesText = (list = []) =>
  list.map((k) => explanationOf[k] || k).join("、");

const $ = (id) => document.getElementById("ir" + id);
const names = {
  manual: "自主设计",
  practice: "换题复练",
  transfer: "跨机迁移",
  archive: "历史 AI 草案 · 本机重算",
  cloud: "在线 AI 草案",
  repair: "在线 AI 修正",
  fallback: "在线未采用 · 本机回退",
  edited: "手动修改过的草案",
  local: "本机解析",
};
const titles = {
  phase: "V12 · 同高同向",
  slots: "V12 · 失火定位",
  sequence: "M01 · 交换顺序",
  clock: "M01 · 辨认圈数",
};
const ask = async (body, signal) => {
  const stop = AbortSignal.any([signal, AbortSignal.timeout(8900)]);
  const r = await fetch("/api/academy", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: stop,
  });
  if (!r.ok) throw Error("服务暂不可用");
  const reply = await r.json();
  stop.throwIfAborted();
  return reply;
};
export function startResearch(ui, initial) {
  ui.clear();
  const signal = ui.step();
  const { escape, btn } = ui;
  let original = "",
    attempts = [];
  let q = initial?.plan ?? presets.phase(),
    source = initial?.source ?? "manual",
    parent = initial?.parent ?? null,
    controller,
    version = 0,
    prior = "",
    bridge = "",
    explanation = "";
  const examples = {
    phase: archive[0].body.text,
    slots: "V12 恰有一缸失火，只能看单槽，最多4次保证定位吗？",
    sequence:
      "M01 初始储备 0 至 600 秒，先上链1圈再经过30秒，和先经过30秒再上链1圈，最终余量总是相同吗？",
    clock: "从零开始上链一至四圈，最多看两次走停，允许复位，怎样判断上链圈数？",
  };
  const typed =
    initial?.text ??
    (initial?.plan ? nameOf(q) + " · " + synopsis(q) : examples.phase);
  const intro = () =>
    '<h2>让假设接受检验</h2><p>改写左侧条件，再运行一次。你可以交换操作顺序，或限定可见的传感器。</p><div class="irHow"><b>01　固定条件</b>让两个副本从同一状态出发。<b>02　寻找差异</b>扫描多个初态，或为剩余候选选择测点。<b>03　用证据修正</b>试着加一条限制，再看结论是否改变。</div><div class="irActions"><button id="irGoForm" class="alGo">核对条件与预测 ↓</button></div><div class="axLedger irPair"><b>真实首案复演　/　离线</b><div>先看本机为何需要澄清，再核对模型如何区分前提和读数。</div><div class="irActions"><button id="irPairM" type="button">M01 · 同走停，不同走时</button><button id="irPairV" type="button">V12 · 同升程，不同销高</button></div></div>';
  ui.screen(
    '<section class="irPage"><div class="irBar"><div class="alTag">ATOM　 /　 AI 自主研究</div>' +
      btn("New", "返回实验室") +
      '</div><div class="irTabs">' +
      Object.keys(titles)
        .map(
          (k) =>
            '<button id="irPreset' +
            k +
            '" data-template="' +
            k +
            '">' +
            titles[k] +
            "</button>",
        )
        .join("") +
      '</div><div class="irLayout"><div class="irSetup"><label for="irText">提出一个机械问题</label><textarea maxlength="240" rows="2" id="irText">' +
      escape(typed) +
      '</textarea><div class="irActions"><button id="irDraft">' +
      (ui.online ? "AI 设计实验" : "本机解析问题") +
      '</button><select id="irReplay" aria-label="真实研究档案"><option value="">真实 AI 档案</option>' +
      [...Object.values(titles), ...paired.map((x) => x.title)]
        .map((t, i) => '<option value="' + i + '">' + t + "</option>")
        .join("") +
      "</select></div><small>" +
      (ui.online
        ? "点击 AI 设计会发送本句，运行策略时可发送方案和公开读数。请勿输入隐私。"
        : "离线可编辑全部条件。自由文字仅本机匹配。档案为历史回包。") +
      '</small><div role="status" id="irMsg"></div><div id="irForm"></div></div><div class="irOutput" id="irOut">' +
      intro() +
      "</div></div></section>",
  );
  function cancel() {
    version++;
    controller?.abort();
    $("Draft").disabled = false;
  }
  function fresh() {
    cancel();
    controller = new AbortController();
    return AbortSignal.any([signal, controller.signal]);
  }
  const msg = (t) => ($("Msg").textContent = t);
  function baseInfo() {
    return (
      '<div class="irBar"><b>' +
      nameOf(q) +
      " · " +
      (q.goal === "compare" ? "对照检验" : "动态规划") +
      "</b><small>" +
      names[source] +
      "</small></div>" +
      (explanation ? '<p class="alNote">' + escape(explanation) + "</p>" : "")
    );
  }
  function receipt() {
    const log = attempts.map(
      (x) =>
        (x.phase === "repair" ? "重拟" : "首案") +
        " · " +
        {
          accepted: "通过",
          unavailable: "未收到有效方案",
          clarify: "需要补充条件",
          rejected: "拒绝，约束不符 " + issuesText(x.issues),
        }[x.status],
    );
    return (
      '<div class="axLedger" id="irProof"><b>' +
      (source === "edited"
        ? "按修改条件运行"
        : original
          ? "原题与轨迹核对"
          : "实验条件") +
      "</b>" +
      [...log, ...conditionSummary(q)]
        .map((x) => "<div>" + escape(x) + "</div>")
        .join("") +
      "</div>"
    );
  }
  function decision(result) {
    if (q.goal !== "identify") return "";
    const options = pointComparison(q, result);
    if (!options.length)
      return '<p id="irDecision">可用测点无法区分候选。请更换可观察量。</p>';
    return (
      '<details open class="axLedger" id="irDecision"><summary>测点选择依据 · 模拟预测，不占测量次数</summary>' +
      options
        .map(
          (r, i) =>
            "<div><b>" +
            (i ? "对照　" : "首选　") +
            r.label +
            "</b>　" +
            r.groups +
            " 组　" +
            r.rows.join("　") +
            "</div>",
        )
        .join("") +
      "<small>数字代表候选" +
      (q.model === "V" ? "缸号" : "上链圈数") +
      "。同组仍需下一步区分，最终按最坏路径核对预算。</small></details>"
    );
  }
  function form() {
    $("Form").hidden = false;
    const can = ["manual", "practice", "transfer"].includes(source);
    $("Form").innerHTML =
      baseInfo() +
      receipt() +
      "<h3>" +
      synopsis(q) +
      "</h3>" +
      editor(q) +
      (can
        ? '<label>提交前先预测 <select id="irGuess"><option value="">只研究，不计成绩</option>' +
          (q.goal === "compare"
            ? ["counterexample", "holds", "empty"]
            : ["possible", "over", "ambiguous"]
          )
            .map((k) => '<option value="' + k + '">' + verdict[k] + "</option>")
            .join("") +
          "</select></label>"
        : "") +
      '<button id="irRun" class="alGo">确认条件，' +
      (q.goal === "compare" ? "搜索反例" : "规划测量") +
      " →</button>";
    bindLimits();
    for (const t of document.querySelectorAll("[data-template]")) {
      const p = presets[t.dataset.template]();
      t.setAttribute(
        "aria-pressed",
        String(p.model === q.model && p.goal === q.goal),
      );
    }
  }
  function load(plan, src, why = "", pid = null) {
    cancel();
    original = ["archive", "cloud", "local", "repair", "fallback"].includes(src)
      ? $("Text").value.trim()
      : "";
    if (!["cloud", "local", "repair", "fallback"].includes(src)) attempts = [];
    q = assertQuestion(plan);
    bridge = "";
    source = src;
    parent = pid;
    explanation = why;
    msg("");
    form();
    $("Out").innerHTML = intro();
  }
  async function draft() {
    const s = fresh(),
      text = $("Text").value.trim();
    $("Form").hidden = true;
    $("Out").innerHTML = "";
    msg("正在核对问题、约束和观测权限…");
    $("Draft").disabled = true;
    $("Run").disabled = true;
    const r = await planInquiry(text, ui.online ? ask : null, s);
    if (s.aborted) return;
    $("Draft").disabled = false;
    if (!r.plan) {
      msg(r.reason + " 旧条件已撤下，请修正题面或重选任务。");
      $("Out").textContent = "未执行实验。请补全动作与单位后重新解析。";
      return;
    }
    const why =
      (r.quote ? "原句「" + r.quote + "」　" : "") +
      (r.source === "repair"
        ? "第一次方案违反 " + issuesText(r.events[0].issues) + " 。已重新规划。"
        : "") +
      "请确认初态、测量权限、假设与原意一致。";
    attempts = r.events;
    load(r.plan, r.source, why);
  }
  async function run() {
    const next = readForm(q),
      changed = !validateExperiment(q, next).ok;
    if ($("Form").hidden) return;
    if (
      !changed &&
      original &&
      ($("Text").value.trim() !== original ||
        !validateProposal(original, next).ok)
    ) {
      $("Run").disabled = true;
      $("Form").hidden = true;
      $("Out").innerHTML = "";
      msg("原题与实验条件不一致。请重新解析。");
      return;
    }
    if (changed) {
      original = "";
      attempts = [];
      explanation = "已手动调整，结论仅针对下方新条件。";
    }
    if (changed && !["manual", "practice", "transfer"].includes(source))
      source = "edited";
    if (changed && parent) {
      parent = null;
      source = "manual";
    }
    q = next;
    const prediction = $("Guess")?.value || null;
    if (parent && source === "transfer" && !changed && prediction === null) {
      msg("本轮只观摩，不计入迁移预测。");
    }
    if (!ui.room()) throw Error("已达 100 轮，请先导出。");
    const s = fresh(),
      v = version,
      comp = q.goal === "compare";
    msg("正在独立推演…");
    $("Run").disabled = true;
    const result = comp ? await scanAsync(q, s) : planPolicy(q);
    if (s.aborted) return;
    const r = makeRound(q, { source, prediction, parent });
    ui.save(r);
    const old = prior;
    prior =
      nameOf(q) +
      " · " +
      synopsis(q) +
      "　" +
      verdict[result.status] +
      (comp
        ? " · " + result.failed + " 个反例"
        : " · 最坏 " + (result.cost ?? "不可辨识"));
    msg("");
    form();
    $("Out").innerHTML =
      '<div class="alTag">' +
      names[source] +
      "　/　" +
      (prediction
        ? prediction === result.status
          ? "预测吻合"
          : "预测需修正"
        : "观摩，不计分") +
      "</div>" +
      (source === "transfer" && bridge
        ? '<p class="irVerdict">' + escape(bridge) + "</p>"
        : "") +
      (old ? '<p class="alNote">上次　' + old + "</p>" : "") +
      decision(result) +
      (comp
        ? '<div class="irActions"><button type="button" id="irFollow">只改一个条件，再找对照 →</button></div><div id="irContrast" aria-live="polite"></div>'
        : "") +
      (comp ? compareReport(q, result) : policyReport(q, result)) +
      '<div class="irTools"><div class="irActions"><button id="irTransfer" class="alGo">换到 ' +
      (q.model === "V" ? "M01" : "V12") +
      ' 验证同一思路 →</button><button id="irPractice">生成变式复练</button>' +
      btn("Data", "导出匿名记录") +
      "</div><small>复练先核对可解性。导出只含结构化动作与读数。学生预测和 AI 草案分开记录。</small></div>";
    const output = $("Out");
    if (source === "transfer" || source === "practice") {
      parent = null;
      source = "edited";
      form();
    }
    if (innerWidth < 850) output.scrollIntoView({ block: "start" });
    else output.closest(".alMain").scrollTop = 0;
    $("Transfer").onclick = () => {
      const t = transferFor(q);
      load(t.plan, "transfer", t.prompt, r.roundId);
      bridge = t.bridge;
      $("Text").value = t.prompt;
      $("Out").innerHTML =
        '<div class="alTag">跨机迁移　/　先预测，再验证</div><h2>换台机器，推理还成立吗？</h2><p>' +
        escape(bridge) +
        '</p><div class="irHow"><b>上一轮　' +
        nameOf(r.plan) +
        "</b>" +
        escape(prior) +
        "<b>新问题</b>" +
        escape(t.prompt) +
        '</div><p class="alNote">保持本题条件，提交预测后独立重算。改动条件会另起一题。</p>';
      if (innerWidth < 850) $("Form").scrollIntoView({ block: "start" });
      else output.closest(".alMain").scrollTop = 0;
    };
    $("Practice").onclick = () => {
      const t = derivePractice(q);
      load(t, "practice", "换一个限制，再独立预测一次。", r.roundId);
      $("Form").scrollIntoView({ block: "start" });
    };
    if (comp) {
      $("Follow").onclick = () => {
        if (s.aborted || v !== version) return;
        const d = suggestChange(q, result),
          dest = $("Contrast");
        if (!d) {
          dest.textContent =
            "在允许的单变量搜索中没有找到合适对照。原结论保持不变。";
          return;
        }
        const angle = d.kind === "angle",
          unit = q.model === "V" ? "°" : " 秒";
        const field = sensors[q.model][q.test];
        const suffix =
          {
            elapsed: " 秒",
            reserve: " 秒",
            minutes: " 分钟",
            angle: "°",
            gap: "°",
            phase: "°",
            display: " 秒",
          }[q.test] || "";
        const outcome = (e) =>
          !e.applicable
            ? "前提未满足"
            : (e.holds ? "符合" : "反例") +
              "　" +
              field +
              "　A " +
              showValue(q.test, e.values[0]) +
              suffix +
              "　B " +
              showValue(q.test, e.values[1]) +
              suffix;
        const change = angle
          ? "B 的转角 " + q.b[0][1] + "° → " + d.plan.b[0][1] + "°"
          : (q.model === "V" ? "起始角 " : "初始储备 ") +
            d.origin +
            unit +
            " → " +
            d.initial +
            unit;
        dest.innerHTML =
          '<div class="axLedger"><b>另做一次对照　/　' +
          escape(change) +
          "</b><div>本机查过 " +
          d.attempts +
          " 个备选，固定其余参数。" +
          (angle ? "对照起点 " + d.origin + unit + "。" : "") +
          "</div><div>原观察　" +
          escape(outcome(d.before)) +
          "</div><div>新观察　" +
          escape(outcome(d.after)) +
          '</div><small>只比较这两个样本。新实验不改写原题的结论或记录。</small><div class="irActions"><button type="button" id="irAdopt">载入对照条件，重新核算</button></div></div>';
        $("Adopt").onclick = () => {
          if (s.aborted || v !== version) return;
          load(
            d.plan,
            "edited",
            "单变量对照 · " + change + "。请重新确认范围和预测。",
          );
          $("Text").value =
            nameOf(d.plan) +
            " · 单变量对照 · " +
            change +
            " · " +
            synopsis(d.plan);
          $("Form").scrollIntoView({ block: "start" });
        };
      };
      let localController;
      const update = () => {
        localController?.abort();
        $("Frame").replaceChildren();
        $("Scene").disabled = false;
        $("Progress").textContent = "";
        const n = +$("Cursor").value;
        $("At").textContent = n + (q.model === "V" ? "°" : " 秒");
        $("Evidence").innerHTML = witnessView(q, compareAt(q, n));
      };
      update();
      $("Cursor").oninput = update;
      const jump = (x) => {
        $("Cursor").value = String(x);
        update();
      };
      if ($("Initial"))
        $("Initial").onclick = () =>
          jump((result.witness || result.example).initial);
      for (const b of output.querySelectorAll("[data-bound]"))
        b.onclick = () => jump(result.bounds[b.dataset.bound].lo);
      if ($("Restrict"))
        $("Restrict").onclick = async () => {
          const button = $("Restrict"),
            line = $("Revision");
          button.disabled = true;
          line.textContent = ui.online
            ? "正在根据实测样本修订范围…"
            : "正在复核…";
          try {
            const { range, proposal, rejected, source, check, outer, largest } =
              await narrow(q, result, ui.online ? ask : null, s);
            if (s.aborted || v !== version) return;
            const edge = outer
              .map(
                (r) => r.initial + (r.applicable ? " 是反例" : " 不满足前提"),
              )
              .join("，");
            const status = {
              cloud: "在线 AI 提议 ",
              expanded:
                "在线 AI 提议 " +
                proposal?.join(" – ") +
                "，核对通过。本机向两侧扩展并复算至 ",
              fallback: "在线未采用，本机建议 ",
              local: "本机建议 ",
              corrected:
                "AI 提议 " +
                proposal?.join(" – ") +
                "，在 " +
                rejected +
                " 不成立。本机改为 ",
            };
            line.textContent =
              status[source] +
              range.join(" – ") +
              "，重新计算 " +
              check.coverage +
              " 个初态。" +
              verdict[check.status] +
              "。最长成立段 " +
              largest.join(" – ") +
              "。" +
              (edge ? "相邻初态 " + edge + "。" : "");
            jump(range[0]);
          } catch (err) {
            if (!s.aborted) reportError(err);
          } finally {
            button.disabled = false;
          }
        };
      $("Scene").onclick = async () => {
        $("Scene").disabled = true;
        localController = new AbortController();
        const stop = AbortSignal.any([s, localController.signal]);
        const line = $("Progress");
        line.textContent = "正在加载隔离的三维副本…";
        try {
          const out = await replayTrace(
            q,
            compareAt(q, +$("Cursor").value),
            $("Frame"),
            stop,
            (t) => (line.textContent = t),
          );
          if (stop.aborted) return;
          line.textContent = out.mismatch.length
            ? "场景读数不一致，已停止。" + out.mismatch[0].k
            : "已核对 " +
              out.verified.length +
              " 项场景读数。" +
              (q.model === "V"
                ? "核对相位、销高、冲程、气门和燃烧记录。"
                : "核对储备、手拨分钟及累计走时。") +
              "其余项目仅为模型推演。";
          line.dataset.pass = String(!out.mismatch.length);
        } catch (e) {
          if (!stop.aborted) line.textContent = "未能核对场景。" + e.message;
        } finally {
          if (!stop.aborted) $("Scene").disabled = false;
        }
      };
    } else {
      if ($("Relax"))
        $("Relax").onclick = () => {
          const t = {
            ...q,
            ...(q.model === "M"
              ? { reset: !q.reset }
              : { sensor: "window", width: 6 }),
          };
          load(t, "edited", "已主动更改观测权限。");
          run().catch(reportError);
        };
      const hidden =
          q.candidates[
            crypto.getRandomValues(new Uint8Array(1))[0] % q.candidates.length
          ],
        history = [];
      let node = result.tree,
        used = false;
      const step = $("Step"),
        path = $("Path");
      step.disabled = !node.probe;
      step.onclick = async () => {
        if (s.aborted || step.disabled || !node.probe) return;
        step.disabled = true;
        const probe = node.probe,
          reading = observe(q, hidden, probe);
        const restart =
          history.length &&
          probe.point < history.at(-1).probe.point &&
          q.model === "M";
        history.push({ probe, reading });
        const next = node.children[reading];
        path.insertAdjacentHTML(
          "beforeend",
          "<p>" +
            (restart ? "同初态重演 · " : "") +
            pointName(q, probe) +
            "　" +
            readingName(q, reading) +
            "　→　剩 " +
            next.candidates.join("、") +
            "</p>",
        );
        const done =
          next.candidates.length === 1 ||
          !next.probe ||
          history.length >= q.budget;
        if (done) {
          path.insertAdjacentHTML(
            "beforeend",
            "<b>" +
              (next.candidates.length === 1
                ? "本条路径定位完成"
                : "仍有多种解释，停止判断") +
              "</b>",
          );
          if (ui.room())
            ui.save(
              makeRound(q, {
                source: "edited",
                history,
                hidden,
                parent: r.roundId,
              }),
            );
          return;
        }
        if (!used && ui.online) {
          used = true;
          const revision = await refine(q, history, ask, s).catch(() => null);
          if (s.aborted || v !== version) return;
          node = revision?.probe ? revision : next;
          path.insertAdjacentHTML(
            "beforeend",
            "<p>" +
              (revision?.source === "cloud"
                ? "在线 AI 提议，本机通过"
                : revision?.source === "corrected"
                  ? "AI 方案成本较高，本机调整"
                  : "未采用在线结果，本机规划") +
              "</p>",
          );
        } else node = next;
        step.textContent = "下一测　" + pointName(q, node.probe);
        step.disabled = false;
      };
    }
  }
  function reportError(e) {
    if (!signal.aborted && e.name !== "AbortError") {
      msg(e.message);
      if ($("Run")) $("Run").disabled = false;
      $("Draft").disabled = false;
    }
  }
  const page = $("Out").closest(".irPage");
  page.addEventListener(
    "click",
    (e) => {
      const b = e.target.closest("button");
      if (!b || b.disabled) return;
      try {
        if (b.id === "irPairM" || b.id === "irPairV") {
          const i = b.id === "irPairM" ? 0 : 1,
            entry = paired[i];
          const t = entry.body.text;
          $("Text").value = t;
          const s = fresh();
          $("Form").hidden = true;
          $("Out").textContent = "正在本机解析…";
          planInquiry(t, null, s)
            .then((r) => {
              if (s.aborted) return;
              const p = entry.reply.plan;
              if (!validateProposal(t, p).ok) {
                msg("历史方案未通过现有校验。");
                $("Out").textContent = "未载入。";
                return;
              }
              load(
                p,
                "archive",
                "真实服务首案 " +
                  entry.meta.id +
                  " · " +
                  entry.meta.model +
                  " · " +
                  entry.meta.ms +
                  " ms。本次在本机重放。",
              );
              const names = sensors[p.model];
              $("Out").innerHTML =
                '<div class="alTag">同题对照　/　真实首案复演</div><h2>' +
                escape(entry.title) +
                "</h2><p>" +
                escape(t) +
                '</p><div class="axLedger"><b>刚刚运行的本机规则</b><div>' +
                escape(r.plan ? synopsis(r.plan) : r.reason) +
                '</div></div><div class="axLedger"><b>历史在线首案　·　已复核</b><div>限制为　' +
                escape(p.same.map((k) => names[k]).join("、")) +
                "相同</div><div>要检验　" +
                escape(names[p.test]) +
                '是否相同</div></div><p class="alNote">这里没有发起网络请求。确认后从头扫描，检查方案能否被反例推翻。</p><div class="irActions"><button id="irGoForm" class="alGo">核对条件并预测 ↓</button></div>';
              if (innerWidth < 850) $("Out").scrollIntoView({ block: "start" });
            })
            .catch(reportError);
          return;
        }
        if (b.id === "irGoForm") {
          $("Run").scrollIntoView({ block: "center" });
          $("Guess")?.focus({ preventScroll: true });
          return;
        }
        if (b.dataset.template) {
          const k = b.dataset.template;
          load(presets[k](), "manual");
          $("Text").value = examples[k];
        } else if (b.id === "irDraft") draft().catch(reportError);
        else if (b.id === "irRun") run().catch(reportError);
        else if (b.dataset.remove || b.id.startsWith("irAdd")) {
          const t = alter(q, b);
          load(t, source === "manual" ? "manual" : "edited");
        }
      } catch (err) {
        reportError(err);
      }
    },
    { signal },
  );
  $("Replay").onchange = () => {
    const key = $("Replay").value;
    if (key === "") return;
    const { body, reply, meta } = histories[+key];
    $("Text").value = body.text;
    if (!validateProposal(body.text, reply.plan).ok) {
      cancel();
      $("Form").hidden = true;
      $("Out").innerHTML = "";
      $("Replay").value = "";
      msg("历史方案没有通过当前条件检查，已停止载入。");
      return;
    }
    load(
      reply.plan,
      "archive",
      "历史调用 · " +
        meta.model +
        " · " +
        meta.ms +
        " ms。可编辑，运行时重新计算。" +
        (meta.id
          ? " 配对题 " + meta.id + "，本机规则需澄清，历史在线首案通过。"
          : ""),
    );
    $("Replay").value = "";
  };
  page.addEventListener(
    "input",
    (e) => {
      if (e.target.id === "irText" || $("Form").contains(e.target)) {
        cancel();
        if (e.target.id === "irText") {
          $("Form").hidden = true;
          $("Out").textContent = "题面已更新，等待解析。";
          prior = "";
        } else if (e.target.id !== "irGuess") {
          if ($("Proof"))
            $("Proof").textContent = "条件已修改 · 重新确认后按修改条件运行";
        }
        $("Run").disabled = e.target.id === "irText" || $("Form").hidden;
        msg(
          e.target.id === "irText"
            ? "问题已改，请重新生成实验。"
            : "条件已更改。重新确认后执行。",
        );
        if ($("Out").querySelector(".irTools")) $("Out").innerHTML = intro();
      }
    },
    { signal },
  );
  document.addEventListener(
    "visibilitychange",
    () => {
      if (
        document.hidden &&
        !signal.aborted &&
        ($("Draft").disabled ||
          ($("Run").disabled && controller && !controller.signal.aborted) ||
          ($("Step")?.disabled &&
            $("Path")?.textContent &&
            !$("Path").querySelector("b")))
      ) {
        cancel();
        $("Out").innerHTML = intro();
        if (!$("Form").hidden) form();
        msg("切到后台，待处理方案或测量已中断。已保存记录不变。");
      }
    },
    { signal },
  );
  form();
  if (initial?.text) draft().catch(reportError);
}
