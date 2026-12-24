// report.test.js — TASK-014 离线报告与 CSV：行数、缺失标记、转义、快照隔离与打印布局。
import test from "node:test";
import assert from "node:assert/strict";
import { createExperiment } from "./experiment.js";
import { sample } from "./telemetry.js";
import { createRecords } from "./records.js";
import { order } from "./engine.js";
import { crownReport, trainReport, watchReportRequest, watchCsv, watchPrint } from "./watch/report.js";
import { validThread } from "./watch/context.js";
import { summary, comparison, comparisonRequest } from "./report-compare.js";
import {
  freezeSnapshot,
  buildCsv,
  buildReportHtml,
  reportData,
  reportRequest,
  csvFileName,
  reportTitle,
  guardCell,
  csvCell,
  CSV_HEADER,
} from "./report.js";

test("M01 uses this experiment's winding and signed setting, including a partial turn at full power", () => {
  const data = crownReport({
    start: { seconds: 600, reserve: 570 },
    energy: { reserve: 600, accelerating: false, paused: true, barrel: false },
    crown: { setting: true, xray: false, seconds: 42900, minutes: -15, total: 45, turns: 2, wound: 2.5 },
    wound: 0.5,
    challenge: { choice: 30, verified: false },
  });
  assert.match(data.summary, /补充 30 秒，走时消耗 0 秒/);
  assert.match(data.frame, /手动暂停/);
  assert.match(data.details[0][1], /尚未完成/);
  assert.match(watchCsv(data), /分针手动转角,-90°/);
  assert.match(watchCsv(data), /时针手动转角,-7.5°/);
  const req = watchReportRequest(data, "本次上链多少圈？");
  assert.equal(req.scene.crown.wound, 0.5);
  assert.ok(validThread(req.scene, req.history));
});

test("M01 transmission records completed releases, limits chat history and escapes printed notes", () => {
  const data = trainReport(0.4, 1, false);
  assert.match(watchCsv(data), /擒纵释放,2,次\r\n小秒针,2.4,°/);
  assert.match(data.details[0][1], /首次选择 1 次，实际为 2 次/);
  const note = { question: "<img>", answer: "<script>test</script>", source: "模拟" };
  const req = watchReportRequest(data, "问".repeat(180), Array(5).fill(note));
  assert.equal(req.history.length, 3);
  assert.ok(validThread(req.scene, req.history));
  assert.equal(req.text.length, 180);
  const html = watchPrint(data, null, [note]);
  assert.match(html, /&lt;img&gt;/);
  assert.doesNotMatch(html, /<script>/);
});

test("报告对比只发送两次读数，区分正常与失火，不混合实验类型", () => {
  const engine = failed => freezeSnapshot({ read: () => makeRead({failed}), lesson:lessonSnap() });
  const latest = engine(true);
  const a = summary({id:"a",kind:"engine",snap:engine(false)});
  const b = summary({id:"b",kind:"engine",snap:latest});
  assert.deepEqual(comparison(a,b).rows[3], ["最大间隔","60°","120°","+60°"]);
  assert.equal(comparison(b,a).rows[2][3], "+1次");
  const {url,body}=comparisonRequest(a,b,latest);
  assert.equal(url,"/api/plan");
  assert.match(body.text,/A：.*正常.*B：.*失火/);
  assert.ok(body.text.length<=200);
  assert.doesNotMatch(JSON.stringify(body),/它肯定会停|data:image/);
  assert.throws(()=>comparison(a,a));
  assert.throws(()=>comparison(a,{...b,kind:"train"}));
});

test("传动报告对比沿用冻结的释放次数和角度，AI 请求符合腕表接口",()=>{
  const latest=trainReport(60,2,false);
  const a=summary({id:"a",kind:"train",snap:trainReport(0.4,1,true)});
  const b=summary({id:"b",kind:"train",snap:latest});
  assert.equal(comparison(a,b).rows[2][3],"+357.6°");
  const {url,body}=comparisonRequest(a,b,latest);
  assert.equal(url,"/api/watch");
  assert.ok(validThread(body.scene,body.history));
  assert.match(body.text,/释放2次.*释放300次/);
  assert.ok(body.text.length<=180);
});

