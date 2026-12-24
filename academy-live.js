// Browser-based functional probes. No external model unless --live is explicit.
import { chromium } from "playwright-core";
import { observedAI } from "./ai-observation.js";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
const live = process.argv.includes("--live");
const rows = [],
  errors = [];
const data = await mkdtemp(join(tmpdir(), "atom-eval-"));
let child,
  browser,
  fake,
  mode = "normal",
  sent = 0;
async function port(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return server.address().port;
}
try {
  const reserve = createServer();
  const selected = await port(reserve);
  await new Promise((resolve) => reserve.close(resolve));
  const base = "http://127.0.0.1:" + selected;
  const env = {
    ...process.env,
    ATOM_PORT: String(selected),
    ATOM_DATA_DIR: data,
  };
  if (!live) {
    fake = createServer(async (req, res) => {
      let body = "";
      for await (const part of req) body += part;
      const system = JSON.parse(body).messages[0].content;
      if (mode === "timeout") return;
      if (mode === "delay") await new Promise((r) => setTimeout(r, 1200));
      const reply = system.includes('"focus"')
        ? {
            focus: system.includes('"units"')
              ? "units"
              : system.includes('"beat"')
                ? "beat"
                : system.includes('"dependency"')
                  ? "dependency"
                  : system.includes('"motion"')
                    ? "motion"
                    : "transfer",
          }
        : mode === "command"
          ? {
              answer: "拆开并高亮夹板",
              action: "none",
              steps: ["seek:70", "mark:bridges"],
            }
          : {
              answer:
                "连杆传递运动。燃烧做功，失火后曲轴带动活塞，间隔 120°。发条储能，摆轮控制节奏，每秒五次释放。先松螺钉。",
            };
      res.end(
        JSON.stringify({
          choices: [
            {
              finish_reason: "stop",
              message: { content: JSON.stringify(reply) },
            },
          ],
        }),
      );
    });
    env.DEEPSEEK_API_URL = "http://127.0.0.1:" + (await port(fake));
    env.DEEPSEEK_API_KEY = "mock";
  }
  child = spawn(process.execPath, ["assistant-server.js"], {
    env,
    windowsHide: true,
    stdio: ["ignore", "pipe", "inherit"],
  });
  await Promise.race([
    once(child.stdout, "data"),
    once(child, "exit").then(() => {
      throw Error("server unavailable");
    }),
  ]);
  browser = await chromium.launch({ channel: "msedge" });
  const p = await browser.newPage({
    viewport: { width: 1366, height: 768 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(45000);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/*", (r) => {
    const req = r.request();
    if (!req.url().startsWith(base + "/")) return r.abort();
    if (
      req.method() === "POST" &&
      /\/api\/(academy|plan|watch|lesson)$/.test(req.url()) &&
      ++sent > (live ? 7 : 10)
    )
      return r.abort();
    return r.continue();
  });
  const click = (id) => p.click("#" + id);
  async function probe(label, route, id, expected, check) {
    const start = Date.now();
    const [res] = await Promise.all([
      p.waitForResponse((r) => r.url() === base + "/api/" + route),
      click(id),
    ]);
    const { data:response, headers, status } = await observedAI(res);
    const row = {
      label,
      expected,
      status,
      upstreamStatus: headers["x-atom-status"] ?? null,
      failure: headers["x-atom-failure"] ?? null,
      ms: Date.now() - start,
      tokens: Number(headers["x-atom-tokens"]) || null,
      model: headers["x-atom-model"] ?? null,
      basis: response?.basis,
      focus: response?.focus,
      answer: response?.answer,
      steps: response?.steps,
      pass: false,
    };
    rows.push(row);
    if (route === "academy")
      await p.waitForFunction(() => !document.getElementById("acCoach"));
    if (route === "academy")
      row.source = (await p.innerText("#acExtra")).split(" · ")[0];
    try {
      row.pass = !!(row.status === 200 && row.answer && (await check(row)));
    } catch (e) {
      row.error = e.message.slice(0, 140);
    }
    console.log(JSON.stringify(row));
  }
  const coach = (label, expected, pattern) =>
    probe(
      label,
      "academy",
      "acCoach",
      expected,
      async (r) =>
        pattern.test(r.answer) &&
        (await p.innerText("#acExtra")).startsWith("在线 AI"),
    );
  await p.goto(base + "/");
  assert.ok(
    await p.locator("html[data-deepseek]").count(),
    "online service disabled",
  );
  await click("ask");
  await p.fill("#question", "活塞下方斜着摆动的那根杆子叫什么？");
  await probe(
    "V12 问答",
    "plan",
    "sendAI",
    "辨认连杆",
    async (r) =>
      /连杆/.test(r.answer) &&
      (await p.innerText("#source")).includes("DeepSeek") &&
      (await p.innerText("#acEvidence")).includes("原理推演"),
  );
  await p.fill("#question", "开始诊断挑战");
  await click("sendAI");
  await click("acScan");
  const n = await p.getAttribute("#acPulse [data-missing]", "data-missing");
  await p.selectOption("#acN", n);
  await p.selectOption("#acGap", "120");
  await click("acGrade");
  assert.equal(sent, 1, "no requests before submission");
  const gapAngle = [1, 7, 5, 11, 3, 9, 6, 12, 2, 8, 4, 10].indexOf(+n) * 60;
  await coach(
    "诊断复盘",
    "定位计划槽与缺失的实际事件",
    new RegExp(
      n + " 缸在 " + gapAngle + "° 有计划做功，但本周期失火.*间隔 120°",
    ),
  );
  assert.equal(rows.at(-1).basis, "model");
  assert.ok((await p.innerText("#acExtra")).includes("模型验证"));
  await click("acVerify");
  assert.equal(await p.evaluate(() => window.ATOMLab.read().target), +n);
  assert.equal(await p.evaluate(() => window.ATOMLab.read().failed), true);
  await click("academyLab");
  await click("acSample");
  await p.selectOption("#acPin", "same");
  await p.selectOption("#acInterval", "120");
  await p.fill("#acReason", "我认为活塞还在动，所以不可能失火。");
  await click("acSubmit");
  await coach(
    "答辩",
    "同缸两工况，纠正运动等于燃烧的推断",
    /^(?!.*(?:两缸|两个气缸|不同气缸))(?=.*(?:曲轴|燃烧|点火))(?=.*(?:失火|做功))/s,
  );
  assert.equal(rows.at(-1).focus, "motion");
  assert.ok(rows.at(-1).answer.includes("整机相邻有效做功的最大间隔为 120°"));
  const feedback = rows.at(-1).answer;
  if (feedback) {
    await p.evaluate(() => {
      window.__atomReportPrint = (w) =>
        (window.reportText = w.document.body.innerText);
    });
    await click("acPrint");
    if (!live) {
      const [request] = await Promise.all([
        p.waitForRequest(base + "/api/plan"),
        click("rExplain"),
      ]);
      const payload = request.postDataJSON();
      assert.equal(payload.ctx.lab.target, +n);
      assert.match(payload.text, /两工况销高相同/);
      assert.doesNotMatch(payload.text, /我认为活塞/);
      await p.locator(".rThread p").filter({ hasText: "在线 AI" }).waitFor();
      console.log("报告解读通过本机服务和模拟上游验证");
    }
    await click("rPrint");
    await p.waitForFunction(
      (a) =>
        window.reportText?.includes(a) && window.reportText.includes("在线 AI"),
      feedback,
    );
    await click("rClose");
    await click("academyLab");
  }
  await click("acCompare");
  await coach(
    "跨模型",
    "区分发条储能和气缸做功",
    /^(?!.*摆轮振荡经四轮)(?=.*发条)(?=.*燃烧)/s,
  );
  if (!live) {
    mode = "delay";
    await click("acRhythm");
    await Promise.all([p.waitForRequest("**/api/academy"), click("acCoach")]);
    await click("acFault");
    await p.waitForTimeout(1800);
    assert.equal(await p.innerText("#acExtra"), "");
    mode = "timeout";
    await click("acCompare");
    await click("acCoach");
    await p.waitForFunction(() =>
      document
        .getElementById("acExtra")
        .innerText.includes("本地回退 · 在线超时"),
    );
    mode = "normal";
  }
  await p.goto(base + "/watch");
  await click("guide");
  await click("academyOpen");
  await click("acMinute");
  await click("acExplain");
  await coach(
    "擒纵实验",
    "一次完整振荡对应两次释放，一分钟小秒针一圈",
    /完整振荡释放两次.*已释放 300 次.*累计 360°/,
  );
  assert.equal(rows.at(-1).basis, "calculation");
  assert.ok((await p.innerText("#acExtra")).includes("理论计算"));
  await click("acTrain");
  await click("ac-plates");
  await coach(
    "拆装纠错",
    "拆解时先移除固定螺钉，不能先抬夹板",
    /^拆解阶段，当前应拆下固定螺钉。螺钉仍固定着夹板/,
  );
  assert.equal(rows.at(-1).source, "在线 AI 选题");
  assert.equal(rows.at(-1).basis, "model");
  await click("acClose");
  mode = "command";
  await click("guide");
  await p.fill("#query", "拆到70%并高亮夹板，边演示边讲解");
  await probe(
    "腕表动作",
    "watch",
    "send",
    "实际到达 70% 并高亮夹板",
    async (r) => {
      if (!r.steps?.includes("seek:70") || !r.steps.includes("mark:bridges"))
        return false;
      await p.waitForSelector('#view[data-t="0.7"][data-highlight="bridges"]');
      return (await p.innerText("#directSource")).includes("在线 AI");
    },
  );
  assert.deepEqual(errors, []);
  assert.equal(rows.length, 7);
  assert.ok(
    rows.every(
      (r) =>
        r.pass &&
        (!live || (r.model && r.upstreamStatus === "200" && r.tokens > 0)),
    ),
  );
} finally {
  await browser?.close();
  if (child && child.exitCode === null) {
    const end = once(child, "exit");
    child.kill();
    await end;
  }
  fake?.closeAllConnections();
  fake?.close();
  await rm(data, { recursive: true, force: true, maxRetries: 3 });
  await writeFile(
    "dist/academy-" + (live ? "live" : "mock") + ".json",
    JSON.stringify({ live, sent, errors, rows }, null, 2) + "\n",
  );
  console.log({ live, sent, passed: rows.filter((r) => r.pass).length });
}
