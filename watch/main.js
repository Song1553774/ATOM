import { liveStage, renderBudget, holdPreview } from "../live-stage.js";
import { lens } from "../lens.js";
import { encodeReflectance } from "../lighting.js";
import { mountAcademy } from "../academy-ui.js";
import { watchDemo } from "./demo.js";
import { director } from "./director.js";
import { stages, returning } from "./context.js";
import { inspection } from "./inspection.js";
import { installPicking } from "./pick.js";
import { installGuide } from "./guide-ui.js";
import { installCrown } from "./crown-ui.js";
import { installReportButton } from "../report-dialog.js";
import { openSavedReport } from "../report-library.js";
import { recorder } from "../report-store.js";
import { crownReport, trainReport } from "./report.js";
import { markLayers, crownView } from "./crown-view.js";
import { clockSeconds, crownState as freshCrown, rotate as spinCrown, consume as spendReserve, capacity as maxReserve, secondsPerTurn as windingTime } from "./crown.js";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { studio, m, useCrystalReflection } from "./studio.js";
import { calibre } from "./calibre.js";
import { makeCase, bracelet } from "./case.js";
import { group, batch } from "./parts.js";
import { pose, ease, spread, advanceTime, shot } from "./motion.js";
const $ = (q) => document.querySelector(q);
const canvas = $("#view"),
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(30, 1, 0.18, 1600);
const r = new T.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: "high-performance",
});
studio(scene, r);
const budget = renderBudget(r),
  journey = liveStage(cam, canvas, true);
useCrystalReflection(m.glass, 0.38);
const controls = new OrbitControls(cam, canvas);
controls.enablePan = false;
controls.minDistance = 14;
controls.maxDistance = 690;
const world = group(scene),
  head = group(world),
  body = makeCase(head),
  cal = calibre(head),
  band = bracelet(world);
m.mark.emissive.setHex(0x5e503a);
markLayers(body, cal);
world.traverse((o) => {
  if (o.isMesh) encodeReflectance(o.material);
});
const expose = lens(r, scene, cam, false, true);
const sync = batch(head),
  reduce = matchMedia("(prefers-reduced-motion:reduce)");
const slider = $("#progress"),
  select = $("#camera");
let reverse = false,
  progress = 0,
  direction = 0,
  film = false,
  time = 0,
  running = true,
  hasBand = true,
  dirty = true,
  manual = false,
  paused = false;
let mode = "auto",
  from = null,
  tween = 1,
  viewX = 0,
  last = performance.now();
const V = (...a) => new T.Vector3(...a);
let outro = 0,
  tour = 0;
