import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { planInquiry, validateProposal } from "./inquiry-agent.js";
import { presets } from "./inquiry-spec.js";
import { compareAt, searchWitness } from "./inquiry-search.js";

for (const suite of ["review17", "variant48"]) {
  const cases = JSON.parse(
    readFileSync(new URL("../checks/" + suite + ".json", import.meta.url)),
  );
  for (const [i, [text, expect]] of cases.entries())
    test(suite + "-" + (i + 1) + " " + text, async () => {
      const { plan: p, reason } = await planInquiry(text);
      if (!expect) {
        assert.ok(!p && reason, "歧义或超界不能直接通过");
        return;
      }
      assert.ok(p, reason);
      if (expect.degree) {
        assert.deepEqual(p, {
          ...presets.phase(),
          cylinder: expect.cylinder,
          b: [["advance", expect.degree]],
        });
        const res = searchWitness(p);
        assert.equal(res.coverage, 720);
        if (expect.degree === 180) assert.equal(res.status, "empty");
        if (expect.degree === 360) assert.equal(res.failed, 720);
      } else {
        assert.deepEqual(p, {
          ...presets.sequence(),
          range: [expect.start, expect.start],
          a: expect.a,
          b: expect.b,
        });
        assert.deepEqual(
          compareAt(p, expect.start).tracks.map((t) => t.last.reserve),
          expect.end,
        );
      }
    });
}
test("reject wrong path, wrong side and lost numeric condition in external proposals", () => {
  const p = { ...presets.sequence(), range: [0, 0] };
  const t =
    "M01 从零开始，先上链一圈再等30秒，与先等30秒再上链一圈，剩余储备相同吗？";
  for (const [a, b] of [
    [p.b, p.a],
    [p.a, [["wind", 1]]],
    [[["wind", 1]], p.b],
  ])
    assert.equal(validateProposal(t, { ...p, a, b }).ok, false);
  assert.equal(
    validateProposal(
      "V12 第1缸，两次曲轴角相差了180度，活塞高度相同，运动方向也相同，就一定是同一个冲程吗？",
      presets.phase(),
    ).ok,
    false,
  );
});
test("unassigned numbers, mixed units, negation and implicit defaults never alter the task", async () => {
  for (const clause of [
    "相隔173",
    "相距九十弧度",
    "换成180deg",
    "间距是120转",
    "不相差180度",
    "相差2度再转2度",
  ]) {
    const t =
      "V12 第1缸，两次曲轴角" +
      clause +
      "，活塞高度相同，运动方向也相同，就一定是同一个冲程吗？";
    assert.ok(!(await planInquiry(t)).plan, clause);
  }
  for (const clause of [
    "等30s",
    "等30分钟",
    "等约30",
    "等很久",
    "不等30秒",
    "再等5分钟后等30秒",
  ]) {
    const t =
      "M01 从零开始，先上链一圈再" +
      clause +
      "，与先" +
      clause +
      "再上链一圈，剩余储备相同吗？";
    assert.ok(!(await planInquiry(t)).plan, clause);
  }
});
test("do not inject a different cylinder or change the objective in a cloud proposal", () => {
  const t =
    "V12 第1缸，两次曲轴角相差180度，活塞高度相同，运动方向也相同，就一定是同一个冲程吗？";
  const p = { ...presets.phase(), b: [["advance", 180]] };
  assert.ok(!validateProposal(t, { ...p, cylinder: 4 }).ok);
  assert.ok(!validateProposal(t, { ...p, test: "exhaust" }).ok);
});
test("an explicit waiting order cannot be transformed to successful but different experiments", async () => {
  const t =
    "M01 从零开始，先上链一圈再等30秒，与先等30秒再上链一圈，剩余储备相同吗？";
  const p = { ...presets.sequence(), range: [0, 0] };
  for (const change of [
    { test: "running" },
    { op: "ne" },
    { same: ["elapsed"] },
  ]) {
    assert.equal(validateProposal(t, { ...p, ...change }).ok, false);
  }
  const v =
    "V12 第六缸，两个曲轴位置隔了半圈，活塞高度相同、运动方向相同，必然是同一冲程吗？";
  for (const change of [
    { same: [] },
    { op: "ne" },
    { range: [0, 100] },
    { a: [["fail", 1]] },
  ]) {
    assert.equal(
      validateProposal(v, {
        ...presets.phase(),
        cylinder: 6,
        b: [["advance", 180]],
        ...change,
      }).ok,
      false,
    );
  }
});
test("when cloud returns no usable plan, M01 compares the requested readout rather than assuming reserve", async () => {
  const stem =
    "M01 初始储备取 2 至 558 秒，允许中途停表。A 先上链2圈再拨快30分钟，B 先拨快30分钟再上链2圈。比较最终";
  for (const [title, measure] of [
    ["累计手拨分钟", "minutes"],
    ["走停状态", "running"],
    ["实际累计走时秒数", "elapsed"],
    ["表盘读数", "display"],
  ]) {
    const text = stem + title + "是否总是相等。";
    const { plan, source } = await planInquiry(text, async () => null);
    assert.equal(source, "fallback");
    assert.equal(plan.test, measure);
    assert.deepEqual(plan.a, [
      ["wind", 2],
      ["dial", 30],
    ]);
    assert.deepEqual(plan.b, [
      ["dial", 30],
      ["wind", 2],
    ]);
    assert.equal(searchWitness(plan).coverage, 557);
    assert.equal(
      validateProposal(text, { ...plan, test: "reserve" }).ok,
      false,
    );
  }
  for (const title of ["油温", "走停状态和表盘读数"]) {
    assert.ok(!(await planInquiry(stem + title + "是否总是相等。")).plan);
  }
});
