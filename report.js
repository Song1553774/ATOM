// report.js — TASK-014 离线实验报告与数据导出。
// 纯函数：无 DOM、无网络、无真实 API。数据源是 freezeSnapshot 冻结的同一份快照，
// 导出 CSV / 报告 HTML / 文件名都从这份快照生成，保证三处读数一致。
import { order } from "./engine.js";
import { cycle } from "./telemetry.js";
import { adjacentFrom, hypothesisLabel } from "./lesson-protocol.js";
import { defense } from "./academy.js";

export const CSV_HEADER = [
  "样本类型",
  "实验编号",
  "缸号",
  "工况",
  "曲轴角与相位（度）",
  "冲程",
  "位移百分比",
  "归一化速度",
  "双升程（排/进）",
  "事件",
  "缺失标记",
];

const goalLabels = {
  motion: "失火后，活塞会停吗？",
  rhythm: "少一次做功，节奏怎么变？",
  repeat: "换个缸失火，影响一样吗？",
};

// ——— 通用格式化 ———————————————————————————————————————————
export function guardCell(v) {
  if (v === null || v === undefined) return "";
  const s = String(v);
  // 防公式注入：= + @ 或制表/回车/空白开头，或减号后非数字（负数数值保留）加撇号。
  return /^[=+@\t\r]|^-(?!\d)|^\s/.test(s) ? "'" + s : s;
}
export function csvCell(v) {
  const s = guardCell(v);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
const num = (v, d) => (v === null || v === undefined || !isFinite(v) ? "" : v.toFixed(d));
const pct = (v) => (v === null || v === undefined || !isFinite(v) ? "" : (v * 100).toFixed(1));

export function fmtTime(ts) {
  const d = new Date(ts);
  const p = (x) => String(x).padStart(2, "0");
  return (
    d.getFullYear() +
    "-" + p(d.getMonth() + 1) +
    "-" + p(d.getDate()) +
    " " + p(d.getHours()) +
    ":" + p(d.getMinutes())
  );
}
function fileStamp(ts) {
  const d = new Date(ts);
  const p = (x) => String(x).padStart(2, "0");
  return (
    "" + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) +
    "-" + p(d.getHours()) + p(d.getMinutes())
  );
}
const anglePhase = (angle, phase) =>
  num(angle, 0) + "°,相" + num(phase, 1) + "°";
const lifts = (ex, iy) =>
  num(ex, 3) + "/" + num(iy, 3);

// ——— 快照冻结 ———————————————————————————————————————————
// read：ATOMLab.read() 的当前读数（含 events/telemetry）。
// records：ATOMLab.records（createRecords 实例）。
// lesson：ATOMTeaching.snapshot() 的冻结结果，可为 null。
export function freezeSnapshot({ read, records, lesson = null }) {
  const s = read();
  const rs = records?.snapshot?.() ?? { sessions: [], current: null };
  const cur = rs.sessions?.find?.((x) => x.id === rs.current) ?? null;
  const tel = s.telemetry || {};
  return structuredClone({
    time: Date.now(),
    exp: cur?.id ?? "未建档",
    target: s.target,
    start: s.start,
    failed: s.failed,
    phase: s.phase,
    stroke: s.stroke,
    count: s.count,
    gap: s.gap,
    event: s.event,
    events: s.events,
    currentMissing: s.events?.find?.((e) => e.n === s.target)?.missing ?? false,
    currentFrame: {
      angle: s.angle,
      phase: s.phase,
      stroke: s.stroke,
      displacement: tel.displacement,
      velocity: tel.velocity,
      exhaust: tel.exhaust,
      intake: tel.intake,
      pin: s.pin,
    },
    cycle: cycle(s.target).slice(0, 720),
    records: rs,
    lesson: lesson && lesson.open
      ? {
          open: !!lesson.open,
          goal: lesson.goal ?? "",
          stage: lesson.stage ?? "",
          hypothesis: lesson.hypothesis ?? "unknown",
          prediction: lesson.prediction ?? "",
          predictionOriginal: lesson.predictionOriginal ?? "",
          hint: lesson.hint ?? 0,
          attempts: lesson.attempts ?? [],
          completed: lesson.completed ?? [],
          source: lesson.source ?? "",
        }
      : null,
  });
}