const path = [
  ["发条盒", "发条释放能量，带动二轮"],
  ["二轮", "每小时一圈 · 分针同步，拨针分支为示意"],
  ["三轮", "传递动力并提高转速"],
  ["四轮", "每分钟一圈 · 六点小秒同步"],
  ["擒纵轮", "每秒五次释放 · 半齿步进示意"],
  ["擒纵叉", "交替锁止与释放 · 接触过程为示意"],
  ["摆轮与游丝", "摆轮调节节奏 · 时针由传动分支取时"],
];
const anchors = [...cal.rotors, cal.fork, cal.bal];
const closeups = {
  front: ["正面读时", "中央时分针与六点小秒盘"],
  side: ["表冠与壳肩", "滚花表冠 · 抛光倒角"],
  link: ["链节微距", "三排渐窄链节与连接销"],
  clasp: ["隐藏式表扣", "两侧扣翼沿内侧折叠"],
  balance: ["摆轮与游丝", "振频 2.5 Hz · 每小时 18,000 次半振"],
  gear: ["轮系微距", "发条盒与传动轮系"],
  back: ["背透机芯", "上链轮系与夹板"],
};
function layout(state=lab.state) {
  const p = pose(progress);
  if (journey.lab) {
    const unfasten = pose(0.29 * ease(journey.progress, 0.11, 0.68));
    band(unfasten, unfasten.detach < 1);
  } else band(p, hasBand && progress < 0.29);
  body.crown.position.x = 16 * p.crown + 1.55 * (state.pull??0);
  body.crown.rotation.x = -2 * Math.PI * state.turns;
  body.crown.position.y = -24 * p.plates;
  body.bezel.position.z = 65 * p.bezel;
  body.glass.position.z = 88 * p.glass;
  // Move the crystal out of the optical axis only after clearing the bezel.
  body.glass.position.x =
    -42 * ease(progress, 0.48, 0.55) * (1 - ease(progress, 0.8, 0.89));
  body.back.position.z = -91 * p.back;
  cal.hands.position.z = 48 * p.hands;
  cal.dial.position.z = 32 * p.dial;
  // Lift the hands off-axis after the pinion clears, keeping the lens corridor open.
  const clearance =
    ease(progress, 0.51, 0.6) * (1 - ease(progress, 0.74, 0.84));
  cal.hands.position.x = -27 * clearance;
  cal.dial.position.x =
    -38 * ease(progress, 0.59, 0.634) * (1 - ease(progress, 0.72, 0.83));

  for (const [s, a] of cal.screws) {
    s.position.z = 1.99 + 5.7 * p.screws;
    s.rotation.z = a + Math.PI * 7 * p.screws;
  }
  cal.base.position.z = -64 * p.train;
  cal.rotors.forEach((g, i) => {
    const { y, z } = spread(i, p.train);
    g.position.set(g.position.x, y, z);
  });
  cal.bal.position.z = 0.55 - 33 * p.train;
  cal.fork.position.z = 0.64 - 38 * p.train;
  cal.bal.position.y = -1.37 + 9 * ease(p.train, 0.52, 1);
  cal.fork.position.y = -7.41 - 6 * ease(p.train, 0.52, 1);
  // Separate the fixing bridge towards the observer before the gear planes separate.
  cal.bridges.position.z = 15 * p.plates;
  if (!manual) {
    const roll = mode === "auto" ? -0.48 * (1 - ease(progress, 0, 0.28)) : 0;
    world.rotation.z =
      from && tween < 1
        ? T.MathUtils.lerp(from.roll, roll, ease(tween, 0, 1))
        : roll;
  }
  if (journey.active)
    world.rotation.z = T.MathUtils.lerp(
      -0.55,
      world.rotation.z,
      ease(journey.progress, 0.13, 0.84),
    );
  r.shadowMap.needsUpdate = true;
  // Narrow moving reflection on the crystal, held steady during the screw close-up.
  const sweep = ease(progress, 0.32, 0.49) * (1 - ease(progress, 0.49, 0.61));
  scene.environmentRotation.y =
    0.32 +
    (lab.active
      ? 0.33 * (journey.lab ? ease(journey.progress, 0.18, 0.85) : 1)
      : 0) +
    0.88 * p.detach +
    0.35 * p.plates +
    0.24 * sweep;
  scene.environmentIntensity = 0.76 + 0.25 * ease(progress, 0.53, 0.64);
}
function ui() {
  const detail = progress > 0 || mode !== "auto" || film || outro > 0;
  const wide = progress > 0 || mode === "free";
  document.body.classList.toggle("detail", detail);
  document.body.classList.toggle("slowBalance", slowBalance);
  document.body.classList.toggle("turned", mode==="free" && !progress && !film && !lab.active);
  document.body.classList.toggle("wide", wide);
  const entry = stages.findLast((s) => progress >= s[0]),
    num = stages.indexOf(entry);
  const [title, note] =
    (outro
      ? ["恢复走时", "摆轮起振 · 每秒五次半振"]
      : mode === "power"
        ? path[Math.round(tour)]
        : closeups[mode]) ??
    (mode === "free"
      ? ["自由观察", "拖动旋转 · 缩放查看局部"]
      : reverse && progress > 0 && num > 0
        ? [returning[num], "逆序回装 · 拆解进度逐步归零"]
        : entry.slice(1));
  $("#index").textContent =
    mode === "auto"
      ? "M01   /   " + String(num).padStart(2, "0")
      : "M01   /   DETAIL";
  $("#step").textContent = title;
  $("#info").textContent =
    hasBand || !num || num > 3 ? note : "表带已隐藏 · 进入表头拆解";
  slider.value = Math.round(progress * 1000);

  const atlas=$("#guidePanel").open;
  syncProgressReadout();
  $("#restore").textContent=atlas&&reverse&&progress?"继续回装":"重新装配";
  $("#enterCrown").firstChild.textContent=atlas?"动力储备 ":"表冠调时 ";


  const action = $("#action");
  const operation = direction ? "pause" : progress === 1 ? "restore" : paused ? "resume" : "start";
  if (action.dataset.operation !== operation) action.dataset.operation = operation;
  action.textContent = direction
    ? "暂停"
    : progress === 1
      ? "装回整表"
      : paused
        ? "继续"
        : "开始拆解";
  $("#restore").disabled = progress === 0 && !direction;
  $("#run span").textContent =
    progress > 0 ? atlas?(reverse?"回装 · "+returning[num]:"拆解 · "+entry[1]):"停表拆装" : !lab.state.reserve ? "停表 · 上链" : running ? "暂停走时" : "继续走时";
  $("#run").disabled = progress > 0;
  $("#run").setAttribute("aria-pressed", running && progress === 0 && lab.state.reserve>0);
  $("#strap").setAttribute("aria-pressed", hasBand);
  $("#powerPath").classList.toggle("active", mode === "power");
  for (const id of ["home", "cut", "explode"])
    $("#" + id).classList.toggle(
      "active",
      !lab.active && mode !== "power" && id === (progress === 0 ? "home" : progress < 0.8 ? "cut" : "explode"),
    );
  select.value = mode;
}
const mobile = () => innerWidth <= 850 || cam.aspect < 1.1;
function framing() {
  const t = progress,
    phone = mobile(),
    p = pose(t);
  const view = (xyz, target, size, shift = 0) => ({
    xyz: V(...xyz).normalize(),
    target: V(...target),
    size,
    shift,
  });
  const details = {
    front: [[0, 0, 1], [1, 0, 0], 53],
    side: [[1, -0.32, 0.33], [17, 0, 0], 26],
    link: [[0.42, -0.12, 1], [0, 28, -8], 24],
    clasp: [[0.12, -0.24, -1], [0, 0, -53], 40],
    balance: [[0.08, -0.18, 1], [-10.44, -1.37, 0.5], 14],
    gear: [[0.08, 0.35, 1], [-2, 5, 0], 28],
    back: [[-0.1, 0.07, -1], [0, 0, -1], 53],
  };
  if(lab.active){
    if (window.frameElement?.hasAttribute("data-challenge"))
      return view([0.08,-0.12,1],[1,0,0],Math.max(56,58/cam.aspect));
    const compact=innerHeight<=600&&cam.aspect>=1.2;
    const narrow=phone&&!compact;
    const available=narrow ? Math.max(0.33,(innerHeight-470)/innerHeight) : 1;
    if(lab.barrel)return view([0.07,-0.18,1],[-4.6,9.6,-1.4],Math.max(24,18/available,20/cam.aspect),narrow?0:compact?0.17:0.12);
    const size=lab.macro?Math.max(28,(narrow?34:47)/cam.aspect):Math.max(69,44/available,(narrow?54:72)/cam.aspect);
    return view([0.21,-0.13,1],lab.macro?[11,1.5,1]:[2,0,0],size,narrow?0:compact?0.17:0.12);
  }
  if (mode === "power" && reduce.matches)
    return view([0, 0, 1], [-2, 0, 0], 43 * Math.max(1, 1.1 / cam.aspect));
  if (mode === "power") {
    const i = Math.floor(tour),
      j = Math.min(i + 1, anchors.length - 1);
    const blend = ease(tour - i, 0.27, 0.73);
    const center = anchors[i]
      .getWorldPosition(V())
      .lerp(anchors[j].getWorldPosition(V()), blend);
    const sizes = [25, 20, 18, 17, 13, 13, 16];
    return view(
      [0.05, -0.08, 1],
      center.toArray(),
      T.MathUtils.lerp(sizes[i], sizes[j], blend) *
        Math.max(1.25, 1.3 / cam.aspect),
      phone ? 0 : 0.1,
    );
  }
  if (details[mode]) {
    const [v, c, k] = details[mode];
    return view(
      v,
      c,
      (autoBalance?16.2:k) * (phone ? Math.max(1.4, 1.14 / cam.aspect) : 1.41),
      phone ? 0 : autoBalance ? 0.13 : 0.16,
    );
  }
  const moving = hasBand ? ease(t, 0, 0.16) : 0;
  const angled = ease(t, 0.3, 0.72);
  const across = Math.max(1, 1.18 / cam.aspect);
  const hero = hasBand ? (phone ? 115 : Math.max(108,128 / cam.aspect)) : 73;
  const base =
    hero + (260 - hero) * moving - (260 - 74) * moving * ease(t, 0.177, 0.31);
  const size =
    base + (Math.max(94, 232 / cam.aspect) - base) * ease(t, 0.32, 0.61);
  const f = view(
    [0.46 + 0.5 * angled, -0.31 + 0.19 * angled, 0.99 - 0.55 * angled],
    [1, -5.5 * (1 - p.open) * (hasBand ? 1 : 0), -10 * (1 - p.open)],
    size * (phone ? 1.24 : 1),
    phone ? 0 : 0.185 * (1 - ease(t, 0, 0.2)),
  );
  if (phone)
    f.size = Math.max(f.size, ((hasBand ? 66 : 54) + 22 * moving) / cam.aspect);
  // Cross the empty bezel after the central pin clears. The same path
  // backs out through the opening before turning towards the separated stack.
  const { cut, screw, lug } = shot(t);
  if (cut > 0) {
    const macro = film ? screw : 0;
    f.xyz
      .lerp(
        V(0.074, -0.087, 0.993),
        ease(t, 0.47, 0.564) * (1 - ease(t, 0.79, 0.86)),
      )
      .normalize();
    f.size = T.MathUtils.lerp(f.size, (30 - 19 * macro) * across, cut);
    const center = V(-0.8, 1, 1.6);
    if (macro) center.lerp(cal.screws[0][0].getWorldPosition(V()), macro);
    f.target.lerp(center, cut);
  }
  if (film && hasBand) {
    const spring = lug;
    f.target.lerp(V(6, 22, -1), spring);
    f.size = T.MathUtils.lerp(f.size, 27 * across, spring);
    f.xyz.lerp(V(0.43, 0.32, 0.84), spring).normalize();
  }

  if (outro) {
    const u = ease(outro, 0, 0.8) * (1 - ease(outro, 1.28, 2.1));
    f.target.lerp(cal.bal.getWorldPosition(V()), u);
    f.xyz.lerp(V(0.08, -0.18, 1), u).normalize();
    f.size = T.MathUtils.lerp(f.size, 20 * across, u);
  }
  return f;
}
let viewY=0;
function setCamera() {
  if (manual) return;
  const f = framing();
  if (from && tween < 1) {
    const u = ease(tween, 0, 1);
    f.target.lerp(from.target, 1 - u);
    f.size = T.MathUtils.lerp(from.size, f.size, u);
    const q = new T.Quaternion().setFromUnitVectors(from.xyz, f.xyz);
    f.xyz = from.xyz.clone().applyQuaternion(new T.Quaternion().slerp(q, u));
    f.shift = T.MathUtils.lerp(from.shift, f.shift, u);
  }
  controls.target.copy(f.target);
  cam.position
    .copy(f.target)
    .addScaledVector(f.xyz, f.size / (2 * Math.tan(Math.PI / 12)));
  viewX = f.shift;
  const vertical = mode === "auto" && hasBand ? .026 * (1-ease(progress,0,.16)) : autoBalance ? .032 : 0;
  viewY = from && tween<1 ? T.MathUtils.lerp(from.vertical,vertical,ease(tween,0,1)) : vertical;
  cam.setViewOffset(
    innerWidth,
    innerHeight,
    -innerWidth * viewX,
    lab.active
      ? (mobile() && cam.aspect < 1.2 ? -0.127 : 0.035) * innerHeight
      : mobile()
        ? -innerHeight * 0.035
        : innerHeight * viewY,
    innerWidth,
    innerHeight,
  );
  controls.update();
}
function focus(key, smooth = true, keepPick = false) {
  if(key!=="crown")lab.leave();
  detailMove = null;
  autoBalance=keepPick;
  if(!keepPick)inspector.clear();
  outro = tour = 0;
  from = {
    roll: world.rotation.z,
    target: controls.target.clone(),
    xyz: cam.position.clone().sub(controls.target).normalize(),
    size: cam.position.distanceTo(controls.target) * 2 * Math.tan(Math.PI / 12),
    shift: viewX, vertical:viewY,
  };
  tween = smooth && !reduce.matches ? 0 : 1;
  manual = false;
  mode = key==="crown"?"front":key;
  dirty = true;
}
let goal = 1,
  hold = 0,
  previousBand = true;
