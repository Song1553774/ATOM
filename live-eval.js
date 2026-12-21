import "./env.js";
// TASK-004 real-device evaluation. Runs only when the key and the lesson flag
// are present; otherwise it prints local configuration steps and exits 0.
// The API key is read from the environment and is never written to any file,
// log or commit. Budget guard: it aborts if more than 20 real calls happen.
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { writeFile, mkdir } from "node:fs/promises";
import { recordLine } from "./ai-eval.js";

const key = process.env.DEEPSEEK_API_KEY;
const online = process.env.ATOM_LESSON_ONLINE === "1";
const CALL_BUDGET = 20;

if (!key || !online) {
  console.log("[live-eval] 未满足真实联调条件，跳过（不会产生任何费用）。");
  console.log("[live-eval] 在本机 PowerShell（之后要跑本脚本的同一窗口）执行：");
  console.log('  $env:DEEPSEEK_API_KEY = "sk-你的密钥"');
  console.log('  $env:ATOM_LESSON_ONLINE = "1"');
  console.log("  然后重新运行：node live-eval.js");
  console.log("[live-eval] 或把密钥填进项目目录下的 .env（DEEPSEEK_API_KEY=...，该文件已被 Git 忽略）。");
  console.log("[live-eval] 密钥只存在于该终端窗口，不会写入文件、日志或 Git。");
  process.exit(0);
}

