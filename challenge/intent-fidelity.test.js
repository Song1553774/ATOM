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
