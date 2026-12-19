import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { engine } from "./model.js";
import { state, colors, stages } from "./engine.js";
const $ = (id) => document.getElementById(id);
const host = $("stage"),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(32, 1, 0.1, 100);
$("error").hidden = false;
const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
host.append(renderer.domElement);
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.3;
scene.environment = new T.PMREMGenerator(renderer).fromScene(
  new RoomEnvironment(),
  0.035,
).texture;
const light = new T.DirectionalLight(0xccedff, 2.1);
light.position.set(4, 6, 3);
scene.add(light);
const move = engine(scene),
  controls = new OrbitControls(camera, renderer.domElement);
controls.enablePan = false;
let a = 54,
  playing = true,
  selected = 1,
  exploded = false,
  e = 0,
  view = "home";
function fit(mode) {
  view = mode;
  const d = (exploded ? 12 : 8.9) / (0.573 * Math.min(camera.aspect, 1.04));
  controls.minDistance = 3;
  controls.maxDistance = d * 3;
  controls.target.set(0, exploded ? 2.65 : 1.42, 0);
  camera.position
    .set(
      ...{ home: [0.58, 0.37, 1], front: [0, 0, 1], top: [0, 1, 0.0001] }[mode],
    )
    .setLength(d)
    .add(controls.target);
  controls.update();
}
new ResizeObserver(() => {
  const w = host.clientWidth,
    h = host.clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  fit(view);
}).observe(host);
for (const id of ["home", "front", "top"]) $(id).onclick = () => fit(id);
function pause() {
  playing = false;
}
function assemble() {
  exploded = false;
  fit(view);
}
$("expand").onclick = () => {
  pause();
  exploded = !exploded;
  fit(view);
};
$("play").onclick = () => {
  if (exploded) assemble();
  playing = !playing;
};
$("step").onclick = () => {
  pause();
  if (exploded) assemble();
  a = (Math.floor(a / 180) * 180 + 180) % 720;
};
$("angle").oninput = () => {
  pause();
  if (exploded) assemble();
  a = +$("angle").value;
};
const dialog = document.querySelector("dialog");
$("help").onclick = () => dialog.showModal();
$("close").onclick = () => dialog.close();
const buttons = [1, 2, 3, 4].map((n) => {
  const b = document.createElement("button");
  b.innerHTML = "0" + n + " 缸<span></span>";
  b.onclick = () => (selected = n);
  $("cylinders").append(b);
  return b;
});
const ray = new T.Raycaster();
let start;
host.onpointerdown = (ev) => (start = [ev.clientX, ev.clientY]);
host.onpointerup = (ev) => {
  if (!start || Math.hypot(ev.clientX - start[0], ev.clientY - start[1]) > 4)
    return;
  const r = host.getBoundingClientRect();
  ray.setFromCamera(
    {
      x: ((ev.clientX - r.x) * 2) / r.width - 1,
      y: 1 - ((ev.clientY - r.y) * 2) / r.height,
    },
    camera,
  );
  for (const hit of ray.intersectObjects(scene.children)) {
    let o = hit.object;
    if (!o.visible) continue;
    while (o) {
      if (o.userData.n) {
        selected = o.userData.n;
        return;
      }
      o = o.parent;
    }
  }
};
const desc = [
  "燃气膨胀推动活塞下行，连杆带动曲轴旋转。",
  "排气门开启，活塞上行排出废气。",
  "进气门开启，活塞下行吸入新鲜气体。",
  "两侧气门关闭，活塞上行压缩混合气。",
];
let last = performance.now(),
  prev = "";
function frame(t) {
  const dt = Math.max(0, Math.min((t - last) / 1000, 0.15));
  last = t;
  e += ((exploded ? 1 : 0) - e) * (1 - Math.exp(-dt * 8));
  if (playing && e < 0.01) a = (a + dt * 6 * parseInt($("speed").value)) % 720;
  const key = [a, selected, playing, exploded].join();
  if (key !== prev) {
    prev = key;
    $("play").textContent = playing ? "暂停" : "播放";
    $("expand").textContent = exploded ? "重新组装" : "拆解视图";
    $("angle").value = Math.floor(a);
    $("deg").textContent = Math.floor(a) + "° / 720°";
    buttons.forEach((b, i) => {
      const { stage } = state(a, i + 1);
      b.classList.toggle("active", i + 1 === selected);
      b.lastChild.textContent = stages[stage];
      b.style.setProperty("--c", colors[stage]);
      if (i + 1 === selected) {
        $("part").textContent = exploded
          ? "拆解观察"
          : selected + " 缸 · " + stages[stage];
        $("detail").textContent = exploded
          ? "从上到下观察双凸轮轴、气门、活塞和曲柄连杆机构。"
          : desc[stage];
      }
    });
  }
  move(a, e, selected);
  renderer.render(scene, camera);
  $("error").hidden = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