function makeRead({ n = 7, angle = 120, failed = false } = {}) {
  const lab = createExperiment();
  lab.command({ action: "open" });
  lab.command({ action: "select", n });
  if (failed) lab.command({ action: "misfire" });
  const base = lab.read(angle);
  return { ...base, telemetry: sample(angle, n) };
}
function makeRecords({ n = 7 } = {}) {
  const records = createRecords();
  records.begin({ target: n, goal: "motion", hypothesis: "motion_stops", prediction: "它停了" });
  return records;
}
function lessonSnap(over = {}) {
  return {
    open: true,
    goal: "motion",
    stage: "report",
    hypothesis: "motion_stops",
    prediction: "它停了",
    predictionOriginal: "它肯定会停",
    hint: 1,
    attempts: [],
    completed: [],
    source: "离线引导",
    ...over,
  };
}
// 简易 CSV 解析（支持带引号单元格）。
function parseCsv(text) {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((x) => x.length);
  return lines.map((line) => {
    const out = [];
    let cur = "", q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"' && q && line[i + 1] === '"') { cur += '"'; i++; continue; }
      if (c === '"') { q = !q; continue; }
      if (c === "," && !q) { out.push(cur); cur = ""; continue; }
      cur += c;
    }
    out.push(cur);
    return out;
  });
}

test("CSV 含 BOM、表头与 1+1440+采样 行，角度 0–719 不重复", () => {
  const records = makeRecords();
  records.addSample({ ...makeRead({ angle: 120 }), phase: 120 }, "guide");
  const snap = freezeSnapshot({
    read: () => makeRead({ angle: 120 }),
    records,
    lesson: lessonSnap(),
  });
  const text = buildCsv(snap);
  assert.equal(text.charCodeAt(0), 0xfeff);
  const rows = parseCsv(text);
  assert.deepEqual(rows[0], CSV_HEADER);
  const cycle = rows.filter((r) => r[0] === "周期计算");
  const samples = rows.filter((r) => r[0] === "实际采样");
  assert.equal(cycle.length, 1440);
  assert.equal(samples.length, 1);
  const angles = cycle.map((r) => r[4].split(",")[0]);
  const seen = new Set(angles);
  assert.equal(seen.size, 720);
  assert.equal(seen.has("0°"), true);
  assert.equal(seen.has("719°"), true);
  assert.equal(seen.has("720°"), false);
});

test("失火组仅目标缸做功角标缺失，正常组无缺失；事件只记起点", () => {
  const n = 7;
  const records = makeRecords({ n });
  const snap = freezeSnapshot({
    read: () => makeRead({ n, angle: 60, failed: true }),
    records,
    lesson: null,
  });
  const rows = parseCsv(buildCsv(snap));
  const [normal, misfire] = [false, true].map((failed) =>
    rows.filter((r) => r[0] === "周期计算" && r[3] === (failed ? "失火" : "正常")),
  );
  // 正常组：无缺失，事件恰在 12 个 60° 起点，值等于做功顺序。
  assert.equal(normal.filter((r) => r[10] === "缺失").length, 0);
  const normalEvents = normal.filter((r) => r[9]);
  assert.equal(normalEvents.length, 12);
  normalEvents.forEach((r, i) => {
    assert.equal(r[4].split(",")[0], i * 60 + "°");
    assert.equal(r[9], String(order[i]));
  });
  // 失火组：只有 60°（7 缸起点）标缺失，事件格为空；其余 11 个事件不移位。
  const miss = misfire.filter((r) => r[10] === "缺失");
  assert.equal(miss.length, 1);
  assert.equal(miss[0][4].split(",")[0], "60°");
  assert.equal(miss[0][9], "");
  const faultEvents = misfire.filter((r) => r[9]);
  assert.equal(faultEvents.length, 11);
  assert.deepEqual(
    faultEvents.map((r) => r[9]),
    order.filter((x) => x !== n).map(String),
  );
});

test("1 缸起点 0° 只出现一次；恢复后历史快照不受影响", () => {
  const records = makeRecords({ n: 1 });
  records.addSample({ ...makeRead({ n: 1, angle: 0 }), phase: 0 }, "manual");
  const snap1 = freezeSnapshot({ read: () => makeRead({ n: 1, angle: 0 }), records, lesson: null });
  const rows1 = parseCsv(buildCsv(snap1));
  assert.equal(rows1.filter((r) => r[0] === "周期计算" && r[4].split(",")[0] === "0°").length, 2); // 正常+失火各一，720 行不含重复 0°
  // 换缸并恢复原会话快照：冻结快照是克隆，后续写入不影响已冻结数据。
  const before = freezeSnapshot({ read: () => makeRead({ n: 1, angle: 0 }), records, lesson: null });
  records.isolate(11);
  records.addSample({ ...makeRead({ n: 11, angle: 660 }), phase: 0 }, "guide");
  assert.equal(before.records.sessions[0].blocks.length, 1);
  assert.equal(freezeSnapshot({ read: () => makeRead({ n: 11 }), records, lesson: null }).records.sessions[0].blocks.length, 2);
});

