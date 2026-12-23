import * as T from "three";
const { lerp, smootherstep } = T.MathUtils;

// Judge sustained drawing cost, not page load, a paused model or a tab switch.
export function renderBudget(renderer) {
  let level = 2;
  let w = 0,
    h = 0,
    previous = 0,
    frames = 0,
    elapsed = 0,
    fast = 0;
  function resize(width, height) {
    w = width;
    h = height;
    if (!w || !h) return;
    // A newly attached srcdoc can initially report the default iframe size.
    // Read the responsive breakpoint at layout, before adaptive sampling.
    if (!previous) level = matchMedia("(max-width:700px)").matches ? 1 : 2;
    const ratio = Math.min(
      [1, 1.3, 1.75][level],
      Math.max(1.15, devicePixelRatio),
      Math.sqrt([970000, 1750000, 3200000][level] / Math.max(1, w * h)),
    );
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    renderer.domElement.dataset.quality = ["eco", "balanced", "fine"][level];
  }
  return {
    resize,
    get level() {
      return level;
    },
    sample(t) {
      const dt = t - previous;
      previous = t;
      if (
        dt <= 0 ||
        dt > 750 ||
        document.hidden ||
        !w ||
        document.body.hasAttribute("data-travel")
      )
        return;
      elapsed += Math.min(100, dt);
      if (++frames < 48) return;
      const ms = elapsed / frames;
      frames = elapsed = 0;
      fast = ms < 18.5 ? fast + 1 : 0;
      const next =
        ms > (level === 2 ? 24 : 32)
          ? Math.max(0, level - 1)
          : fast >= 4
            ? Math.min(2, level + 1)
            : level;
      if (next !== level) {
        level = next;
        fast = 0;
        resize(w, h);
      }
    },
  };
}

// A separate camera pose for the hand-off keeps orbit, picking, lab and
// disassembly controls in their own coordinate systems. The same path runs
// backwards when leaving the live view.
export function liveStage(camera, element, watch = false) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const normal = new T.PerspectiveCamera();
  const start = new T.PerspectiveCamera(30);
  const point = watch ? new T.Vector3(1, -6, -12) : new T.Vector3(0, 1.56, 0);
  const eye = watch
    ? new T.Vector3(0.43, -0.214, 1)
    : new T.Vector3(0.82, 0.448, 1);
  start.position
    .copy(eye)
    .setLength(watch ? 173.5 : 24.2)
    .add(point);
  start.lookAt(point);
  let trip = null,
    progress = 1;
  window.atomTravel = (plate, reverse, lab, notify) => {
    const duration = reverse ? 950 : lab ? 1780 : watch ? 1350 : 1210;
    trip = {
      plate,
      reverse,
      lab,
      notify,
      duration,
      previous: null,
      elapsed: 0,
      frames: 0,
      coverFrames: lab && !reverse && !watch ? 4 : 2,
    };
    progress = reverse ? 1 : 0;
    document.body.dataset.travel = reverse ? "out" : "in";
    document.body.style.setProperty("--controls", reverse ? 1 : 0);
    document.body.style.setProperty("--panels", reverse ? 1 : 0);
  };
  window.atomSkipTravel = () => {
    if (trip) trip.elapsed = trip.duration;
  };
  function tick(t) {
    if (!trip) return;
    const { reverse, duration } = trip;
    if (trip.visible && reduce.matches) trip.elapsed = duration;
    if (!trip.rect) trip.rect = element.getBoundingClientRect();
    // A cold material can stall the GPU for longer than the entire move.
    // Render under the cover until both the canvas and UI layers have painted.
    if (trip.visible)
      trip.elapsed += T.MathUtils.clamp(t - trip.previous, 0, 68);
    trip.previous = t;
    const u = Math.min(1, trip.elapsed / duration);
    progress = reverse ? 1 - u : u;
    const controls = reverse
      ? 1 - smootherstep(u, 0, 0.19)
      : smootherstep(u, trip.lab ? 0.65 : 0.58, 0.94);
    document.body.style.setProperty("--controls", controls);
    document.body.style.setProperty(
      "--panels",
      reverse
        ? 1 - smootherstep(u, 0, 0.15)
        : smootherstep(u, trip.lab ? 0.74 : 0.68, 1),
    );
    trip.complete = u >= 1;
  }
  function before() {
    if (!trip) return;
    const { plate, rect } = trip;
    const p = smootherstep(progress, 0.12, 0.92);
    normal.copy(camera);
    const fit = Math.min(1, camera.aspect / (watch ? 0.78 : 1.13));
    const span = (plate.height * (watch ? 0.894 : 1.022)) / fit;
    const scale = lerp(span / rect.height, 1, p);
    const dx =
      (plate.left +
        plate.width * (watch ? 0.69 : 0.678) -
        rect.left -
        rect.width / 2) *
      (1 - p);
    const dy =
      (plate.top +
        plate.height * (watch ? 0.514 : 0.487) -
        rect.top -
        rect.height / 2) *
      (1 - p);
    element.style.transform =
      "translate(" + dx + "px," + dy + "px) scale(" + scale + ")";
    // Orbit around the model instead of crossing its interior on a large turn.
    const turn = normal.quaternion.clone().slerp(start.quaternion, 1 - p);
    const endDistance = normal.position.distanceTo(point);
    const endTarget = new T.Vector3(0, 0, -endDistance)
      .applyQuaternion(normal.quaternion)
      .add(normal.position);
    camera.quaternion.copy(turn);
    camera.position
      .set(0, 0, lerp(watch ? 173.5 : 24.2, endDistance, p))
      .applyQuaternion(turn)
      .add(point.clone().lerp(endTarget, p));
    camera.updateMatrixWorld();
    const e = camera.projectionMatrix.elements;
    const focal = fit / Math.tan(Math.PI / 12);
    e[0] = lerp(focal / camera.aspect, e[0], p);
    e[5] = lerp(focal, e[5], p);
    e[8] *= p;
    e[9] *= p;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  function after() {
    if (!trip) return;
    camera.copy(normal);
    const { notify, reverse, complete } = trip;
    if (!trip.visible && ++trip.frames >= trip.coverFrames) {
      trip.visible = true;
      notify("ready");
    }
    if (complete) {
      trip = null;
      if (!reverse) {
        element.style.removeProperty("transform");
        delete document.body.dataset.travel;
        document.body.style.removeProperty("--controls");
        document.body.style.removeProperty("--panels");
      }
      notify("done");
    }
  }
  return {
    tick,
    before,
    after,
    get active() {
      return !!trip;
    },
    get priming() {
      return !!trip && !trip.reverse && trip.frames === 0;
    },
    get progress() {
      return progress;
    },
    get lab() {
      return !!trip?.lab;
    },
    get reverse() {
      return !!trip?.reverse;
    },
  };
}

// A warmed frame should not animate the engine or consume watch reserve.
export function holdPreview(resume) {
  const frame = window.frameElement;
  if (!frame?.hasAttribute("data-warm")) return false;
  const observer = new MutationObserver(() => {
    if (frame.hasAttribute("data-warm")) return;
    observer.disconnect();
    requestAnimationFrame(resume);
  });
  observer.observe(frame, { attributes: true, attributeFilter: ["data-warm"] });
  return true;
}
