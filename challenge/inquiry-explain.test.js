import test from "node:test";
import assert from "node:assert/strict";
import { presets } from "./inquiry-spec.js";
import { compareAt } from "./inquiry-search.js";
import { explain } from "./inquiry-explain.js";
test("explanation follows the selected boundary, including both low and high losses", () => {
  const q = presets.sequence();
  assert.match(explain(q, compareAt(q, 570)), /上限.*30 秒/);
  assert.match(explain(q, compareAt(q, 0)), /停走.*30 秒/);
  assert.doesNotMatch(explain(q, compareAt(q, 500)), /提前停走|触及上限/);
  const v = presets.phase();
  assert.match(explain(v, compareAt(v, 30)), /进气门升程/);
});
