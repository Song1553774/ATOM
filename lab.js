import { createExperiment } from "./experiment.js";
import { order, L, R } from "./engine.js";
const $ = (id) => document.getElementById(id);
export function mountLab({ snapshot, enter, update }) {
  const lab = createExperiment();
  const read = () => {
    const { angle, playing } = snapshot();
    return { ...lab.read(angle), playing };
  };
  function command(cmd) {
    const was = lab.active;
    if (!lab.command(cmd)) return false;
    const { active, target, start } = read();
    if (active && !was) enter();
    $("labPanel").hidden = !active;
    $("lab").setAttribute("aria-pressed", String(active));
    document.body.classList.toggle("inLab", active);
    if (active) {
      const jump = !was || ["select", "locate"].includes(cmd.action);
      update(
        target,
        jump ? start : null,
        cmd.action === "play"
          ? true
          : cmd.action === "pause" || jump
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
  $("lab").onclick = () => command({ action: lab.active ? "exit" : "open" });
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
    button.onclick = () => command({ action: "select", n });
    $("tracks").append(button);
    return button;
  });
  function draw() {
    const s = read();
    $("labTarget").textContent = String(s.target).padStart(2, "0");
    $("labPanel").classList.toggle("failed", s.failed);
    $("normal").setAttribute("aria-pressed", !s.failed);
    $("failed").setAttribute("aria-pressed", s.failed);
    $("labCount").textContent = s.count + " / 12";
    $("labGap").textContent = s.gap + "°";
    $("seekStart").textContent = "定位 " + s.start + "°";
    $("labResult").textContent = s.failed
      ? s.target +
        " 缸在 " +
        s.start +
        "° 缺失做功。" +
        s.previous +
        " 缸到 " +
        s.next +
        " 缸间隔 120°，活塞仍随曲轴运动。"
      : "每隔 60° 有一缸开始做功。切换失火，观察时序和活塞运动。";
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
  let last = -1;
  function tick(angle) {
    if (!lab.active || last === Math.floor(angle)) return;
    last = Math.floor(angle);
    const s = read();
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
    get fault() {
      return lab.fault;
    },
    get active() {
      return lab.active;
    },
  };
}
