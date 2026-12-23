import test from "node:test";
import assert from "node:assert/strict";
import { createRecords } from "./records.js";
import { createExperiment } from "./experiment.js";
import { buildReportHtml, freezeSnapshot } from "./report.js";
const api = await import("./academy.js").catch((e) => {
  if (e.code !== "ERR_MODULE_NOT_FOUND") throw e;
  return {};
});
test("diagnosis masks the cylinder until grading, including wrap at zero", () => {
  for (let n = 1; n <= 12; n++) {
    const task = api.diagnosis(n);
    assert.deepEqual(Object.keys(task.view), ["order", "pulses"]);
    assert.equal(task.view.pulses.filter(Boolean).length, 11);
    assert.equal(task.grade(n, 120).score, 2);
    assert.equal(task.grade((n % 12) + 1, 60).score, 0);
  }
  assert.equal(api.diagnosis(7).grade(7, 120).missing, 60);
  assert.deepEqual(api.diagnosis(1).grade(1, 120).neighbors, [660, 60]);
});
test("gear train measures completed releases, accumulated degrees and full turns", () => {
  assert.equal(api.watchReading(0.04).beats, 0);
  assert.equal(api.watchReading(0.2).beats, 1);
  assert.equal(api.watchReading(2).beats, 10);
  assert.equal(api.watchReading(2).degrees[3], 12);
  assert.deepEqual(api.watchReading(60).degrees.slice(1), [6, 36, 360, 3600]);
  assert.throws(() => api.watchReading(-1));
});
test("training rejects premature bridge removal and reverse order mistakes", () => {
  const a = api.training(0.7, "plates");
  assert.equal(a.ok, false);
  assert.equal(a.expected, "screws");
  assert.equal(api.training(0.75, "plates").next, 0.87);
  assert.equal(api.training(0.87, "train").next, 1);
  assert.equal(api.training(1, "plates", true).ok, false);
  assert.equal(api.training(1, "train", true).next, 0.87);
  assert.equal(api.training(0.75, "screws", true).next, 0.64);
});
test("defense requires a current kept pair and print escapes user explanation", () => {
  const records = createRecords(),
    lab = createExperiment();
  lab.command({ action: "open" });
  records.begin({ target: 7 });
  const read = () => lab.read(108);
  records.addSample(read());
  assert.equal(api.defense(records.current(), 7), null);
  lab.command({ action: "misfire" });
  records.addSample(read());
  const d = api.defense(records.current(), 7);
  assert.equal(d.angle, 108);
  assert.equal(d.gap, 120);
  assert.equal(api.defense(records.current(), 1), null);
  records.meta({
    defense: { key: d.key, answer: "<evil>", feedback: "正确", source: "本地" },
  });
  const html = () => buildReportHtml(freezeSnapshot({ read, records }));
  assert.match(html(), /&lt;evil&gt;/);
  assert.doesNotMatch(html(), /<evil>/);
  records.markStatus("S2", "expired");
  assert.equal(api.defense(records.current(), 7), null);
  assert.doesNotMatch(html(), /evil/);
  records.addSample(read());
  records.isolate(1);
  records.isolate(7);
  assert.equal(api.defense(records.current(), 7), null);
});
