import { liveStage, renderBudget, holdPreview } from "./live-stage.js";
import { finishBells, finishSurface, turnedAlloy } from "./film-studio.js";
import { firingDisplay } from "./firing.js";
import { engineDemo } from "./engine-demo.js";
import { strokeGuide } from "./stroke-ui.js";
import { createComparison } from "./comparison.js";
import { mountLab } from "./lab.js";
import { installReportButton, downloadCsv } from "./report-dialog.js";
import { openSavedReport } from "./report-library.js";
import { recorder } from "./report-store.js";
import { assistant } from "./assistant.js";
import { parts } from "./commands.js";
import {
  dollyBack,
  returnStart,
  wideArrival,
  filmDuration,
} from "./opening.js";
import { assemblyGuides } from "./guides.js";
import { inspector } from "./inspect.js";
import { steps, lastStep, layout } from "./assembly.js";
import { lens } from "./lens.js";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { studio } from "./studio.js";
import { engine, interactiveFinish } from "./model.js";
import { state, colors, stages, order } from "./engine.js";
import {
  freezeSnapshot,
  buildCsv,
  csvFileName,
} from "./report.js";
const $ = (id) => document.getElementById(id),
  host = $("stage"),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(31, 1, 0.1, 320);
$("error").hidden = false;
const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
host.append(renderer.domElement);

const floor = studio(scene, renderer);
const showFiring = firingDisplay(scene);
const expose = lens(renderer, scene, camera);
const bell = turnedAlloy();
let prepared;
const move = engine(scene, (finishes) => {
  interactiveFinish();
  for (const mat of finishes) {
    finishSurface(mat, false, true);
    if (mat.vertexColors) mat.color.setHex(0xffc97c);
  }
  prepared = expose.prepare([...finishes, bell]);
});
const controls = new OrbitControls(camera, renderer.domElement);
move(0, 0, 1);
finishBells(scene, bell);
const budget = renderBudget(renderer),
  journey = liveStage(camera, host);
controls.enablePan = false;
controls.maxPolarAngle = Math.PI * 0.492;
controls.enableDamping = true;
controls.autoRotateSpeed = 1.15;
let a = 0,
  playing = true,
  selected = 1,
  mode = "home",
  e = 0,
  view = "reset",
  goal = null;
const inspect = inspector(scene, camera, host, () => (redraw = true));
let destination = 0,
  guided = false,
  previousStage = -1;
const tag = $("marker"),
  loc = new T.Vector3();
let anchor,
  redraw = true;
controls.addEventListener("change", () => (redraw = true));
let filmActive = false,
  filmStart = 0,
  rail,
  returnWide;
let pickedPoint = null;
let focusOffset = 0,
  iris = 0;
function stopFilm() {
  filmActive = false;

  $("film").textContent = "播放开场";
  document.body.classList.remove("screening");
  goal = null;
}
function playFilm() {
  stopFilm();
  filmActive = true;
  document.body.classList.add("screening");
  $("film").textContent = "结束开场";
  $("theme").value = "obsidian";
  floor.theme("obsidian");
  redraw = true;
  orbit(false);
  setMode("home");
  e = 0;
  fit("reset", true);

  filmStart = null;
  buildRail();
}
function buildRail() {
  const initial = camera.position.clone();
  const wide = controls.target.clone();
  const scale = Math.max(1, 0.85 / camera.aspect);
  const shot = (target, offset) =>
    new T.Vector3(...target).addScaledVector(new T.Vector3(...offset), scale);
  const shots = [
    [initial, wide],
    [shot([0.3, 1.45, 1.4], [7.6, 3.7, 10]), new T.Vector3(0.3, 1.45, 1.4)],
    [shot([1, 1.7, 3.2], [2, 0.9, 5.3]), new T.Vector3(1, 1.7, 3.2)],
    [
      shot([0.45, 1.95, 3.2], [0.42, 0.45, 4.25]),
      new T.Vector3(0.45, 1.95, 3.2),
    ],
    [shot([0.7, 3.55, 2.9], [0.75, 2.75, 5.2]), new T.Vector3(0.7, 3.55, 2.9)],
    [
      shot([1.05, 3.72, 2.82], [0.65, 2.4, 3.65]),
      new T.Vector3(1.05, 3.72, 2.82),
    ],
  ];
  returnWide = dollyBack(...shots[shots.length - 1], initial, wide);
  rail = [0, 1].map(
    (i) => new T.CatmullRomCurve3(shots.map((pair) => pair[i])),
  );
}
function advanceFilm(t) {
  filmStart ??= t;
  const elapsed = Math.max(0, (t - filmStart) / 1000);
  if (elapsed >= returnStart) {
    returnWide(elapsed, camera.position, controls.target);
    focusOffset = 0;
    view = elapsed >= wideArrival - 0.6 ? "reset" : "loom";
    $("shot").value = view;
    if (elapsed >= filmDuration) stopFilm();
    return;
  }
  // Pull from the rear header onto the nearest weld, then up to the harness.
  const ramp = (a, b) => T.MathUtils.smootherstep(elapsed, a, b);
  focusOffset =
    1.15 * ramp(1.8, 3.4) -
    1.36 * ramp(3.2, 4.65) +
    0.88 * ramp(6.5, 7.7) -
    0.96 * ramp(7.6, 9.8) +
    0.29 * ramp(9.9, 11);
  // Cubic Hermite timing: ease into the macro shot, drift across it and rise toward the loom.
  const keys = [
    [0, 0, 0],
    [3.6, 0.4, 0.08],
    [5.25, 0.52, 0.038],
    [6.6, 0.6, 0.09],
    [8.8, 0.9, 0.092],
    [11, 1, 0],
  ];
  let i = 1;
  while (i < keys.length - 1 && elapsed > keys[i][0]) i++;
  const [a, x, u] = keys[i - 1],
    [b, y, v] = keys[i],
    h = b - a,
    r = Math.min(1, (elapsed - a) / h);
  const progress =
    x + (y - x) * r * r * (3 - 2 * r) + h * r * (1 - r) * (u * (1 - r) - v * r);
  rail[0].getPoint(progress, camera.position);
  rail[1].getPoint(progress, controls.target);
  view = elapsed < 2 ? "reset" : elapsed < 6.7 ? "header" : "loom";
  $("shot").value = view;
}
$("film").onclick = () => (filmActive ? stopFilm() : playFilm());
for (const event of ["pointerdown", "wheel", "keydown", "change"])
  document.addEventListener(
    event,
    (ev) => {
      if (filmActive && ev.target !== $("film")) stopFilm();
    },
    { capture: true, passive: true },
  );
