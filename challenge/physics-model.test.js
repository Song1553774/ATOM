import test from "node:test";

test("post-correction simulation advances an independent powered clock", () => {
  const q = { ...defaults("M"), seconds: 43, rate: 23.17, power: 200 };
  const r = calibrate(q);
  near(r.after.hz, 2.5);
  near(r.after.clock, 43);
  near(r.after.error, 0);
});
import assert from "node:assert/strict";
import {
  defaults,
  cycle,
  sample,
  optimize,
  watch,
  calibrate,
  rangeFor,
  trace,
} from "./physics-model.js";
const V = defaults("V"),
  M = defaults("M"),
  near = (x, y, e = 1e-8) => assert.ok(Math.abs(x - y) <= e, [x, y]);
test("ideal dry air, compression and discontinuities", () => {
  const r = cycle(V);
  near(r.p2, 10 ** 1.4);
  near(r.t2, 300 * 10 ** 0.4);
  near(r.peak, 10 ** 1.4 + 40);
  near(r.eta, 1 - 10 ** -0.4);
  near(r.work, r.heat - r.reject);
  near(sample(V, -180).volume, 10);
  near(sample(V, 0).volume, 1);
  near(sample(V, 0).p, r.peak);
  near(sample(V, 180).p, 1);
  near(sample(V, 720).p, sample(V, 0).p);
  near(sample(V, -30).volume, sample(V, 30).volume);
  assert.equal(sample({ ...V, cylinder: 7 }, 30).angle, 90);
  for (const mode of ["normal", "miss", "weak", "charge"])
    for (const ratio of [6, 10, 15]) {
      const q = { ...V, mode, ratio },
        xs = trace(q),
        c = cycle(q);
      const area = xs
        .slice(1)
        .reduce(
          (a, x, i) =>
            a + 0.5 * (xs[i].p + x.p) * (x.volume - xs[i].volume) * 100 * c.vc,
          0,
        );
      near(area, c.work, 0.05);
      near(c.heat - c.reject, c.work);
    }
});
test("null efficiency without heat and maximal feasible grid ratio", () => {
  const miss = cycle({ ...V, mode: "miss" });
  assert.equal(miss.eta, null);
  near(miss.work, 0);
  near(sample(V, -30).p, sample({ ...V, mode: "miss" }, -30).p);
  assert.ok(cycle({ ...V, mode: "charge" }).p2 < cycle(V).p2);
  assert.equal(optimize({ ...V, cap: 10 }), null);
  const x = optimize({ ...V, cap: 66 });
  assert.ok(x.peak <= 66 && cycle({ ...V, ratio: x.ratio + 0.1 }).peak > 66);
  for (const wrong of [
    { ratio: 0 },
    { cylinder: 13 },
    { mode: "x" },
    { pressure: NaN },
  ])
    assert.throws(() => cycle({ ...V, ...wrong }));
});
test("rate, time setting and power loss use different clocks", () => {
  const r = watch({ ...M, rate: 12, offset: 10, seconds: 86400, minutes: 3 });
  near(r.error, 202);
  near(r.drift, 12);
  near(r.hz, 2.5 * (1 + 12 / 86400));
  near(r.beats, 432060);
  const stopped = watch({ ...M, power: 600, rate: -12, seconds: 3600 });
  near(stopped.drift, (-12 * 600) / 86400);
  assert.equal(stopped.running, false);
  near(stopped.error, -3000 - (12 * 600) / 86400);
  near(watch({ ...M, rate: -10, seconds: 604800 }).drift, -70);
  assert.throws(() => watch({ ...M, power: 601 }));
});
test("separate offset and slope, verify adjustment on a disjoint interval", () => {
  const q = { ...M, offset: -8, rate: 13.5, seconds: 7200, minutes: 2 },
    r = calibrate(q);
  near(r.detected, 13.5);
  near(r.residual, 0);
  assert.ok(r.end > r.start);
  assert.throws(() => calibrate({ ...q, seconds: 0 }));
  assert.throws(() => calibrate({ ...q, power: 100 }));
  assert.throws(() => rangeFor("M", "arbitrary"));
});
