import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { validGuide } from "./guide.js";
const online = process.argv.includes("--live");
const base = "http://127.0.0.1:4173";
for (const action of ["constructor", "__proto__", "eval", [], null])
  assert.equal(validGuide({ action, answer: "invalid" }), null);
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({
    offline: !online,
    reducedMotion: "reduce",
    viewport: { width: 1280, height: 800 },
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (!online && /^https?:/.test(r.url())) errors.push(r.url());
  });
  await p.goto(
    online ? base + "/watch" : pathToFileURL("dist/ATOM-M01.html").href,
  );
  await p.waitForSelector("#view[data-time]");
  async function ask(text, expected, source) {
    if (!(await p.isVisible("#guidePanel"))) await p.click("#guide");
    await p.fill("#query", text);
    const start = Date.now();
    await p.click("#send");
    await p.waitForFunction(
      () => document.querySelector("#answer").textContent.length > 0,
    );
    const label = await p.textContent("#source"),
      button = await p.textContent("#observe");
    console.log(text, label, button, Date.now() - start);
    assert.ok(label.includes(source));
    assert.ok(button.includes(expected));
    assert.ok(await p.isVisible("#observe"));
  }
  await ask(
    "摆轮和游丝如何调节节奏？",
    "摆轮",
    online ? "在线 AI" : "离线讲解",
  );
  assert.equal(await p.inputValue("#camera"), "auto");
  await p.screenshot({
    path: "dist/guide-" + (online ? "live" : "offline") + ".png",
  });
  await p.click("#observe");
  await p.waitForFunction(
    () => document.querySelector("#camera").value === "balance",
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await ask(
    "请介绍从发条盒到擒纵轮的动力路径",
    "动力路径",
    online ? "在线 AI" : "离线讲解",
  );
  await p.screenshot({ path: "dist/guide-phone.png" });
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth === 390),
  );
  await p.click("#observe");
  await p.waitForFunction(
    () => document.querySelector("#camera").value === "power",
  );
  if (online) {
    await p.route("**/api/watch", (r) => r.fulfill({ status: 502 }));
    await ask("小秒针在哪里", "正面", "离线讲解");
    for (const [origin, text, status] of [
      ["https://example.org", "表冠", 404],
      [base, "a".repeat(181), 400],
    ]) {
      const r = await fetch(base + "/api/watch", {
        method: "POST",
        headers: { origin, "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      assert.equal(r.status, status);
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
