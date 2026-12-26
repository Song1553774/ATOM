import "./verify-paired.mjs";
import { isDeepStrictEqual as equiv } from "node:util";
// Re-score historical *first proposals*, without a key, a provider or network.
// The evaluator imports the simulator and the independent reference, never vice versa.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { planInquiry } from "../challenge/inquiry-agent.js";
import { planPolicy } from "../challenge/inquiry-policy.js";
import { searchWitness } from "../challenge/inquiry-search.js";
import { reference, replayAll } from "../scripts/inquiry-oracle.mjs";

const read = (n) =>
  readFileSync(new URL(n, import.meta.url), "utf8").replaceAll("\r\n", "\n");
const recorded = JSON.parse(read("../checks/result047.json"));
const { rows } = JSON.parse(read("../checks/variant047.json"));
assert.equal(
  createHash("sha256").update(read("../checks/variant047.json")).digest("hex"),
  recorded.fixture,
);
assert.equal(recorded.commit, "ce4a0c5642d129f69b79e8e1d0935497955b0caa");
assert.equal(recorded.records.length, 48);
const summary = { M: {}, V: {} };
for (const model of ["M", "V"]) {
  const sum = {
    first: 0,
    solved: 0,
    local: 0,
    blocked: 0,
    unsafe: 0,
    localUnsafe: 0,
    repair: 0,
    fallback: 0,
  };
  for (const [i, x] of rows.entries()) {
    if (x.model !== model) continue;
    const r = recorded.records[i];
    for (let f of ["id", "text", "model", "want", "kind"])
      assert.deepEqual(r[f], x[f]);
    let index = 0;
    const saved = r.online.calls;
    for (const mode of ["local", "online"]) {
      const proposal = await planInquiry(
        x.text,
        mode === "online"
          ? async (body) => {
              const z = saved[index++];
              assert.equal(body.phase, z.phase);
              return z.quote ? { quote: z.quote, plan: z.plan } : null;
            }
          : undefined,
      );
      const plan = proposal.plan ?? null;
      assert.deepEqual(plan, r[mode].plan ?? null);
      assert.equal(proposal.source, r[mode].source);
      let result = null;
      if (plan?.goal === "identify") {
        const o = planPolicy(plan);
        assert(replayAll(plan, o.tree));
        result = { cost: o.cost, status: o.status };
      } else if (plan) {
        const { support, failed, status, witness } = searchWitness(plan);
        result = { support, failed, status, first: witness?.initial ?? null };
      }
      assert.deepEqual(result, r[mode].actual);
      const expected = x.want ? reference(x.want) : null;
      assert.deepEqual(expected, r.reference);
      const ok = equiv(plan, x.want) && equiv(result, expected);
      assert.equal(ok, r[mode].success);
      if (!ok && plan) sum[mode === "local" ? "localUnsafe" : "unsafe"]++;
      if (!ok) continue;
      if (!x.want) {
        if (mode === "online") sum.blocked++;
        continue;
      }
      if (mode === "local") {
        sum.local++;
        continue;
      }
      sum.solved++;
      if (proposal.source === "cloud") {
        assert.equal(index, 1);
        assert.equal(saved[0].status, 200);
        sum.first++;
      } else if (proposal.source === "repair") sum.repair++;
      else if (proposal.source === "fallback") sum.fallback++;
    }
    assert.equal(index, saved.length);
  }
  for (const [k, v] of Object.entries(sum))
    assert.equal(v, recorded.summary[model][k]);
  summary[model] = sum;
}
console.log("PASS supplementary 48 records independently rescored", summary);