const modes = ["home", "cut", "expand"];
let tracking = null;
const detailCenter = new T.Vector3(),
  followDelta = new T.Vector3();
function fit(v, instant = false, duration = 1050) {
  inspect.clear();
  redraw = true;
  guided = false;
  pickedPoint = null;
  view = v;
  const open = mode === "expand";
  const studioView = !open && mode==="home" && v==="reset" && !filmActive && innerWidth>900 && innerHeight>=580 && $("assistant").hidden;
  const spread =
    open && e * lastStep > 9
      ? 1.48
      : mode === "cut" && v === "reset"
        ? 0.88
        : 1;
  const d =
    (spread *
      Math.max(
        open ? 18.4 : v === "top" ? 12.8 : studioView ? 10.8 : 12.5,
        (open ? 25 : studioView ? 14.9 : 15.7) / camera.aspect,
      )) /
    0.554;
  controls.minDistance = 4;
  controls.maxDistance = Math.max(d, Math.min(48, d * 2));
  const target = new T.Vector3(0, open ? 2.8 : 1.34, 0);
  const shots = {
    loom: {
      target: [1.05, 3.72, 2.82],
      direction: [0.18, 0.65, 1],
      distance: 4.2,
    },
    intake: {
      target: [1.1, 4.6, 1.2],
      direction: [0.54, 0.65, 1],
      distance: 8.6,
    },
    header: {
      target: [0.85, 1.55, 3.13],
      direction: [0.46, 0.13, 1],
      distance: 8.3,
    },
    drive: {
      target: [5.0, 1.53, 0],
      direction: [1, 0.21, 0.43],
      distance: 9.1,
    },
  };
  const cut = mode === "cut";
  tracking = cut ? move.details[selected]?.[v] : null;
  for (const opt of $("shot").options)
    if (opt.value.endsWith("Detail")) opt.hidden = !cut;
  if (tracking) {
    const side = selected > 6 ? 1 : -1;
    const towardCenter = (selected - 1) % 6 < 3 ? -1 : 1;
    const [direction, distance] = {
      pistonDetail: [[towardCenter * 0.52, 0.31, side], 2.96],
      camDetail: [[towardCenter * 0.48, 0.18, side], 1.95],
      rodDetail: [[towardCenter * 0.23, 0.015, side], 3.7],
    }[v];
    controls.minDistance = 0.96;
    shots[v] = {
      target: tracking.getWorldPosition(detailCenter).toArray(),
      direction,
      distance,
    };
  }
  if (cut) {
    shots.loom.target = [0.98, 3.07, 1.96];
    shots.loom.direction = [0.36, 0.05, 1];
    shots.loom.distance = 4.95;
    shots.drive.distance = 11.6;
    shots.drive.direction = [1, 0.2, 0.52];
    shots.header.target = [1, 0.23, 0.64];
    shots.intake.target = [1, 3.5, 2.15];
    shots.intake.distance = 6.7;
  }
  if (open) {
    const p = layout(e);
    shots.intake.target[1] += 3.81 * p.intake;
    shots.intake.target[2] += 2.2 * p.intake;
    shots.header.target[0] += 14 * p.stow;
    shots.header.target[1] -= 1.65 * p.exhaust;
    shots.header.target[2] += 2.86 * p.exhaust;
    shots.loom.target[1] += 0.58 * p.loom;
    shots.loom.target[2] += 3.82 * p.loom;
    shots.drive.target[0] += 2.21 * p.drive;
  }
  const labels = {
    loom: cut ? "气门弹簧" : "线束与紧固件",
    intake: cut ? "凸轮机构" : "进气特写",
    header: cut ? "曲柄连杆" : "排气焊道",
  };
  for (const [value, label] of Object.entries(labels))
    $("shot").querySelector('option[value="' + value + '"]').textContent =
      label;
  const close = shots[v];
  if (close) target.set(...close.target);
  const pos = new T.Vector3(
    ...(close?.direction ??
      { reset: studioView ? [0.75,0.465,1] : [0.96, 0.47, 1], front: [1, 0, 0], top: [0, 1, 0.001] }[v]),
  )
    .setLength(close ? close.distance * Math.max(1, 0.85 / camera.aspect) : d)
    .add(target);

  $("shot").value = v;
  glide(pos, target, duration, instant);
}
function glide(pos, target, duration, instant = false) {
  const from = new T.Spherical().setFromVector3(
    camera.position.clone().sub(controls.target),
  );
  const to = new T.Spherical().setFromVector3(pos.clone().sub(target));
  to.theta =
    from.theta +
    Math.atan2(
      Math.sin(to.theta - from.theta),
      Math.cos(to.theta - from.theta),
    );
  goal = {
    from,
    to,
    target,
    start: controls.target.clone(),
    duration,
    time: performance.now(),
  };

  if (instant) {
    camera.position.copy(pos);
    controls.target.copy(target);
    controls.update();
    goal = null;
  }
}
new ResizeObserver(() => {
  const w = host.clientWidth,
    h = host.clientHeight;
  if (!w || !h) return;
  redraw = true;
  // Limit HDR/MSAA allocation on high-DPI displays without reducing 1080p playback.
  budget.resize(w,h);
  const oldAspect = camera.aspect;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (tutorial.active) return;
  // Opening the procedure panel resizes the stage. fit() cancels guided travel,
  // so preserve the shot and its timing while adapting to the new aspect.
  if (mode === "expand" && guided) {
    if (previousStage > 0) {
      const scale = guideScale(camera.aspect) / guideScale(oldAspect);
      if (goal) goal.to.radius *= scale;
      else
        camera.position
          .sub(controls.target)
          .multiplyScalar(scale)
          .add(controls.target);
    }
    return;
  }
  if (filmActive) {
    fit("reset", true);
    buildRail();
  } else if (lab.active && !lab.comparing) labCamera(!!lab.fault, true);
  else if (!$("inspection").hidden || inspect.solo || inspect.canFloat)
    redraw = true;
  else fit(view, true);
}).observe(host);
$("theme").onchange = () => {
  floor.theme($("theme").value);
  redraw = true;
};
$("shot").onchange = () => {
  const shot = $("shot").value;
  if (mode === "expand") destination = e * lastStep;

  orbit(false);
  fit(shot);
};
controls.addEventListener("start", () => {
  guided = false;
  goal = null;
});
for (const v of ["reset", "front", "top"])
  $(v).onclick = () => {
    orbit(false);
    if (lab.active && v === "reset") labCamera(!!lab.fault);
    else fit(v);
  };
