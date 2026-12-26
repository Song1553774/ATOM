import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const file = process.argv[2] || "dist/ATOM.html";
const html = readFileSync(file, "utf8");
const features = {
  展厅与实验室拨杆: ['id="enterLab"', 'id="leaveLab"', ".lever"],
  引导双机测量: [
    'id="caseV"',
    'id="caseM"',
    'id="gdRecords"',
    'id="gdTeacher"',
  ],
  机械表针和滑尺: ["--ico-piston", "--sweep", "--ico-crown"],
  拆解速度: ["assemblyRate"],
  四冲程: ["strokeGuide"],
  联动导师: ["homeTutor"],
  流式分析: ["aiTrace"],
  双机演示: ["dtPlay"],
  物理与自主研究: ["alPhysics", "alResearch"],
  实验与报告: ['id="labStart"', 'id="reportCenter"'],
};
for (const [name, ids] of Object.entries(features)) {
  const missing = ids.filter((k) => !html.includes(k));
  if (missing.length) {
    console.error("FAIL", name, missing);
    process.exitCode = 1;
  } else console.log("PASS", name);
}
console.log(createHash("sha256").update(html).digest("hex"));