// ——— CSV 构建 ————————————————————————————————————————————
function cycleRows(snap, failed) {
  const rows = [];
  for (let a = 0; a < 720; a++) {
    const r = snap.cycle[a];
    const fire = a % 60 === 0;
    const i = Math.floor(a / 60);
    const fireCyl = order[i];
    const isMissing = fire && failed && fireCyl === snap.target;
    rows.push([
      "周期计算",
      snap.exp,
      snap.target,
      failed ? "失火" : "正常",
      anglePhase(a, r.phase),
      r.stroke,
      pct(r.displacement),
      num(r.velocity, 3),
      lifts(r.exhaust, r.intake),
      fire && !isMissing ? fireCyl : "",
      isMissing ? "缺失" : "",
    ]);
  }
  return rows;
}
function sampleRows(snap, withId = false) {
  const cur = snap.records.sessions?.find?.((x) => x.id === snap.records.current);
  const out = [];
  for (const rec of cur?.samples ?? []) {
    if (rec.status !== "kept") continue;
    out.push([
      withId ? rec.id : "实际采样",
      rec.exp,
      rec.n,
      rec.condition === "misfire" ? "失火" : "正常",
      anglePhase(rec.angle, rec.phase),
      rec.stroke ?? "",
      pct(rec.displacement),
      num(rec.velocity, 3),
      lifts(rec.exhaust, rec.intake),
      rec.event ?? "",
      rec.missing ? "缺失" : "",
    ]);
  }
  return out;
}
export function buildCsv(snap) {
  const lines = [CSV_HEADER.map(csvCell).join(",")];
  for (const row of cycleRows(snap, false)) lines.push(row.map(csvCell).join(","));
  for (const row of cycleRows(snap, true)) lines.push(row.map(csvCell).join(","));
  for (const row of sampleRows(snap)) lines.push(row.map(csvCell).join(","));
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

// ——— 文件名 / 标题 ————————————————————————————————————————
export function csvFileName(snap) {
  return "ATOM-实验记录-" + snap.exp + "-" + snap.target + "缸-" + fileStamp(snap.time) + ".csv";
}
export function reportTitle(snap) {
  return "ATOM-实验报告-" + snap.target + "缸-" + fileStamp(snap.time);
}

// ——— 报告 HTML（A4 打印样式，供系统打印另存为 PDF）—————————
export const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const or = (v, fallback) => (v === null || v === undefined || v === "" ? fallback : v);

export function reportData(snap) {
  const session = snap.records.sessions?.find(x => x.id === snap.records.current);
  const viva = session?.defense;
  const pair = defense(session, snap.target);
  const l = snap.lesson;
  const goal = goalLabels[l?.goal] ?? "失火了，活塞为什么还在动？";
  const predict = or(l?.predictionOriginal || l?.prediction, "未作答");
  const hypothesis = hypothesisLabel(l?.hypothesis ?? "unknown");
  const samples = sampleRows(snap, true);
  const pairs = session?.pairs ?? [];
  const conclusion = [...(l?.completed ?? []), ...(l?.attempts ?? []).map((x) => x.truth)]
    .filter(Boolean).join("\n") || "未作答";
  const feedback = l
    ? (or(l.source, "离线引导")) + " · 提示 " + (l.hint ?? 0) + " 次"
    : "未采集";
  return {
    goal, predict, hypothesis, samples, pairs, pair, conclusion, feedback,
    viva: viva?.key && viva.key === pair?.key ? viva : null,
    adjacent: adjacentFrom(snap),
  };
}

// Only the selected readings and this report's recent questions go to the tutor.
export function reportRequest(snap, data, question, history = []) {
  const { target, start, phase, failed, stroke, count, gap, currentFrame: frame } = snap;
  const { angle, pin } = frame;
  const evidence = data.pair
    ? `本缸最近同角对照在${data.pair.angle}°，两工况销高相同。`
    : "本缸当前尚无同角对照。";
  const { previous, previousStart, next, nextStart } = data.adjacent;
  const neighbors = failed ? `缺口两侧为${previous}缸${previousStart}°、${next}缸${nextStart}°。` : "";
  const text = `只解读V12报告，不操作。${neighbors}共采样${data.samples.length}条，${evidence}位移${pct(frame.displacement)}%，归一化速度${num(frame.velocity, 3)}。区分计算与采样，不推算功率。`;
  return {
    n: target,
    text: text + question.slice(0, 200 - text.length),
    ctx: {
      n: target, angle, mode: "实验报告",
      lab: { active: true, target, angle, phase, stroke, pin, failed, count, gap, start },
      history: history.slice(-3).map(({ question, answer }) => ({ question, answer })),
    },
  };
}

export function buildReportHtml(snap, { frameImage = null, notes = [] } = {}) {
  const { goal, predict, hypothesis, samples, pairs, conclusion, feedback, viva } = reportData(snap);
  const eventRows = snap.events.map(({ n, angle: a, missing }) => {
    return (
      "<tr" + (missing ? ' class="missing"' : "") + "><td>" + esc(n) +
      " 缸</td><td>" + a + "°</td><td>" +
      (missing ? "× 缺失" : "正常") + "</td></tr>"
    );
  }).join("");
  const frame = snap.currentFrame;
  const image =
    frameImage && frameImage.length > 100
      ? '<img alt="当前三维帧" src="' + frameImage + '" style="max-width:92mm;border:1px solid #888" />'
      : '<span class="missing-image">【缺图：未捕获当前帧】</span>';
  return (
    "<!doctype html><html lang=\"zh-CN\"><head><meta charset=\"utf-8\">" +
    "<title>" + esc(reportTitle(snap)) + "</title><style>" +
    ":root{color-scheme:light}*{box-sizing:border-box}" +
    "body{font-family:'Microsoft YaHei','PingFang SC',sans-serif;color:#111;margin:0;background:#e8e8e8}" +
    ".sheet{width:210mm;min-height:297mm;margin:8mm auto;padding:12mm 14mm;background:#fff;box-shadow:0 0 6px rgba(0,0,0,.25)}" +
    "h1{font-size:20pt;margin:0 0 2mm}h2{font-size:12pt;border-bottom:1px solid #333;padding-bottom:1mm;margin:6mm 0 3mm}" +
    "p,td,th,li{font-size:10.5pt;line-height:1.5;overflow-wrap:anywhere}.muted{color:#555;font-size:9.5pt}" +
    "table{border-collapse:collapse;width:100%;margin:2mm 0}th,td{border:1px solid #999;padding:1.6mm 2.4mm;text-align:left;vertical-align:top}" +
    "th{background:#f0f0f0}tr.missing td{outline:2px solid #000;background:#fff}" +
    ".note{background:#f7f7f7;border-left:3px solid #333;padding:2mm 3mm;margin:2mm 0}" +
    ".kv{display:grid;grid-template-columns:repeat(3,1fr);gap:2mm}.kv div{border:1px solid #bbb;padding:2mm 3mm}" +
    ".missing-image{display:block;padding:6mm;border:1.5px dashed #333;color:#555;text-align:center}" +
    "@media print{@page{size:A4 portrait;margin:12mm}body{background:#fff}" +
    ".sheet{width:auto;min-height:0;margin:0;padding:0;box-shadow:none;page-break-after:always}" +
    "h2{page-break-after:avoid}table{page-break-inside:auto}tr{page-break-inside:avoid}}" +
    "@media (max-width:220mm){.sheet{margin:0;box-shadow:none;width:100%}.kv{grid-template-columns:1fr 1fr}}" +
    "</style></head><body><main class=\"sheet\">" +
    "<h1>ATOM · V12 动力实验室 · 实验报告</h1>" +
    "<p class=\"muted\">实验编号 " + esc(snap.exp) + " · 生成于 " + esc(fmtTime(snap.time)) +
    " · 目标 " + esc(snap.target) + " 缸（做功起点 " + snap.start + "°）· 当前工况 " +
    (snap.failed ? "失火" : "正常") + "</p>" +
    "<h2>实验目的</h2><p>" + esc(goal) + "</p>" +
    "<h2>模型假设</h2><p>位移与速度由理想曲柄连杆模型按曲轴角计算；气门升程为理想配气并按理想峰值归一化。" +
    "失火只移除该缸一次做功事件，故障缸仍随曲轴往复运动。事件与间隔仅作教学示意。</p>" +
    "<h2>目标缸与工况</h2><div class=\"kv\"><div>做功次数<b>" + snap.count + "/12</b></div>" +
    "<div>最大有效间隔<b>" + snap.gap + "°</b></div>" +
    "<div>当前相位<b>" + num(snap.phase, 0) + "° · " + esc(snap.stroke) + "</b></div></div>" +
    (snap.failed
      ? '<p class="note">' + esc(snap.target) + " 缸在 " + snap.start + "° 缺少一次做功，" +
        "缺口两侧有效事件间隔变为 " + snap.gap + "°，但活塞仍在运动。</p>"
      : "") +
    "<h2>原始预测</h2><p>" + esc(predict) + "</p>" +
    "<p>学习假设 · " + esc(hypothesis) + "</p>" +
    "<h2>操作与采样</h2>" +
    (samples.length
      ? "<table><tr><th>样本</th><th>缸号</th><th>工况</th><th>角度</th><th>冲程</th><th>位移%</th><th>归一化速度</th><th>双升程（排/进）</th><th>缺失</th></tr>" +
        samples.map((r) => {
          const [type, exp, n, cond, ap, st, disp, vel, lif, ev, mis] = r;
          return "<tr><td>" + esc(type) + "</td><td>" + esc(n) + "</td><td>" + esc(cond) +
            "</td><td>" + esc(ap) + "</td><td>" + esc(st) + "</td><td>" + esc(disp) + "</td><td>" + esc(vel) +
            "</td><td>" + esc(lif) + "</td><td>" + (mis ? "×" : "") + "</td></tr>";
        }).join("") + "</table>"
      : '<p class="note">未采集。</p>') +
    "<h2>对照表</h2>" +
    (pairs.length
      ? "<table><tr><th>角度</th><th>正常样本</th><th>失火样本</th></tr>" +
        pairs.map((p) => "<tr><td>" + p.angle + "°</td><td>" + esc(p.normal) + "</td><td>" + esc(p.failed) + "</td></tr>").join("") +
        "</table>"
      : '<p class="note">尚未形成同缸同角对照对。</p>') +
    "<h2>曲线与时序</h2><p class=\"muted\">完整逐度数据（每工况 0°–719° 共 720 行）见同名 CSV。下表为 12 个计划做功位置。</p>" +
    "<table><tr><th>做功事件</th><th>曲轴角</th><th>状态</th></tr>" + eventRows + "</table>" +
    "<h2>学生结论</h2><p>" + esc(conclusion).replace(/\n/g, "<br>") + "</p>" +
    (viva ? "<h2>实验答辩</h2><p>" + esc(viva.key) + " · " + esc(viva.question || "") +
      "</p><p>" + esc(viva.answer) + "</p><p>" + esc(viva.source) + " · " + esc(viva.feedback) + "</p>" : "") +
    "<h2>导师反馈来源</h2><p>" + esc(feedback) + "</p>" +
    (notes.length ? "<h2>报告解读</h2>" + notes.map(({ source, question, answer }) =>
      "<p><b>" + esc(question) + "</b><br>" + esc(source) + " · " + esc(answer) + "</p>"
    ).join("") : "") +
    "<h2>当前帧</h2><div class=\"kv\"><div>角度<b>" + num(frame.angle, 0) + "°</b></div>" +
    "<div>位移<b>" + pct(frame.displacement) + "%</b></div>" +
    "<div>归一化速度<b>" + num(frame.velocity, 3) + "</b></div></div>" +
    "<div class=\"kv\"><div>排气升程<b>" + num(frame.exhaust, 3) + "</b></div>" +
    "<div>进气升程<b>" + num(frame.intake, 3) + "</b></div>" +
    "<div>活塞销高<b>" + num(frame.pin, 3) + "</b></div></div>" +
    "<p style=\"margin-top:3mm\">" + image + "</p>" +
    "</main></body></html>"
  );
}