host.ondblclick = () => {
  if (!walkthrough.active) $("reset").click();
};
function orbit(value) {
  controls.autoRotate = value;
  $("orbit").classList.toggle("active", value);
}
$("orbit").onclick = () => orbit(!controls.autoRotate);

$("timeline").max = lastStep;
const assemblyRate = $("assemblyRate");
const stageShots = [
  [
    [0, 1.4, 0],
    [13, 8, 16],
  ],
  [
    [1, 4.1, 3.5],
    [1.4, 4, 6.4],
  ],
  [
    [0, 5.8, 0],
    [10, 6, 12],
  ],
  [
    [1, 2, 4.45],
    [3, 1.7, 10],
  ],
  [
    [5.9, 1.8, 0],
    [12, 3, 5],
  ],
  [
    [1, 3.66, 3.14],
    [1.55, 2.28, 4.18],
  ],
  [
    [0, 4.5, 2.8],
    [10, 5, 14],
  ],
  [
    [0, 3.85, 1.9],
    [7, 4, 12],
  ],
  [
    [0, 4.13, 6.7],
    [5, 4, 11],
  ],
  [
    [1, 3.76, 6.88],
    [1.15, 0.95, 4.1],
  ],
  [
    [0, -0.6, 0],
    [9, 2, 18],
  ],
  [
    [0, -1, 0],
    [2.5, -1.7, 9],
  ],
  [
    [0, 3.3, 1.8],
    [7, 6, 15],
  ],
  [
    [1.2, 5.55, 3.45],
    [2.1, 0.32, 7.2],
  ],
  [
    [0, 4.1, 2.7],
    [3, 2, 9],
  ],
  [
    [0, -1, 0],
    [4, 0.9, 13],
  ],
  [
    [0, -1.55, 0],
    [4, 1.3, 12.5],
  ],
];
const durations = [
  1, 3.6, 2.65, 3.2, 2.65, 4, 2.75, 3.65, 4.6, 5.6, 4.8, 4.2, 5.2, 4.1, 4.2,
  4.1, 5,
];
function guideScale(aspect) {
  return Math.max(1, 1.34 / aspect);
}
function guide(stage, remaining = 0) {
  const [at, offset] = stageShots[stage];
  const target = new T.Vector3(...at);
  const pos = new T.Vector3(...offset)
    .multiplyScalar(guideScale(camera.aspect))
    .add(target);
  const seconds = remaining * durations[stage];
  if (stage >= 8 && seconds > 1.7) {
    // Establish the next working plane, then carry a smaller push through the release.
    glide(pos, target, seconds * 1000);
    goal.arrival = Math.min(
      0.76,
      (stage === 10 || stage === 12 ? 1.9 : 1.42) / seconds,
    );
    goal.follow =
      (destination < e * lastStep ? -1 : 1) *
      (stage === 12 ? 1.16 : stage === 16 ? -0.75 : 0);
  } else glide(pos, target, stage === 1 || stage === 5 ? 1300 : 1550);
  // Only moving operations drive the camera clock. Direct jumps and
  // inspection shots keep their regular transition time.
  if (remaining > 0) goal.assemblyMs = 0;
}
const guides = assemblyGuides(scene, move.paths);
let linesOn = true;
$("lines").onclick = () => {
  linesOn = !linesOn;
  $("lines").setAttribute("aria-pressed", linesOn);
  redraw = true;
};
steps.forEach(([label], i) => $("jump").add(new Option(i + "　" + label, i)));
$("jump").onchange = () => {
  const step = +$("jump").value;
  $("shot").value = "reset";
  $("jump").blur();
  curtain();
  inspect.clear();
  orbit(false);
  guided = false;
  e = step / lastStep;
  destination = step;
  pickedPoint = null;
  redraw = true;
  guide(step);
};
function curtain() {
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
    renderer.domElement.animate(
      [
        { opacity: 0.1, filter: "blur(9px)" },
        { opacity: 1, filter: "blur(0px)" },
      ],
      { duration: 580, easing: "ease-out" },
    );
}
function floatPart() {
  if (inspect.solo) {
    returnFromSolo();
    return;
  }
  const stage = Math.max(8, Math.ceil(e * lastStep));
  const pool = move.paths.filter((p) => p.stage === stage);
  if (!inspect.canFloat) {
    const chosen =
      pool.find((p) => p.part.parent.userData.n === selected) ??
      pool[Math.floor(pool.length / 2)];
    if (!chosen) return;
    inspect.select(chosen.part, chosen.part.getWorldPosition(new T.Vector3()));
  }
  destination = e * lastStep;
  guided = false;
  orbit(false);
  pickedPoint = null;
  const { radius: size, wide } = inspect.isolate();
  const at = new T.Vector3(0, 2, 0);
  const dist = Math.max(
    0.64,
    (size * 4.55) / Math.min(wide ? 1.8 : 1, camera.aspect),
  );
  controls.minDistance = 0.28;
  controls.maxDistance = Math.max(48, dist * 1.4);
  const offset = new T.Vector3(wide ? 0.42 : 0.88, 0.26, 1).setLength(dist);
  glide(at.clone().add(offset.clone().multiplyScalar(1.36)), at, 0, true);
  glide(at.clone().add(offset), at, 1200);
  curtain();
  redraw = true;
}
function returnFromSolo() {
  inspect.clear();
  controls.minDistance = 1.1;
  guide(Math.ceil(e * lastStep));
  curtain();
  redraw = true;
}
$("float").onclick = floatPart;
window.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape" && !$("inspection").hidden && $("assistant").hidden &&
      !document.querySelector("dialog[open]")) dismissPart();
});

