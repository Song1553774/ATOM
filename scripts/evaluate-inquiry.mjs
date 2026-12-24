import { classify, resolveRequest, encode } from "../challenge/director.js";
import dev from "../checks/inquiry-development.json" with { type: "json" };
function old(text) {
  const r = resolveRequest(text, classify(text).intent);
  return r.plan ? encode(r.plan) : r.status;
}
if (process.argv.includes("--baseline"))
  for (const [model, text, goal] of dev)
    console.log(model, text, old(text), "wanted", goal);
