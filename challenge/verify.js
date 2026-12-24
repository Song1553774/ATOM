// No browser, network, API key or external dependencies.
import { stat, readFile } from "node:fs/promises";
import { inspect, summary } from "./audit.js";
const paths = process.argv.slice(2);
if (!paths.length || paths.length > 30) {
  console.error(
    "用法　node challenge/verify.js 记录.atom.json [更多记录，最多 30 份]",
  );
  process.exitCode = 2;
} else {
  const batch = [];
  for (const [i, path] of paths.entries()) {
    try {
      const meta = await stat(path);
      if (!meta.isFile() || meta.size > 2e6) throw Error();
      const rows = inspect(JSON.parse(await readFile(path, "utf8")));
      console.log("文件", i + 1, "通过，复核", rows.length, "轮");
      batch.push(...rows);
    } catch {
      console.error("文件", i + 1, "未通过，整份不计入");
      process.exitCode = 1;
    }
  }
  console.log("仅核验记录内部一致性，不能证明来源、真实参与人数或学习提升。");
  for (const row of summary(batch))
    console.log(
      row.title,
      "预测一致",
      row.consistent,
      "出现反例",
      row.different,
      "先观察",
      row.observed,
      "复验",
      row.code,
    );
}