function restoreBand() {
  if (lab.active || ["front", "back", "clasp", "link"].includes(mode)) hasBand = previousBand;
}
function go(end, cinema = false) {
  restoreBand();
  focus("auto");
  goal = end;
  direction = Math.sign(end - progress);
  reverse = direction < 0;
  film = cinema;
  hold = 0;
  paused = false;
  if (reduce.matches) {
    progress = cinema ? 0 : end;
    direction = 0;
    film = false;
  }
  dirty = true;
}
function pause() {
  outro = 0;
  paused = !!direction || paused;
  direction = 0;
  hold = 0;
  dirty = true;
}
$("#home").onclick = () => go(0);
$("#explode").onclick = () => go(1);
$("#cut").onclick = () => go(0.64);
$("#restore").onclick = () => go(0);
$("#film").onclick = () => go(1, true);
$("#action").onclick = () =>
  direction
    ? pause()
    : go(paused ? goal : progress === 1 ? 0 : 1, paused && film);
$("#run").onclick = () => {
  if(!lab.state.reserve)return $("#enterCrown").click();
  running = !running;
  dirty = true;
};
$("#strap").onclick = () => {
  hasBand = !hasBand;
  previousBand = hasBand;
  if (!hasBand && ["link", "clasp"].includes(mode)) focus("auto");
  dirty = true;
};
$("#reset").onclick = () => {
  restoreBand();
  pause();
  film = false;
  focus("auto");
  paused = false;
};
$("#powerPath").onclick = () => tutorial.start("power");
$("#screen").hidden = !document.fullscreenEnabled;
$("#screen").onclick = () => document.fullscreenElement
  ? document.exitFullscreen()
  : document.documentElement.requestFullscreen();
