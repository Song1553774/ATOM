import { createExperiment } from "./experiment.js";
import { order, L, R } from "./engine.js";
const $ = (id) => document.getElementById(id);
export function mountLab({ snapshot, enter, update }) {
  const lab = createExperiment();
  let last = -1;
  let comparing = false,
    demo = false;
  const read = () => {
    const { angle, playing } = snapshot();
    return { ...lab.read(angle), playing, comparing, demo };
  };
  function command(cmd) {
    const was = lab.active;
    if (!lab.command(cmd)) return false;
    if (!["restore", "misfire"].includes(cmd.action)) demo = false;
    const { active, target, start } = read();
    if (!active) {
      setCompare(false);
      update(target, null, false);
    }
    if (active && !was) enter();
    $("labPanel").hidden = !active;
    $("lab").setAttribute("aria-pressed", String(active));
    document.body.classList.toggle("inLab", active);
    if (active) {
      if (cmd.action === "replay") {
        replay();
        return true;
      }
      if (cmd.action === "overview") setCompare(false);
      const jump = !was || ["select", "locate"].includes(cmd.action);
      update(
        target,
        jump ? start : null,
        cmd.action === "play"
          ? true
          : cmd.action === "pause" || cmd.action === "overview" || jump
            ? false
            : null,
      );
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
    $("switchLab").textContent = value ? "查看 V12 整机剖面" : "回到同缸对照";
    last = -1;
  }
  function replay(auto = false) {
    const { target, start } = read();
    setCompare(true);
    demo = !(auto && matchMedia("(prefers-reduced-motion: reduce)").matches);
    update(target, (start + (demo ? 0 : 115)) % 720, demo);
    draw();
  }
  $("lab").onclick = () => {
    if (lab.active) return exit();
    command({ action: "misfire" });
    replay(true);
  };
  $("replayLab").onclick = () => command({ action: "replay" });
  $("switchLab").onclick = () => {
    if (comparing) command({ action: "overview" });
    else replay(true);
  };
  for (const id of ["angle", "step", "play"])
    $(id).addEventListener(id === "angle" ? "input" : "click", () => {
      demo = false;
      last = -1;
    });

  $("ask").addEventListener(
    "click",
    () => {
      if (!$("labPanel").hidden) exit();
    },
    true,
  );
  for (const button of $("labPanel").querySelectorAll("[data-action]"))
    button.onclick = () => command({ action: button.dataset.action });
  const cells = order.map((n, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.title = n + " 缸 · " + i * 60 + "°";
    button.innerHTML =
      "<span>" + String(n).padStart(2, "0") + "</span><em></em><em></em>";
    button.onclick = () => {
      command({ action: "select", n });
      if (comparing) replay(true);
    };
    $("tracks").append(button);
    return button;
  });
  function draw() {
    const s = read();
    $("labTarget").textContent = s.target + " 缸 · 起点 " + s.start + "°";
    $("labPanel").classList.toggle("failed", s.failed);
    $("normal").setAttribute("aria-pressed", !s.failed);
    $("failed").setAttribute("aria-pressed", s.failed);
    $("labCount").textContent = s.count + " / 12";
    $("labGap").textContent = s.gap + "°";
    $("seekStart").textContent = "回到起点 " + s.start + "°";
    $("rowName").textContent = comparing ? "右侧" : "实验";
    $("labQuestion").textContent = comparing
      ? "失火了，活塞为什么还在动？"
      : "少了一次做功，间隔变多长？";
    $("labResult").textContent = comparing
      ? s.failed
        ? "做功时，左侧燃气向下推活塞。右侧没有燃烧，但其他缸仍使曲轴旋转，通过连杆带动活塞。"
        : "两侧都能正常做功。点「模拟失火」，对比做功时的橙色燃气和活塞位置。"
      : s.failed
        ? s.target +
          " 缸缺少一次做功，" +
          s.previous +
          " 缸到 " +
          s.next +
          " 缸的间隔从两段 60° 变成 120°。"
        : "正常时每隔 60° 有一缸开始做功。试试模拟失火。";
    s.events.forEach(({ n, missing, angle }, i) => {
      const b = cells[i];
      b.setAttribute("aria-pressed", n === s.target);
      b.setAttribute(
        "aria-label",
        n + " 缸 " + angle + "° " + (missing ? "缺失" : "正常"),
      );
      b.classList.toggle("missing", missing);
      b.lastChild.textContent = missing ? "×" : "";
    });
    last = -1;
  }
  function tick(angle) {
    if (!lab.active || last === Math.floor(angle)) return;
    last = Math.floor(angle);
    const s = read();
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
    $("sweep").style.left = 4 + angle / 7.5 + "%";
    $("pistonHeight").value = (s.pin - L + R) / (2 * R);
    $("labPhase").textContent =
      Math.floor(s.phase) +
      "° · " +
      (s.failed && s.phase < 180 ? "失火" : s.stroke);
  }
  window.ATOMLab = Object.freeze({ read, command });
  return {
    exit,
    tick,
    get comparing() {
      return comparing;
    },
    get demo() {
      return demo;
    },
    advance(dt) {
      const s = read();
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
