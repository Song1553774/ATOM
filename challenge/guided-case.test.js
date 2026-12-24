import test from "node:test";
import assert from "node:assert/strict";
import { makeCase, change, compare, readPoint } from "./guided-case.js";
import { routeIntent } from "./intent-route.js";
test("first observations are genuinely ambiguous; restrictions and budget matter", () => {
  const v = makeCase("V", 1),
    m = makeCase("M", 0);
  assert.equal(compare(v).remaining.length, 3);
  assert.equal(compare(v).probe, 10);
  assert.equal(compare(change(v, "exclude")).probe, 30);
  assert.equal(compare(change(v, "before")).probe, null);
  assert.equal(compare(change(v, "mirror")).probe, 30);
  assert.equal(readPoint(v, -10).remaining.length, 3);
  assert.equal(readPoint(v, 10).result, "miss");
  assert.equal(compare(m).probe, 9);
  assert.equal(compare(change(m, "wide")).probe, 24);
  assert.equal(compare(change(m, "only")).probe, null);
  assert.equal(readPoint(change(m, "only"), 9).remaining.length, 2);
  assert.equal(readPoint(m, 24).result, "fast");
  assert.throws(() => readPoint(change(m, "only"), 24));
  assert.ok(!JSON.stringify(v).includes("hidden"));
});
test("same query in the lab and inside the physical room means the same thing", () => {
  assert.equal(
    routeIntent("M01 每天慢7秒，起初快3秒，连续供能，过了36小时差多少").plan.q
      .rate,
    -7,
  );
  assert.equal(
    routeIntent("V12 第7缸，压缩比11，失火，曲轴相位30度，计算缸压").plan.q
      .cylinder,
    7,
  );
  assert.equal(routeIntent("第 7 缸失火，活塞还会动吗？").kind, "lab");
  assert.equal(routeIntent("M01 日差7毫秒").kind, "guard");
});
import { validPhysics, physicsPrompt } from "./physics-agent.js";
test("duration, daily rate and initial offset are independent constraints", () => {
  const b = {
    kind: "physics",
    phase: "draft",
    text: "M01 日差0秒，储备120秒，观察180秒，走时偏差",
  };
  const q = {
    model: "M",
    action: "time",
    set: { rate: 0, seconds: 180, power: 120 },
  };
  assert.equal(validPhysics(b, q), true);
  assert.equal(validPhysics(b, { ...q, set: { ...q.set, offset: 0 } }), false);
  assert.match(physicsPrompt("draft"), /未说明初始偏差/);
});