select.onchange = () => {
  const key = select.value;
  pause();
  film = false;
  paused = false;
  restoreBand();
  previousBand = hasBand;
  if (key !== "auto") progress = 0;
  if (["clasp", "link"].includes(key)) hasBand = true;
  if (key === "back" || key === "front") hasBand = false;
  focus(key);
};
function syncProgressReadout() {
  const atlas = $("#guidePanel").open;
  slider.style.setProperty('--played', progress * 100 + '%');
  $("output").textContent = (atlas?"拆解 ":"")+Math.round(progress * 100) + "%";
  slider.style.setProperty("--progress", progress * 100 + "%");
  slider.parentNode.style.setProperty("--sweep", progress * 240 + "deg");
}
slider.oninput = () => {
  restoreBand();
  pause();
  film = false;
  paused = false;
  focus("auto", false);
  reverse = +slider.value / 1000 < progress;
  progress = +slider.value / 1000;
  syncProgressReadout();
  dirty = true;
};
// Move toward the actual hit without reassembling the movement or changing
// the viewing direction. OrbitControls can take over at any point.
let detailMove = null, slowBalance=false, autoBalance=false;
function zoomPart(target) {
  demo.stop();
  pause();
  const offset = cam.position.clone().sub(controls.target);
  detailMove = {
    target, offset, start: controls.target.clone(), shift: viewX,
    distance: Math.max(controls.minDistance, cam.position.distanceTo(target) * 0.48),
    t: 0,
  };
  manual = true;
  mode = "free";
  tween = 1;
}
function advanceDetail(dt) {
  const move = detailMove;
  move.t = reduce.matches ? 1 : Math.min(1, move.t + dt / 0.54);
  const u = ease(move.t, 0, 1);
  controls.target.lerpVectors(move.start, move.target, u);
  cam.position.copy(move.offset).setLength(T.MathUtils.lerp(move.offset.length(), move.distance, u)).add(controls.target);
  viewX = T.MathUtils.lerp(move.shift, mobile()?0:0.17, u);
  cam.setViewOffset(innerWidth, innerHeight, -innerWidth * viewX, mobile() ? -0.035 * innerHeight : 0, innerWidth, innerHeight);
  controls.update();
  if (move.t === 1) detailMove = null;
  dirty = true;
}
let interacting = false;
controls.addEventListener("start", () => {
  detailMove = null;
  interacting = true;
});
controls.addEventListener("end", () => {
  interacting = false;
});
controls.addEventListener("change", () => {
  if (!interacting) return;
  demo.stop();
  pause();
  film = false;
  manual = true;
  tween = 1;
  mode = "free";
  dirty = true;
});
controls.addEventListener("change", () => {
  if (manual) dirty = true;
});
window.onresize = () => {
  cam.aspect = innerWidth / innerHeight;
  budget.resize(innerWidth, innerHeight);
  if (manual) {
    cam.setViewOffset(innerWidth, innerHeight, -innerWidth * viewX, mobile() ? -0.035 * innerHeight : 0, innerWidth, innerHeight);
  }
  dirty = true;
};
window.onresize();
let lastTick = -1, repaint = false;
function frame(now) {
  const elapsed = window.frameElement?.hasAttribute("data-warm")
      ? 0
      : Math.max(0, (now - last) / 1000),
    dt = Math.min(0.2, elapsed);
  last = now;
  if (
    $("#loading").hidden &&
    holdPreview((t) => {
      last = t;
      frame(t);
    })
  )
    return;
  requestAnimationFrame(frame);
  journey.tick(now);
  if(tutorial.active){tutorial.tick(dt);return;}
  if (journey.active) dirty = true;
  if (detailMove) advanceDetail(dt);
  demo.advance(dt);
  if (!demo.paused) {
    if (outro) {
      outro += dt;
      if (outro >= 2.1 || !running || reduce.matches) outro = 0;
      dirty = true;
    }
    if (mode === "power" && !inspector.active && !$("#guidePanel").open && tour < path.length - 1) {
      tour = Math.min(path.length - 1, tour + dt / 2.15);
      dirty = true;
    }
    if (direction) {
      if (hold > 0) {
        hold -= dt;
        return;
      }
      const next = progress + (direction * dt) / (film ? 12 : 7);
      const target =
        direction > 0 ? Math.min(goal, next) : Math.max(goal, next);
      const advanced = demo.advanceProgress(progress, target, goal);
      if (advanced === progress && target !== progress && !dirty) return;
      progress = advanced;
      if (progress === goal) {
        if (film && goal === 1) {
          hold = 1.35;
          goal = 0;
          direction = -1;
          reverse = true;
        } else {
          if (film && running && lab.state.reserve && !reduce.matches) outro = 0.001;
          direction = 0;
          film = false;
          paused = false;
        }
      }
      dirty = true;
    }
    if (tween < 1 && !$("#guidePanel").open) {
      // A slow first hit mustn't skip the approach to the escapement.
      const step = autoBalance ? Math.min(dt, 1 / 30) : dt;
      tween = Math.min(1, tween + step * 1.5);
      dirty = true;
    }
  }
  const live = running && progress === 0 && !demo.paused && lab.state.reserve>0;
  if(live)time = advanceTime(time, lab.elapse(elapsed * (slowBalance?0.2:1)), true, progress);
  lab.advance(dt);
  if (!dirty && !live && !repaint) return;
  repaint = false;
  if (dirty) {
    layout();
    ui();
    setCamera();
    const labels = $("#partsKey");
    labels.hidden = manual || progress !== 1 || mode !== "auto" || tween < 1 || mobile();
    if (!labels.hidden) {
      const points = [body.glass, head, cal.base];
      cam.updateMatrixWorld();
      points.forEach((part, i) => {
        const point = part.getWorldPosition(new T.Vector3()).project(cam);
        labels.children[i].style.left = ((1 + point.x) * 50) + "%";
      });
    }
  }
  if (time !== lastTick || dirty) {
    cal.tick(time, lab.state);
    lastTick = time;
  }
  sync(dirty);
  // Cue the real crown briefly before the experiment controls take over.
  const cue =
    journey.lab &&
    !journey.reverse &&
    journey.progress > 0.62 &&
    journey.progress < 0.97;
  if (cue !== crownCue) {
    crownCue = cue;
    if (!inspector.active && !demo.active)
      demo.preview(cue ? "crown" : null, body.crown);
  }
  demo.update(progress, reverse, mode, hasBand);
  cam.updateMatrixWorld();
  inspector.update(
    dirty,
    mobile() ||
      ["side", "link", "clasp", "balance", "gear", "power"].includes(mode) ||
      (manual && cam.position.distanceTo(controls.target) < 100),
    progress > 0,
  );
  budget.sample(now);
  journey.before();
  const renderCam = guideCamera();
  if(guidePanel.open)inspector.label(renderCam,guidePanel.getBoundingClientRect().left);
  const distance = cam.position.distanceTo(controls.target) * 0.1;
  const gleam =
    mode === "auto" && hasBand && !manual && progress === 0 && !lab.active;
  expose(
    distance,
    mode === "balance" || mode === "gear" ? 0.002 : 0,
    progress > 0,
    budget.level,
    gleam && budget.level > 0
      ? !mobile()
        ? 0.171
        : 0.132
      : 0,
    renderCam,
  );
  journey.after();
  dirty = false;
  $("#loading").hidden = true;
  canvas.dataset.state =
    direction && !demo.paused
      ? direction > 0
        ? "opening"
        : "closing"
      : "still";
  canvas.dataset.links = String(hasBand);
  canvas.dataset.time = String(time);
  canvas.dataset.t = String(progress);
}
expose.prepare().then(() => {
  requestAnimationFrame((t) => {
    last = t;
    frame(t);
  });
});

