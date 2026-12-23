import {
  crownState,
  rotate,
  targetDelta,
  displayTime,
  modulo,
  route,
} from "./crown.js";
import { ease } from "./motion.js";

const el = (id) => document.getElementById(id);
const round = (n) => +n.toFixed(2);
export function installCrown({
  canvas,
  hit,
  focus,
  home,
  redraw,
  seconds,
  reduced,
  ask,
  tint,
  ready,
  highlight,
}) {
  const state = crownState(),
    panel = el("crownLab"),
    knurl = el("knurl");
  let active = false,
    xray = false,
    macro = false,
    drag,
    auto,
    quiz,
    origin = 0;
  state.pull = 0;
  const shown = () => seconds() + 60 * state.minutes;
  function snapshot() {
    return {
      setting: state.setting,
      xray,
      seconds: modulo(shown(), 43200),
      minutes: round(state.minutes - origin),
      total: round(state.minutes),
      turns: round(state.turns),
      wound: round(state.wound),
    };
  }
  function stats() {
    const d = state.minutes - origin;
    el("labStats").textContent = state.setting
      ? "分针 " + round(d * 6) + "°　时针 " + round(d / 2) + "°"
      : "有效上链 " + round(state.wound) + " 圈 · 传动示意";
    knurl.style.backgroundPosition = state.turns * 180 + "px 0";
    panel.dataset.minutes = String(round(state.minutes));
    panel.dataset.turns = String(round(state.turns));
  }
  function update() {
    panel.dataset.mode = state.setting ? "setting" : "winding";
    el("labRoute").textContent = route(state.setting);
    el("knurl").firstChild.textContent = state.setting
      ? "左右拖动调时"
      : "向右拖动上链";
    for (const [id, v] of Object.entries({
      windMode: !state.setting,
      setMode: state.setting,
      xray,
      macro,
    }))
      el(id).setAttribute("aria-pressed", v);
    tint(xray ? (state.setting ? "set" : "wind") : null);
    stats();
    redraw();
  }
  function tip(text) {
    el("labTip").textContent = text;
  }
  function hint() {
    tip(
      state.setting
        ? "上下拖动表冠调时。观察小秒针，它会保持原有节奏。"
        : "向右拉出表冠或点「拉出 · 调时」。反向空转不会增加上链圈数。",
    );
  }
  function endQuiz() {
    quiz = null;
    el("labActions").hidden = false;
    el("predictions").hidden = true;
    el("labQuiz").textContent = "一圈挑战";
  }
  function enter() {
    if (active) return;
    hover(false);
    active = true;
    panel.hidden = false;
    document.body.classList.add("crowning");
    origin = state.minutes;
    focus();
    hint();
    update();
  }
  function leave() {
    if (!active) return;
    active = xray = macro = state.setting = false;
    state.pull = 0;
    auto = drag = null;
    endQuiz();
    panel.hidden = true;
    document.body.classList.remove("crowning");
    tint(null);
    delete canvas.dataset.hover;
    redraw();
  }
  function shift(setting) {
    auto = null;
    if (!setting) endQuiz();
    state.setting = setting;
    if (reduced()) state.pull = Number(setting);
    if (!quiz) hint();
    update();
  }
  function move(turns) {
    if (quiz && !quiz.choice) {
      tip("先预测时针的转角，再旋转表冠验证。");
      return;
    }
    rotate(state, turns);
    if (quiz) {
      const d = state.minutes - origin;
      if (Math.abs(d - 60) < 0.001) {
        tip(
          (quiz.choice === 30
            ? "预测正确！"
            : "你预测了 " + quiz.choice + "°。") +
            "分针转 360°，时针转 30°。两针转角比为 12∶1。",
        );
        endQuiz();
      } else
        tip(
          "还需" +
            (d > 60 ? "反向" : "正向") +
            "调 " +
            round(Math.abs(60 - d)) +
            " 分钟，验证你的预测。",
        );
    } else if (!state.setting && turns < 0)
      tip("反转时表冠空转。试试正向转动，观察上链轮系。");
    else if (!state.setting)
      tip("表冠带动上链轮系。拉出一档，看看动力路径如何改变。");
    else if (!auto)
      tip("读数只统计手动拨针。比较两根指针的转角，找出它们的比例。");
    stats();
    redraw();
  }
  function animate(turns, target) {
    if (quiz && !quiz.choice) return;
    auto = {
      turns,
      target,
      experiment: !!quiz,
      dt: 0,
      done: 0,
      duration: Math.min(4, 0.8 + Math.abs(turns) * 0.54),
    };
    if (!quiz) tip("正在转动表冠，拖动即可接管。");
    redraw();
  }
  function advance(dt) {
    if (!active) return;
    const goal = Number(state.setting);
    if (state.pull !== goal) {
      state.pull +=
        Math.sign(goal - state.pull) *
        Math.min(Math.abs(goal - state.pull), dt * 3.6);
      if (Math.abs(goal - state.pull) < 1e-6) state.pull = goal;
      redraw();
    } else if (auto && !el("guidePanel").open) {
      const task = auto;
      task.dt += dt;
      const t = reduced() ? 1 : ease(task.dt, 0, task.duration);
      const amount = task.turns * t;
      move(amount - task.done);
      task.done = amount;
      if (t === 1) {
        auto = null;
        if (task.target !== undefined) {
          // Allow the running clock to cross a minute during the demonstration.
          const correction = targetDelta(shown() + 1e-6, task.target);
          if (correction) move(correction / 60);
          shift(false);
          tip(
            "已调至 " +
              displayTime(task.target * 60).slice(0, 5) +
              " 并推回表冠。小秒针保持原有节奏。",
          );
        } else if (!task.experiment)
          tip(
            state.setting
              ? "分针与时针按 12∶1 联动，小秒针独立走时。"
              : "上链路径已演示，表盘不会被快进。",
          );
      }
    }
    const clock = displayTime(shown());
    if (el("labClock").textContent !== clock)
      el("labClock").textContent = clock;
  }
  function command({ op, minutes }) {
    enter();
    endQuiz();
    if (op === "push" || op === "pull") return shift(op === "pull");
    xray = true;
    macro = op === "path";
    focus();
    shift(op !== "wind");
    if (op === "quiz") {
      origin = state.minutes;
      quiz = {};
      stats();
      el("predictions").hidden = false;
      el("labActions").hidden = true;
      tip("预测一下，分针正转一整圈，时针会转多少度？");
    } else if (op === "wind") animate(1);
    else if (op === "turn") animate(minutes / 60);
    else if (op === "set") animate(targetDelta(shown(), minutes) / 60, minutes);
    else tip("青绿色为接合路径。切换档位，观察拨叉怎样推动离合轮。");
  }
  for (const b of el("predictions").children)
    b.onclick = () => {
      quiz.choice = parseInt(b.textContent);
      el("predictions").hidden = true;
      el("labActions").hidden = false;
      el("labQuiz").textContent = "重新预测";
      tip(
        "你的预测是 " +
          quiz.choice +
          "°。正向转动表冠一圈，或点「转一圈」验证。",
      );
    };
  el("enterCrown").onclick = enter;
  el("exitCrown").onclick = home;
  el("labQuiz").onclick = () => command({ op: "quiz" });
  el("labAsk").onclick = ask;
  el("windMode").onclick = () => shift(false);
  el("setMode").onclick = () => shift(true);
  el("xray").onclick = () => {
    xray = !xray;
    if (!xray && macro) {
      macro = false;
      focus();
    }
    update();
  };
  el("macro").onclick = () => {
    macro = !macro;
    if (macro) xray = true;
    focus();
    update();
  };
  el("wholeTurn").onclick = () =>
    animate(quiz ? 1 - (state.minutes - origin) / 60 : 1);
  function manual(n) {
    auto = null;
    move(n);
  }
  el("minus").onclick = () => manual(-1 / 60);
  el("plus").onclick = () => manual(1 / 60);
  knurl.onkeydown = (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      manual(/Left|Down/.test(e.key) ? -1 / 60 : 1 / 60);
    }
  };
  function hover(on) {
    if (on === (canvas.dataset.hover === "crown")) return;
    if (on) canvas.dataset.hover = "crown";
    else delete canvas.dataset.hover;
    highlight(on && !active);
  }
  canvas.addEventListener("pointerleave", () => hover(false));
  function begin(e) {
    if (!e.isPrimary || e.button !== 0 || drag) return;
    const model = e.currentTarget === canvas;
    if (model && (!ready() || !hit(e.clientX, e.clientY))) return;
    e.stopImmediatePropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, model, delta: 0 };
    enter();
    auto = null;
  }
  function track(e) {
    if (!drag || e.pointerId !== drag.id) {
      if (
        !drag &&
        e.currentTarget === canvas &&
        e.pointerType === "mouse" &&
        !e.buttons
      ) {
        hover(ready() && hit(e.clientX, e.clientY, true));
      }
      return;
    }
    e.stopImmediatePropagation();
    const dx = e.clientX - drag.x,
      dy = drag.y - e.clientY;
    if (!drag.axis && Math.hypot(dx, dy) >= 4)
      drag.axis = drag.model && Math.abs(dx) > Math.abs(dy) ? "pull" : "rotate";
    if (drag.axis === "pull") {
      if (Math.abs(dx) >= 16) {
        shift(dx > 0);
        drag.x = e.clientX;
      }
    } else if (drag.axis === "rotate") {
      const n = Math.round((drag.model ? dy : dx) / 3);
      if (n !== drag.delta) manual((n - drag.delta) / 60);
      drag.delta = n;
    }
  }
  for (const target of [canvas, knurl]) {
    target.addEventListener("pointerdown", begin, true);
    target.addEventListener("pointermove", track, true);
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
      target.addEventListener(
        type,
        (e) => {
          if (drag?.id === e.pointerId) {
            drag = null;
            e.stopImmediatePropagation();
          }
        },
        true,
      );
    target.addEventListener(
      "wheel",
      (e) => {
        if (!active || !e.deltaY) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        manual(-Math.sign(e.deltaY) / 60);
      },
      { passive: false, capture: true },
    );
  }
  document.addEventListener("keydown", (e) => {
    if (active && e.key === "Escape" && !document.querySelector("dialog[open]"))
      home();
  });
  return {
    state,
    advance,
    command,
    leave,
    snapshot,
    get active() {
      return active;
    },
    get macro() {
      return macro;
    },
  };
}
