import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { makeSpec, partition } from "./measurement.js";
import { pack, inspect } from "./audit.js";
import { inspectBatch } from "./evidence-batch.js";
import { practiceFor, practiceSpec, linkPractice } from "./practice-design.js";
function round(mode, point, extras = {}) {
  const spec = makeSpec(mode, !!extras.parent),
    predictions = partition(spec, point).values;
  return {
    roundId: randomUUID(),
    protocol: "one.v1",
    ...spec,
    point,
    hidden: 0,
    answer: 0,
    predictions,
    reading: predictions[0],
    support: "none",
    aids: [],
    review: null,
    basis: "open",
    attempt: 0,
    parent: null,
    ...extras,
  };
}
const file = (...rounds) => JSON.stringify(pack([], [], rounds));
test("specific transfer codes carry only conditions and map to a fresh probe", () => {
  for (const [key, kind, mode] of [
    ["V", "count", "slot"],
    ["V", "pin", "pin"],
    ["M", "speed", "clock"],
    ["M", "setting", "setting"],
  ]) {
    assert.equal(practiceFor(kind, key), "test." + mode);
    assert.deepEqual(practiceSpec("test." + mode), makeSpec(mode, true));
    const first = round(key === "V" ? "slot" : "clock", 0, { basis: kind });
    const second = round(
      mode,
      mode === "clock" ? 120 : mode === "slot" ? 0 : 1,
      { parent: first.roundId, attempt: 1 },
    );
    assert.ok(linkPractice(first, second));
    const a = inspectBatch([file(second), file(first), file(second)]);
    assert.equal(a.duplicates, 1);
    assert.equal(a.designs[0].passed, 1);
    assert.equal(inspectBatch([file(second)]).designs[0].unlinked, 1);
  }
});
test("retest sequence cannot replace the first with a better score", () => {
  const a = round("clock", 30),
    b = round("clock", 120, {
      parent: a.roundId,
      attempt: 1,
      support: "rule",
      aids: ["method"],
    }),
    c = round("clock", 130, { parent: a.roundId, attempt: 2 });
  const view = (...r) => inspectBatch([file(...r)]).designs;
  assert.equal(view(a)[0].waiting, 1);
  assert.equal(view(c, b, a)[0].helped, 1);
  assert.equal(view(a, b, c)[0].passed, 0);
  assert.equal(view(a, c)[0].passed, 0);
  assert.equal(view(a, b, { ...c, attempt: 1 })[0].passed, 0);
  assert.equal(view(a, { ...c, attempt: 1, answer: 1 })[0].again, 1);
  const other = round("slot", 0, { parent: a.roundId, attempt: 1 });
  assert.equal(
    view(a, other).reduce((n, r) => n + r.passed, 0),
    0,
  );
  assert.equal(
    inspectBatch([file(a, b), file({ ...b, answer: 1 })]).conflicts,
    1,
  );
});
test("never trust submitted outcome, hint, review, parent or simulated reading", () => {
  const r = round("slot", 240),
    data = pack([], [], [r]);
  assert.equal(data.schema, "ATOM.evidence.3");
  assert.ok(inspect(data)[0].result.independent);
  for (const patch of [
    { support: "rule" },
    { aids: ["method"] },
    { attempt: 1 },
    { parent: r.roundId, attempt: 1 },
    { review: { text: "private" } },
    { result: "pass" },
    { reading: 1 },
    { protocol: "other" },
  ])
    assert.throws(() => inspect({ ...data, rounds: [{ ...r, ...patch }] }));
  assert.throws(() =>
    inspect({
      schema: "ATOM.evidence.1",
      rounds: [{ code: "duration.1", prediction: 0, samples: [] }],
    }),
  );
  assert.throws(() => inspect({ ...data, schema: "ATOM.evidence.2" }));
});