test("实际采样单独标记，保留工况与读数", () => {
  const records = makeRecords({ n: 7 });
  const nRead = { ...makeRead({ angle: 120 }), phase: 120 };
  const fRead = { ...makeRead({ angle: 120, failed: true }), phase: 120 };
  records.addSample(nRead, "guide");
  records.addSample(fRead, "guide");
  const snap = freezeSnapshot({ read: () => fRead, records, lesson: null });
  const rows = parseCsv(buildCsv(snap));
  const samples = rows.filter((r) => r[0] === "实际采样");
  assert.equal(samples.length, 2);
  assert.equal(samples[0][3], "正常");
  assert.equal(samples[1][3], "失火");
  assert.equal(samples[0][2], "7");
  assert.equal(samples[0][6] !== "", true); // 位移百分比
  assert.equal(snap.records.sessions[0].pairs.length, 1); // 对照对已在快照里
});

test("CSV 转义与公式注入防护", () => {
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
  assert.equal(csvCell("a\nb"), '"a\nb"');
  assert.equal(csvCell("=SUM(A1)"), "'=SUM(A1)");
  assert.equal(csvCell("+1"), "'+1");
  assert.equal(csvCell("-1"), "-1");
  assert.equal(csvCell("-cmd"), "'-cmd");
  assert.equal(csvCell("@cmd"), "'@cmd");
  assert.equal(guardCell("正常"), "正常");
  assert.equal(csvCell(50), "50");
});

test("报告 HTML 含各区块、缺图标注与未作答回退；图片存在时嵌入", () => {
  const records = makeRecords();
  const snap = freezeSnapshot({ read: () => makeRead({ angle: 120 }), records, lesson: lessonSnap() });
  const html = buildReportHtml(snap);
  for (const s of [
    "ATOM · V12 动力实验室 · 实验报告",
    "实验目的",
    "模型假设",
    "原始预测",
    "它肯定会停",
    "操作与采样",
    "对照表",
    "曲线与时序",
    "学生结论",
    "导师反馈来源",
    "离线引导 · 提示 1 次",
    "@media print",
    "size:A4 portrait",
    "【缺图：未捕获当前帧】",
    "未采集",
  ])
    assert.ok(html.includes(s), "missing: " + s);
  const withImg = buildReportHtml(snap, { frameImage: "data:image/png;base64,AAAA" + "A".repeat(200) });
  assert.ok(withImg.includes("<img"));
  assert.ok(!withImg.includes("【缺图"));
  const empty = buildReportHtml(
    freezeSnapshot({ read: () => makeRead({ angle: 0 }), records, lesson: null }),
  );
  assert.ok(empty.includes("未作答"));
  assert.ok(empty.includes("尚未形成同缸同角对照对"));
});

test("文件名与标题包含缸号与时间", () => {
  const snap = freezeSnapshot({
    read: () => makeRead({ n: 7, angle: 60, failed: true }),
    records: makeRecords(),
    lesson: null,
  });
  assert.match(csvFileName(snap), /^ATOM-实验记录-LAB-01-7缸-\d{8}-\d{4}\.csv$/);
  assert.match(reportTitle(snap), /^ATOM-实验报告-7缸-\d{8}-\d{4}$/);
});

test("报告问答只取当前缸有效对照、当前读数和最近三轮，不发原文与截图", () => {
  const records = makeRecords();
  records.addSample(makeRead());
  records.addSample(makeRead({ failed: true }));
  const snap = freezeSnapshot({
    read: () => makeRead({ failed: true, angle: 131 }),
    records, lesson: lessonSnap({ predictionOriginal: "private" }),
  });
  const data = reportData(snap);
  const notes = [0,1,2,3].map(i => ({ source:"本地讲解", question:"<b>问题</b>", answer:String(i) }));
  const req = reportRequest(snap, data, "问".repeat(90), notes);
  assert.ok(req.text.endsWith("问".repeat(90)) && req.text.length <= 200);
  assert.match(req.text, /120°，两工况销高相同/);
  assert.equal(req.ctx.lab.angle, 131);
  assert.equal(req.ctx.lab.gap, 120);
  assert.deepEqual(req.ctx.history.map(x => x.answer), ["1","2","3"]);
  assert.doesNotMatch(JSON.stringify(req), /private|LAB-|image|source/);
  assert.match(buildReportHtml(snap, {notes}), /&lt;b&gt;问题&lt;\/b&gt;/);
  records.isolate(5);
  records.isolate(7);
  const again = freezeSnapshot({read: () => makeRead(), records});
  assert.equal(reportData(again).pair, null);
  assert.match(reportRequest(again,reportData(again),"建议").text, /尚无同角对照/);
});

test("报告缺口跨 720° 时按周期两端的事件取相邻缸", () => {
  const snap = freezeSnapshot({read: () => makeRead({n:1,failed:true})});
  const { adjacent } = reportData(snap);
  assert.equal(adjacent.previousStart, 660);
  assert.equal(adjacent.nextStart, 60);
});
