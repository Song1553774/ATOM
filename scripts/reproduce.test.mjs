// Run against a temporary tracked checkout. The caller's files and dependencies stay intact.
import { strict as assert } from "node:assert";
import { execFileSync, spawnSync } from "node:child_process";
import {
  readFileSync,
  writeFileSync,
  mkdtempSync,
  existsSync,
  renameSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const tmp = mkdtempSync(join(tmpdir(), "atom-negative-"));
execFileSync(
  "git",
  ["clone", "--quiet", "--local", "--no-hardlinks", ".", tmp],
  { windowsHide: true },
);
const env = { ...process.env, ATOM_BROWSER: "missing-atom-browser" };
for (const key of Object.keys(env))
  if (/^(DEEPSEEK|OPENAI|NODE_OPTIONS|NODE_PATH)/i.test(key)) delete env[key];
function run(args = ["scripts/reproduce.mjs"], cwd = tmp) {
  const p = spawnSync(process.execPath, args, {
    env,
    cwd,
    encoding: "utf8",
    windowsHide: true,
    timeout: 250000,
  });
  assert.ok(!p.error, p.error?.message);
  return { code: p.status, out: p.stdout + p.stderr };
}
const index = join(tmp, "checks", "evolution.json"),
  content = readFileSync(index, "utf8");
renameSync(index, index + ".bak");
let p = run();
assert.equal(p.code, 1);
assert.match(p.out, /evolution.json/);
console.log("PASS missing index -> exit 1");
const bad = JSON.parse(content);
bad[0].commits[0] = "0000000000000000000000000000000000000000";
writeFileSync(index, JSON.stringify(bad));
p = run();
assert.equal(p.code, 1);
assert.match(p.out, /无法核对历史提交/);
console.log("PASS missing commit -> exit 1");
writeFileSync(index, content);
p = run();
assert.equal(p.code, 2, p.out.slice(-550));
assert.match(p.out, /部分完成/);
const work = p.out.match(/报告 ([^\r\n]+)reproduction.json/)[1];
assert.ok(existsSync(join(work, "dist", "ATOM.html")));
assert.ok(!existsSync(join(work, ".env")));
console.log("PASS missing browser -> exit 2 and manual entry available");
p = run(["scripts/evaluate-intent.mjs", "--live"], work);
assert.equal(p.code, 1);
assert.match(p.out, /未配置在线服务/);
console.log("PASS no key -> no live evaluation");
p = run(
  [
    "--input-type=module",
    "-e",
    'import {accept} from "./challenge/director.js";import {collect} from "./challenge/fixtures.js";accept(3,collect(8));',
  ],
  work,
);
assert.equal(p.code, 1);
assert.match(p.out, /对照条件/);
console.log("PASS wrong cylinder -> rejected");
