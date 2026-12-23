// Browser-based functional probes. No external model unless --live is explicit.
import { chromium } from "playwright-core";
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
      for await (const _ of req) {
      }
      if (mode === "timeout") return;
      if (mode === "delay") await new Promise((r) => setTimeout(r, 1200));
      const reply =
        mode === "command"
          ? {
              answer: "拆开并高亮夹板",
              action: "none",
              steps: ["seek:70", "mark:bridges"],
            }
          : {
              answer:
                "连杆传递运动。失火后曲轴带动活塞，间隔 120°。发条储能，摆轮控制节奏，每秒五次释放。先松螺钉。",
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
      ++sent > (live ? 7 : 9)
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
    const response = await res.json().catch(() => null);
    const row = {
      label,
      expected,
      status: res.status(),
      upstreamStatus: res.headers()["x-atom-status"] ?? null,
      failure: res.headers()["x-atom-failure"] ?? null,
      ms: Date.now() - start,
      tokens: Number(res.headers()["x-atom-tokens"]) || null,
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
  await probe("V12 问答", "plan", "sendAI", "辨认连杆", async (r) =>
    /连杆/.test(r.answer),
  );
  await p.fill("#question", "开始诊断挑战");
  await click("sendAI");
  await click("acScan");
  const n = await p.getAttribute("#acPulse [data-missing]", "data-missing");
  await p.selectOption("#acN", n);
  await p.selectOption("#acGap", "120");
  await click("acGrade");
  assert.equal(sent, 1, "no requests before submission");
  await coach("诊断复盘", "解释缺口或间隔", /缺|间隔|120|失火/);
  await click("acVerify");
  await click("academyLab");
  await click("acSample");
  await p.selectOption("#acPin", "same");
  await p.selectOption("#acInterval", "120");
  await p.fill("#acReason", "我认为活塞还在动，所以不可能失火。");
  await click("acSubmit");
  await coach("答辩", "纠正运动等于燃烧的推断", /曲轴|燃烧|点火/);
  await click("acCompare");
  await coach("跨模型", "区分发条储能和气缸做功", /发条/);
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
  await coach("擒纵实验", "结合释放或步进解释小秒针", /释放|擒纵|300|小秒针/);
  await click("acTrain");
  await click("ac-plates");
  await coach("拆装纠错", "先移除固定螺钉", /螺钉|螺丝/);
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
  assert.ok(rows.every((r) => r.pass));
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
