import { stat, readFile } from "node:fs/promises";
import { inspectBatch, describeGroup } from "./evidence-batch.js";
import { describeDesign } from "./practice-design.js";
import { describeTransfer } from "./inquiry-transfer.js";
import { describePhysics } from "./physics-review.js";
import { describeResearch } from "./inquiry-review.js";
const paths = process.argv.slice(2);
if (!paths.length || paths.length > 30) {
  console.error(
    "用法　node challenge/verify.js 记录.atom.json [更多记录，最多 30 份]",
  );
  process.exitCode = 2;
} else {
  const files = await Promise.all(
    paths.map(async (p) => {
      try {
        const meta = await stat(p);
        if (meta.isFile() && meta.size <= 2e6) return await readFile(p, "utf8");
      } catch {}
      return null;
    }),
  );
  const b = inspectBatch(files);
  console.log(b.stats);
  for (const row of b.physics) console.log(describePhysics(row));
  if (b.bad.length) console.error("未通过文件序号", b.bad.join("、"));
  if (b.bad.length || b.conflicts) process.exitCode = 1;
  console.log(
    "仅核验记录内部一致性，不能证明来源、真实参与人数或学习提升。旧版等值记录仅纳入首份，余项待确认。",
  );
  if (b.research.length) console.log(describeTransfer(b.transfer));
  for (const x of b.research) console.log(describeResearch(x));
  for (const g of b.designs) console.log(describeDesign(g), "复练", g.code);
  for (const g of b.groups)
    console.log(describeGroup(g), "复练", g.code, "限次", g.precise);
  for (const r of b.experiments)
    console.log(
      r.title,
      "预测一致",
      r.consistent,
      "出现反例",
      r.different,
      "先观察",
      r.observed,
      "复验",
      r.code,
    );
}
