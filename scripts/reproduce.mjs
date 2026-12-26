// Bootstrap without importing the application, a development dependency or the API loader.
import {
  existsSync,
  copyFileSync,
  mkdirSync,
  readdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  realpathSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir, platform, release, arch } from "node:os";
import { createHash } from "node:crypto";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));
const git = (...args) =>
  spawnSync("git", args, { cwd: root, encoding: "utf8", windowsHide: true });
const tree = git("rev-parse", "--show-toplevel");
const repo =
  tree.status === 0 && realpathSync(tree.stdout.trim()) === realpathSync(root);
const work = mkdtempSync(join(tmpdir(), "atom-rebuild-")),
  start = Date.now();
const env = { ...process.env };
for (const k of Object.keys(env))
  if (/^(DEEPSEEK|ATOM_|OPENAI|NODE_OPTIONS|NODE_PATH)/i.test(k)) delete env[k];
const report = {
  version: read("package.json").version,
  node: process.version,
  system: [platform(), release(), arch()],
  commit: repo ? git("rev-parse", "HEAD").stdout.trim() : null,
  history: repo ? "待检查" : "无仓库，未核对历史",
  work,
  steps: [],
  notTested: ["真实 API", "真人试用", "外部下载权限"],
};
const node = process.execPath;
function step(name, exe, args, optional = false) {
  const t = Date.now(),
    r = spawnSync(exe, args, {
      cwd: work,
      env,
      encoding: "utf8",
      timeout: 240000,
      windowsHide: true,
      maxBuffer: 12e6,
    });
  const record = {
    name,
    ms: Date.now() - t,
    status: r.status === 0 ? "通过" : optional ? "未测" : "失败",
    exit: r.status,
  };
  report.steps.push(record);
  console.log(name, record.status, record.ms + " ms");
  if (r.status !== 0 && !optional) {
    console.error((r.stdout || "").slice(-850), (r.stderr || "").slice(-650));
    throw Error(name + " 失败");
  }
  if (exe === node && args[0] !== "--input-type=module") {
    const lines = r.stdout.trim().split(/\r?\n/);
    record.result = lines.filter((x) =>
      /PASS|dark:|pass \d+|fail \d+|tests \d+/.test(x),
    );
    console.log(record.result.join("\n"));
  }
  return r.status === 0;
}
function copySource(dir = root) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name),
      rel = relative(root, p);
    if (
      e.isDirectory() &&
      dir === root &&
      ["watch", "challenge", "assets", "checks", "scripts", "ui"].includes(
        e.name,
      )
    )
      copySource(p);
    if (
      !e.isFile() ||
      e.name.startsWith(".") ||
      !/\.(?:js|mjs|html|css|json|hdr|webp|mp4|png)$/.test(e.name)
    )
      continue;
    if (
      dir === root &&
      e.name.endsWith(".json") &&
      !["package.json", "package-lock.json"].includes(e.name)
    )
      continue;
    if (repo && !tracked.has(rel.replaceAll("\\", "/"))) continue;
    mkdirSync(dirname(join(work, rel)), { recursive: true });
    copyFileSync(p, join(work, rel));
  }
}
const tracked = repo ? new Set(git("ls-files", "-z").stdout.split("\0")) : null;
const checks = {
  conditions46: "challenge/design-first.test.js",
  contrast46: "challenge/follow-experiment.test.js",
  transport46: "challenge/transport-boundary.test.js",
  fidelity: "challenge/intent-fidelity.test.js",
  dispatch: "challenge/lab-dispatch.test.js",
  physicsModel: "challenge/physics-model.test.js",
  physicsPolicy: "challenge/physics-policy.test.js",
  physicsAgent: "challenge/physics-agent.test.js",
  precision: "challenge/physics-precision.test.js",
  controls: "controls.check.js",
  guided: "challenge/guided-case.test.js",
  guideReview: "challenge/guided-review.test.js",
  caseSearch: "challenge/case-search.test.js",
  observation: "challenge/observation-input.test.js",
  physicsReview: "challenge/physics-review.test.js",
  researchModel: "challenge/inquiry-model.test.js",
  search: "challenge/inquiry-search.test.js",
  policy: "challenge/inquiry-policy.test.js",
  researchAI: "challenge/inquiry-agent.test.js",
  researchReview: "challenge/inquiry-review.test.js",
  transfer: "challenge/inquiry-transfer.test.js",
  v12: "challenge/v12.test.js",
  material: "challenge/material.check.js",
  context: "challenge/planner.test.js",
  intent: "challenge/director.test.js",
  coach: "challenge/diagnosis.test.js",
  boundary: "challenge/boundary.test.js",
  measurement: "challenge/measurement.test.js",
  claim: "challenge/claim.test.js",
  practice: "challenge/practice-design.test.js",
};
function verifyIndex() {
  const index = read("checks/evolution.json");
  if (
    !Array.isArray(index) ||
    index.length !== Object.keys(checks).length ||
    new Set(index.map((i) => i.check)).size !== index.length
  )
    throw Error("演进索引缺项");
  for (const item of index) {
    if (
      !Object.hasOwn(checks, item.check) ||
      !existsSync(join(root, checks[item.check])) ||
      !["id", "source", "before", "change", "expect", "actual"].every(
        (k) => typeof item[k] === "string" && item[k].trim(),
      ) ||
      !Array.isArray(item.commits) ||
      !item.commits.length
    )
      throw Error("演进索引无效");
    for (const hash of item.commits) {
      if (
        !/^[a-f0-9]{7,40}$/.test(hash) ||
        (repo && git("merge-base", "--is-ancestor", hash, "HEAD").status !== 0)
      )
        throw Error("无法核对历史提交 " + hash);
    }
    console.log(item.id, item.commits.join(" → "), checks[item.check]);
  }
  report.index = index.map((i) => ({
    id: i.id,
    check: checks[i.check],
    commits: i.commits,
  }));
  if (repo) report.history = "索引提交全部可从 HEAD 到达";
}
try {
  console.log("工作目录", work, report.node, report.commit || report.history);
  verifyIndex();
  copySource();
  report.lock = createHash("sha256")
    .update(readFileSync(join(work, "package-lock.json")))
    .digest("hex");
  const windows = process.platform === "win32";
  step(
    "安装锁定依赖",
    windows ? "cmd.exe" : "npm",
    windows
      ? ["/d", "/c", "npm.cmd ci --prefer-offline --no-audit --no-fund"]
      : ["ci", "--prefer-offline", "--no-audit", "--no-fund"],
  );
  step("重建入口", node, ["build.js"]);
  step("整合版双分支特性", node, ["scripts/verify-integrated.mjs"]);
  report.entry = join(work, "dist", "ATOM.html");
  report.hash = createHash("sha256")
    .update(readFileSync(report.entry))
    .digest("hex");
  console.log("离线入口", report.entry);
  step("两模型与教师复核", node, [
    "--test",
    ...Object.values(checks).filter((x) => x.endsWith(".test.js")),
    "challenge/teaching.test.js",
    "challenge/audit.test.js",
    "challenge/inquiry-explain.test.js",
    "scripts/evaluate-inquiry.test.mjs",
    "scripts/inquiry-gate.test.mjs",
    "scripts/coach-language.test.mjs",
    "scripts/evaluate-physics.test.mjs",
    "challenge/m01.test.js",
    "ai-stream.test.js",
    "stroke.test.js",
    "demo.test.js",
  ]);
  step("配对任务的本机对照和独立核算", node, [
    "scripts/paired-experiments.mjs",
  ]);
  step("三轮首案复算与候选策略逐支核对", node, ["scripts/verify-paired.mjs"]);
  step("冻结题集本地评估", node, ["scripts/evaluate-intent.mjs"]);
  step("请求、语义与换读数评估", node, ["scripts/evaluate-claims.mjs"]);
  step("60 题本机对照及独立公式核验", node, [
    "scripts/evaluate-inquiry.mjs",
    "--holdout",
    "--seed=223333661",
  ]);
  step("80 题物理与主动测量对照", node, [
    "scripts/evaluate-physics.mjs",
    "--seed=408525",
  ]);
  step("48 项引导教学与课堂观测", node, ["scripts/evaluate-guide.mjs"]);
  const channel = process.env.ATOM_BROWSER || "msedge";
  env.ATOM_BROWSER = channel;
  const browser = step(
    "检查浏览器 " + channel,
    node,
    [
      "--input-type=module",
      "-e",
      'import {chromium} from "playwright-core";const b=await chromium.launch({channel:process.env.ATOM_BROWSER});await b.close()',
    ],
    true,
  );
  if (browser) {
    step("双机题意、预算和可执行轨迹 17+48", node, [
      "challenge/fidelity.check.js",
    ]);
    step("双机真实首案、自动对照与重新核算", node, [
      "challenge/follow.check.js",
    ]);
    step("两类复练、模拟隔离与再导入", node, ["challenge/teaching.check.js"]);
    step("机械拨杆、键盘与两机仪表", node, [checks.controls]);
    step("双机首访与课堂数据", node, [
      "challenge/entry-guide.check.js",
      "--quick",
    ]);
    step("双模型无网盲测", node, ["challenge/diagnosis.check.js", "--quick"]);
    step("双模型锁定观测与反例", node, [
      "challenge/design.check.js",
      "--quick",
    ]);
    step("自主研究与跨机迁移", node, ["challenge/inquiry.check.js", "--quick"]);
    step("双机物理诊断", node, ["challenge/physics.check.js", "--quick"]);
    step("实际三维采样与复验", node, ["challenge/lab.check.js"]);
    step("M01 六张截图", node, ["challenge/material.check.js"]);
    report.result = repo
      ? "本地复现通过"
      : "源码重建与本机检查通过，未核对 Git 历史";
  } else {
    report.notTested.push("浏览器路径和 M01 像素");
    report.result =
      "部分完成，浏览器不可用。请在支持 WebGL 2 的浏览器中打开离线入口，进入反证实验室。";
    process.exitCode = 2;
  }
} catch (e) {
  report.result = "复现失败";
  report.error = e.message;
  console.error(e.message);
  process.exitCode = 1;
} finally {
  report.ms = Date.now() - start;
  writeFileSync(
    join(work, "reproduction.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(
    report.history,
    report.result,
    report.ms + " ms",
    "未测",
    report.notTested.join("、"),
  );
  console.log("报告", join(work, "reproduction.json"));
}
