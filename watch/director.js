import * as T from "three";
import { parts, stages, returning, describe } from "./context.js";
import { validSteps } from "./directives.js";
const $ = (id) => document.getElementById(id);
const reverseNotes = [
  "整表归位，恢复拆装前的走时设置。",
  "折回扣翼，让链节重新贴合手腕。",
  "生耳两端伸入表耳孔，锁住表带。",
  "让钢带端节回到表耳之间。",
  "沿三点方向插回柄轴。",
  "前镜与底盖从两侧回到中壳。",
  "先定位刻度环，再将指针装回轴上。",
  "针盘沿表壳轴线对准机芯。",
  "夹板归位后，旋紧固定螺钉。",
  "让宝石轴承与轮轴尖重新对齐。",
  "各轮回到对应的轴位，恢复传动层次。",
  "从轮系开始，按拆解的逆序装回。",
];
const forwardNotes = [
  "观察整表和六点小秒盘。",
  "先打开折叠扣。链节绕销轴展开，释放两侧钢带。",
  "生耳两端向内回缩，解除与表耳的连接。",
  "端节脱离表耳，给表头留出拆装空间。",
  "表冠带着柄轴从三点方向退出。",
  "前镜上移，底盖向后退出，露出针组。",
  "先拔出指针，再移开刻度环，避免遮挡机芯。",
  "看夹板上的宝石轴承，轮轴尖由它支承。",
  "固定螺钉沿轴线旋出。全部松开后，夹板才能抬起。",
  "宝石座随夹板抬起，轴尖留在轮系一侧。",
  "轮系先脱离支承，再错层展开，便于辨认各级传动。",
  "从左到右观察表镜、针盘、中壳、机芯和底盖。",
];
// Overlay the original geometry without changing shared materials or batch membership.
function highlighter(scene, { sources, owners, band, bandMeshes }, redraw) {
  const group = new T.Group();
  scene.add(group);
  const tint = new T.MeshBasicMaterial({
    color: 0x39ffe0,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    toneMapped: false,
  });
  // Expand back faces by a constant number of CSS pixels. The scene depth
  // occludes hidden edges, even on repeated instances of the same geometry.
  const rim = tint.clone();
  rim.side = T.BackSide;
  rim.polygonOffset = false;
  rim.color.setHex(0x65ffe1);
  const pixel = new T.Vector2();
  rim.onBeforeCompile = (shader) => {
    shader.uniforms.pixel = { value: pixel };
    shader.vertexShader = "uniform vec2 pixel;\n" + shader.vertexShader.replace(
      "#include <project_vertex>",
      `#include <project_vertex>
       vec3 n = normalize(normalMatrix * normal);
       vec2 d = n.xy - mvPosition.xy * n.z / mvPosition.z;
       gl_Position.xy += d / max(length(d), .1) * pixel * gl_Position.w;`,
    );
  };
  let fade;
  function reveal() {
    const start = performance.now();
    function step(now) {
      const t = Math.min(1, Math.max(12, now - start) / 180);
      const strength = 1 - (1 - t) ** 3;
      tint.opacity = 0.22 * strength;
      rim.opacity = 0.93 * strength;
      redraw();
      if (t < 1) fade = requestAnimationFrame(step);
    }
    step(start + (matchMedia("(prefers-reduced-motion: reduce)").matches ? 180 : 12));
  }
  const copies = [];
  let part = null;
  // A selection temporarily overrides the director's mark.
  let previewing = false;
  function paint(id, root) {
    cancelAnimationFrame(fade);
    if (id) reveal();
    group.clear();
    copies.length = 0;
    $("view").dataset.highlight = id || "";
    for (const src of sources.get(id) || []) {
      if (root && owners.get(src).root !== root) continue;
      for (const mat of [rim, tint]) {
        const copy = new T.Mesh(src.geometry, mat);
        copy.matrixAutoUpdate = false;
        copy.renderOrder = mat === tint ? 12 : 11;
        group.add(copy);
        copies.push([src, copy]);
      }
    }
  }
  return {
    set(id) {
      part = id;
      $("unmark").hidden = !part;
      if (!previewing) paint(part);
    },
    preview(id, root) {
      previewing = !!id;
      paint(id || part, root);
    },
    get part() {
      return part;
    },
    update() {
      pixel.set(3.6 / innerWidth, 3.6 / innerHeight);
      for (const [src, copy] of copies) {
        copy.visible = band.visible || !bandMeshes.has(src);
        copy.matrix.copy(src.matrixWorld);
        copy.matrixWorldNeedsUpdate = true;
      }
    },
  };
}
export function director(scene, picking, api) {
  const glow = highlighter(scene, picking, api.repaint),
    panel = $("director");
  let captionAt = 0, explanation = "";
  let queue = [],
    active = false,
    paused = false,
    wait = 0,
    voice = false,
    last = "",
    step = "";
  const speech = window.speechSynthesis;
  const chinese = () =>
    speech
      ?.getVoices()
      .find((v) => v.localService && /^zh[-_]CN/i.test(v.lang));
  function voices() {
    $("voice").hidden = !chinese();
  }
  speech?.addEventListener("voiceschanged", voices);
  voices();
  function speak(line) {
    if (!voice || !chinese()) return;
    speech.cancel();
    const utterance = new SpeechSynthesisUtterance(line);
    utterance.voice = chinese();
    utterance.lang = utterance.voice.lang;
    speech.speak(utterance);
  }
  $("voice").onclick = () => {
    voice = !voice;
    $("voice").textContent = voice ? "关闭朗读" : "开启朗读";
    if (voice) speak($("caption").textContent);
    else speech.cancel();
  };
  function stop(freeze = true) {
    if (!active) return;
    if (freeze) api.pause();
    if (voice) speech.cancel();
    queue = [];
    wait = 0;
    paused = false;
    active = false;
    step = "";
    glow.set(null);
    panel.hidden = true;
    document.body.classList.remove("directing");
    api.redraw();
  }
  function speaking() {
    return voice && speech.speaking && performance.now() - captionAt < 9000;
  }
  // Let a short stage remain readable. Speech can finish before the next cue.
  function advanceProgress(t, next, goal) {
    if (!active) return next;
    const i = stages.findLastIndex((s) => t >= s[0]);
    const entering = stages.findLastIndex((s) => next >= s[0]);
    if (i > 0 && i < stages.length - 1 && (entering !== i || next === goal)) {
      if (speaking() || performance.now() - captionAt < 1200) return t;
    }
    return next;
  }
  function show(title, line) {
    if (!active) return;
    const id = glow.part;
    const label = title + (id ? "　·　" + parts[id][0] : "");
    if ($("directTitle").textContent !== label)
      $("directTitle").textContent = label;
    const toggle = paused ? "继续演示" : "暂停演示";
    if ($("nextAction").textContent !== toggle)
      $("nextAction").textContent = toggle;
    $("nextAction").hidden = !paused && !queue.length && !api.busy();
    if (line !== last) {
      captionAt = performance.now();
      last = line;
      $("caption").textContent = line;
      speak(line);
    }
  }
  function pause() {
    if (!active || paused) return;
    paused = true;
    if (voice) speech.cancel();
    api.redraw();
  }
  function resume() {
    paused = false;
    last = "";
    api.redraw();
  }
  function start(steps, source, answer = "") {
    if (!validSteps(steps) || !steps.length) return;
    if (steps[0] === "pause") {
      if (active) pause();
      else api.pause();
      return;
    }
    if (steps[0] === "resume") {
      if (active) resume();
      else api.resume();
      return;
    }
    if (steps.length === 1 && steps[0] === "clear") {
      stop();
      return;
    }
    api.pause();
    explanation = answer;
    queue = [...steps];
    active = true;
    paused = false;
    last = "";
    wait = 0;
    step = "";

    glow.set(null);
    panel.hidden = false;
    document.body.classList.add("directing");
    $("directSource").textContent = source + "　/　同步讲解";
    api.redraw();
  }
  function advance(dt) {
    if (!active || paused || !queue.length || api.busy() || speaking()) return;
    wait -= dt;
    if (wait > 0) return;
    step = queue.shift();
    const [op, id] = step.split(":");
    if (op === "view" && id !== "auto" && api.progress() > 0) {
      queue.unshift(step);
      step = "seek:0";
      api.go(0);
    } else if (op === "seek") api.go(Number(id) / 100);
    else if (op === "view") api.view(id);
    else if (op === "film") {
      if (api.progress() > 0) {
        queue.unshift("film");
        step = "seek:0";
        api.go(0);
      } else api.go(1, true);
    } else if (op === "mark") {
      glow.set(id);
      wait = 1.4;
    } else if (op === "clear") glow.set(null);
    else if (op === "pause") pause();
    else if (op === "resume") resume();
    api.redraw();
  }
  function update(t, reverse, mode, band) {
    glow.update();
    if (!active) return;
    const i = stages.findLastIndex((s) => t >= s[0]);
    const title = $("step").textContent;
    const part = glow.part;
    const still = !api.busy() && !queue.length;
    const label =
      mode === "auto"
        ? reverse && t > 0
          ? returning[i]
          : stages[i][1]
        : title;
    let line =
      mode !== "auto"
        ? $("info").textContent
        : reverse && t > 0
          ? reverseNotes[i]
          : forwardNotes[i];
    if (!band && i > 0 && i <= 3) line = "表带已隐藏，接下来观察表头。";
    if (part && step.startsWith("mark:")) line = still && explanation ? explanation : parts[part][3];
    if (still && mode === "auto" && t > 0 && t < 1) {
      const state = describe({ part, t, band, reverse, running: false });
      const moving = state.state.filter((x) => x.includes("进度"));
      const notes = [state.selectedState, ...moving].filter(Boolean);
      if (notes.length) line = [...new Set(notes)].join("，") + "。" + line;
    }
    if (part && ["pin", "clasp", "link"].includes(part) && (!band || t >= 0.29))
      line = "表带当前不可见。装回整表并显示表带后即可观察。";
    show((paused ? "已暂停 · " : "") + label, line);
  }
  $("stopGuide").onclick = () => stop();
  $("unmark").onclick = () => {
    glow.set(null);
    api.redraw();
  };
  $("nextAction").onclick = () => (paused ? resume() : pause());
  return {
    preview(id, root) {
      glow.preview(id, root);
      api.redraw();
    },
    start,
    stop,
    pause,
    advance,
    advanceProgress,
    update,
    get active() {
      return active;
    },
    get paused() {
      return paused;
    },
    get part() {
      return glow.part;
    },
  };
}
