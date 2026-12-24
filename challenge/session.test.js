import test from "node:test";
import assert from "node:assert/strict";
import { createChallenge, nextObservation } from "./session.js";
import { collect } from "./fixtures.js";
import { collectWatch } from "./fixtures.js";
test("guard stages, evidence, first answer and stale runs", () => {
  const c = createChallenge(1);
  const send = (type, value) =>
    c.dispatch({ type, value, runId: 1, stage: c.read().stage });
  assert.equal(send("answer", "burn"), false);
  const predict = {
    type: "predict",
    value: "yes",
    stage: "v12-predict",
    runId: 1,
  };
  assert.ok(c.dispatch(predict));
  assert.equal(c.dispatch(predict), false);
  assert.equal(send("evidence", collect().slice(1)), false);
  assert.ok(send("evidence", collect()));
  assert.equal(send("answer", "pin"), true);
  assert.equal(nextObservation(c.read()).actionId, "compare");
  send("answer", "burn");
  assert.equal(c.read().v12.first, "yes");
  assert.equal(c.read().v12.retries, 1);
  send("continue");
  send("predict", "no");
  send("evidence", collectWatch());
  send("answer", "seconds");
  assert.equal(send("continue"), false);
  send("skipTransfer");
  assert.equal(c.read().stage, "summary");
  assert.equal(c.read().m01.independent, true);
  send("redo", "v12");
  assert.equal(c.read().stage, "v12-predict");
  assert.equal(c.dispatch(predict), false);
  c.dispose();
  assert.equal(c.read(), null);
});