const openGuide = installGuide(
  (part) => {
    if (direction) reverse = direction < 0;
    if (demo.active) demo.pause();
    else if (direction || outro) pause();
    part ??= demo.part;
    lab.stopAcceleration();
    return {
      part,
      t: progress,
      band: hasBand,
      running:running&&lab.state.reserve>0,
      energy:lab.energy(),
      reverse: progress > 0 && reverse,
      ...(lab.active ? {crown:lab.snapshot()} : {}),
    };
  },
  (action) => {
    demo.stop();
    if (action==="power"&&!lab.active)return tutorial.start("power");
    if (["home", "cut", "explode"].includes(action)) {
      $("#" + action).click();
    } else {
      select.value = action;
      select.dispatchEvent(new Event("change"));
    }
  },
  (...args) => {
    if(args[0].length===1 && args[0][0]==="film"&&!lab.active)return tutorial.start("watch");
    if(lab.active)go(0);
    demo.start(...args);
  },
  (command)=>lab.command(command),
  (button)=>{
    if(!button) return slowBalance;
    if(!lab.state.reserve || progress>0) {
      button.lastChild.textContent=progress>0?"装回整表后观察":"上链后观察";
      return;
    }
    running=true;
    slowBalance=!slowBalance;
    button.lastChild.textContent=slowBalance?"恢复正常走时":"慢放观察摆轮";
    dirty=true;
    if(mode!=="balance" && slowBalance)focus("balance",true,true);
  },
  {
    getPart(id){
      const sources=picking.sources.get(id);
      if(!sources?.length)return null;
      const root=inspector.id===id?inspector.root:picking.owners.get(sources[0]).root;
      return {root,meshes:sources.filter(s=>picking.owners.get(s).root===root)};
    },
    canZoom:()=>inspector.active,
    highlight:on=>demo.emphasize(on),
    zoom:()=>$("#partZoom").click(),
    start:key=>tutorial.start(key),
  }
);
function releaseBalance(){
  slowBalance=false;
  if(autoBalance && mode==="balance")focus("auto");
  autoBalance=false;
}
const picking = installPicking(canvas, guideCamera, world, body, cal, (hit) => {
  if(lab.active){
    if(guidePanel.open)return;
    if(!hit)go(0);
    return;
  }
  if (hit) {
    if (demo.active) demo.pause();
    if (direction || outro) pause();
  }
  detailMove = null;
  if(hit && hit.id !== inspector.id)slowBalance=false;
  inspector.pick(hit);
  if(guidePanel.open){
    if(hit)$("#partAsk").click();
    else guidePanel.close();
    return;
  }
  if (hit && ["bal","spring"].includes(hit.id) && !progress && !demo.active && openGuide.tutor.docked && mode!=="balance")
    focus("balance",true,true);
});
const demo = director(scene, picking, {
  go,
  pause,
  view(key) {
    select.value = key;
    select.onchange();
  },
  progress: () => progress,
  busy: () => !!(direction || outro || tween < 1),
  resume() {
    if (paused) go(goal, film);
    else {
      running = true;
      dirty = true;
    }
  },
  repaint() {
    repaint = true;
  },
  redraw() {
    dirty = true;
  },
});
const inspector = inspection(cam, picking, demo, openGuide, zoomPart, releaseBalance);
let crownCue = false;
const crownPoint = V();
const crownArchive = recorder("crown", explicit => captureReport(crownReport(lab.report()),explicit));
const tintLayers=crownView(head);
const lab = installCrown({
  archive:crownArchive,
  canvas,
  ready:()=>progress===0&&!direction&&!film&&!demo.active,
  highlight:on=>{
    if(!inspector.active&&!demo.active)demo.preview(on?"crown":null,body.crown);
  },
  hit(x,y,hover){
    crownPoint.set(23.4,0,0).applyMatrix4(body.crown.matrixWorld).project(cam);
    const d=Math.hypot(x-innerWidth*(1+crownPoint.x)/2,y-innerHeight*(1-crownPoint.y)/2);
    const radius=innerHeight*7/cam.position.distanceTo(controls.target);
    if(d>radius*1.5+8)return false;
    if(hover)return d<radius;
    return picking.hit(x,y)?.id==="crown";
  },
  focus(){
    demo.stop();
    restoreBand();
    previousBand=hasBand;
    pause();
    film=paused=false;
    progress=0;
    hasBand=false;
    focus("crown");
  },
  home:()=>go(0),
  redraw:()=>{dirty=true},
  seconds:()=>clockSeconds(time),
  running:()=>running,
  setRunning:value=>{running=value;dirty=true;},
  reduced:()=>reduce.matches,
  ask:()=>openGuide("crown"),
  tint:tintLayers,
});
let beforeDemo;
const tutorial = watchDemo({
  camera: cam,
  controls,
  anchors,
  picking,
  director: demo,
  enter() {
    demo.stop();
    inspector.clear();
    beforeDemo = {
      progress,
      mode,
      film,
      manual,
      hasBand,
      from,
      tween,
      outro,
      roll: world.rotation.z,
    };
    manual = false;
    from = null;
    tween = 1;
    outro = 0;
  },
  prepare(key, row, sample, state) {
    film = key === "watch";
    hasBand = film;
    mode = key === "power" ? "power" : film ? "auto" : "front";
    progress = sample.progress ?? (key === "power" ? 0.64 : 0);
    for (const id of ["home", "cut", "explode", "powerPath"])
      $("#" + id).classList.toggle(
        "active",
        id === (key === "watch" ? "explode" : key === "power" ? "powerPath" : "home"),
      );
    select.value = mode;
    tintLayers(key === "crown" && row.i === 1 ? (state.setting ? "set" : "wind") : null);
    layout(state);
    cal.tick(sample.time ?? (key === "watch" ? time : 0), key === "watch" ? lab.state : state);
    sync(true);
    return film ? framing() : null;
  },
  draw(distance, key) {
    expose(distance * 0.1, 0, key !== "crown", budget.level, 0, cam);
  },
  restore() {
    ({ progress, mode, film, manual, hasBand, from, tween, outro } = beforeDemo);
    world.rotation.z = beforeDemo.roll;
    tintLayers(lab.displayLayer);
    dirty = true;
    lastTick = -1;
    ui();
  },
  practice(key) {
    if (key === "watch") go(1);
    else if (key === "power") focus("balance");
    else $("#enterCrown").click();
  },
});