const root = process.cwd();
console.log("[live-eval] 构建 dist/ATOM-V12.html …");
const built = await new Promise((resolve, reject) => {
  const child = spawn(process.execPath, ["build.js"], {
    cwd: root,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let out = "";
  child.stdout.on("data", (d) => (out += d));
  child.stderr.on("data", (d) => process.stderr.write(d));
  child.on("exit", (code) =>
    code === 0 ? resolve() : reject(Error("build failed: " + code)),
  );
  setTimeout(() => reject(Error("build timeout")), 60000);
});

function startServer() {
  const child = spawn(process.execPath, ["assistant-server.js"], {
    cwd: root,
    env: {
      ...process.env,
      DEEPSEEK_API_KEY: key,
      ATOM_LESSON_ONLINE: "1",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  return new Promise((resolve, reject) => {
    let out = "";
    child.stdout.on("data", (d) => {
      out += d;
      if (out.includes("127.0.0.1:4173")) setTimeout(() => resolve(child), 150);
    });
    child.stderr.on("data", (d) => process.stderr.write(d));
    child.on("exit", (code) => reject(Error("server exited " + code)));
    setTimeout(() => reject(Error("server start timeout")), 10000);
  });
}
const stop = (child) =>
  new Promise((resolve) => {
    child.once("exit", resolve);
    child.kill();
  });

const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
let server;
const rows = [];
let apiCalls = 0;
const external = [];
try {
  server = await startServer();
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  await p.emulateMedia({ reducedMotion: "reduce" });
  p.on("request", (r) => {
    const u = r.url();
    if (u.includes("/api/lesson") || u.includes("/api/plan")) apiCalls++;
    if (!u.startsWith("http://127.0.0.1:4173")) external.push(u);
  });
  await p.goto("http://127.0.0.1:4173/");
  const flags = await p.evaluate(
    () =>
      document.documentElement.hasAttribute("data-deepseek") &&
      document.documentElement.hasAttribute("data-lesson"),
  );
  if (!flags) throw Error("服务端未启用在线标志");

  await p.click("#lab");
  await p.click("#startLesson");
  const snap = () => p.evaluate(() => window.ATOMTeaching.snapshot());
  const labRead = () => p.evaluate(() => window.ATOMLab.read());
  const ui = () =>
    p.evaluate(() => ({
      source: document.getElementById("lessonSource")?.textContent ?? "",
      phase: document.getElementById("lessonPhase")?.textContent ?? "",
      text: (document.getElementById("lessonText")?.textContent ?? "").slice(
        0,
        160,
      ),
    }));

  const shoot = async (name) => {
    await p.screenshot({ path: "dist/" + name });
    console.log("[live-eval] screen -> dist/" + name);
  };

    const scenarios = [
    ["A", "我猜只要一不点火，活塞肯定就停下来了"],
    ["B", "活塞明明还在动，哪来的失火？"],
    ["C", "既然曲轴带着活塞转，那就直接看看节奏吧"],
    ["D1", "有点绕，我没太明白"],
    ["D2", "还是不太懂，能换种说法再讲一遍吗"],
    ["E", "那要是换成 1 缸，结果也会一样吗"],
    ["F", "那岂不是功率少了十二分之一？"],
  ];

  for (const [tag, text] of scenarios) {
    await p.fill("#student", text);
    await p.press("#student", "Enter");
    await p.waitForFunction(
      (t) => {
        const s = window.ATOMTeaching.snapshot();
        const ph = document.getElementById("lessonPhase")?.textContent ?? "";
        const has = (s.history ?? []).some(
          (h) => h.kind === "你" && h.text === t,
        );
        return has && (ph === "准备开始验证" || ph === "" || ph.includes("回退"));
      },
      text,
      { timeout: 60000 },
    );
    const s = await snap();
    const lab = await labRead();
    const el = await ui();
    const d = s.design ?? {};
    rows.push({
      scenario: tag,
      input: text,
      phase: el.phase,
      source: el.source,
      chainSource: s.source,
      rejected: s.rejected ?? "",
      stage: s.stage,
      goal: s.goal,
      hypothesis: s.hypothesis,
      move: d.move ?? "",
      observations: d.observations ?? [],
      n: d.n ?? lab.target,
      meta: s.meta ?? null,
      text: el.text,
    });
    console.log(
      "[live-eval] " +
        tag +
        " " +
        text +
        " -> phase=" +
        el.phase +
        " source=" +
        el.source +
        " stage=" +
        s.stage +
        " move=" +
        (d.move ?? "-"),
    );
    if (tag === "C") {
      for (const [w, hgt, name] of [
        [1600, 900, "live-c-1600.png"],
        [1366, 768, "live-c-1366.png"],
        [390, 844, "live-c-390.png"],
      ]) {
        await p.setViewportSize({ width: w, height: hgt });
        await p.waitForTimeout(300);
        await shoot(name);
      }
      await p.setViewportSize({ width: 1366, height: 768 });
    }
    if (apiCalls > CALL_BUDGET) throw Error("超过真实调用预算 " + CALL_BUDGET);
  }

  // 普通助手链路：关闭实验面板，打开助手，问一个非失火问题。
  await p.click("#leaveLesson");
  // 关闭实验面板：否则 #ask 会被实验模式劫持（切实验而非开助手）
  await p.click("#lab");
  await p.click("#ask");
  const q = "曲轴转一圈，活塞会上下几次？";
  await p.fill("#question", q);
  await p.press("#question", "Enter");
  await p.waitForFunction(
    () => ["DeepSeek", "本地回退", "本地课程"].includes(
      document.getElementById("source")?.textContent ?? "",
    ),
    { timeout: 45000 },
  );
  const chainA = await p.evaluate(() => ({
    source: document.getElementById("source")?.textContent ?? "",
    meta: document.getElementById("sourceMeta")?.textContent ?? "",
    answer: (document.getElementById("answer")?.textContent ?? "").slice(0, 240),
  }));
  rows.push({
    scenario: "A2",
    input: q,
    source: chainA.source,
    meta: chainA.meta,
    phase: "",
    chainSource: chainA.source,
    text: chainA.answer,
  });
  console.log(
    "[live-eval] A2 " +
      q +
      " -> source=" +
      chainA.source +
      " meta=" +
      chainA.meta,
  );

  await mkdir("dist", { recursive: true }).catch(() => {});
  const log =
    rows.map((r) => recordLine({ task: "TASK-004", ...r })).join("\n") + "\n";
  await writeFile("dist/live-eval-host.txt", log, "utf8");
  console.log("[live-eval] records -> dist/live-eval-host.txt");
  console.log("[live-eval] real apiCalls=" + apiCalls + " external=" + external.length);
  if (external.length)
    console.warn("[live-eval] unexpected external requests: " + external.join(" "));
  if (apiCalls > CALL_BUDGET)
    console.warn("[live-eval] 超出真实调用预算 " + CALL_BUDGET);
} finally {
  await browser.close();
  if (server) await stop(server);
}