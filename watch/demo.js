import * as T from "three";
import { installDemo } from "../demo-ui.js";
import { courses } from "../demo-course.js";
import { crownState } from "./crown.js";

export function watchDemo({
  camera,
  controls,
  anchors,
  picking,
  director,
  prepare,
  restore,
  practice,
  enter,
  draw,
}) {
  const $ = (id) => document.getElementById(id),
    V = (...a) => new T.Vector3(...a);
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  const focus = V(),
    eye = V(),
    p = V(),
    clock = crownState();
  let step, frame, first, dirty, prior, source, painted;
  const course = installDemo({
    keys: ["watch", "power", "crown"],
    enter() {
      enter();
      prior = { camera: camera.clone(), target: controls.target.clone() };
      controls.enabled = false;
      first = true;
    },
    leave() {
      director.preview(null);
      painted = null;
      camera.copy(prior.camera);
      controls.target.copy(prior.target);
      controls.enabled = true;
      restore();
    },
    apply(key, row, sample) {
      dirty = true;
      frame = { key, row, sample };
    },
    practice,
  });
  const quick = document.createElement("button");
  quick.id = "dtQuick";
  quick.innerHTML = "<span>表冠</span>分步演示";
  quick.onclick = () => course.start(matchMedia("(max-width:900px)").matches ? "watch" : "crown");
  $("homeTutor").append(quick);
  const labTour = document.createElement("button");
  labTour.id = "dtCrown";
  labTour.textContent = "分步演示";
  labTour.onclick = () => course.start("crown");
  $("labQuiz").after(labTour);
  const partButton = document.createElement("button");
  partButton.id = "dtPartGuide";
  partButton.textContent = "分步讲解";
  partButton.onclick = () => {
    const id = director.part;
    const target =
      {
        spring: "bal",
        mainspring: "barrel",
        jewel: "bridges",
        motionWorks: "minute",
        yoke: "clutch",
        hour: "minute",
        back: "glass",
        bezel: "glass",
        small: "fourth",
      }[id] ?? id;
    for (const name of ["power", "crown", "watch"]) {
      const i = courses[name].rows.findIndex((r) => r.at(-1) === target);
      if (i >= 0) return course.start(name, i);
    }
    course.start("watch");
  };
  $("stopGuide").before(partButton);
  const bounds = () => course.field.getBoundingClientRect();
  const fit = (size, aspect) => Math.max(size, (size * 1.04) / aspect);
  const shot = (pos, at, size) => ({ xyz: V(...pos).normalize(), target: at, size });
  function framing(key, row, aspect, base) {
    if (key === "power") {
      const i = row.i;
      const center = anchors[i].getWorldPosition(V());
      return shot([0.06, -0.12, 1], center, fit([29, 26, 24, 22, 16, 15, 18][i], aspect));
    }
    if (key === "crown") {
      if (row.i === 1) return shot([0.12, -0.1, 1], V(13.5, 0, 0), fit(29, aspect));
      return shot(row.i === 2 ? [0.03, -0.04, 1] : [0.19, -0.15, 1], V(2.3, 0, 0), fit(55, aspect));
    }
    // Match the original moving camera, including the spring bar and screw macros.
    if (row.i === 7) return shot([0.76, -0.29, 1], V(-1, 0, 6.5), fit(51, aspect));
    if (row.i === 3) return shot([0.25, -0.34, 1], V(22, 0, 0), fit(41, aspect));
    return { ...base, size: base.size * Math.max(1, 0.96 / aspect) * (row.i === 8 ? 1.12 : 1) };
  }
  function project(row, key, rect) {
    if (!source) return course.mark(NaN, NaN);
    if (key === "power") anchors[row.i].getWorldPosition(p);
    else {
      const geo = source.geometry;
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      p.copy(geo.boundingSphere.center).applyMatrix4(source.matrixWorld);
    }
    p.project(camera);
    course.mark(
      ((innerWidth * (1 + p.x)) / 2 - rect.left) / rect.width,
      ((innerHeight * (1 - p.y)) / 2 - rect.top) / rect.height,
    );
  }
  const resize = new ResizeObserver(() => {
    dirty = true;
  });
  resize.observe(course.field);
  return {
    start: course.start,
    get active() {
      return course.active;
    },
    tick(dt) {
      course.tick(dt);
      if (!dirty) return;
      const { key, row, sample } = frame;
      const rect = bounds();
      if (!rect.height || !rect.width) return;
      const state = sample.state ?? clock;
      const base = prepare(key, row, sample, state);
      const f = framing(key, row, rect.width / rect.height, base);
      if (step !== row || first) {
        step = row;
        source = picking.sources.get(row.part)?.values().next().value;
        if (painted !== row.part) {
          director.preview(row.part === "glass" ? null : row.part);
          painted = row.part;
        }
      }
      const snap = first || reduced.matches;
      const smooth = snap ? 1 : 1 - Math.exp(-dt * 7.5);
      first = false;
      focus.lerp(f.target, smooth);
      const distance = f.size / (2 * Math.tan((camera.fov * Math.PI) / 360));
      const target = f.xyz.multiplyScalar(distance).add(f.target);
      eye.lerp(target, smooth);
      dirty = eye.distanceToSquared(target) + focus.distanceToSquared(f.target) > 0.000005;
      camera.position.copy(eye);
      camera.lookAt(focus);
      // Keep the full-size renderer and postprocessing. Frame only the free rectangle.
      const scale = innerHeight / rect.height;
      camera.setViewOffset(
        innerWidth,
        innerHeight,
        innerWidth / 2 - rect.left - rect.width / 2,
        innerHeight / 2 - rect.top - rect.height / 2,
        innerWidth,
        innerHeight,
      );
      const projection = camera.projectionMatrix;
      projection.elements[0] /= scale;
      projection.elements[5] /= scale;
      camera.projectionMatrixInverse.copy(projection).invert();
      camera.updateMatrixWorld();
      director.update(0, false, "auto", true);
      project(row, key, rect);
      draw(eye.distanceTo(focus), key);
    },
  };
}
