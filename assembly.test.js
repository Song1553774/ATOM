import {
  dollyBack,
  returnStart,
  wideArrival,
  filmDuration,
} from "./opening.js";
import { Raycaster, Vector3 } from "three";
import test from "node:test";
import assert from "node:assert/strict";
import { Scene } from "three";
import { engine } from "./model.js";
import { jointPose, pitch, shank, layout, lastStep } from "./assembly.js";

test("intake screens and split ring packs follow their respective banks", () => {
  const scene = new Scene(),
    move = engine(scene);
  move(0, 0, 1);
  const batch = (name) => scene.children.find((o) => o.geometry.name === name);
  const screens = batch("intake-screen"),
    rings = batch("split-ring");
  assert.equal(screens.count, 12);
  assert.equal(rings.count, 0);
  move(65, 0, 1, true);
  assert.equal(screens.count, 0);
  assert.equal(rings.count, 36);
  const packs = new Map();
  for (const { parent: band } of rings.userData.source) {
    const piston = band.parent;
    assert.equal(piston.userData.part, "piston");
    if (!packs.has(piston)) packs.set(piston, []);
    packs.get(piston).push(band.rotation.y);
  }
  assert.equal(packs.size, 12);
  for (const angles of packs.values()) {
    assert.equal(angles.length, 3);
    for (let i = 0; i < 3; i++)
      assert.ok(
        Math.abs(Math.cos(angles[i] - angles[(i + 1) % 3]) + 0.5) < 1e-7,
      );
  }
  const vertices = rings.geometry.getAttribute("position");
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      z = vertices.getZ(i);
    assert.ok(
      Math.hypot(x, z) <= 0.61101 && Math.abs(vertices.getY(i)) <= 0.01801,
    );
    assert.ok(Math.abs(Math.atan2(x, z)) > 0.0169, "ring gap remains open");
  }
  move(65, 0, 1);
  assert.equal(screens.count, 12);
  assert.equal(rings.count, 0);
  move(65, 1, 1);
  assert.equal(screens.count, 12);
  assert.equal(rings.count, 36);
});

test("reversing each assembly step restores every visible instance", () => {
  const scene = new Scene(),
    move = engine(scene);
  function sample(t) {
    move(35, t / lastStep, 1, false);
    return scene.children.map((m) =>
      m.instanceMatrix.array.slice(0, m.count * 16),
    );
  }
  const poses = Array.from({ length: 2 * lastStep + 1 }, (_, i) =>
    sample(i / 2),
  );
  for (let i = 2 * lastStep; i >= 0; i--)
    assert.deepEqual(sample(i / 2), poses[i]);
  assert.equal(layout(5 / lastStep).cover, 0);
  assert.equal(layout(6 / lastStep).head, 0);
  assert.equal(layout(7 / lastStep).base, 0);
});
test("cover bolts rotate and rise while the harness stays parked", () => {
  const scene = new Scene(),
    move = engine(scene);
  function pose(time, kind) {
    move(35, time / lastStep, 1, false);
    const matrices = [];
    for (const mesh of scene.children) {
      for (let i = 0; i < mesh.count; i++) {
        let part = mesh.userData.source[i];
        while (part && !part.userData.part) part = part.parent;
        if (part?.userData.part === kind)
          matrices.push(mesh.userData.source[i].matrixWorld.clone());
      }
    }
    return matrices;
  }
  const start = pose(4, "bolt"),
    during = pose(4.42, "bolt");
  assert.ok(
    start.some(
      (m, i) =>
        m.elements[0] !== during[i].elements[0] &&
        m.elements[13] !== during[i].elements[13],
    ),
  );
  const parked = pose(1, "loom");
  assert.ok(parked.length > 0);
  assert.deepEqual(parked, pose(8, "loom"));
});

