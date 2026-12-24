import { createChallenge, nextObservation } from "./session.js";
import { askCoach, focusTarget } from "./coach.js";
import {
  labels,
  choices,
  names,
  prompts,
  buildRecord,
  formatRecord,
} from "./record.js";
import { button, row, quiz, recap, recall } from "./recap.js";

// Mounted by the gallery bundle, sharing its frame factory and single-document lifecycle.
const entry = document.getElementById("challengeStart");
entry.innerHTML =
  '<span aria-hidden="true">↗</span><b>活塞还在动，就一定燃烧了吗？</b><b>活塞在动，就在燃烧吗？</b><small>双模型探究 · 约 3 分钟</small>';
entry.setAttribute(
  "aria-label",
  "活塞还在动，就一定燃烧了吗？双模型探究挑战，约 3 分钟",
);
const root = document.createElement("dialog");
root.id = "probeRoom";
root.setAttribute("aria-label", "双模型探究挑战");
root.innerHTML = `<div class="pr-top"><b>ATOM <span>/</span> 双模型探究</b><div id="prTrack"></div><button id="prExit" aria-label="退出挑战">退出 <span>×</span></button></div>
<div class="pr-body"><div id="prScene"><div id="prHost"></div><div id="prWait" role="status"></div><div id="prMeter"></div></div><section id="prPanel" aria-label="挑战步骤"></section></div>`;
document.body.append(root);
const $ = (id) => root.querySelector("#" + id);
const tips = {
  compare: "同角度下，两侧销高是否相同？再看火焰标记。",
  pulse: "计数只能说明整机少了一次。请在时序图中定位是哪一缸。",
  seconds: "拨针能改变显示位置。松手后，哪根针还在自己往前走？",
  reserve: "手动暂停时也可能有储备。还需要一段连续运动的证据。",
};
const intro = {
  v12: "先做一次判断，再切换同一个气缸的两种工况。",
  m01: "换一台机器试试。动力耗尽后，即使手动调时，机械表也会自己走下去吗？",
};
const done = {
  v12: "活塞能由曲轴带动。判断某缸是否实际做功，还要核对该缸燃烧标记和时序。",
  m01: "调时改变显示，上链补充动力。松手后小秒针持续前进，才有了恢复走时的证据。",
};
let hiddenEpoch = 0;
document.addEventListener("visibilitychange", () => {
  hiddenEpoch++;
});
let extension = "";
let session,
  model,
  frame,
  probe,
  epoch = 0,
  coach,
  observations = [],
  busy = false,
  n = 7,
  round = 0,
  redo = false;
const panel = $("prPanel"),
  wait = $("prWait"),
  meter = $("prMeter");
