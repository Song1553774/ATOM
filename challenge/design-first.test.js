import { test } from "node:test";
import assert from "node:assert/strict";
import {
  modelContext,
  planInquiry,
  validateProposal,
} from "./inquiry-agent.js";
import { presets } from "./inquiry-spec.js";
const draft = (text) => modelContext({ kind: "inquiry", phase: "draft", text });
test("initial conditions are sent before the answer (no oracle or synthetic readings)", () => {
  for (const header of [
    "空储备",
    "空表",
    "从零开始",
    "从0开始",
    "初始储备为零秒",
  ]) {
    const body = draft(
      "M01 " +
        header +
        "，先上链1圈再等16秒，与先等16秒再上链1圈，余量相同吗？",
    );
    assert.deepEqual(body.locks.range, [0, 0]);
    assert(
      !body.plan && !body.locks.a && !body.locks.test && !body.locks.answer,
    );
  }
  assert.deepEqual(
    draft(
      "M01 初始储备0至416秒，上链1圈再等15秒，与先等15秒再上链1圈，余量相同吗？",
    ).locks.range,
    [0, 416],
  );
  assert.deepEqual(
    draft("V12 第8缸，曲轴相差了半圈，销高一定相同吗？").locks.cylinder,
    8,
  );
});
test("constraint hint is not accepted as authority, lost initial state still rejected", async () => {
  const text = "M01 空表，先上链1圈再等30秒，与先等30秒再上链1圈，余量相同吗？";
  const result = await planInquiry(text, async () => ({
    quote: "空表",
    plan: presets.sequence(),
  }));
  assert.equal(result.source, "fallback");
  assert.deepEqual(result.plan.range, [0, 0]);
  assert.equal(result.events.length, 2);
});
test("do not let initial power select a different final sensor", async () => {
  for (const [goal, target] of [
    ["机芯实际运转的秒数", "elapsed"],
    ["最后机芯是否还在运转", "running"],
    ["人工调快了几分钟", "minutes"],
  ]) {
    const text =
      "M01 初始储备1至590秒，A上链1圈再等30秒，B等30秒再上链1圈。只看“" +
      goal +
      "”，读数一定相同吗？";
    const q = { ...presets.sequence(), range: [1, 590] };
    assert(!validateProposal(text, q).ok);
    assert(validateProposal(text, { ...q, test: target }).ok);
    const r = await planInquiry(text);
    if (r.plan) assert.equal(r.plan.test, target);
  }
});
test("model identifier separated from cylinder, without accepting actual cylinder 13", async () => {
  const ok = await planInquiry(
    "V12 一缸失火，候选缸号1、5、11，只看单槽，最多测2次，能否辨认？",
  );
  assert.deepEqual(ok.plan.candidates, [1, 5, 11]);
  assert.equal((await planInquiry("V12 第13缸，销高相同吗？")).source, "guard");
});
test("a candidate cannot add premise, swap sensor or change slope of a conditional experiment", () => {
  const text =
    "M01 初始储备0至600秒，A上链1圈再等30秒，B等30秒再上链1圈。如果实际走时相同，剩余储备一定相同吗？";
  const q = { ...presets.sequence(), same: ["elapsed"] };
  assert(validateProposal(text, q).ok);
  for (const changed of [
    { same: ["elapsed", "running"] },
    { test: "minutes" },
    { op: "gt" },
  ])
    assert(!validateProposal(text, { ...q, ...changed }).ok);
});
test("a single explicit start never overrides a conflicting request", async () => {
  const r = await planInquiry(
    "M01 空表，初始储备15秒，先上链1圈再等30秒，与先等30秒再上链1圈，余量一样吗？",
  );
  assert(!r.plan);
});

test("preserve angular unit conversions and constrained M01 vocabulary before inference", () => {
  const x = draft("V12 第7缸，相隔四分之一圈时销高相同吗？");
  assert.equal(x.deltaDegrees, 90);
  const y = draft(
    "M01 从零开始，先上链1圈再拨快7分钟，和先拨快7分钟再上链1圈，比较最终累计手拨分钟是否相同？",
  );
  assert.equal(y.sensorUnits.minutes, "人工拨针累计分钟");
  assert.equal(y.sensorUnits.reserve, "剩余动力秒数");
  assert.equal(y.locks.test, undefined);
  assert(
    !(
      "sensorUnits" in draft("M01 从零开始上链1至4圈，最多看2次走停，允许复位")
    ),
  );
});

test("V12 compares a scalar against an array of premises and rejects a list for test", () => {
  const t =
    "V12 第5缸，初始曲轴角从0到719度，再转360度。如果销高相同，进气门升程一定相同吗？";
  const request = draft(t);
  assert.equal(request.sensorUnits.intake, "进气门升程");
  assert.match(request.types, /test.*单个/);
  const bad = {
    ...presets.phase(),
    cylinder: 5,
    same: ["pin"],
    test: ["intake"],
  };
  assert.equal(validateProposal(t, bad).ok, false);
});