let pendingBolt = null;
function travel(to) {
  pendingBolt = null;
  inspect.clear();
  orbit(false);
  pickedPoint = null;
  redraw = true;
  $("shot").value = "reset";
  guided = true;
  previousStage = -1;
  destination = T.MathUtils.clamp(to, 0, lastStep);
}
let section = 0;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
function setMode(next, animate = false) {
  if (next !== "cut") lab.exit();
  if (next === 'expand' && document.body.classList.contains('monitoring')) $('monitor').click();
  mode = next;
  document.body.classList.toggle("disassembling",next==="expand");
  document.body.classList.toggle("sectioned", next === "cut");
  floor.section(next === "cut");
  const open = mode === "expand";
  $("procedure").hidden = !open;
  document.querySelector("footer").hidden = open;
  controls.maxPolarAngle = Math.PI * (open ? 0.62 : 0.492);
  if (open) playing = false;
  modes.forEach((id) => $(id).classList.toggle("active", id === mode));
  fit("reset", false, 1350);
  if (open && e < 1) travel(lastStep);
  else if (open) destination = lastStep;
  else destination = 0;
  // Direct lesson and inspection commands need the requested geometry immediately.
  if (!animate) section = Number(next === "cut" && e === 0);
}
$("auto").onclick = () => {
  if (Math.abs(destination - e * lastStep) > 0.0001) {
    destination = e * lastStep;
    goal = null;
    guided = false;
  } else {
    if (e === 1) e = 0;
    travel(lastStep);
  }
};
$("next").onclick = () => travel(Math.floor(e * lastStep + 0.0001) + 1);
$("back").onclick = () => travel(Math.ceil(e * lastStep - 0.0001) - 1);
$("reverse").onclick = () => travel(0);
$("timeline").oninput = () => {
  const wasSolo = inspect.solo;
  pickedPoint = null;
  inspect.clear();
  goal = null;
  guided = false;
  destination = +$("timeline").value;
  e = destination / lastStep;
  if (wasSolo) guide(Math.ceil(destination));
  redraw = true;
};
function dismissPart() {
  if (inspect.solo) return returnFromSolo();
  inspect.clear();
  pickedPoint = null;
  redraw = true;
}
$("dismiss").onclick = dismissPart;

modes.forEach((id) => ($(id).onclick = () => setMode(id, true)));
$("play").onclick = () => {
  redraw = true;
  if (mode === "expand") setMode("cut");
  playing = !playing;
};
$("step").onclick = () => {
  playing = false;
  redraw = true;
  if (mode === "expand") setMode("cut");
  a = (Math.floor(a / 60) * 60 + 60) % 720;
};
function syncAngleReadout() {
  if (status !== Math.floor(a)) {
    status = Math.floor(a);
    $("angle").value = status;
    $("angle").style.setProperty("--progress", status / 7.2 + "%");
    $("angle").parentNode.style.setProperty("--sweep", status / 3 + "deg");
    $("deg").textContent = status + "°";
  }
}
$("angle").oninput = () => {
  playing = false;
  redraw = true;
  if (mode === "expand") setMode("cut");
  a = +$("angle").value;
  syncAngleReadout();
};
const dialog = document.querySelector("dialog");
$("help").onclick = () => dialog.showModal();
$("close").onclick = () => dialog.close();
$("full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
const buttons = Array.from({ length: 12 }, (_, i) => {
  const b = document.createElement("button");
  b.textContent = String(i + 1).padStart(2, "0");
  b.onclick = () => {
    inspect.clear();
    redraw = true;
    selected = i + 1;
    if (tracking) fit(view, false, 1150);
  };
  $("cylinders").append(b);
  return b;
});
const ray = new T.Raycaster();
let start;
host.onpointerdown = (ev) => {
  if (walkthrough.active) return;
  start = ev.isPrimary && ev.button === 0 ? [ev.clientX, ev.clientY, ev.pointerId] : null;
};
host.onpointermove = (ev) => {
  if (start && Math.hypot(ev.clientX - start[0], ev.clientY - start[1]) > 4)
    start = null;
};
host.onpointercancel = () => { start = null; };
host.onpointerup = (ev) => {
  if (walkthrough.active || lab.comparing || ev.target.closest("#marker")) return;
  if (inspect.solo) return;
  const down = start;
  start = null;
  if (!down || down[2] !== ev.pointerId ||
      Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) > 4) return;
  const r = host.getBoundingClientRect();
  if (lab.active) {
    anchor.getWorldPosition(loc).project(camera);
    const dist = Math.hypot(
      ev.clientX - r.x - ((loc.x + 1) * r.width) / 2,
      ev.clientY - r.y - ((1 - loc.y) * r.height) / 2,
    );
    if (
      dist <
      Math.max(13, r.height / camera.position.distanceTo(controls.target))
    ) {
      lab.inspectCylinder(selected);
      return;
    }
  }
  ray.setFromCamera(
    {
      x: ((ev.clientX - r.x) * 2) / r.width - 1,
      y: 1 - ((ev.clientY - r.y) * 2) / r.height,
    },
    camera,
  );
  const hits = ray.intersectObjects(
    scene.children.filter(
      (o) => o.visible && o.isInstancedMesh && o.userData.source,
    ),
    false,
  );
  if (lab.active) {
    for (const hit of hits) {
      let part = hit.object.userData.source[hit.instanceId];
      while (part && !part.userData.n) part = part.parent;
      if (part) {
        lab.inspectCylinder(part.userData.n);
        break;
      }
    }
    return;
  }
  redraw = true;
  if (!hits.length) {
    inspect.clear();
    pickedPoint = null;
    return;
  }
  tracking = null;
  const result = inspect.pick(hits[0]);
  if (!result) return;
  // Selection is independent of zoom, rotation and shaft playback.
  goal = null;
  pickedPoint = null;
  slow = null;
  orbit(false);
  guided = false;
  destination = mode === "expand" ? e * lastStep : 0;
  selected = result.cylinder ?? selected;
};
$("partZoom").onclick = () => {
  if (inspect.solo || $("inspection").hidden) return;
  if (inspect.joint && mode === "expand") return closeup(inspect.joint);
  playing = false;
  orbit(false);
  tracking = null;
  const target = inspect.position().clone();
  const offset = camera.position.clone().sub(controls.target);
  const distance = Math.max(1.1, camera.position.distanceTo(target) * 0.48);
  controls.minDistance = 1.1;
  pickedPoint = target;
  glide(offset.setLength(distance).add(target), target, 540, reducedMotion.matches);
  redraw = true;
};
let slow = null;
function closeup(j) {
  slow = null;
  pendingBolt = null;
  destination = e * lastStep;
  guided = false;
  orbit(false);
  inspect.select(j.fastener);
  const origin = j.fastener.getWorldPosition(new T.Vector3());
  const axis = new T.Vector3(0, 1, 0).transformDirection(
    j.fastener.matrixWorld,
  );
  const target = origin.clone().addScaledVector(axis, j.travel * 0.55);
  const side = Math.sign(origin.z) || 1;
  const offset = axis
    .clone()
    .multiplyScalar(0.74)
    .add(new T.Vector3(0.48, 0.28, side * 0.81));
  controls.minDistance = 1.1;
  pickedPoint = target;
  glide(
    target.clone().add(offset.setLength(1.7 / Math.min(1, camera.aspect))),
    target,
    1300,
    reducedMotion.matches,
  );
  redraw = true;
}
function seek(j) {
  const t = e * lastStep;
  if (t >= j.start && t <= j.end) return closeup(j);
  travel(t < j.start ? j.start : j.end);
  pendingBolt = j;
}
$("seekBolt").onclick = () => seek(inspect.joint);
$("macro").onclick = () => {
  const t = e * lastStep;
  const distance = (j) => Math.max(j.start - t, t - j.end, 0);
  const nearest = move.joints.reduce((best, j) => {
    const d = distance(j) - distance(best);
    if (Math.abs(d) > 1e-6) return d < 0 ? j : best;
    return j.fastener.matrixWorld.elements[14] >
      best.fastener.matrixWorld.elements[14]
      ? j
      : best;
  });
  seek(nearest);
};
$("fasten").onclick = () => (slow = { joint: inspect.joint, dir: -1 });
$("extract").onclick = () => (slow = { joint: inspect.joint, dir: 1 });
$("turn").oninput = () => {
  slow = null;
  const j = inspect.joint;
  if (!j) return;
  destination = T.MathUtils.lerp(j.start, j.end, +$("turn").value / 1000);
  e = destination / lastStep;
  redraw = true;
};
function showBolt(j) {
  const { turns, resistance, clear } = j.state;
  const u = (e * lastStep - j.start) / (j.end - j.start);
  const editable = u >= -1e-6 && u <= 1.000001;
  $("socket").hidden = false;
  $("seekBolt").hidden = editable;
  $("fine").hidden = !editable;
  $("extract").disabled = u >= 1 - 1e-6;
  $("fasten").disabled = u <= 1e-6;
  const status = clear
    ? "已离孔"
    : turns >= 2.99999
      ? "已脱扣"
      : turns > 0
        ? "啮合中"
        : "已紧固";
  $("boltState").textContent =
    status +
    " · " +
    turns.toFixed(2) +
    " 圈 · 模拟扭矩 " +
    Math.round(resistance * 100) +
    "%";
  $("load").value = resistance;
  $("turn").value = Math.round(u * 1000);
  $("turn").style.setProperty("--progress", +$("turn").value / 10 + "%");
}
const desc = [
  "燃气推动活塞下行，带动曲轴旋转。",
  "排气门开启，活塞上行排出废气。",
  "进气门开启，活塞下行吸入新鲜气体。",
  "两侧气门关闭，活塞上行压缩混合气。",
];
let last = performance.now(),
  prev = "",
  status = "",
  lastGeometry = "";