function captureReport(snap,explicit) {
  let image = null;
  try {
    // A completed turn or a 60 s jump can be recorded before the next frame.
    cal.tick(time, lab.state);
    r.render(scene, cam);
    image = explicit ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg",0.74);
  } catch {
    // Numeric results remain available if WebGL readback is unavailable.
  }
  return {snap,image};
}
installReportButton($("#guide"), () => openSavedReport(crownArchive.view()));
window.atomPublicClock=()=>({minutes:Math.trunc(lab.state.minutes),power:Math.floor(lab.state.reserve)});
if (window.frameElement?.hasAttribute("data-challenge")) {
  window.atomProbe = {
    read: () => ({...lab.state, time, running, progress, busy: lab.busy}),
    pause() { running=false; dirty=true; },
    instrumentView(detail) {
      if(!window.frameElement?.hasAttribute("data-physics"))return;
      focus(detail?"balance":"auto",false);running=false;
    },
    metrology(clock,minutes,power) {
      if (!window.frameElement?.hasAttribute("data-physics") || ![clock,minutes,power].every(Number.isFinite) ||
        clock<0||clock>606000||Math.abs(minutes)>725||power<0||power>600)return;
      running=false;
      time=clock;
      Object.assign(lab.state,{minutes,reserve:power,setting:false,pull:0});
      cal.tick(time,lab.state);
      dirty=true;
    },
    // Only the isolated teaching frame may replay a bounded mechanical trace.
    research(initial, actions) {
      if (!window.frameElement?.hasAttribute("data-inquiry") || !Number.isInteger(initial) || initial<0 || initial>maxReserve ||
          !Array.isArray(actions) || actions.length>12) return;
      const s=freshCrown();
      spendReserve(s,s.reserve);
      spinCrown(s,maxReserve/windingTime);
      spendReserve(s,maxReserve-initial);
      let clock=0;
      for(const [op,n] of actions){
        if(!Number.isFinite(n))return;
        if((op==="run"||op==="wait")&&n>=1&&n<=600)clock+=spendReserve(s,n);
        else if(op==="wind"&&n>0&&n<=10||op==="dial"&&Math.abs(n)<=720){
          s.setting=op==="dial";
          spinCrown(s,s.setting?n/60:n);
        }else return;
      }
      running=false;
      time=clock;
      Object.assign(lab.state,s,{pull:Number(s.setting)});
      cal.tick(time,lab.state);
      dirty=true;
    },
    turn(op, minutes) {
      if (["drain","pull","push","wind"].includes(op)) lab.command({op});
      if (op === "turn" && Number.isFinite(minutes) && Math.abs(minutes)<=15)
        lab.command({op, minutes});
    },
  };
}
const guideView = new T.PerspectiveCamera();
const guidePanel = $("#guidePanel");
new MutationObserver(() => { dirty = true; }).observe(guidePanel, {
  attributes: true, attributeFilter: ["open"],
});
// Fit the same image into the remaining area without disturbing orbit or picking.
function guideCamera() {
  if (!guidePanel.open) return cam;
  const rect = guidePanel.getBoundingClientRect();
  const side = rect.left > 1;
  const scale = side ? 1 - rect.width / innerWidth : rect.top / innerHeight;
  guideView.copy(cam);
  const e = guideView.projectionMatrix.elements;
  const centered=side && !lab.active && (mode==="auto"&&progress<.16 || manual || mode==="balance");
  const zoom=centered ? Math.min(1 + .17 * Math.min(1,progress / .05),scale*cam.aspect*1.18) : scale;
  e[0] *= zoom;
  e[5] *= zoom;
  e[8] = centered ? 1-scale+.088 : e[8] * scale + (side ? 1 - scale : 0);
  e[9] = centered ? (innerHeight<580 ? .11 : -.032) : e[9] * scale - (side ? 0 : 1 - scale);
  guideView.projectionMatrixInverse.copy(guideView.projectionMatrix).invert();
  return guideView;
}
// External controls resume the full-size workspace before running their command.
document.addEventListener("click",event=>{
  if(guidePanel.open && event.target.closest("header,footer,#director") && !event.target.closest("#guide"))guidePanel.close();
},true);
slider.addEventListener("input",()=>{if(guidePanel.open)guidePanel.close()},true);
for (const id of [
  "home",
  "cut",
  "explode",
  "restore",
  "film",
  "reset",
  "strap",
  "run",
  "action",
]) {
  $("#" + id).addEventListener("click", () => {
    if (id !== "run") inspector.clear();
    demo.stop(false);
  }, true);
}
slider.addEventListener("input", () => demo.stop(false), true);
select.addEventListener("change", () => demo.stop(false), true);