test("all 76 fasteners follow the helix before axial extraction", () => {
  const move = engine(new Scene());
  assert.equal(move.joints.length, 76);
  for (const j of move.joints) {
    for (let k = 0; k <= 100; k++) {
      const state = jointPose(j.start + ((j.end - j.start) * k) / 100, j);
      if (k <= 72) assert.ok(Math.abs(state.lift - state.turns * pitch) < 1e-9);
      else assert.ok(Math.abs(state.turns - 3) < 1e-9);
      assert.equal(state.clear, state.lift >= shank);
      assert.ok(state.resistance >= 0 && state.resistance <= 1);
    }
    assert.equal(layout(1, { [j.key]: true })[j.key], 0);
  }
});
test("carrier motion waits for bolt tips, connector latch and belt relief", () => {
  const move = engine(new Scene());
  for (let i = 0; i <= 400; i++) {
    const e = i / 400,
      p = layout(e);
    move(0, e, 1);
    for (const j of move.joints) {
      if (p[j.key] > 0 || (j.key === "loom" && p.unplug > 0))
        assert.ok(j.screw.position.y >= shank);
    }
    if (p.unplug > 0) assert.equal(p.latch, 1);
    if (p.loom > 0) assert.equal(p.unplug, 1);
    if (p.belt > 0) assert.equal(p.tension, 1);
    if (p.drive > 0) assert.equal(p.belt, 1);
  }
});

test("internal release order and wrist pin alignment in both banks", () => {
  const move = engine(new Scene());
  const parts = (stage) => move.paths.filter((x) => x.stage === stage);
  assert.deepEqual(
    Array.from({ length: 9 }, (_, i) => parts(i + 8).length),
    [4, 24, 1, 12, 12, 12, 12, 7, 1],
  );
  const pistons = parts(12),
    rods = parts(14);
  for (const a of [0, 35, 173, 348]) {
    for (let i = 70; i <= 160; i++) {
      const e = i / 10 / lastStep,
        p = layout(e);
      move(a, e, 1);
      if (p.cams > 0) assert.equal(p.camCaps, 1);
      if (p.springs > 0) assert.equal(p.retainers, 1);
      if (p.pull > 0) assert.equal(p.rodCaps, 1);
      if (p.split > 0) assert.equal(p.pin, 1);
      if (p.crank > 0) assert.equal(p.mains, 1);
      if (i <= 130)
        rods.forEach(({ part: r }, k) => {
          const pos = pistons[k].part.position;
          assert.ok(
            Math.abs(r.position.y + 2.04 * Math.cos(r.rotation.x) - pos.y) <
              1e-6,
          );
          assert.ok(
            Math.abs(r.position.z + 2.04 * Math.sin(r.rotation.x) - pos.z) <
              1e-6,
          );
        });
    }
  }
});

test("cutaway shows only one ignition cue, restricted to the selected power stroke", () => {
  const scene = new Scene(),
    move = engine(scene);
  const lit = () =>
    scene.children
      .filter((m) => m.material?.uniforms?.phase)
      .reduce((n, m) => n + m.count, 0);
  move(35, 0, 1, true);
  assert.equal(lit(), 1);
  move(35, 0, 1, true, 1);
  assert.equal(lit(), 0);
  move(35, 0, 1, true, 7);
  assert.equal(lit(), 1);
  move(35, 0, 2, true);
  assert.equal(lit(), 0);
  move(135, 0, 1, true);
  assert.equal(lit(), 0);
  move(35, 0, 1, false);
  assert.equal(lit(), 0);
});

test("one continuous drive belt clears the pulleys before the carrier moves", () => {
  const scene = new Scene(),
    move = engine(scene);
  function at(t) {
    move(95, t / lastStep, 8, false);
    const belts = scene.children
      .flatMap((m) => m.userData.source.slice(0, m.count))
      .filter((o) => o.userData.part === "belt");
    assert.equal(belts.length, 1);
    const belt = belts[0];
    const g = belt.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    assert.ok(g.boundingBox.min.y < -0.9 && g.boundingBox.max.y > 4.1);
    assert.ok(g.boundingBox.min.z < -2.7 && g.boundingBox.max.z > 2.7);
    return belt.matrixWorld.elements[12];
  }
  const fitted = at(0);
  assert.equal(at(3.24), fitted);
  assert.ok(at(3.54) > fitted + 0.8);
  assert.ok(at(4) > fitted + 3);
  assert.equal(at(0), fitted);
});

