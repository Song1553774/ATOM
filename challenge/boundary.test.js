import test from "node:test";
import assert from "node:assert/strict";
import { resolveRequest } from "./director.js";
import { interpretClaim, verifyClaim, alternate } from "./claim.js";
import { partition, makeSpec } from "./measurement.js";
test("ambiguous reserve, opposite operation and fixed crank cannot be silently accepted", () => {
  for (const text of [
    "从零储备拨针一圈能走多久",
    "从零储备上链一圈半能走多久",
    "不是从零储备上链一圈，能走多久",
    "表冠反转一圈从零储备能走多久",
    "曲轴保持不转，3缸怎么动",
    "从零储备起转一圈能走多久",
  ])
    assert.notEqual(resolveRequest(text, "power").status, "ready", text);
});
test("automatic alternate probes flip discrimination in both machines", () => {
  for (const mode of ["clock", "slot", "pin", "setting"]) {
    const spec = makeSpec(mode);
    for (const point of mode === "clock"
      ? [0, 59, 60, 119, 120, 180]
      : mode === "slot"
        ? [60, 240, 540]
        : [0, 1]) {
      const p = partition(spec, point);
      const q = alternate({ ...spec, point });
      assert.notEqual(p.different, q.different);
      assert.deepEqual(partition(spec, q.point).values, q.values);
    }
  }
});
test("unrelated shorthand cannot create a verdict; explicit negative polarity can", () => {
  const e = { ...makeSpec("slot"), point: 240, reading: 0 };
  for (const s of [
    "我不知道",
    "是不是着火了？",
    "本次没有点火吗？",
    "我无法确定是不是燃烧",
    "我不看销高，只看缺口",
  ])
    assert.equal(verifyClaim(interpretClaim(s, e), e), "clarify");
  for (const s of [
    "这里没点火",
    "这个时刻不会有燃烧事件",
    "凭次数不足以判断哪缸坏了",
  ])
    assert.equal(verifyClaim(interpretClaim(s, e), e), "supported");
});
