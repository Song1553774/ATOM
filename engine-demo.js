import * as T from "three";
import { installDemo } from "./demo-ui.js";

const $ = (id) => document.getElementById(id);

// Read original model coordinates, before instancing, so the observation point
// stays on one physical component even as its neighbours separate.
function marker(move) {
  const parts = new Map(),
    box = new T.Box3(),
    p = new T.Vector3();
  let current, source, local;
  return (row, target, camera, show) => {
    if (current !== row) {
      current = row;
      if (!parts.has(row.part)) {
        const list = [];
        if (row.part === "bolt")
          list.push(...move.joints.filter((j) => j.key === "cover").map((j) => j.screw));
        else
          move.root.traverse((o) => {
            if (o.userData.part === row.part) list.push(o);
          });
        parts.set(row.part, list);
      }
      let best = Infinity;
      source = null;
      for (const o of parts.get(row.part)) {
        box.setFromObject(o);
        if (box.isEmpty()) continue;
        box.getCenter(p);
        const distance = p.distanceToSquared(target);
        if (distance < best) {
          best = distance;
          source = o;
          local = o.worldToLocal(p.clone());
        }
      }
    }
    if (!source) return show(NaN, NaN);
    p.copy(local).applyMatrix4(source.matrixWorld).project(camera);
    show((1 + p.x) / 2, (1 - p.y) / 2);
  };
}

export function engineDemo({
  move,
  shots,
  camera,
  controls,
  angle,
  selected,
  endStrokes,
  entryStep,
  enter,
  leave,
  practice,
  redraw,
}) {
  let eye = new T.Vector3(),
    at = new T.Vector3(),
    prior,
    first,
    frame,
    previous,
    dirty;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const pin = marker(move);
  const course = installDemo({
    keys: ["engine", "fault"],
    cylinder: selected,
    strokes: () => $("startStrokes").click(),
    enter(k) {
      enter(k);
      first = true;
      prior = { eye: camera.position.clone(), at: controls.target.clone(), min: controls.minDistance };
      controls.enabled = false;
    },
    leave(k) {
      controls.enabled = true;
      camera.position.copy(prior.eye);
      controls.target.copy(prior.at);
      controls.minDistance = prior.min;
      controls.update();
      previous = null;
      leave(k);
    },
    apply(key, row, sample, f, n) {
      frame = { key, row, sample, n };
      dirty = true;
      redraw();
    },
    practice,
  });
  // Both entry buttons share the same frame loop. The lab itself remains paused
  // behind a demonstration and is never given synthetic samples.
  const start = (k) => course.start(k);
  // Match the route selector on the original four-stroke lesson, including on phones.
  const picker = document.createElement("label");
  picker.id = "dtRoutes";
  const routes = document.createElement("select");
  routes.setAttribute("aria-label", "切换 V12 演示");
  for (const [name, k] of [
    ["四冲程", "strokes"],
    ["发动机拆装", "engine"],
    ["失火对照", "fault"],
  ])
    routes.add(new Option(name, k));
  $("sgCylinder").before(picker);
  picker.append($("sgCylinder"), routes);
  routes.onchange = () => {
    if (routes.value === "strokes") return;
    const k = routes.value;
    routes.value = "strokes";
    endStrokes();
    start(k);
  };
  const stepButton = document.createElement("button");
  stepButton.id = "dtEngine";
  stepButton.textContent = "分步讲解";
  stepButton.onclick = () => course.start("engine", entryStep());
  $("macro").before(stepButton);

  const btn = document.createElement("button");
  btn.id = "dtFault";
  btn.textContent = "失火分步演示";
  btn.onclick = () => start("fault");
  $("replayLab").after(btn);
  const quick = document.createElement("button");
  quick.id = "dtFaultQuick";
  quick.textContent = "分步演示";
  quick.onclick = btn.onclick;
  $("openPlot").before(quick);
  return {
    start,
    get active() {
      return course.active;
    },
    tick(dt, render, needsDraw) {
      course.tick(dt);
      const { key, row, sample, n } = frame;
      const close = key === "fault";
      if (!dirty && !needsDraw) return;
      dirty = false;
      if (close) {
        move(sample.angle, 0, n, true);
        render(sample.angle, 0, n, true);
      } else {
        const v = sample.progress;
        move(angle(), v, n, false);
        const [target, offset] = shots[row.i + 1];
        at.set(...target);
        eye
          .set(...offset)
          .multiplyScalar(Math.max(1.18, 1.29 / camera.aspect))
          .add(at);
        const snap = first || reduced.matches || previous === "fault";
        const u = snap ? 1 : 1 - Math.exp(-dt * 6.7);
        camera.position.lerp(eye, u);
        controls.target.lerp(at, u);
        camera.lookAt(controls.target);
        camera.updateMatrixWorld();
        dirty = camera.position.distanceToSquared(eye) + controls.target.distanceToSquared(at) > 0.000001;
        render(angle(), v, n, false);
        pin(row, at, camera, course.mark);
      }
      first = false;
      previous = key;
    },
  };
}
