import test from "node:test";
import assert from "node:assert/strict";
import { Scene } from "three";
import { engine } from "./model.js";
import { layout, lastStep } from "./assembly.js";

test("reversing each assembly step restores every visible instance", () => {
  const scene = new Scene(),
    move = engine(scene);
  function sample(t) {
    move(35, t / lastStep, 1, false);
    return scene.children.map((m) =>
      m.instanceMatrix.array.slice(0, m.count * 16),
    );
  }
  const poses = Array.from({ length: 17 }, (_, i) => sample(i / 2));
  for (let i = 16; i >= 0; i--) assert.deepEqual(sample(i / 2), poses[i]);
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
