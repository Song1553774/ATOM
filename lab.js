import { mountLesson } from "./lesson-ui.js";
import { createExperiment } from "./experiment.js";
import { order, L, R } from "./engine.js";
import { mountCharts } from "./charts.js";
const $ = (id) => document.getElementById(id);
export function mountLab({ snapshot, enter, update, focus }) {
  const lab = createExperiment();
  const settings = { burn: true, flow: true };
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  let observing = false;
  let last = -1;
  let lastPlaying;
  let comparing = false,
    demo = false;
  const read = () => {
    const { angle, playing } = snapshot();
    return {
      ...lab.read(angle),
      playing,
      comparing,
      demo,
      observing,
      ...settings,
    };
  };
  const lesson = mountLesson({ read, command });
  const charts = mountCharts({
    container: $("charts"),
    readout: $("chartsReadout"),
    snapshot: read,
    seek(angle) {
      demo = observing = false;
      if (lab.active) lesson.change("angle");
      last = -1;
      update(read().target, angle, false);
    },
  });
  $("chartsFold").addEventListener("toggle", () => {
    if ($("chartsFold").open) charts.ensure();
  });
  function command(cmd) {
    const ok = execute(cmd);
    if (ok) lesson.change(cmd.action);
    return ok;
  }
  function execute(cmd) {
    const was = lab.active;
    if (!lab.command(cmd)) return false;
    if (cmd.action !== "misfire") demo = false;
    observing = false;
    const { active, target, start } = read();
    if (!active) {
      charts.destroy();
      $("chartsFold").open = false;
      setCompare(false);
      update(target, null, false);
    }
    if (active && !was) {
      setCompare(false);
      enter();
    }
    $("labPanel").hidden = !active;
    $("lab").setAttribute("aria-pressed", String(active));
    document.body.classList.toggle("inLab", active);
    if (active) {
      charts.setCylinder(target);
      if (["still", "sample"].includes(cmd.action)) {
        setCompare(cmd.action === "still");
        update(target, (start + (comparing ? 115 : 48)) % 720, false);
        draw();
        return true;
      }
      if (cmd.action === "replay") {
        replay();
        return true;
      }
      if (cmd.action === "observe") {
        observe();
        return true;
      }
      if (cmd.action === "overview") setCompare(false);
      const jump = !was || ["select", "locate"].includes(cmd.action);
      update(
        target,
        jump ? start : null,
        cmd.action === "play"
          ? true
          : ["pause", "overview", "restore"].includes(cmd.action) || jump
            ? false
            : null,
      );
      if (!was || cmd.action === "overview") focus(!!lab.fault);
      draw();
    }
    return true;
  }
  function exit() {
    if (lab.active) command({ action: "exit" });
  }

  function setCompare(value) {
    comparing = value;
    document.body.classList.toggle("comparing", value);
    $("switchLab").textContent = value ? "查看 V12 整机剖面" : "查看局部对照";
    last = -1;
  }
  function observe(auto = false) {
    const s = read();
    setCompare(false);
    demo = false;
    observing = !(auto && reduced());
    update(s.target, (s.start + (observing ? 688 : 48)) % 720, observing);
    focus(s.failed);
    draw();
  }
  function inspectCylinder(n) {
    if (n === read().target) replay(true);
    else {
      command({ action: "select", n });
      observe(true);
    }
  }
  function replay(auto = false) {
    const { target, start } = read();
    observing = false;
    setCompare(true);
    demo = !(auto && matchMedia("(prefers-reduced-motion: reduce)").matches);
    update(target, (start + (demo ? 0 : 115)) % 720, demo);
    draw();
  }
  $("lab").onclick = () => {
    if (lab.active) return exit();
    command({ action: "open" });
    const s = read();
    update(s.target, (s.start + 48) % 720, !reduced());
  };
  $("replayLab").onclick = () => command({ action: "replay" });
  $("switchLab").onclick = () => {
    if (comparing) command({ action: "overview" });
    else replay(true);
  };
  for (const id of ["angle", "step", "play"])
    $(id).addEventListener(id === "angle" ? "input" : "click", () => {
      demo = observing = false;
      if (lab.active) lesson.change(id);
      last = -1;
    });

  $("ask").addEventListener(
    "click",
    (ev) => {
      if (!$("labPanel").hidden) {
        ev.stopImmediatePropagation();
        lesson.toggle();
      }
    },
    true,
  );
  for (const button of $("labPanel").querySelectorAll("[data-action]"))
    button.onclick = () => command({ action: button.dataset.action });
  $("failed").onclick = () => {
    command({ action: "misfire" });
    if (!comparing) observe(true);
  };
  $("normal").onclick = () => {
    // Play/pause stays on the shared timeline (#play). This button only clears
    // the fault and keeps the cylinder and current angle.
    if (!lab.fault) return;
    command({ action: "restore" });
    if (!comparing) focus(false);
  };
  $("seekStart").onclick = () => {
    if (!lab.fault) return command({ action: "observe" });
    command({ action: "pause" });
    const s = read();
    update(s.target, (s.start + 48) % 720, false);
    focus(true);
  };
  $("marker").onclick = () => {
    if (lab.active && !comparing) replay(true);
  };
  for (const id of ["flow", "burn"]) {
    $(id).onchange = () => {
      settings[id] = $(id).checked;
      update(read().target, null, null);
      draw();
    };
  }
  const pulses = [];
  function pick(n) {
    command({ action: "select", n });
    if (comparing) replay(true);
    else observe(true);
  }
  let digitOneAt = -Infinity;
  document.addEventListener("keydown", (ev) => {
    if (!lab.active) return;
    const t = ev.target;
    if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    const k = ev.key;
    const combined = performance.now() - digitOneAt < 700 && /^[0-2]$/.test(k);
    digitOneAt = k === "1" && !combined ? performance.now() : -Infinity;
    if (combined || /^[1-9]$/.test(k)) {
      ev.preventDefault();
      pick(combined ? 10 + Number(k) : Number(k));
      return;
    }
    if (k === "ArrowLeft" || k === "ArrowRight") {
      ev.preventDefault();
      const i = order.indexOf(read().target);
      const n = order[(i + (k === "ArrowRight" ? 1 : order.length - 1)) % order.length];
      pick(n);
    }
  });
  const cells = order.map((n, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.title = n + " 缸 · " + i * 60 + "°";
    button.innerHTML =
      "<span>" + String(n).padStart(2, "0") + "</span><em></em><em></em>";
    button.onclick = () => pick(n);
    const pulse = document.createElement("button");
    pulse.type = "button";
    pulse.innerHTML =
      '<svg viewBox="0 0 80 30" preserveAspectRatio="none" aria-hidden="true"><path d="M0 28 H17 C30 28 29 3 39 3 S48 28 64 28 H80"/></svg><span>' +
      String(n).padStart(2, "0") +
      "</span>";
    pulse.onclick = () => pick(n);
    pulse.title = button.title;
    pulses.push(pulse);
    $("pulseSlots").append(pulse);
    $("tracks").append(button);
    return button;
  });
  function draw() {
    const s = read();
    showState(s);
    $("labTarget").textContent = s.target + " 缸 · 起点 " + s.start + "°";
    $("labPanel").classList.toggle("failed", s.failed);
    // Render remaining controls only on commands.
    renderControls(s);
  }
  function showState(s) {
    const motion = s.playing ? "播放" : "暂停";
    const label =
      s.target +
      " 缸 · " +
      (s.failed ? "失火" : "正常") +
      " · " +
      (s.comparing ? "局部对照" : "整机") +
      " · " +
      motion;
    if ($("labState").textContent !== label) $("labState").textContent = label;
  }
  function renderControls(s) {
    $("normal").setAttribute("aria-pressed", !s.failed);
    $("normal").disabled = !s.failed;
    $("failed").setAttribute("aria-pressed", s.failed);
    $("labCount").textContent = s.count + " / 12";
    $("labGap").textContent = s.gap + "°";
    $("seekStart").textContent = s.failed ? "定位缺口" : "慢放本缸";
    $("failed").textContent = comparing
      ? "模拟失火"
      : s.failed
        ? "重看失火"
        : "模拟 " + s.target + " 缸失火";
    $("normal").textContent = "恢复正常";
    $("rowName").textContent = comparing ? "右侧" : "实验";
    $("labQuestion").textContent = comparing
      ? "失火了，活塞为什么还在动？"
      : s.failed
        ? "少了一次做功，间隔变多长？"
        : "先观察 " + s.target + " 缸亮起的时刻。";
    $("labResult").textContent = comparing
      ? s.failed
        ? "做功时，左侧燃气向下推活塞。右侧没有燃烧，但其他缸仍使曲轴旋转，通过连杆带动活塞。"
        : "两侧都能正常做功。点「模拟失火」，对比做功时的橙色燃气和活塞位置。"
      : s.failed
        ? s.target +
          " 缸在 " +
          s.start +
          "° 缺少一次做功。" +
          s.previous +
          " 缸到 " +
          s.next +
          " 缸间隔变为 120°，红叉处的活塞仍在动。"
        : "每隔 60° 有一缸开始做功。" +
          (settings.burn ? "橙光表示燃烧。" : "") +
          (settings.flow
            ? "金线沿连杆和曲轴传至飞轮。"
            : "点缸号可切换观察目标。");
    s.events.forEach(({ n, missing, angle }, i) => {
      const b = cells[i];
      b.setAttribute("aria-pressed", n === s.target);
      b.setAttribute(
        "aria-label",
        n + " 缸 " + angle + "° " + (missing ? "缺失" : "正常"),
      );
      const pulse = pulses[i];
      pulse.classList.toggle("missing", missing);
      pulse.setAttribute("aria-pressed", n === s.target);
      pulse.setAttribute("aria-label", b.getAttribute("aria-label"));
      b.classList.toggle("missing", missing);
      b.lastChild.textContent = missing ? "×" : "";
    });
    last = -1;
  }
  function tick(angle) {
    lesson.tick();
    if (!lab.active) return;
    const playing = snapshot().playing;
    if (last === Math.floor(angle) && playing === lastPlaying) return;
    lastPlaying = playing;
    last = Math.floor(angle);
    const s = read();
    showState(s);
    if (comparing) {
      const power = s.phase < 180;
      $("referenceNote").textContent = power
        ? "燃气推动活塞"
        : s.stroke + "冲程";
      $("conditionName").textContent = s.failed ? "单缸失火" : "恢复正常";
      $("conditionNote").textContent = power
        ? s.failed
          ? "未燃烧 · 曲轴带动"
          : "燃气推动活塞"
        : s.stroke + "冲程";
      $("replayLab").textContent = demo ? "慢放中 · 从头播放" : "重播做功冲程";
    }
    if (!comparing) {

      const gap = s.failed && s.event === s.target;
      $("eventNow").textContent =
        (observing ? "慢放 · " : "") +
        s.event +
        " 缸" +
        (gap ? " · 缺失做功" : " · 做功");
      $("eventNow").classList.toggle("gap", gap);
      $("pulseCursor").style.transform =
        "translateX(" + (angle % 720) / 7.2 + "%)";
      pulses.forEach((p, i) =>
        p.classList.toggle("current", order[i] === s.event),
      );
    }
    $("sweep").style.left = 4 + angle / 7.5 + "%";
    $("pistonHeight").value = (s.pin - L + R) / (2 * R);
    $("labPhase").textContent =
      Math.floor(s.phase) +
      "° · " +
      (s.failed && s.phase < 180 ? "失火" : s.stroke);
    charts.sync(angle);
  }
  window.ATOMLab = Object.freeze({ read, command });
  return {
    teach: lesson.start,
    settings,
    inspectCylinder,
    exit,
    tick,
    get comparing() {
      return comparing;
    },
    get demo() {
      return demo || observing;
    },
    advance(dt) {
      const s = read();
      if (observing) {
        const p = s.phase > 600 ? s.phase - 720 : s.phase;
        const end = Math.min(48, p + dt * (p < 0 ? 38 : 17));
        observing = end < 48;
        update(s.target, (s.start + end + 720) % 720, observing);
        return;
      }
      const phase = Math.min(
        125,
        s.phase + dt * 6 * parseInt($("speed").value),
      );
      demo = phase < 125;
      update(s.target, (s.start + phase) % 720, demo);
    },
    get fault() {
      return lab.fault;
    },
    get active() {
      return lab.active;
    },
  };
}

