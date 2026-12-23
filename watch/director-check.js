import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { validSteps, localSteps } from "./directives.js";
for (const bad of [
  ["seek:-1"],
  ["seek:101"],
  ["mark:constructor"],
  ["view:eval"],
  ["pause:1"],
  Array(7).fill("clear"),
])
  assert.ok(!validSteps(bad));
for (const q of ["不要高亮四轮", "如何拆开表带？", "拆到120%"])
  assert.deepEqual(localSteps(q), []);
const live = process.argv.includes("--live");
const b = await chromium.launch({ channel: "msedge" });
try {
  const p = await b.newPage({
    offline: !live,
    viewport: { width: 1280, height: 720 },
  });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on("response", async (r) => {
    if (r.url().endsWith("/api/watch")) console.log(r.status(), await r.text());
  });
  await p.goto(
    live
      ? "http://127.0.0.1:4173/watch"
      : pathToFileURL("dist/ATOM-M01.html").href,
  );
  await p.waitForSelector("#view[data-time]");
  async function cmd(text) {
    await p.click("#guide");
    await p.fill("#query", text);
    await p.click("#send");
    await p.waitForSelector("#guidePanel", { state: "hidden", timeout: 26000 });
    if (live) assert.match(await p.textContent("#directSource"), /在线 AI/);
  }
  p.setDefaultTimeout(65000);
  const shot = (label) =>
    p.screenshot({
      path: "dist/direct-" + (live ? "live-" : "") + label + ".png",
    });
  await cmd("拆到70%并高亮夹板，边演示边讲解");
  await p.waitForFunction(
    () => +document.querySelector("#view").dataset.t > 0.06,
  );
  const first = await p.textContent("#caption");
  await p.click("#nextAction");
  const t = await p.getAttribute("#view", "data-t");
  await p.waitForTimeout(350);
  assert.equal(await p.getAttribute("#view", "data-t"), t);
  await p.click("#nextAction");
  await p.waitForSelector('#view[data-t="0.7"][data-highlight="bridges"]');
  assert.notEqual(await p.textContent("#caption"), first);
  await shot("bridges");
  await cmd("装回整表，然后切到摆轮微距并高亮摆轮");
  await p.waitForSelector('#view[data-t="0"][data-highlight="bal"]');
  assert.equal(await p.inputValue("#camera"), "balance");
  await shot("balance");
  await cmd("完整拆解到100%，高亮四轮并讲解它的作用");
  await p.waitForSelector('#view[data-t="1"][data-highlight="fourth"]');
  await shot("fourth");
  await p.click("#unmark");
  await p.waitForSelector('#view[data-highlight=""]');
  await p.click("#stopGuide");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.setViewportSize({ width: 390, height: 844 });
  if (!live) {
    await cmd("切到表冠镜头，高亮表冠");
    await p.waitForSelector('#view[data-highlight="crown"]');
    await shot("phone");
    await p.locator("#progress").evaluate((e) => {
      e.value = 340;
      e.dispatchEvent(new Event("input"));
    });
    await p.waitForSelector('#view[data-t="0.34"][data-highlight=""]');
    assert.ok(!(await p.isVisible("#director")));
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
