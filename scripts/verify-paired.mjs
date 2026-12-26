// Re-score historical *first proposals*, without a key, a provider or network.
// The evaluator imports the simulator and the independent reference, never vice versa.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { planInquiry, validateProposal } from "../challenge/inquiry-agent.js";
import { planPolicy } from "../challenge/inquiry-policy.js";
import { searchWitness } from "../challenge/inquiry-search.js";
import { reference, replayAll } from "./inquiry-oracle.mjs";
const read = (path) =>
  readFileSync("checks/" + path + ".json", "utf8").replace(/\r\n/g, "\n");
const digest = (k) => createHash("sha256").update(read(k)).digest("hex");
const { rows, minimum } = JSON.parse(read("extension46"));
const archive = JSON.parse(read("runs46"));
const canonical = (q) => (q?.same ? { ...q, same: q.same.toSorted() } : q);
const eq = (a, b) => assert.deepEqual(canonical(a), canonical(b));
function check(x, q) {
  eq(q ?? null, x.want);
  if (!q) return;
  const expected = reference(x.want);
  if (q.goal === "identify") {
    const result = planPolicy(q);
    assert.ok(replayAll(x.want, result.tree), x.id);
    assert.deepEqual(
      { cost: result.cost, status: result.status },
      expected,
      x.id,
    );
  } else {
    const { support, failed, status, witness } = searchWitness(q);
    assert.deepEqual(
      { support, failed, status, first: witness?.initial ?? null },
      expected,
      x.id,
    );
  }
}
assert.equal(rows.length, 48);
assert.equal(archive.rounds.length, 3);
assert.equal(archive.fixture, digest("extension46"));
const local = new Map();
for (const x of rows) {
  assert(!local.has(x.id));
  const base = await planInquiry(x.text);
  if (base.plan || !x.want) check(x, base.plan);
  local.set(x.id, !!base.plan);
}
const stamps = new Set();
for (const round of archive.rounds) {
  assert(!stamps.has(round.at));
  stamps.add(round.at);
  const byModel = {
    V: { first: 0, local: 0, blocked: 0 },
    M: { first: 0, local: 0, blocked: 0 },
  };
  assert.equal(round.paired.length, rows.length);
  for (const [i, x] of rows.entries()) {
    const saved = round.paired[i];
    assert.equal(saved.id, x.id);
    let calls = 0;
    const result = await planInquiry(x.text, async (body) => {
      const z = saved.calls[calls++];
      assert(z && body.phase === z.phase);
      return z.quote ? { quote: z.quote, plan: z.plan } : null;
    });
    assert.equal(calls, saved.calls.length);
    check(x, result.plan);
    assert.equal(result.source, saved.source, x.id);
    let stat = byModel[x.model];
    if (!x.want) {
      stat.blocked++;
      continue;
    }
    if (local.get(x.id)) stat.local++;
    if (result.source === "cloud") {
      assert.equal(saved.calls.length, 1);
      assert.equal(saved.calls[0].status, 200);
      stat.first++;
    }
  }
  for (const a of Object.values(byModel)) {
    assert(
      a.first >= minimum.eachFirst && a.first - a.local >= minimum.eachGain,
    );
    assert.equal(a.blocked, 4);
  }
  // Compare raw first proposals against the original frozen fixed inputs.
  // No hidden solution, message context or re-synthesis enters the simulator.
  const legacies = [];
  for (const key of ["review17", "variant48"]) {
    assert.equal(archive[key], digest(key));
    const cases = JSON.parse(read(key));
    const saved = round[key];
    assert.equal(saved.length, cases.length);
    let first = 0,
      stopped = 0;
    for (const [i, [text, x]] of cases.entries()) {
      const r = saved[i];
      assert.equal(r.id, i + 1);
      if (!x) {
        assert(!r.plan);
        assert(
          !r.calls.some((c) => c.plan && validateProposal(text, c.plan).ok),
        );
        stopped++;
        continue;
      }
      const expected = x.degree
        ? {
            model: "V",
            cylinder: x.cylinder,
            goal: "compare",
            range: [0, 719],
            a: [],
            b: [["advance", x.degree]],
            same: ["pin", "direction"],
            test: "stage",
            op: "eq",
          }
        : {
            model: "M",
            goal: "compare",
            range: [x.start, x.start],
            a: x.a,
            b: x.b,
            same: [],
            test: "reserve",
            op: "eq",
          };
      assert(validateProposal(text, r.plan).ok);
      eq(r.plan, expected);
      if (r.source === "cloud") {
        const c = r.calls[0];
        assert.equal(c.status, 200);
        assert.equal(c.phase, "draft");
        eq(c.plan, expected);
        first++;
      }
    }
    assert.equal(stopped, key === "review17" ? 0 : 12);
    assert(first >= (key === "review17" ? 17 : minimum.legacyVariantFirst));
    legacies.push(first);
  }
  console.log(
    "REPLAY",
    round.at,
    JSON.stringify(byModel),
    legacies.join(" + "),
  );
}
console.log(
  "PASS three paired replays; model proposals were recorded, not requested.",
);
