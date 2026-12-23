// report.check.js — TASK-014 离线报告与 CSV 端到端验收（浏览器专项）。
// 断网打开 dist/ATOM-V12.html：
//  1) 自由探索（无导师）→ 7 缸失火 → 采样 → 下载 CSV：BOM、表头 11 列、1,440 周期行、
//     仅 7 缸 60° 标缺失、0–719° 不重复、周期列无公式注入前缀。
//  2) 打印钩子拦截 → 报告 A4 打印样式、中文标题、当前帧图、缺项「未作答/未采集」、
//     CSV 采样行与报告「当前帧」读数一致。
//  3) 导出后角度/播放/导师进度不变，页面无未捕获错误。
//  4) 390×844 窄屏：面板无溢出、导出按钮可点、CSV 下载成功、时间轴仍可操作。
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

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

const b = await chromium.launch({ channel: "msedge", args: ["--enable-unsafe-swiftshader"] });
try {
  const dir = mkdtempSync(join(tmpdir(), "atom-report-"));
  const errors = [];

  // ——— A. 桌面 1366×768：自由探索导出 + 教学复盘导出 ———
  const p = await b.newPage({
    viewport: { width: 1366, height: 768 },
    reducedMotion: "reduce",
    offline: true,
    acceptDownloads: true,
  });
  p.setDefaultTimeout(25000);
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(pathToFileURL("dist/ATOM-V12.html").href);
  await p.click("#lab");
  await p.waitForFunction(() => window.ATOMLab.read().active);
  const read = () => p.evaluate(() => window.ATOMLab.read());
  assert.equal((await read()).failed, false);

  // 1. 自由探索：7 缸失火 + 采样，暂停后冻结当前读数。
  await p.evaluate(() => window.ATOMLab.command({ action: "select", n: 7 }));
  await p.evaluate(() => window.ATOMLab.command({ action: "misfire" }));
  await p.evaluate(() => window.ATOMLab.command({ action: "pause" }));
  await p.evaluate(() => window.ATOMLab.command({ action: "sample" }));
  await p.waitForTimeout(200);
  const before = await read();
  assert.equal(before.playing, false);

  // 2. 下载 CSV：文件名含缸号；BOM；表头 11 列；1,440 周期行；实际采样 ≥1。
  const [download] = await Promise.all([
    p.waitForEvent("download", { timeout: 15000 }),
    p.click("#exportCsv"),
  ]);
  assert.ok(download.suggestedFilename().includes("7缸"), download.suggestedFilename());
  const csvFile = join(dir, "lab01-7.csv");
  await download.saveAs(csvFile);
  const csv = readFileSync(csvFile, "utf8");
  assert.equal(csv.charCodeAt(0), 0xfeff);
  const rows = parseCsv(csv);
  assert.equal(rows[0].length, 11);
  const cycle = rows.filter((r) => r[0] === "周期计算");
  const samples = rows.filter((r) => r[0] === "实际采样");
  assert.equal(cycle.length, 1440);
  assert.ok(samples.length >= 1);
  const angles = cycle.map((r) => r[4].split(",")[0]);
  assert.equal(new Set(angles).size, 720);
  assert.ok(angles.includes("0°") && angles.includes("719°") && !angles.includes("720°"));
  const [normal, misfire] = [false, true].map((failed) =>
    cycle.filter((r) => r[3] === (failed ? "失火" : "正常")),
  );
  assert.equal(normal.filter((r) => r[10] === "缺失").length, 0);
  assert.equal(normal.filter((r) => r[9]).length, 12);
  const miss = misfire.filter((r) => r[10] === "缺失");
  assert.equal(miss.length, 1);
  assert.equal(miss[0][4].split(",")[0], "60°");
  assert.equal(miss[0][9], "");
  assert.equal(misfire.filter((r) => r[9]).length, 11);
  // 周期列以数值开头，无公式注入前导。
  for (const r of cycle.slice(0, 40)) {
    assert.ok(/^-?[\d.]/.test(r[6]) && /^-?[\d.]/.test(r[7]), r.join("|"));
  }

  // 3. 报告打印布局（钩子拦截真实打印对话框）。
  await p.evaluate(() => {
    window.__reportHtml = null;
    window.__atomReportPrint = (win) => {
      window.__reportHtml = win.document.documentElement.outerHTML;
    };
  });
  await p.click("#openReport");
  await p.waitForSelector("#labReport[open]");
  assert.equal(await p.evaluate(() => window.__reportHtml), null);
  assert.equal(await p.locator(".rTiming > div").count(), 12);
  assert.match(await p.locator(".rTiming .miss").textContent(), /07\s*60°/);
  await p.keyboard.press("ArrowLeft");
  assert.equal((await read()).target, 7);
  await p.click('[data-topic="0"]');
  assert.match(await p.locator(".rThread").innerText(), /本地讲解.*120°/);
  // New samples after opening must not enter either export.
  await p.evaluate(() => window.ATOMLab.command({ action: "sample" }));
  const [frozen] = await Promise.all([p.waitForEvent("download"), p.click("#rCsv")]);
  const frozenFile = join(dir, "frozen.csv");
  await frozen.saveAs(frozenFile);
  assert.equal(readFileSync(frozenFile, "utf8"), csv);
  await p.click("#rPrint");
  await p.waitForFunction(() => typeof window.__reportHtml === "string" && window.__reportHtml.length > 0);
  const html = await p.evaluate(() => window.__reportHtml);
  assert.ok(html.includes("报告解读") && html.includes("本地讲解"));
  await p.keyboard.press("Escape");
  await p.waitForSelector("#labReport", {state:"detached"});
  assert.equal(await p.evaluate(() => document.activeElement.id), "openReport");
  assert.ok(html.includes("@media print"), "print css");
  assert.ok(html.includes("size:A4 portrait"), "A4 portrait");
  assert.ok(html.includes("ATOM · V12 动力实验室 · 实验报告"), "title");
  assert.ok(html.includes('alt="当前三维帧"') && html.includes("data:image/png"), "frame image");
  // 无导师：缺项注明「未作答 / 未采集」。
  assert.ok(html.includes("未作答"), "prediction fallback");
  assert.ok(html.includes("未采集"), "feedback fallback");
  // 三处读数一致（同一份快照）：
  //  CSV 采样行 ↔ 报告「操作与采样」表同源（角度/位移/速度/缸号/工况一致）；
  //  报告「当前帧」↔ 界面读数一致。
  const s = samples[0];
  assert.equal(s[2], String(before.target));
  assert.equal(s[3], "失火");
  assert.ok(html.includes(s[4]), "sample angle in report: " + s[4]);
  assert.ok(html.includes(s[6]), "sample displacement in report: " + s[6]);
  assert.ok(html.includes(s[7]), "sample velocity in report: " + s[7]);
  assert.ok(html.includes("角度<b>" + Math.round(before.angle) + "°</b>"));
  assert.ok(
    html.includes(
      "位移<b>" + (before.telemetry.displacement * 100).toFixed(1) + "%</b>",
    ),
  );
  assert.ok(
    html.includes("归一化速度<b>" + before.telemetry.velocity.toFixed(3) + "</b>"),
  );

  // 4. 导出后角度 / 播放状态不变。
  const after = await read();
  assert.equal(after.angle, before.angle);
  assert.equal(after.playing, before.playing);
  assert.equal(after.failed, before.failed);

  // 5. 教学复盘导出：导师进度不变。
  await p.click("#startLesson");
  await p.waitForFunction(() => !!window.ATOMTeaching && window.ATOMTeaching.snapshot().open === true);
  await p.evaluate(() => {
    window.__reportHtml2 = null;
    window.__atomReportPrint = (win) => {
      window.__reportHtml2 = win.document.documentElement.outerHTML;
    };
  });
  await p.click("#lessonReport");
  await p.waitForSelector("#responses button:text('查看报告')");
  const lsBefore = await p.evaluate(() => JSON.stringify(window.ATOMTeaching.snapshot()));
  await p.locator("#responses button", { hasText: "查看报告" }).click();
  await p.click("#rPrint");
  await p.waitForFunction(() => typeof window.__reportHtml2 === "string" && window.__reportHtml2.length > 0);
  const html2 = await p.evaluate(() => window.__reportHtml2);
  assert.ok(html2.includes("导师反馈来源"), "feedback source");
  assert.ok(html2.includes("离线引导"), "offline source");
  await p.click("#rClose");
  // 查看报告只追加一条操作日志，其余导师进度不变。
  const lsAfter = await p.evaluate(() => JSON.stringify(window.ATOMTeaching.snapshot()));
  const pick = (snap) => {
    const h = JSON.parse(snap).history;
    return {
      historyTail: h.at(-1)?.text ?? null,
      extra: h.length - JSON.parse(lsBefore).history.length,
      state: JSON.stringify({
        stage: JSON.parse(snap).stage,
        goal: JSON.parse(snap).goal,
        hint: JSON.parse(snap).hint,
        completed: JSON.parse(snap).completed,
        verified: JSON.parse(snap).verified,
        rows: JSON.parse(snap).rows,
        runs: JSON.parse(snap).runs,
        source: JSON.parse(snap).source,
        open: JSON.parse(snap).open,
      }),
    };
  };
  const beforePick = pick(lsBefore);
  const afterPick = pick(lsAfter);
  assert.equal(afterPick.extra, 1, "export adds exactly one log entry");
  assert.equal(afterPick.historyTail, "查看报告", "last log is report op");
  assert.equal(afterPick.state, beforePick.state, "lesson progress unchanged after export");
  assert.equal(errors.length, 0, "page errors: " + errors.join("; "));
  console.log("桌面导出：CSV 1442 行 / 7 缸 60° 缺失 / 报告 A4 / 三处读数一致 / 状态不变");

  // ——— B. 窄屏 390×844：面板不溢出、导出可点、时间轴可操作 ———
  const m = await b.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
    offline: true,
    acceptDownloads: true,
  });
  m.setDefaultTimeout(25000);
  m.on("pageerror", (e) => errors.push(String(e)));
  await m.goto(pathToFileURL("dist/ATOM-V12.html").href);
  await m.click("#lab");
  await m.waitForFunction(() => window.ATOMLab.read().active);
  await m.evaluate(() => window.ATOMLab.command({ action: "select", n: 7 }));
  await m.evaluate(() => window.ATOMLab.command({ action: "misfire" }));
  const panelOverflow = await m.evaluate(() => {
    const el = document.getElementById("labPanel");
    return el.scrollHeight - el.clientHeight;
  });
  assert.ok(panelOverflow <= 1, "mobile panel overflow " + panelOverflow);
  const hitOk = await m.evaluate(() => {
    const hit = (id) => {
      const el = document.getElementById(id);
      const r = el.getBoundingClientRect();
      const at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return at === el || at?.id === id;
    };
    return hit("exportCsv") && hit("exportReport");
  });
  assert.ok(hitOk, "mobile export buttons hit-test");
  await m.click("#exportReport");
  await m.click('[data-topic="1"]');
  assert.match(await m.locator(".rThread").innerText(), /曲轴通过连杆/);
  for (const width of [320, 390]) {
    await m.setViewportSize({width, height:844});
    for (const selector of ["#labPanel","#labReport",".rScroll"]) {
      assert.ok(await m.locator(selector).evaluate(el => el.scrollWidth <= el.clientWidth + 1), selector + " overflow");
    }
  }
  await m.click("#rClose");
  const [mDownload] = await Promise.all([
    m.waitForEvent("download", { timeout: 15000 }),
    m.click("#exportCsv"),
  ]);
  const mFile = join(dir, "mobile-7.csv");
  await mDownload.saveAs(mFile);
  const mRows = parseCsv(readFileSync(mFile, "utf8"));
  assert.equal(mRows.filter((r) => r[0] === "周期计算").length, 1440);
  // 时间轴仍可操作：#play 播放后角度推进，再暂停。
  await m.evaluate(() => window.ATOMLab.command({ action: "pause" }));
  const mBefore = await m.evaluate(() => window.ATOMLab.read());
  await m.click("#play");
  await m.waitForFunction(() => window.ATOMLab.read().angle !== undefined);
  await m.waitForTimeout(900);
  const mPlaying = await m.evaluate(() => window.ATOMLab.read());
  assert.equal(mPlaying.playing, true);
  assert.notEqual(mPlaying.angle, mBefore.angle, "timeline advances on mobile");
  await m.click("#exportReport");
  const frame = await m.locator(".rFrame").innerText();
  const live = await m.evaluate(() => window.ATOMLab.read().angle);
  await m.waitForFunction(a => window.ATOMLab.read().angle !== a, live);
  assert.equal(await m.locator(".rFrame").innerText(), frame);
  await m.click("#rClose");
  await m.evaluate(() => window.ATOMLab.command({ action: "pause" }));
  assert.equal(errors.length, 0, "page errors: " + errors.join("; "));
  console.log("窄屏 390×844：面板无溢出 / 导出按钮可点 / CSV 下载 / #play 时间轴可操作");
  // Isolated mock service. Every URL is intercepted, including the built page.
  const web = await b.newPage({ reducedMotion: "reduce" });
  web.on("pageerror", (e) => errors.push(String(e)));
  const requests = [];
  const page = readFileSync("dist/ATOM-V12.html", "utf8").replace('<html lang="zh-CN">', '<html lang="zh-CN" data-deepseek>');
  await web.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.pathname === "/") return route.fulfill({contentType:"text/html; charset=utf-8",body:page});
    if (url.pathname !== "/api/plan") return route.abort();
    requests.push(route.request().postDataJSON());
    if (requests.length === 2) return route.fulfill({status:503});
    if (requests.length === 3) await new Promise(r => setTimeout(r, 800));
    return route.fulfill({json:{answer:"模拟讲解 <b>跨周期</b>"}});
  });
  await web.goto("http://report.test/");
  await web.click("#lab");
  await web.evaluate(() => {
    window.ATOMLab.command({action:"select",n:1});
    window.ATOMLab.command({action:"misfire"});
    window.ATOMLab.command({action:"pause"});
  });
  await web.click("#openReport");
  assert.match(await web.locator(".rOverview").innerText(), /跨周期/);
  assert.equal(requests.length, 0);
  await web.evaluate(() => window.ATOMLab.command({action:"restore"}));
  await web.click("#rExplain");
  await web.locator(".rThread p").filter({hasText:"在线 AI"}).waitFor();
  assert.match(await web.locator(".rThread").innerText(), /<b>跨周期<\/b>/);
  assert.equal(requests[0].ctx.lab.failed, true);
  assert.equal(requests[0].n, 1);
  await web.fill("#labReport input","能再解释一下吗？");
  await web.press("#labReport input","Enter");
  await web.getByText("暂时无法连接 AI", {exact:false}).waitFor();
  assert.equal(requests[1].ctx.history.length, 1);
  assert.ok(requests[1].text.includes("能再解释一下吗？"));
  await web.click("#rExplain");
  await web.click("#rClose");
  await web.click("#openReport");
  await web.waitForTimeout(1000);
  assert.equal(await web.locator(".rThread").innerText(), "");
  assert.equal(await web.locator(".rTiming .miss").count(), 0);
  assert.deepEqual(errors, []);
  console.log("report export and mock AI passed");
} finally {
  await b.close();
}