let compareScene;
function labCamera(focus, instant = false) {
  orbit(false);
  tracking = null;
  view = "reset";
  if(window.frameElement?.hasAttribute("data-physics") && window.frameElement?.dataset.macro==="yes"){
    const group=move.details[selected].pistonDetail.parent.parent;
    group.updateWorldMatrix(true,false);
    const target=group.localToWorld(new T.Vector3(0,2.25,0));
    const sight=new T.Vector3(.30,.69,selected<=6?-1:1).normalize();
    controls.minDistance=2;
    glide(sight.multiplyScalar(Math.max(6.1,6.1/camera.aspect)).add(target),target,1,true);
    return;
  }
  const center = new T.Vector3(0, 1.93, 0);
  if (focus)
    center.x =
      move.details[selected].pistonDetail.getWorldPosition(loc).x * 0.16;
  const distance = Math.max(17.4, 24.6 / camera.aspect) * (focus ? 0.94 : 1);
  controls.maxDistance = Math.max(48, distance * 1.5);
  controls.minDistance = 3;
  const eye = new T.Vector3(0.034, 1, 0.165).setLength(distance).add(center);
  glide(
    eye,
    center,
    1050,
    instant || matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
}

const archive = recorder("engine", captureExperiment);
const exportApi = { archive, report: openReport, csv: () => exportCsv(atomSnapshot()) };
const lab = mountLab({
  export: exportApi,
  focus: labCamera,
  snapshot: () => ({ angle: a, playing }),
  enter() {
    if (!$("assistant").hidden) $("hideAI").click();
    stopFilm();
    orbit(false);
    pendingBolt = slow = null;
    e = 0;
    setMode("cut");
  },
  update(n, angle, play) {
    selected = n;
    if (angle !== null) a = angle;
    if (play !== null) playing = play;
    if (tracking && !lab.comparing) fit(view);
    redraw = true;
  },
});
// TASK-014 离线报告与 CSV 导出：冻结同一份快照，导出不发网络请求。
function atomSnapshot() {
  return freezeSnapshot({
    read: () => window.ATOMLab.read(),
    records: window.ATOMLab.records,
    lesson:
      window.ATOMTeaching && typeof window.ATOMTeaching.snapshot === "function"
        ? window.ATOMTeaching.snapshot()
        : null,
  });
}
function exportCsv(snap) {
  downloadCsv(buildCsv(snap), csvFileName(snap));
}
function captureExperiment(explicit) {
  const snap = atomSnapshot();
  let frameImage = null;
  try {
    renderer.render(scene, camera);
    frameImage = explicit ? renderer.domElement.toDataURL("image/png") : renderer.domElement.toDataURL("image/jpeg",0.74);
  } catch {
    frameImage = null;
  }
  return {snap, image: frameImage};
}
function openReport() {
  openSavedReport(archive.view());
}
installReportButton($("ask"), openReport);
const walkthrough = strokeGuide({
  renderer,
  scene,
  move,
  teachCylinder: lab.teachCylinder,
  enter(n) {
    lab.exit();
    stopFilm();
    slow = pendingBolt = null;
    orbit(false);
    playing = false;
    selected = n;
    e = destination = 0;
    setMode("cut");
    redraw = true;
  },
  redraw(angle) {
    a = angle;
    redraw = true;
  },
  leave() {
    playing = false;
    redraw = true;
    fit("reset", reducedMotion.matches, 680);
  },
});
const updateAssistant = assistant({
  getPart: () => inspect.getPart(move.details[selected].pistonDetail.parent),
  highlight: inspect.emphasize,
  canZoom: () => !inspect.solo,
  guide: walkthrough,
  assembly:()=>tutorial.start("engine"),
  teachLab: lab.teach,
  current: () => selected,
  snapshot: () => ({
    angle: a,
    step: e * lastStep,
    mode,
    view,
    playing,
    selection: $("inspection").hidden ? null : $("name").textContent,
  }),
  freeze(angle) {
    playing = false;
    a = angle;
    redraw = true;
  },
  locate(kind, n) {
    stopFilm();
    slow = pendingBolt = null;
    orbit(false);
    selected = n;
    playing = false;
    const exterior = ["fly", "belt"].includes(kind);
    setMode(exterior ? "home" : "cut");
    if (e !== 0) {
      e = destination = 0;
    }
    anchor = move(a, 0, n, !exterior);
    lastGeometry = "";
    let part;
    for (const batch of scene.children) {
      for (const obj of batch.userData.source ?? []) {
        let found, id;
        for (let parent = obj; parent; parent = parent.parent) {
          if (parent.userData.part === kind) found = parent;
          id ??= parent.userData.n;
        }
        if (found && (!id || id === n)) {
          part = found;
          break;
        }
      }
      if (part) break;
    }
    if (!part) return;
    const hit = inspect.select(part, part.getWorldPosition(new T.Vector3()));
    if (!hit) return;
    const eye = new T.Vector3(
      kind === "fly" ? -1 : n === 1 || n === 7 ? -0.38 : 0.35,
      0.4,
      n > 6 ? 1 : -1,
    ).setLength(Math.max(3, hit.radius * 4.8) / Math.min(camera.aspect, 1));
    controls.minDistance = 0.5;
    glide(eye.add(hit.target), hit.target, 950);
    redraw = true;
  },

  project(n, pin) {
    move.details[n].pistonDetail.getWorldPosition(loc).project(camera);
    pin.hidden =
      Math.abs(loc.z) > 1 || Math.abs(loc.x) > 1 || Math.abs(loc.y) > 1;
    pin.style.left = (loc.x + 1) * 50 + "%";
    pin.style.top = (1 - loc.y) * 50 + "%";
  },
  stop() {
    destination = e * lastStep;
    guided = false;
    goal = null;
  },
  begin(p) {
    if (p.action === "pause" || p.action === "play") {
      if (mode === "expand" || e !== 0)
        return { message: "拆解期间不能运行曲轴，请先回装。" };
      playing = p.action === "play";
      return {
        ok: true,
        message: playing
          ? "已继续运转。"
          : "曲轴已暂停，可拖动角度查看各缸状态。",
      };
    }
    let part;
    if (p.action === "inspect") {
      part = move.paths.find(
        ({ part }) =>
          part.userData.part === p.part &&
          (p.n === null || part.parent.userData.n === p.n),
      )?.part;
      if (!part) return { message: "当前模型中未找到该零件。" };
    }
    stopFilm();
    slow = pendingBolt = null;
    orbit(false);
    selected = p.n ?? p.a ?? selected;
    if (part) {
      setMode("expand");
      travel(parts[p.part]);
      return {
        ok: true,
        part,
        message:
          "正在按装配顺序移动到第 " +
          parts[p.part] +
          " 步 · " +
          steps[parts[p.part]][0] +
          "。到位后将高亮并悬浮展示。",
      };
    }
    setMode(p.action === "home" ? "home" : "cut");
    if (p.action === "compare") {
      // Cylinder axes retain their longitudinal coordinates throughout disassembly.
      const axisX = (n) =>
        move.details[n].pistonDetail.getWorldPosition(new T.Vector3()).x;
      const x1 = axisX(p.a),
        x2 = axisX(p.b);
      const samePin = Math.abs(p.a - p.b) === 6;
      const target = new T.Vector3((x1 + x2) / 2, 2, 0);
      const eye = samePin
        ? new T.Vector3(-Math.sign(target.x) * 0.27, 1, 0.08)
        : new T.Vector3(0.035, 1, 0.43);
      const distance = Math.max(
        11.8,
        (samePin ? 13 : (Math.abs(x1 - x2) + 3.5) * 2.3) / camera.aspect,
      );
      controls.maxDistance = Math.max(controls.maxDistance, distance * 1.2);
      glide(eye.setLength(distance).add(target), target, 1350);
    }
    playing = true;
    return {
      ok: true,
      message: p.action === "home" ? "已切回整机。" : "已进入剖视。",
    };
  },
  focus(part, solo) {
    if (solo) {
      if (!inspect.canFloat || inspect.solo) return false;
      floatPart();
      return true;
    }
    const hit = inspect.select(part, part.getWorldPosition(new T.Vector3()));
    if (!hit || !inspect.canFloat) return false;
    guided = false;
    controls.minDistance = 0.28;
    const eye = new T.Vector3(0.65, 0.24, 1).setLength(
      Math.max(1, (hit.radius * 5) / Math.min(camera.aspect, 1)),
    );
    glide(eye.add(hit.target), hit.target, 1050);
    redraw = true;
    return true;
  },
});

const tutorial = engineDemo({
  move,
  shots: stageShots,
  camera,
  controls,
  angle: () => a,
  selected: () => selected,
  entryStep: () => Math.max(0, Math.ceil(e * lastStep) - 1),
  endStrokes: () => walkthrough.stop(),
  enter() {
    stopFilm();
    orbit(false);
    if (!lab.active) inspect.clear();
    goal = tracking = null;
    redraw = true;
  },
  redraw() {
    redraw = true;
  },
  leave() {
    lastGeometry = "";
    floor.position(e);
    redraw = true;
  },
  practice(key, n) {
    if (key === "fault") lab.teachCylinder(n);
    else $("expand").click();
  },
});
function drawDemo(angle, progress, n, fault) {
  if (fault) {
    compareScene ??= createComparison(renderer, scene, move.details);
    compareScene(angle, n, true, camera.aspect, true);
    return;
  }
  guides(progress * lastStep, false);
  showFiring(angle, 0, null, camera, move);
  floor.position(progress);
  floor.light(last, angle, "demo" + progress, budget.level);
  expose(camera.position.distanceTo(controls.target), 0, false, budget.level);
}

function frame(t) {
  const dt = Math.max(0, Math.min((t - last) / 1000, 0.15));
  last = t;
  journey.tick(t);
  if (journey.active) redraw = true;
  floor.tick(t, journey.lab ? journey.progress : undefined);
  if (tutorial.active) {
    tutorial.tick(dt,drawDemo,redraw);
    redraw=false;
    requestAnimationFrame(frame);
    return;
  }
  const open = mode === "expand";
  if (slow && (!open || slow.joint !== inspect.joint)) slow = null;
  if (slow) {
    const { joint: j, dir } = slow;
    destination = T.MathUtils.clamp(
      e * lastStep + (dir * dt * (j.end - j.start)) / 4,
      j.start,
      j.end,
    );
    e = destination / lastStep;
    if (destination === j.start || destination === j.end) slow = null;
  }
  // Return the covers before starting the guided sequence. When coming
  // from an exploded view, finish reassembly before lifting them away.
  const targetSection = Number(mode === "cut" && e === 0);
  const stride = reducedMotion.matches ? 1 : dt / 1.35;
  section += T.MathUtils.clamp(targetSection - section, -stride, stride);
  if (journey.lab && mode === "cut") {
    // Draw both casing and internals once behind the detail image so the
    // first exposed piston does not trigger shader compilation mid-move.
    section = journey.priming
      ? 0.35
      : T.MathUtils.smootherstep(journey.progress, 0.27, 0.82);
  }
  if (open && e > 0) section = 0; // Explicit timeline seek.
  const position = e * lastStep;
  const target = open && section > 0 ? position : destination;
  const delta = target - position;
  const stage = delta < 0 ? Math.ceil(position) : Math.floor(position) + 1;
  if (open && guided && delta !== 0 && stage !== previousStage) {
    previousStage = stage;
    guide(
      stage,
      Math.min(
        Math.abs(delta),
        delta > 0 ? stage - position : position - stage + 1,
      ),
    );
  }
  const assemblyDt = open ? dt * Number(assemblyRate.value) : 0;
  const speed = open ? assemblyDt / (durations[stage] || 3) : (dt * lastStep) / 1.65;
  e =
    (Math.abs(delta) <= speed
      ? target
      : position + Math.sign(delta) * speed) / lastStep;
  if (open) {
    const value = e * lastStep,
      moving = value !== destination;
    const current = Math.ceil(value);
    $("advanceStep").disabled = value >= lastStep;
    $("stepName").textContent =
      current + " / " + lastStep + "　" + steps[current][0];
    $("stepNote").textContent =
      delta < 0 ? "逆序回装 · " + steps[current][0] : steps[current][1];
    if (document.activeElement !== $("jump")) $("jump").value = current;
    $("macro").hidden = current >= 8;
    $("lines").hidden = current < 8;
    $("float").hidden = current < 8 && !inspect.canFloat;
    $("float").textContent = inspect.solo ? "返回装配" : "悬浮特写";
    $("timeline").value = value;
    $("timeline").style.setProperty("--progress", e * 100 + "%");
    $("back").disabled = $("reverse").disabled = e === 0;
    $("next").disabled = e === 1;
    $("auto").textContent = moving ? "暂停" : e === 1 ? "重播" : "继续";
  }

  walkthrough.tick(dt);
  if (lab.demo) lab.advance(dt);
  else if (playing && e === 0)
    a = (a + dt * 6 * parseInt($("speed").value)) % 720;
  lab.tick(a);
  const key = [Math.floor(a / 60), selected, playing, mode, lab.fault].join();
  if (key !== prev) {
    prev = key;
    $("play").setAttribute("aria-label", playing ? "暂停" : "播放");
    $("play").innerHTML =
      '<svg viewBox="0 0 24 24"><path d="' +
      (playing ? "M5 4h5v16H5zM14 4h5v16h-5z" : "M6 3L21 12L6 21Z") +
      '"/></svg>';
    buttons.forEach((b, i) => {
      const { stage } = state(a, i + 1);
      b.classList.toggle("active", i + 1 === selected);
      b.title = i + 1 + " 缸 · " + stages[stage];
      b.style.setProperty(
        "--c",
        mode === "cut"
          ? i + 1 === selected
            ? "#efb47d"
            : "#83909d"
          : colors[stage],
      );
      b.style.setProperty("--stroke", (stage + 1) * 4 + "px");
      b.setAttribute("aria-label", b.title);
      if (i + 1 === selected) {
        $("part").textContent = open ? "零件观察" : b.title;
        $("part").style.color = open
          ? "white"
          : mode === "cut"
            ? "#efbe92"
            : colors[stage];
        $("detail").textContent = open
          ? "点击零件，查看名称、材质和作用。"
          : desc[stage];
      }
    });
  }
  syncAngleReadout();
  const overview = lab.active && !lab.comparing;
  const geometry = [a, e, section, selected, mode, lab.fault, overview].join();
  if (geometry !== lastGeometry) {
    anchor = move(
      a,
      e,
      selected,
      mode === "cut" && e === 0,
      lab.fault,
      overview,
      section,
    );
    if (host.dataset.section !== String(section)) host.dataset.section = section;
    redraw = true;
    floor.position(e);
    lastGeometry = geometry;
  }

  if (tracking) {
    // Translate both ends of the viewing ray. Orbit and wheel zoom remain user-controlled.
    tracking.getWorldPosition(detailCenter);
    if (goal) goal.target.copy(detailCenter);
    else {
      followDelta.subVectors(detailCenter, controls.target);
      camera.position.add(followDelta);
      controls.target.copy(detailCenter);
    }
  }
  if (goal) {
    if (goal.assemblyMs !== undefined) goal.assemblyMs += assemblyDt * 1000;
    const elapsed = goal.assemblyMs ?? (t - goal.time);
    const progress = Math.min(1, elapsed / goal.duration);
    const smooth = T.MathUtils.smootherstep(progress, 0, goal.arrival ?? 1);
    controls.target.lerpVectors(goal.start, goal.target, smooth);
    const path = new T.Spherical(
      T.MathUtils.lerp(goal.from.radius, goal.to.radius, smooth),
      T.MathUtils.lerp(goal.from.phi, goal.to.phi, smooth),
      T.MathUtils.lerp(goal.from.theta, goal.to.theta, smooth),
    );
    // Pull away on large angular changes to clear the intake and exhaust banks.
    const sweep =
      Math.abs(goal.to.theta - goal.from.theta) +
      Math.abs(goal.to.phi - goal.from.phi);
    const lift = Math.sin(Math.PI * smooth) * Math.min(1, sweep);
    path.radius += lift * 1.15;
    path.phi = Math.max(0.001, path.phi - 0.09 * lift);
    if (goal.arrival) {
      const drift = T.MathUtils.smootherstep(progress, 0, 1);
      const carry = smooth - drift;
      path.radius += goal.to.radius * 0.13 * carry;
      path.theta -= 0.105 * carry;
      controls.target.y -= goal.follow * carry;
    }
    camera.position.setFromSpherical(path).add(controls.target);
    if (progress === 1) goal = null;
  }
  if (filmActive) advanceFilm(t);
  controls.update(dt);
  camera.updateMatrixWorld();
  if (!open || !guided) pendingBolt = null;
  if (pendingBolt && destination === e * lastStep) closeup(pendingBolt);
  if (redraw && !inspect.solo && !$("inspection").hidden) {
    inspect.sync();
    if (open && inspect.joint) showBolt(inspect.joint);
  }
  if (inspect.solo) {
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      inspect.animate(t);
    redraw = true;
  }
  updateAssistant(t, a, e * lastStep, mode, dt);
  if (redraw || filmActive) {
    budget.sample(t);
    journey.before();
    guides(e * lastStep, open && linesOn && !inspect.solo);
    floor.light(
      t,
      a,
      [mode, e, selected, inspect.solo, playing ? true : a].join(),
      budget.level,
    );
    const range = camera.position.distanceTo(controls.target);
    if (!$("inspection").hidden) inspect.layout(range < 12 || !!pickedPoint);
    const desired = tracking
      ? 0.016
      : inspect.solo
        ? 0.03
        : filmActive
          ? 0.16
          : mode === "home"
            ? 0.082
            : open && guided
              ? 0.058
              : 0;
    iris += (desired - iris) * (1 - Math.exp(-dt * 6));
    const selectedDepth = pickedPoint && !$("inspection").hidden
      ? -(inspect.joint ? pickedPoint : inspect.position()).clone().applyMatrix4(camera.matrixWorldInverse).z
      : range;
    const targetOffset = selectedDepth - range;
    if (!filmActive)
      focusOffset = T.MathUtils.lerp(
        focusOffset,
        targetOffset,
        1 - Math.exp(-dt * 6),
      );
    // Keep both chamber lights in the shader from the first covered frame.
    // Adding them mid-flight recompiles every lit material.
    const signals =
      journey.lab && !journey.priming && journey.progress < 0.72
        ? { flow: false, burn: false }
        : lab.settings;
    showFiring(a, lab.fault, overview ? signals : null, camera, move);
    if (walkthrough.active) {
      walkthrough.paint(camera.aspect);
    } else if (lab.comparing && !journey.active) {
      compareScene ??= createComparison(renderer, scene, move.details);
      compareScene(
        a,
        selected,
        !!lab.fault,
        camera.aspect,
        document.body.classList.contains("teaching"),
      );
    } else
      expose(
        Math.max(1, range + focusOffset),
        iris * (1 - T.MathUtils.smootherstep(range, 8, 18)),
        mode === "cut" || inspect.solo,
        budget.level,
      );
    journey.after();

    anchor.getWorldPosition(loc).project(camera);
    const x = ((loc.x + 1) * host.clientWidth) / 2,
      y = ((1 - loc.y) * host.clientHeight) / 2;
    tag.classList.toggle("faultTag", !!lab.fault);
    tag.hidden =
      lab.comparing ||
      !!tracking ||
      !$("inspection").hidden ||
      open ||
      e > 0 ||
      y < (overview ? 14 : 69) ||
      Math.abs(loc.z) > 1 ||
      Math.abs(loc.x) > 0.96 ||
      loc.y < -0.92;
    tag.classList.toggle("below", overview && y < 75);
    const compactTag = overview && innerWidth <= 900;
    tag.classList.toggle(
      "flip",
      compactTag ? x > host.clientWidth - 105 : loc.x > 0.1,
    );
    tag.style.transform = "translate3d(" + x + "px," + y + "px,0)";
    tag.firstElementChild.textContent =
      "CYL " +
      String(selected).padStart(2, "0") +
      "  /  " +
      (lab.fault === selected ? "失火" : stages[state(a, selected).stage]);
    if (overview)
      tag.firstElementChild.textContent =
        selected +
        " 缸" +
        (lab.fault ? " · 失火" : compactTag ? "" : " · 观察中") +
        "  ›";
    redraw =
      Math.abs(iris - desired) > 0.001 ||
      Math.abs(focusOffset - targetOffset) > 0.005;
  }
  $("error").hidden = true;
  if (
    !holdPreview((t) => {
      last = t;
      frame(t);
    })
  )
    requestAnimationFrame(frame);
}
prepared.then(() => {
  requestAnimationFrame((t) => {
    last = t;
    frame(t);
  });
  if (window === window.top && !reducedMotion.matches)
    requestAnimationFrame(playFilm);
});

// TASK-009 · 沉浸式入口代理到导航既有按钮，避免重复挂载实验/导师逻辑。
// 实验态下 hero 已被 .inLab section > :not(#labPanel) 隐藏，不参与点击。
document.addEventListener("click", (ev) => {
  const hit = ev.target.closest?.("#startHero, #askHero");
  if (!hit) return;
  ev.preventDefault();
  $(hit.id === "startHero" ? "lab" : "ask").click();
});

$("monitor").onclick=()=>{
  const active = document.body.classList.toggle("monitoring");
  if (active && !$("inspection").hidden) $("dismiss").click();
  $("monitor").setAttribute("aria-expanded",active);
};
$("runLab").onclick=()=>$("lab").click();
$("advanceStep").onclick = () => $("next").click();
