import review from "../checks/judge-intent.json" with { type: "json" };
test("unmeasurable or missing conditions cannot turn into a different question", () => {
  for (const [q, expected] of review.regression) {
    const r = resolveRequest(q);
    assert.equal(r.plan ? encode(r.plan) : r.status, expected, q);
    if (!r.plan)
      for (const id of Object.keys(topics))
        assert.equal(resolveRequest(q, id).plan, undefined);
  }
});
test("duration requires explicit zero, supported turns and reproduces exactly", () => {
  for (const n of [1, 2, 3]) {
    const r = resolveRequest("从空储备开始上链" + n + "圈可以走多久？");
    assert.equal(encode(r.plan), "duration." + n);
    assert.deepEqual(decode(encode(r.plan)), r.plan);
  }
  for (const q of [
    "上链半圈能走多久",
    "上链十一圈能走多久",
    "上链两圈加15分钟能走多久",
    "保持曲轴不动看第三缸",
    "零储备上链1.5圈能走多久",
    "比较排气温度",
    "设为900rpm",
  ])
    assert.ok(!resolveRequest(q).plan, q);
});
import { test } from "node:test";
import { resolveRequest } from "./director.js";
test("only execute explicit feasible comparisons", () => {
  for (const q of [
    "在3、8两缸各试一次失火",
    "第 3、8 缸分别失火",
    "比较3和8缸",
    "比较第三、第八缸",
  ])
    assert.equal(encode(resolveRequest(q).plan), "slot.3.8", q);
  for (const q of [
    "两缸同时失火会丢几次做功？",
    "让两个气缸一起失火",
    "3、8、9三个缸分别失火",
    "1到3气缸都不点火",
    "向前拨30秒",
    "拨快半刻钟能给表上链吗",
    "拨快20min",
    "把手表调慢五分钟",
    "3/8缸一起失火",
    "1缸和7缸都失火了，会少几次做功？",
    "1缸和7缸同时失火",
    "13缸失火",
    "同时关掉3、8缸",
    "拨慢5分钟",
    "拨快30分钟",
    "拨快5和15分钟",
    "上链三圈",
    "对比3、7、9缸",
  ])
    assert.notEqual(resolveRequest(q).status, "ready", q);
  for (const q of ["一圈对两圈", "能否对比上链一圈和两圈？", "3和8缸失火"])
    assert.equal(resolveRequest(q).status, "clarify");
  for (const q of [
    "我只拨快5分钟能让表重新走起来吗？",
    "拨快五分钟不会让表走起来吧",
  ]) {
    const r = resolveRequest(q);
    assert.equal(encode(r.plan), "dial.m5");
    assert.match(r.control, /5 分钟/);
    assert.equal(r.check, topics.dial.check);
    assert.equal(r.claim, q);
    assert.deepEqual(decode("dial.m5"), r.plan);
    assert.notEqual(resolveRequest(q, "power").status, "ready");
  }
  assert.equal(decode("dial.m6"), null);
});
import assert from "node:assert/strict";
import {
  classify,
  planFor,
  guideFor,
  topics,
  decode,
  encode,
  accept,
} from "./director.js";
import { collect, collectWatch } from "./fixtures.js";
import examples from "./examples.json" with { type: "json" };
import { validAsk } from "./director.js";
test("archive only contains real successful plans and can be recomputed offline", () => {
  assert.equal(new Set(examples.map((x) => x.data.focus)).size, 5);
  for (const r of examples) {
    assert.equal(r.status, 200);
    assert.equal(r.upstream, "200");
    assert.ok(r.tokens > 0 && r.ms > 0 && r.model);
    assert.ok(r.request.reason.includes(r.data.cue));
    assert.ok(validAsk(r.data.focus, r.data.ask));
    assert.ok(planFor(r.data.focus, r.request.reason));
  }
});
test("omitted unit between two cylinder numbers", () => {
  assert.deepEqual(planFor("slot", "比较3和8缸").targets, [3, 8]);
});
const cases = {
  motion: [
    "第十二缸活塞还在动怎么会失火",
    "曲轴带动往复就能说明燃烧了吗",
    "五缸熄火时连杆会停吗",
  ],
  slot: [
    "只知道整机做功11次，能定位吗",
    "比较3缸与8缸失火时的缺口",
    "为什么第1缸失火会跨零",
  ],
  dial: [
    "停表后拨快分针还能自己走吗",
    "只调时间能给表补充能量吗",
    "调时和上链有何分别",
  ],
  power: [
    "发条有动力就代表小秒针在走吗",
    "有储备却暂停了会怎样",
    "松开表冠以后如何确认在走时",
  ],
  both: [
    "活塞和指针都在动，就是有动力吗",
    "对比发动机和手表的动力来源",
    "机械表和气缸的运动能说明什么",
  ],
  unknown: [
    "今天会下雨吗",
    "写一首诗",
    "火星有水吗",
    "constructor",
    "怎么换轮胎",
    "发动机多少钱",
    "如何修理机械表",
  ],
};
for (const [id, qs] of Object.entries(cases))
  test("offline intent " + id, () => {
    for (const q of qs) assert.equal(classify(q).intent, id, q);
  });
test("targets come from text, including Chinese numerals, invalid identifiers require correction", () => {
  assert.deepEqual(planFor("slot", "对比第十二缸和第六缸").targets, [12, 6]);
  assert.deepEqual(planFor("slot", "比较3缸与8缸失火").targets, [3, 8]);
  assert.deepEqual(planFor("motion", "测试1号缸").targets, [1]);
  for (const q of ["13缸", "第零缸", "0号气缸", "-3缸", "1缸、2缸、3缸"])
    assert.equal(planFor("motion", q), null, q);
  assert.equal(planFor("slot", "1缸和1缸"), null);
  assert.equal(planFor("motion", "3缸和8缸"), null);
  assert.equal(planFor("toString", ""), null);
});
test("recipes round trip without text or untrusted actions", () => {
  for (const id of Object.keys(topics)) {
    const p = planFor(id, "");
    assert.deepEqual(decode(encode(p)), p);
  }
  for (const bad of [
    "slot.3.3",
    "power.3",
    "motion.0",
    "constructor",
    "motion.3.9",
    "motion.13",
    "slot.1.7.foo",
    "slot.1e0.7",
  ])
    assert.equal(decode(bad), null);
});
test("request must be a short anonymous question", () => {
  for (const x of ["", null, [], "x".repeat(161), "  "])
    assert.equal(guideFor(x), null);
  assert.equal(guideFor("比较销高").basis, "director");
});
test("mismatched V12 evidence cannot be used in a case", () => {
  let shots = collect(7);
  assert.equal(accept(7, shots).missing, 60);
  assert.throws(() => accept(1, shots));
  shots[2].pin += 1;
  assert.throws(() => accept(7, shots));
  assert.throws(() => accept("watch", collectWatch()));
});
