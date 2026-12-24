import test from "node:test";
import assert from "node:assert/strict";
import { createChallenge } from "./session.js";
import { collect, collectWatch } from "./fixtures.js";
import * as m from "./m01.js";
import * as hints from "./coach.js";

const pair = (runId = 1) => {
  const [, , c] = collectWatch();
  const start = {
    ...c,
    runId,
    time: 361,
    reserve: 59,
    stamp: 200,
    visible: true,
  };
  const end = { ...start, time: 362, reserve: 58, stamp: 1200, seq: 4 };
  const pause = { ...end, running: false, stamp: 5000, seq: 5 };
  return { start, end, pause, last: { ...pause, seq: 6, stamp: 5900 } };
};
function run(reverse = false) {
  const c = createChallenge(1, () => (reverse ? 0.9 : 0.1));
  const send = (type, value) => {
    const { stage, runId } = c.read();
    return c.dispatch({ type, value, runId, stage });
  };
  send("predict", "yes");
  send("evidence", collect());
  send("answer", "pin");
  send("hintSource", "online");
  send("answer", "burn");
  send("continue");
  const { start, end, pause, last } = pair();
  send("predict", "no");
  send("evidence", [...collectWatch().slice(0, 2), start, end]);
  send("answer", "seconds");
  return { send, c, pause, last };
}
test("window rejects mixed runs, off-screen, short, moving-while-paused and unbalanced readings", () => {
  assert.equal(typeof m.windowEvidence, "function");
  const { start, end, pause, last } = pair();
  assert.equal(m.windowEvidence(start, end, 1000).beats, 5);
  assert.equal(m.windowEvidence(pause, last, 900).beats, 0);
  for (const override of [
    { runId: 2 },
    { setting: true },
    { busy: true },
    { time: NaN },
    { progress: 0.1 },
    { wound: 2 },
    { reserve: 59 },
    { visible: false },
    { running: false },
    { minutes: 16 },
    { seq: 3 },
    { time: 360 },
  ])
    assert.equal(m.windowEvidence(start, { ...end, ...override }, 1000), null);
  assert.equal(m.windowEvidence(start, end, 799), null);
  assert.equal(m.windowEvidence(pause, { ...last, time: 363 }, 900), null);
});
test("transfer uses observations in either order, preserves first reasoning, blocks duplicates and stale writes", () => {
  for (const reverse of [false, true]) {
    const { send, c, pause, last } = run(reverse);
    assert.equal(send("still", [pause, last]), true);
    send("continue");
    assert.equal(c.read().stage, "transfer");
    const group = reverse ? "B" : "A";
    assert.equal(c.read().transfer.groups[group].beats, 5);
    assert.equal(send("transfer", { group: "X", reason: "motion" }), false);
    assert.equal(send("transfer", { group, reason: "reserve" }), true);
    assert.equal(c.read().stage, "review");
    assert.equal(send("transfer", { group, reason: "motion" }), false);
    send("retryTransfer");
    send("transfer", { group, reason: "motion" });
    const t = c.read().transfer;
    assert.equal(t.first.reason, "reserve");
    assert.equal(t.first.correct, false);
    assert.equal(t.latest.correct, true);
    assert.equal(t.attempts, 2);
    assert.equal(c.read().v12.sources.includes("online"), true);
    assert.equal(c.read().stage, "summary");
    send("redo", "m01");
    assert.equal(c.read().transfer, null);
    assert.equal(
      c.dispatch({
        type: "transfer",
        stage: "transfer",
        runId: 1,
        value: t.first,
      }),
      false,
    );
  }
});
test("no proof from a missing window, skip is explicit, pause add-on is not independent", () => {
  const { send, c, pause, last } = run();
  assert.equal(send("still", [pause, { ...last, runId: 99 }]), false);
  assert.equal(send("continue"), false);
  assert.equal(send("skipTransfer"), true);
  assert.equal(c.read().transfer.skipped, true);
  const b = run();
  assert.equal(
    b.send("extra", [pause, { ...pause, wound: 2, reserve: 118 }]),
    true,
  );
  const x = { ...pause, wound: 2, reserve: 118 };
  assert.equal(b.send("still", [x, { ...last, wound: 2, reserve: 118 }]), true);
  b.send("continue");
  b.send("transfer", { group: "A", reason: "motion" });
  assert.equal(b.c.read().transfer.independent, false);
});
test("each misconception leads to the matching local evidence", () => {
  assert.equal(typeof hints.focusTarget, "function");
  assert.deepEqual(
    [
      hints.focusTarget("v12", "pin"),
      hints.focusTarget("v12", "pulse"),
      hints.focusTarget("m01", "hands"),
      hints.focusTarget("m01", "reserve"),
      hints.focusTarget("m01", "pin"),
    ],
    ["pair", "pulse", "offset", "seconds", null],
  );
});

test("one record preserves the original prediction, both reasons and evidence even after correction", async () => {
  const { send, c, pause, last } = run();
  send("still", [pause, last]);
  send("continue");
  send("transfer", { group: "B", reason: "reserve" });
  send("retryTransfer");
  send("transfer", { group: "A", reason: "motion" });
  const api = await import("./record.js").catch(() => ({}));
  assert.equal(typeof api.buildRecord, "function");
  const result = api.formatRecord(api.buildRecord(c.read()));
  for (const term of [
    "首次判断",
    "2.6004",
    "1.9233",
    "12 → 11",
    "B 组",
    "A 组",
    "储备大于零",
    "在线 AI",
    "复答后改正",
    "独立判断",
    "下一步",
  ])
    assert.ok(result.includes(term), term);
});

test("stale or impossible pause snapshots cannot be attached to an earlier run", () => {
  const { send, pause, last } = run();
  for (const shift of [
    { minutes: 80 },
    { reserve: 600 },
    { time: 99 },
    { wound: 0 },
  ]) {
    assert.equal(
      send("still", [
        { ...pause, ...shift },
        { ...last, ...shift },
      ]),
      false,
    );
  }
  assert.equal(
    send("extra", [
      { ...pause, visible: false },
      { ...pause, visible: false, wound: 2, reserve: 118 },
    ]),
    false,
  );
});
test("the hands can be checked against a measured angle even if the new comparison was skipped", async () => {
  const { send, c } = run();
  send("skipTransfer");
  const { formatRecord, buildRecord } = await import("./record.js");
  const text = formatRecord(buildRecord(c.read()));
  assert.match(text, /小秒针转角.*6\.0°/);
  assert.doesNotMatch(text, /暂停组|复答后改正/);
});