const online = pages === null;
function send(type, value) {
  const { stage, runId } = session.read();
  return session.dispatch({ type, value, stage, runId });
}
function stop() {
  ++epoch;
  coach?.abort();
  probe = null;
  frame?.remove();
  frame = null;
  busy = false;
  observations = [];
  meter.replaceChildren();
  delete meter.dataset.stamp;
  wait.hidden = true;
}
function reset() {
  stop();
  session?.dispose();
  session = createChallenge(++round);
  model = "v12";
  n = 7;
  redo = false;
  load();
}
function quit() {
  stop();
  session?.dispose();
  session = null;
  panel.replaceChildren();
  if (root.open) root.close();
}
function routeChallenge() {
  if (location.hash !== "#challenge") {
    if (session) quit();
    return;
  }
  if (!root.open) {
    root.showModal();
    reset();
  }
}
function exit() {
  location.hash = "home";
}
root.oncancel = (e) => {
  e.preventDefault();
  exit();
};
$("prExit").onclick = exit;
window.addEventListener("hashchange", routeChallenge);
const tick = () => new Promise((resolve) => requestAnimationFrame(resolve));
async function settle(key, ok = () => true) {
  const start = performance.now();
  do {
    await tick();
    if (key !== epoch || !frame?.isConnected) throw Error("cancelled");
    if (performance.now() - start > 30000) throw Error("实验加载超时，请重试");
  } while (!ok());
}
function problem(key, error) {
  if (key !== epoch) return;
  busy = false;
  wait.hidden = true;
  panel.innerHTML =
    '<h2>暂未取得完整证据</h2><p id="prError"></p>' +
    button("retry", "重新进入本题", true);
  $("prError").textContent = error.message;
}
async function load() {
  stop();
  extension = "";
  root.classList.remove("pr-summary");
  root.dataset.model = model;
  const key = epoch;
  wait.textContent =
    model === "v12"
      ? "正在准备 V12 同角度燃烧对照…"
      : "正在准备 M01 调时和上链实验…";
  wait.hidden = false;
  busy = true;
  render();
  frame = makeFrame(model);
  frame.dataset.challenge = "";
  frame.inert = true;
  $("prHost").replaceChildren(frame);
  try {
    await settle(
      key,
      () =>
        frame.contentWindow.atomProbe &&
        frame.contentDocument.getElementById(
          model === "v12" ? "error" : "loading",
        )?.hidden,
    );
    probe = frame.contentWindow.atomProbe;
    const doc = frame.contentDocument,
      style = doc.createElement("style");
    style.textContent =
      model === "v12"
        ? "body > :not(main),main > :not(#stage),#stage > :not(canvas,#comparisonLabels){display:none!important}html,body,main,#stage{min-height:0!important;min-width:0!important;position:absolute!important;inset:0!important;width:100%!important;height:100%!important;margin:0!important;padding:0!important;display:block!important;transform:none!important}#stage canvas{width:100%!important;height:100%!important;inset:0!important;mask-image:none!important}#comparisonLabels{top:3%!important}@media(max-height:400px){#comparisonLabels{top:0!important}#comparisonLabels span{display:none!important}}"
        : "body > :not(#view){display:none!important}#view{inset:0!important;width:100%!important;height:100%!important}";
    doc.head.append(style);
    frame.contentWindow.dispatchEvent(new frame.contentWindow.Event("resize"));
    await settle(key);
    await settle(key);
    busy = false;
    wait.hidden = true;
    render();
  } catch (e) {
    problem(key, e);
  }
}
function displayV(s) {
  const at = s.angle.toFixed(0);
  meter.innerHTML = `<div><small>${s.target} 缸 · 曲轴转角</small><b>${at}°</b></div><div><small>活塞销高 · 模型单位</small><b>${s.pin.toFixed(4)}</b></div><div><small>整机做功 / 720°</small><b>${s.count} 次</b></div>`;
}
function displayM(s) {
  const stamp = [s.minutes, s.reserve, s.time]
    .map((x) => x.toFixed(1))
    .join("/");
  if (meter.dataset.stamp === stamp && meter.childElementCount) return;
  meter.dataset.stamp = stamp;
  meter.innerHTML = `<div><small>调时偏移</small><b>+${+s.minutes.toFixed(1)} 分</b></div><div><small>储备 · 采样秒数</small><b>${s.reserve.toFixed(1)} s</b></div><div><small>时钟 · 采样秒数</small><b>${s.time.toFixed(1)} s</b></div>`;
}
function snapshot() {
  return {
    ...probe.read(),
    runId: session.read().runId,
    seq: observations.length + 1,
    stamp: performance.now(),
    visible: !document.hidden,
    hiddenEpoch,
  };
}
function record(s) {
  observations.push(s);
  if (observations.length === 4 && !send("evidence", observations))
    throw Error("实验被中断或读数未对齐，请重做本题。");
}
async function action(id) {
  const key = epoch;
  busy = true;
  panel.querySelectorAll("button,input").forEach((b) => (b.disabled = true));
  try {
    if (id === "compareWindows") {
      if (!session.read().m01.moving || probe.read().reserve <= 0)
        throw Error("当前样本已失效，请重新采集。");
      wait.textContent = "正在采集第二组松手后的读数…";
      wait.hidden = false;
      probe.pause();
      const a = snapshot();
      await settle(key, () => performance.now() - a.stamp >= 850);
      const b = { ...snapshot(), seq: a.seq + 1 };
      wait.hidden = true;
      if (!send("still", [a, b]) || !send("continue"))
        throw Error("采样被中断，请在页面可见时补测。");
    } else if (id === "pauseTest") {
      probe.pause();
      const start = snapshot();
      probe.turn("wind");
      await settle(key, () => !probe.read().busy);
      const after = snapshot();
      if (
        after.running ||
        after.time !== start.time ||
        after.reserve <= start.reserve ||
        !send("extra", [start, after])
      )
        throw Error("请重新核对暂停时的时钟与储备");
      displayM(after);
      extension =
        "补充验证 · 手动暂停后上链，储备增加 " +
        Math.round(after.reserve - start.reserve) +
        " 秒，走时时钟未推进。";
    } else if (model === "v12") {
      const i = observations.length,
        extra = ["overview", "pair"].includes(id);
      const offset = extra || i >= 2 ? 90 : 30;
      if (i === 1 && !extra) {
        wait.textContent = "正在准备同角对照 · 保持曲轴角度不变";
        wait.hidden = false;
        await settle(key);
      }
      probe.pose(n, offset, extra || !!(i % 2), id !== "overview" && i !== 0);
      await settle(key);
      await settle(key);
      const s = snapshot();
      displayV(s);
      wait.hidden = true;
      if (!extra) record(s);
    } else {
      const op = {
        empty: "drain",
        adjust: "turn",
        wind: "wind",
        manual: "turn",
      }[id];
      const minutes = id === "manual" ? Number($("prDial").value) : 15;
      const delta = minutes - probe.read().minutes;
      probe.turn(op, delta);
      await settle(key, () => {
        const s = probe.read();
        displayM(s);
        return !s.busy && (op !== "drain" || s.reserve === 0);
      });
      await settle(key);
      const s = snapshot();
      displayM(s);
      if (id === "manual" && Math.abs(s.minutes - 15) > 0.001) {
        busy = false;
        render();
        return;
      }
      record(s);
      if (id === "wind") {
        await settle(key, () => {
          const t = probe.read();
          displayM(t);
          return t.time - s.time >= 0.8 && performance.now() - s.stamp >= 800;
        });
        const after = snapshot();
        record(after);
        displayM(after);
      }
    }
    busy = false;
    render();
  } catch (e) {
    if (key === epoch && id === "compareWindows") {
      busy = false;
      wait.hidden = true;
      panel.innerHTML =
        '<h2>证据不足</h2><p id="prError"></p>' +
        button("retry", "重新采集腕表数据", true) +
        button("skipTransfer", "跳过独立题，保留本次实验");
      $("prError").textContent = e.message;
    } else problem(key, e);
  }
}
function evidence(model, e) {
  if (model === "m01")
    return (
      row("拨快 " + e.minutes + " 分钟后", "储备 " + e.reserve + " 秒") +
      row("上链一圈", "补充 " + e.added + " 秒") +
      row("松手后 " + e.elapsed.toFixed(1) + " 秒", e.beats + " 次释放") +
      row("小秒针转角", "+" + e.angle.toFixed(1) + "°")
    );
  return (
    e.angles
      .map((a, i) =>
        row(
          a + "° · 正常 / 失火",
          e.normal[i].toFixed(4) + " / " + e.failed[i].toFixed(4),
        ),
      )
      .join("") +
    row("整机有效做功", e.normalCount + " → " + e.count + " 次") +
    row(
      e.neighbors.join("° → ") +
        "°" +
        (e.neighbors[0] > e.neighbors[1] ? " 跨零" : ""),
      "间隔 " + e.gap + "°",
    )
  );
}
function pulse() {
  const s = observations.at(-1);
  return (
    '<div class="pr-pulse" aria-label="做功时序，每格 60 度">' +
    s.events
      .map((x) => `<div class="${x.missing ? "gap" : ""}"><i></i>${x.n}</div>`)
      .join("") +
    "</div><small>缸号 · 每格 60°　空槽在 " +
    s.start +
    "°</small>"
  );
}
function render() {
  const state = session.read(),
    v = model === "v12",
    p = state[model],
    e = p.evidence;
  const phase = state.stage.split("-")[1],
    i = observations.length;
  $("prTrack").innerHTML = ["V12 取证", "M01 迁移", "独立判断", "复盘"]
    .map(
      (label, k) =>
        `<span ${k === (state.stage === "summary" ? 3 : ["transfer", "review"].includes(state.stage) ? 2 : v ? 0 : 1) ? 'aria-current="step"' : ""}>0${k + 1}　${label}</span>`,
    )
    .join("");
  if (["transfer", "review", "summary"].includes(state.stage)) {
    stop();
    root.classList.add("pr-summary");
    if (state.stage === "summary") {
      const record = buildRecord(state);
      panel.innerHTML = recap(record);
      $("prPaper").textContent = formatRecord(record);
    } else panel.innerHTML = quiz(state.transfer, state.stage === "review");
    panel.scrollTop = 0;
    panel.querySelector("h2").focus({ preventScroll: true });
    return;
  }
  let title = prompts[model],
    text = intro[model],
    body = "",
    footer = "";
  const badge = model.toUpperCase() + "　/　" + names[model];
  if (phase === "predict") {
    body = Object.entries(labels)
      .map(([id, label]) => button(id, label))
      .join("");
    footer = "首次判断会保留在本轮复盘中。";
  } else if (phase === "observe") {
    if (v) {
      title = [
        "先看正常做功",
        "现在让同一缸失火",
        "换个角度再测一次",
        "再切换到失火",
      ][i];
      text = [
        "固定 " + n + " 缸，记录做功起点后 30° 的位置。",
        "曲轴角度保持不变。看看燃烧标记和销高各有什么变化。",
        "一张静止画面无法证明发生了运动。向前转 60°，再采一组正常读数。",
        "比较两次位置。留意活塞是否仍随曲轴运动。",
      ][i];
      body =
        observations
          .map((s, j) =>
            row(s.angle + "° · " + (j % 2 ? "失火" : "正常"), s.pin.toFixed(4)),
          )
          .join("") +
        button(
          "sample",
          [
            "记录正常位置",
            "同角切换失火",
            "前进 60° · 记录正常",
            "同角切换失火",
          ][i],
          true,
        );
      footer = "正常与失火分别记录 · " + i + " / 4";
    } else {
      title = ["让发条释放动力", "只调时，不上链", "现在试试上链"][i];
      text = [
        "加速模拟时间，直到小秒针停止。",
        "在调时档向前拨 15 分钟，然后松手。注意下方的走时时钟。",
        "比较拨针前后的动力和时钟，再推回表冠上链一圈，观察松手后的小秒针。",
      ][i];
      body =
        i === 0
          ? button("empty", "加速至动力耗尽", true)
          : i === 1
            ? '<label class="pr-dial">手动拨针 <output id="prDialLabel"></output><input aria-label="调时分钟" id="prDial" type="range" min="0" max="15" step="1" value="' +
              Math.round(probe.read().minutes) +
              '"></label>' +
              button("manual", "应用手动调时") +
              button("adjust", "拨快至 +15 分钟", true)
            : row(
                "调时偏移",
                "+" +
                  Math.round(
                    observations[1].minutes - observations[0].minutes,
                  ) +
                  " 分钟",
              ) +
              row("动力储备", observations[1].reserve + " 秒") +
              row(
                "走时时钟",
                observations[1].time === observations[0].time
                  ? "未推进"
                  : "推进中",
              ) +
              button("wind", "推回表冠 · 上链一圈", true);
      footer = "教学模拟 · 满链 600 秒，每圈补充 60 秒";
    }
  } else if (phase === "answer") {
    title = v ? "哪条证据能定位失火缸？" : "怎样确认腕表恢复走时？";
    text = v
      ? "核对相同角度的两组销高，再看整机时序。"
      : "选择松开表冠后仍能验证走时的现象。";
    body =
      (v ? pulse() : evidence(model, e)) +
      Object.entries(choices[model])
        .map(([id, label]) => button(id, label))
        .join("");
    if (p.hint || p.wrong) {
      const { actionId } = nextObservation(state);
      body +=
        '<p id="prTip" role="status">' +
        (p.wrong ? "再试一次 · " : "本地提示 · ") +
        tips[actionId] +
        "</p>";
      if (p.wrong)
        body +=
          button("recall", "回看对应证据") +
          '<div hidden id="prRecall" tabindex="-1"></div>';
      if (online && p.wrong) body += button("coach", "在线 AI · 换个角度提示");
    } else body += button("hint", "给我一条提示");
    if (v)
      body += button(
        probe.read().comparing ? "overview" : "pair",
        probe.read().comparing ? "看整机" : "看局部对照",
      );
  } else {
    title = v ? "位移与燃烧要分别验证" : "调时和走时是两回事";
    text = done[model];
    body =
      evidence(model, e) +
      button(
        "next",
        v
          ? !state.m01.answer
            ? "转到 M01 验证"
            : "查看双模型复盘"
          : "开始独立判断",
        true,
      );
    if (!v)
      body += extension
        ? '<p id="prExtra">' + extension + "</p>"
        : button("pauseTest", "加试 · 暂停后再上链会怎样？");
    if (v && n === 7) body += button("crossZero", "加试 · 换 1 缸验证跨零");
    footer = p.independent
      ? "独立完成"
      : p.first === "no"
        ? "已完成复核"
        : "已修正首次判断";
  }
  panel.innerHTML = `<small class="pr-tag">${badge}</small><h2 tabindex="-1">${title}</h2><p>${text}</p><div class="pr-actions">${body}</div><small>${footer}</small>`;
  if ($("prDial")) {
    const input = $("prDial");
    input.oninput = () =>
      ($("prDialLabel").textContent = "+" + input.value + " 分钟");
    input.oninput();
  }
  if (busy)
    panel.querySelectorAll("button").forEach((b) => (b.disabled = true));
  panel.scrollTop = 0;
  panel.querySelector("h2").focus({ preventScroll: true });
  if ($("prTip")) $("prTip").scrollIntoView({ block: "nearest" });
}
panel.onclick = async (event) => {
  const btn = event.target.closest("button");
  if (!btn || btn.disabled || busy || !session) return;
  const id = btn.id.slice(3),
    s = session.read();
  if (id === "copy") {
    const out = $("prResult");
    const text = formatRecord(buildRecord(s));
    try {
      await navigator.clipboard.writeText(text);
      out.textContent = "已复制本次记录。";
    } catch {
      const box = document.createElement("textarea");
      box.readOnly = true;
      box.value = text;
      out.replaceChildren(box);
      box.select();
    }
    return;
  }
  if (id === "print") {
    window.print();
    return;
  }
  if (id === "submitTransfer") {
    const group = panel.querySelector('input[name="prGroup"]:checked')?.value;
    const reason = panel.querySelector('input[name="prReason"]:checked')?.value;
    if (!send("transfer", { group, reason })) {
      $("prMissing").textContent = "请同时选择一组数据和一条依据。";
      return;
    }
    return render();
  }
  if (id === "skipTransfer" || id === "retryTransfer") {
    send(id);
    return render();
  }
  if (id === "recall") {
    const focus = focusTarget(model, s[model].wrong),
      box = $("prRecall");
    if (!focus || !box) return;
    if (focus === "pair" && !probe.read().comparing) {
      const key = epoch;
      probe.pose(n, 90, true, true);
      await tick();
      if (key !== epoch || !box.isConnected) return;
      displayV(probe.read());
      const pair = $("pr-pair");
      if (pair) {
        pair.id = "pr-overview";
        pair.firstChild.textContent = "看整机";
      }
    }
    box.dataset.focus = focus;
    box.innerHTML = recall(focus, s[model].evidence);
    box.hidden = false;
    box.focus({ preventScroll: true });
    box.scrollIntoView({ block: "nearest" });
    return;
  }
  if (id === "again" || id === "v12" || id === "m01") {
    if (!redo) {
      redo = id;
      btn.textContent = "确认重新开始？";
      return;
    }
    if (redo !== id) {
      redo = false;
      render();
      return;
    }
    redo = false;
    if (id === "again") return reset();
    send("redo", id);
    model = id;
    if (model === "v12") n = n === 7 ? 1 : 7;
    return load();
  }
  if (id === "crossZero") {
    send("cross");
    n = 1;
    return load();
  }
  if (id === "coach") {
    send("hint");
    btn.disabled = true;
    const controller = (coach = new AbortController()),
      tip = $("prTip");
    tip.textContent = "正在匹配追问…";
    const hint = await askCoach(model, s[model].wrong, controller.signal);
    if (!controller.signal.aborted && tip.isConnected) {
      send("hintSource", hint ? "online" : "fallback");
      tip.textContent = hint
        ? "在线 AI 选题 · " + hint
        : "本地回退 · " + tips[nextObservation(s).actionId];
      if (hint) btn.remove();
      else {
        btn.disabled = false;
        btn.firstChild.textContent = "重试在线提示";
      }
    }
    return;
  }
  coach?.abort();
  if (id === "retry") {
    send("retry");
    return load();
  }
  if (Object.hasOwn(labels, id)) send("predict", id);
  else if (Object.hasOwn(choices[model], id)) send("answer", id);
  else if (id === "hint") send("hint");
  else if (id === "next") {
    if (model === "m01") return action("compareWindows");
    send("continue");
    if (session.read().stage === "m01-predict") {
      model = "m01";
      return load();
    }
  } else return action(id);
  render();
};
routeChallenge();
