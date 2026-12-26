import test from "node:test";
import assert from "node:assert/strict";
import { planInquiry, validateProposal } from "./inquiry-agent.js";
import * as lab from "./intent-route.js";
import { planPolicy } from "./inquiry-policy.js";
const v = "V12 的 3 缸或者 8 缸失火，只能测一次燃烧，选什么角度能分清？";
const m = "M01 空储备上链一圈或两圈，只能看一次是否还在走，选第几秒？";
for (const [text, candidates, point] of [
  [v, [3, 8], 240],
  [m, [1, 2], 60],
  [v.replace("3 缸", "7 缸"), [7, 8], 60],
]) {
  test("one observation, two hypotheses: " + text, async () => {
    const { plan } = await planInquiry(text);
    assert.deepEqual(plan?.candidates, candidates);
    assert.equal(plan.budget, 1);
    assert.equal(planPolicy(plan).tree.probe.point, point);
    for (const p of [
      { ...plan, budget: 2 },
      { ...plan, candidates: [2, 5] },
    ])
      assert.equal(validateProposal(text, p).ok, false);
  });
}
test("route failed single-shot questions without increasing the budget", () => {
  assert.equal(lab.routeIntent(v).kind, "research");
  assert.equal(lab.routeIntent(m).kind, "research");
  assert.equal(
    lab.routeIntent(
      "M01 空储备先上链1圈再等30秒，与先等30秒再上链1圈，余量一样吗",
    ).kind,
    "research",
  );
  assert.notEqual(lab.routeIntent(v.replace("或者", "同时")).kind, "research");
});
test("preserve ambiguous watch hypotheses and recalculate if time changes", () => {
  const t = "M01 初始快3秒与每天快12秒，第六小时读数一样，还能怎么区分？";
  const r = lab.routeIntent(t);
  assert.equal(r.kind, "drift");
  assert.deepEqual(lab.driftAt(r, 6), [3, 3]);
  assert.deepEqual(lab.driftAt(r, 12), [3, 6]);
  assert.equal(lab.routeIntent(t + "中途停表").kind, "guard");
  assert.equal(lab.routeIntent(t.replace("12秒", "120秒")).kind, "guard");
  assert.deepEqual(
    lab.driftAt(
      lab.routeIntent(t.replace("快3", "慢3").replace("快12", "慢12")),
      12,
    ),
    [-3, -6],
  );
});
test("downstroke is insufficient: independently find intake and power samples", () => {
  const r = lab.routeIntent("V12 第七缸活塞往下就是做功吗？请找一个反例。");
  assert.equal(r.kind, "down");
  assert.equal(r.cylinder, 7);
  const [power, intake] = lab.downEvidence(r);
  assert.equal(power.stage, "做功");
  assert.equal(intake.stage, "进气");
  assert.equal(power.direction, -1);
  assert.equal(intake.direction, -1);
});