function studyView(key) {
  select.value = key;
  select.onchange();
}
let observedTime=0, firstPrediction;
const trainArchive=recorder("train",explicit=>captureReport(trainReport(observedTime,firstPrediction,hasBand),explicit));
mountAcademy("m01", {
  archive:trainArchive,
  track(seconds,prediction) {
    observedTime=seconds;
    firstPrediction=prediction;
    trainArchive.change();
    if(seconds===60)trainArchive.complete();
  },
  report(seconds, prediction) {
    observedTime=seconds;
    firstPrediction=prediction;
    openSavedReport(trainArchive.view());
  },
  prepare() {
    if(lab.active)go(0);
    inspector.clear();
    if ($("#guidePanel").open) $("#guidePanel").close();
    demo.stop();
    pause();
  },
  observe(topic) {
    studyView(topic === "power" ? "power" : "balance");
  },
  view: studyView,
  clock() {
    const saved = {running, time};
    running = false;
    studyView("balance");
    return {
      set(t) { time = t; dirty = true; },
      end() {
        running = saved.running;
        time = saved.time;
        dirty = true;
      },
    };
  },
  practice() {
    function jump(t) {
      slider.value = String(t * 1000);
      slider.oninput();
    }
    jump(.64);
    return {
      state: () => ({t: progress, busy: !!direction}),
      to: t => go(t),
      end() { pause(); },
    };
  },
});