test("wrist pins, piston bosses and rod bushings have open, aligned bores", () => {
  const scene = new Scene(),
    move = engine(scene);
  move(95, 0, 8, true);
  for (const { part, stage } of move.paths) {
    if (![12, 13, 14].includes(stage)) continue;
    const at = stage === 14 ? 2.04 : 0;
    const world = (p) => p.applyMatrix4(part.matrixWorld);
    const sight = new Raycaster(
      world(new Vector3(1, at, 0)),
      new Vector3(-1, 0, 0),
    );
    assert.equal(
      sight.intersectObject(part, true).length,
      0,
      "blocked " + part.userData.part,
    );
    sight.ray.origin.copy(
      world(new Vector3(1, at, stage === 13 ? 0.082 : 0.155)),
    );
    assert.ok(sight.intersectObject(part, true).length > 0);
  }
});

test("opening pulls back continuously and settles at the exact wide pose", () => {
  const start = new Vector3(1.7, 6.12, 6.47),
    focus = new Vector3(1.05, 3.72, 2.82);
  for (const scale of [1, 2.4]) {
    const wide = new Vector3(0, 1.34, 0),
      end = new Vector3(14, 7, 15).multiplyScalar(scale).add(wide);
    const position = new Vector3(),
      target = new Vector3(),
      move = dollyBack(start, focus, end, wide);
    move(returnStart, position, target);
    assert.ok(position.distanceTo(start) < 1e-8);
    assert.deepEqual(target, focus);
    let radius = position.distanceTo(target);
    for (let t = returnStart; t < filmDuration; t += 1 / 60) {
      move(t, position, target);
      const next = position.distanceTo(target);
      assert.ok(next >= radius - 1e-7 && next < radius * 1.04);
      radius = next;
    }
    for (const t of [wideArrival, filmDuration]) {
      move(t, position, target);
      assert.deepEqual(position, end);
      assert.deepEqual(target, wide);
    }
  }
});

test("angle-only uploads agree with full pose evaluation including transitions", () => {
  const scene = new Scene(),
    move = engine(scene);
  for (const [e, cut] of [
    [0, false],
    [0, true],
    [0.45, false],
    [1, false],
  ]) {
    move(10, e, 4, cut);
    move(237, e, 4, cut);
    const saved = scene.children.map((m) =>
      m.instanceMatrix.array.slice(0, 16 * m.count),
    );
    move(237, e, 7, cut);
    move(237, e, 4, cut);
    scene.children.forEach((m, k) =>
      assert.deepEqual(
        m.instanceMatrix.array.slice(0, 16 * m.count),
        saved[k],
        "batch " + k,
      ),
    );
  }
});

test("cutaway moves the casing and covers apart and restores their instance matrices", () => {
  const scene = new Scene(),
    move = engine(scene);
  function sample(section) {
    move(35, 0, 1, section > 0, 0, false, section);
    const y = {};
    for (const mesh of scene.children) {
      for (let i = 0; i < mesh.count; i++) {
        let part = mesh.userData.source[i];
        while (part && !part.userData.part) part = part.parent;
        if (part)
          y[part.userData.part] ??= mesh.instanceMatrix.array[i * 16 + 13];
      }
    }
    return {
      y,
      matrices: scene.children.map((m) =>
        m.instanceMatrix.array.slice(0, m.count * 16),
      ),
    };
  }
  const closed = sample(0),
    early = sample(0.25),
    mid = sample(0.5);
  assert.ok(mid.y.case < early.y.case && early.y.case < closed.y.case);
  assert.ok(mid.y.cover > early.y.cover && early.y.cover > closed.y.cover);
  assert.equal(sample(1).y.case, undefined);
  assert.deepEqual(sample(0.5), mid);
  assert.deepEqual(sample(0), closed);
});
