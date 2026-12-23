import { test } from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera } from "three";
import { liveStage, renderBudget } from "./live-stage.js";

function fixture(t) {
  const style = {
    setProperty(k, v) {
      this[k] = v;
    },
    removeProperty(k) {
      delete this[k];
    },
  };
  const element = {
    style,
    dataset: {},
    getBoundingClientRect: () => ({
      width: 1200,
      height: 680,
      top: 40,
      left: 50,
    }),
  };
  const globals = {
    devicePixelRatio: 2,
    document: {
      body: {
        style,
        dataset: {},
        hasAttribute: () => !!element.dataset.travel,
      },
    },
    matchMedia: () => ({ matches: false }),
    window: {},
  };
  const old = Object.fromEntries(
    Object.keys(globals).map((k) => [k, globalThis[k]]),
  );
  Object.assign(globalThis, globals);
  t.after(() => {
    for (const [k, v] of Object.entries(old))
      if (v === undefined) delete globalThis[k];
      else globalThis[k] = v;
  });
  return element;
}

test("initial quality follows the laid-out viewport, not the temporary iframe width", (t) => {
  const el = fixture(t);
  let narrow = true;
  globalThis.matchMedia = () => ({ matches: narrow });
  const budget = renderBudget({
    domElement: el,
    setPixelRatio() {},
    setSize() {},
  });
  budget.resize(300, 150);
  assert.equal(el.dataset.quality, "balanced");
  narrow = false;
  budget.resize(1040, 600);
  assert.equal(el.dataset.quality, "fine");
});

test("pixel budget ignores a covered camera and only raises quality after sustained recovery", (t) => {
  const el = fixture(t);
  const renderer = {
    domElement: el,
    setPixelRatio(v) {
      this.ratio = v;
    },
    setSize() {},
  };
  const budget = renderBudget(renderer);
  budget.resize(3840, 2160);
  let time = 0;
  function frames(count, dt) {
    for (let i = 0; i < count; i++) budget.sample((time += dt));
  }
  el.dataset.travel = "in";
  frames(120, 60);
  assert.equal(budget.level, 2);
  delete el.dataset.travel;
  frames(48, 40);
  assert.equal(el.dataset.quality, "balanced");
  frames(48, 40);
  assert.equal(el.dataset.quality, "eco");
  assert.ok(3840 * 2160 * renderer.ratio ** 2 <= 970001);
  frames(191, 16);
  assert.equal(budget.level, 0);
  frames(1, 16);
  assert.equal(budget.level, 1);
  frames(192, 16);
  assert.equal(budget.level, 2);
});

test("cold compilation cannot consume the camera move, and picking keeps its projection", (t) => {
  const el = fixture(t);
  const cam = new PerspectiveCamera(32, 1200 / 680, 0.1, 1000);
  cam.position.set(8, 5, 22);
  cam.lookAt(0, 1, 0);
  cam.setViewOffset(1200, 680, -135, 20, 1200, 680);
  const expected = cam.clone();
  const journey = liveStage(cam, el);
  const events = [];
  window.atomTravel(el.getBoundingClientRect(), false, true, (s) =>
    events.push(s),
  );
  function draw(t) {
    journey.tick(t);
    journey.before();
    const x = cam.projectionMatrix.elements[8];
    journey.after();
    assert.ok(cam.projectionMatrix.equals(expected.projectionMatrix));
    assert.ok(cam.position.equals(expected.position));
    return x;
  }
  assert.ok(journey.priming);
  assert.ok(draw(100) === 0);
  assert.ok(!journey.priming);
  assert.deepEqual(events, []);
  draw(5200);
  draw(5250);
  draw(5350);
  assert.deepEqual(events, ["ready"]);
  draw(8200);
  assert.ok(journey.progress > 0 && journey.progress < 0.05);
  window.atomSkipTravel();
  assert.equal(draw(8220), expected.projectionMatrix.elements[8]);
  assert.deepEqual(events, ["ready", "done"]);
  assert.equal(el.style.transform, undefined);
  assert.equal(journey.active, false);
});
