import test from "node:test";
import assert from "node:assert/strict";
import { pose, chain, train, rate } from "./motion.js";
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, x + " != " + y);
test("hinges stay joined at constant pitch; clasp meets on back", () => {
  for (let i = 0; i <= 100; i++) {
    const links = chain(i / 100);
    assert.equal(links.length, 13);
    let [y, z] = [22, -1.9];
    for (const l of links.slice(0, -1)) {
      near(y, l.y);
      near(z, l.z);
      y += 6.3 * Math.cos(l.angle);
      z += 6.3 * Math.sin(l.angle);
    }
    near(y, links.at(-1).y);
    near(z, links.at(-1).z);
    if (!i) near(y, 14.767038487796434);
  }
});
test("release and reassemble in dependency order including intermediate reversals", () => {
  const states = Array.from({ length: 101 }, (_, i) => pose(i / 100));
  for (let i = 100; i >= 0; i--) {
    let p = pose(i / 100);
    assert.deepEqual(p, states[i]);
    if (p.detach > 0) near(p.pin, 1);
    if (p.pin > 0) near(p.open, 1);
    if (p.crown > 0) near(p.detach, 1);
    if (p.plates > 0) near(p.screws, 1);
    if (p.train > 0) near(p.plates, 1);
    for (const key in p) {
      near(states[0][key], 0);
      near(states[100][key], 1);
    }
  }
});
test("wheel pitch, alternating direction and rates from common shaft clock", () => {
  train.slice(1).forEach((g, i) => {
    const a = train[i];
    near(a.r + g.pin, Math.hypot(g.x - a.x, g.y - a.y));
    near(rate[i] * a.teeth, -rate[i + 1] * g.leaves);
  });
  near(rate[1], -1 / 3600);
  near(rate[3], -1 / 60);
  near(rate[4], 1 / 6);
});
