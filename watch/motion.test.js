import test from "node:test";
import assert from "node:assert/strict";
import { pose, chain, train, rate } from "./motion.js";
import {
  crownState,
  rotate,
  targetDelta,
  displayTime,
  crownCommand,
  validCrown,
} from "./crown.js";
test("M01 clutch separates winding and signed setting, including noon", () => {
  const c = crownState();
  rotate(c, 1);
  rotate(c, -0.5);
  assert.equal(c.wound, 1);
  assert.equal(c.minutes, 0);
  c.setting = true;
  rotate(c, 1);
  rotate(c, -0.25);
  assert.equal(c.minutes, 45);
  assert.equal(c.wound, 1);
  assert.equal(displayTime(-1), "11:59:59");
  assert.equal(displayTime(43200), "12:00:00");
  assert.equal(targetDelta(43199, 2), 3);
  assert.equal(targetDelta(60, 719), -2);
  assert.ok(!validCrown({ ...c, seconds: 0, xray: false, turns: "1" }));
});
test("M01 accepts explicit time commands and ignores hypotheticals", () => {
  for (const t of ["帮我把时间调到下午三点半", "调到15:30", "调至三点三十分"])
    assert.deepEqual(crownCommand(t), { op: "set", minutes: 210 });
  for (const t of [
    "不要调到15:30",
    "调到15:30吗",
    "调到25:00",
    "调到12:60",
    "如果拉出表冠",
    "分针转一圈，时针转多少？",
  ])
    assert.equal(crownCommand(t), undefined);
});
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

import { releasedTime, advanceTime, spread } from "./motion.js";
test("five half-tooth releases per second keep every mesh phased", () => {
  for (let i = 0; i <= 30; i++) {
    const t = releasedTime(i / 5);
    near(t * rate[4] * 360, i * 12);
    near(releasedTime(i / 5 + 0.04), t);
  }
  for (const fps of [24, 60, 144]) {
    let time = 0;
    for (let j = 0; j < 6 * fps; j++) {
      time = advanceTime(time, 1 / fps, true, 0);
      const t = releasedTime(time);
      for (let i = 1; i < train.length; i++) {
        const a = train[i - 1],
          b = train[i];
        const axis = Math.atan2(b.y - a.y, b.x - a.x);
        const angle = (k) => (train[k].phase || 0) + 2 * Math.PI * rate[k] * t;
        near(
          Math.cos(
            (axis - angle(i - 1)) * a.teeth +
              (axis + Math.PI - angle(i)) * b.leaves,
          ),
          -1,
        );
      }
    }
    near(releasedTime(time), 6);
    near(advanceTime(time, 1, false, 0), time);
    near(advanceTime(time, 1, true, 0.001), time);
  }
});
test("sample all boundaries in both directions and check axial clearances", () => {
  for (let i = 1000; i >= 0; i--) {
    const t = i / 1000,
      p = pose(t);
    assert.ok(88 * p.glass >= 65 * p.bezel);
    assert.ok(48 * p.hands >= 32 * p.dial);
    if (p.plates) assert.ok(32 * p.dial + 2 - (7.99 + 15 * p.plates) > 10);
    for (const [k, g] of train.entries()) {
      const v = spread(k, p.train);
      if (p.train <= 0.48) near(v.y, g.y);
      if (!p.train) near(v.z, -1.25 + 0.47 * k);
    }
  }
});
