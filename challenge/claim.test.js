import test from "node:test";
import assert from "node:assert/strict";
import { makeSpec, expectedReading } from "./measurement.js";
import {
  interpretClaim,
  verifyClaim,
  findCounterexample,
  validInterpretation,
  claimRequest,
} from "./claim.js";
import { academyPlan } from "../assistant-server.js";
import { coachRequest, validCoach, localCoach } from "./diagnostic-coach.js";
import { trial } from "./diagnosis.js";
import archive from "./claim-examples.json" with { type: "json" };
test("both archived interpretations in a pair stay fixed while computed verdict changes", () => {
  assert.equal(archive.cases.length, 8);
  for (let i = 0; i < 8; i += 2) {
    const [a, b] = archive.cases.slice(i, i + 2);
    assert.equal(a.text, b.text);
    assert.equal(a.raw.relation, b.raw.relation);
    assert.equal(a.raw.affirm, b.raw.affirm);
    for (const x of [a, b]) {
      assert.ok(validInterpretation(claimRequest(x.text, x.evidence), x.raw));
      assert.equal(x.meta.status, 200);
      assert.ok(x.meta.totalTokens > 0);
      assert.equal(
        x.evidence.reading,
        expectedReading(x.evidence, x.evidence.pair[0], x.evidence.point),
      );
    }
    assert.notEqual(
      verifyClaim(a.raw, a.evidence),
      verifyClaim(b.raw, b.evidence),
    );
  }
});
function observation(mode, point) {
  const s = makeSpec(mode);
  return { ...s, point, reading: expectedReading(s, s.pair[0], point) };
}
test("same sentence with a changed observation must not receive a fixed answer", () => {
  for (const [mode, text, a, b] of [
    ["slot", "选这个角度可以分清", 60, 240],
    ["clock", "此时足以判断两者", 30, 119],
  ]) {
    const x = observation(mode, a),
      y = observation(mode, b),
      claim = interpretClaim(text, x);
    assert.equal(verifyClaim(claim, x), "insufficient");
    assert.equal(verifyClaim(claim, y), "supported");
  }
});
test("reject false witnesses, late claims and unregistered fields", async () => {
  const data = observation("slot", 240),
    body = claimRequest("看销高能判断点火", data),
    ok = {
      relation: "pin",
      affirm: true,
      cue: "销高",
      evidenceIds: ["reading"],
    };
  assert.ok(validInterpretation(body, ok));
  let calls = 0;
  const run = (reply, req = body) =>
    academyPlan(req, async (url, init) => {
      calls++;
      assert.deepEqual(
        JSON.parse(JSON.parse(init.body).messages[1].content),
        body,
      );
      return Response.json({
        choices: [
          {
            finish_reason: "stop",
            message: { content: JSON.stringify(reply) },
          },
        ],
      });
    });
  assert.deepEqual(await run(ok), ok);
  for (const patch of [
    { cue: "假引用" },
    { evidenceIds: ["hidden"] },
    { answer: 0 },
    { affirm: 1 },
    { relation: "speed" },
    { ask: "泄题" },
  ])
    assert.equal(await run({ ...ok, ...patch }), null);
  const n = calls;
  for (const patch of [
    { account: "private" },
    { evidence: { ...data, hidden: 1 } },
    { reason: "" },
    { evidence: { ...data, point: 12 } },
  ])
    assert.equal(await run(ok, { ...body, ...patch }), null);
  assert.equal(calls, n);
});
test("the model must not penalize a correct limitation, or invent data in questions", () => {
  for (const [mode, relation] of [
    ["slot", "count"],
    ["slot", "pin"],
    ["clock", "setting"],
    ["clock", "speed"],
  ]) {
    const c = { relation, affirm: true },
      e = observation(mode, 0);
    assert.equal(verifyClaim(c, e), "contradicted");
    assert.equal(verifyClaim({ ...c, affirm: false }, e), "supported");
    assert.equal(findCounterexample(c, e).rows.length, 2);
    assert.equal(findCounterexample({ ...c, affirm: false }, e), null);
  }
  const b = coachRequest(
    trial("V", 0),
    0,
    "我不看销高，只关心哪个角度没有点火",
  );
  assert.ok(
    !validCoach(b, {
      ...localCoach(b),
      nextProbe: "mark",
      ask: "燃烧标记表明靠前的气缸失火对吗？",
    }),
  );
  assert.equal(localCoach(b).nextProbe, "slot");
  assert.equal(
    localCoach(
      coachRequest(trial("M", 0), 0, "我不觉得拨针增加能量，我只关心走多久"),
    ).nextProbe,
    "endurance",
  );
});
