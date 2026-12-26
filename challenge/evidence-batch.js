import { transferSummary } from "./inquiry-transfer.js";
import { inspect, summary } from "./audit.js";
import { practiceFor, summarizePractice } from "./practice-design.js";
function canonical(o) {
  if (o === null || typeof o !== "object") return JSON.stringify(o);
  if (Array.isArray(o)) return "[" + o.map(canonical).join(",") + "]";
  return (
    "{" +
    Object.keys(o)
      .sort()
      .map((k) => JSON.stringify(k) + ":" + canonical(o[k]))
      .join(",") +
    "}"
  );
}
// Accept only text so the same byte limit applies to browser files and CLI paths.
export function inspectBatch(files) {
  if (!Array.isArray(files) || files.length < 1 || files.length > 30)
    throw Error("请提供 1 至 30 份记录");
  const bad = [],
    byId = new Map(),
    quarantine = new Set();
  let duplicates = 0,
    suspect = 0,
    repeatFiles = 0;
  for (const [i, text] of files.entries()) {
    try {
      if (
        typeof text !== "string" ||
        new TextEncoder().encode(text).length > 2e6
      )
        throw Error();
      const data = JSON.parse(text.replace(/^\uFEFF/, "")),
        rows = inspect(data);
      let repeated = true;
      rows.forEach((row, j) => {
        const value = canonical(data.rounds[j]),
          id = row.roundId ?? "legacy:" + value;
        if (!byId.has(id)) {
          byId.set(id, { value, row, i });
          repeated = false;
        } else if (byId.get(id).value !== value) {
          quarantine.add(id);
          repeated = false;
        } else if (!row.roundId) suspect++;
        else duplicates++;
      });
      if (repeated) repeatFiles++;
    } catch {
      bad.push(i + 1);
    }
  }
  const accepted = [...byId]
    .filter(([id]) => !quarantine.has(id))
    .map(([, x]) => x);
  const rows = accepted.map((x) => x.row),
    groups = new Map();
  for (const { blind: r, result } of rows) {
    if (!r) continue;
    const model = r.key[0],
      label = result.weak || "无明确误解",
      id = model + "-" + label;
    if (!groups.has(id))
      groups.set(id, {
        model: model === "V" ? "V12" : "M01",
        label,
        code: "train." + model,
        precise: practiceFor(r.basis, model),
        total: 0,
        independent: 0,
        assisted: 0,
        corrected: 0,
        unresolved: 0,
        retested: 0,
      });
    const g = groups.get(id);
    g.total++;
    if (r.key.endsWith("x")) g.retested++;
    if (!result.solved) g.unresolved++;
    else if (r.hint) g.assisted++;
    else if (result.status === "独立定位") g.independent++;
    else g.corrected++;
  }
  const count = new Set(accepted.map((x) => x.i)).size,
    conflicts = quarantine.size;
  const stats =
    "计入 " +
    count +
    " 份 · " +
    rows.length +
    " 轮　重复 " +
    repeatFiles +
    " 份　未通过 " +
    bad.length +
    " 份　｜　同轮重复 " +
    duplicates +
    " 轮　旧版疑似重复待确认 " +
    suspect +
    " 轮　冲突隔离 " +
    conflicts +
    " 个轮次";
  return {
    rows,
    stats,
    bad,
    duplicates,
    conflicts,
    suspect,
    repeatFiles,
    count,
    groups: [...groups.values()],
    designs: summarizePractice(rows),
    transfer: transferSummary(rows),
    physics: rows.filter((r) => r.physics),
    research: rows.filter((x) => x.inquiry),
    experiments: summary(rows.filter((r) => r.task)),
  };
}
export function describeGroup(g) {
  return (
    g.model +
    " · " +
    g.label +
    "　" +
    g.total +
    " 轮　未用提示完成 " +
    g.independent +
    "　自行修正 " +
    g.corrected +
    "　提示后定位 " +
    g.assisted +
    "　证据不足或未定位 " +
    g.unresolved +
    "　其中变式 " +
    g.retested +
    " 轮"
  );
}
