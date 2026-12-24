import { test } from "node:test";
import assert from "node:assert/strict";
import {
  trial,
  remainingCandidates,
  grade,
  sample,
  practice,
} from "./diagnosis.js";
for (const key of ["V", "M", "Vx", "Mx"])
  test("ambiguity, choice of probe and local validation " + key, () => {
    for (let seed = 0; seed < 4; seed++) {
      const t = trial(key, seed),
        v = key.startsWith("V");
      assert.equal(remainingCandidates(key, t.initial).length, 2);
      assert.deepEqual(t.initial, v ? { count: 11, gap: 120 } : { angle: 12 });
      for (const p of t.probes) {
        const data = sample(key, t.hidden, p),
          choices = remainingCandidates(key, { ...t.initial, [p]: data });
        if (["count", "gap", "speed"].includes(p))
          assert.equal(choices.length, 2);
        else assert.deepEqual(choices, [t.hidden]);
      }
      const probe = v ? "slot" : "endurance",
        r = {
          key,
          seed,
          first: 2,
          basis: "open",
          observed: { [probe]: sample(key, t.hidden, probe) },
          final: t.hidden,
          proof: probe,
          hint: false,
        };
      assert.equal(grade(r).status, "独立定位");
      assert.equal(grade({ ...r, first: 0 }).status, "自行修正");
      assert.equal(grade({ ...r, hint: true }).status, "提示后定位");
      assert.equal(grade({ ...r, proof: "open" }).status, "猜中但依据不足");
      assert.throws(() => grade({ ...r, observed: { [probe]: 999 } }));
      assert.equal(grade({ ...r, final: 0 }).status, "保留判断");
      assert.ok(practice("train." + key[0]));
    }
  });
test("one turn is exhausted at 65, two still running. Across zero is a real slot", () => {
  assert.deepEqual(
    [sample("M", 1, "reserve"), sample("M", 2, "reserve")],
    [58, 118],
  );
  assert.deepEqual(
    [sample("M", 1, "endurance"), sample("M", 2, "endurance")],
    [0, 55],
  );
  assert.deepEqual(
    [sample("V", 3, "slot"), sample("V", 8, "slot"), sample("Vx", 1, "slot")],
    [240, 540, 0],
  );
});
