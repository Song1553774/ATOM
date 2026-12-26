import { chromium } from "playwright-core";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  await page.route("**/*", (r) =>
    r.request().url().endsWith("/atom")
      ? r.fulfill({
          path: resolve("dist/ATOM-online.html"),
          contentType: "text/html",
        })
      : r.fulfill({ status: 204 }),
  );
  await page.goto("http://127.0.0.1:4173/atom#home", { timeout: 60000 });
  await page.waitForSelector("#challengeStart");
  const issues = [];
  for (const lab of [false, true]) {
    if (lab) {
      await page.click("#enterLab");
      await page.waitForSelector("#caseV");
    }
    for (const [width, height] of [
      [1366, 768],
      [1024, 600],
      [810, 765],
      [390, 844],
      [375, 667],
      [844, 390],
      [1920, 1080],
      [1280, 720],
      [900, 720],
      [667, 375],
      [360, 640],
    ]) {
      await page.setViewportSize({ width, height });
      for (const practice of [false, true]) {
        await page.evaluate((visible) => {
          const el = (id) => document.getElementById(id);
          el("practiceCard").hidden = !visible;
          el("practiceTitle").textContent = "V12 观察单缸失火";
          el("practiceReason").textContent = "建议练习 · 回看上次的状态";
          el("practiceHint").textContent = "换个气缸再观察相邻做功事件的间隔。";
        }, practice);
        await page.waitForTimeout(200);
        const problem = await page.evaluate(() => {
          const ids = [
            "v12Link",
            "m01Link",
            "labV12Link",
            "labM01Link",
            "enterLab",
            "leaveLab",
            "reportCenter",
            "replay",
            "accountButton",
            "full",
            "gdTeacher",
            "gdRecords",
            "challengeStart",
            "practiceCard",
            "labStart",
          ];
          const boxes = ids.map((id) =>
            document.getElementById(id).getBoundingClientRect(),
          );
          const bad = [];
          boxes.forEach((r, i) => {
            if (!r.width) return;
            if (
              r.left < 0 ||
              r.right > innerWidth + 1 ||
              r.bottom > innerHeight + 1
            )
              bad.push([ids[i], "outside"]);
            for (let j = 0; j < i; j++) {
              const b = boxes[j];
              if (
                Math.min(r.right, b.right) > Math.max(r.left, b.left) + 1 &&
                Math.min(r.bottom, b.bottom) > Math.max(r.top, b.top) + 1
              )
                bad.push([ids[i], ids[j]]);
            }
          });
          return bad;
        });
        if (problem.length) {
          issues.push({ lab, width, height, practice, problem });
          await page.screenshot({
            path:
              "dist/p2-" +
              (lab ? "exp" : "home") +
              "-" +
              width +
              "-" +
              practice +
              ".jpg",
          });
        }
      }
    }
  }
  await page.click("#leaveLab");
  await page.waitForSelector("#v12Link");
  const start = page.locator("#challengeStart");
  assert.match(await start.innerText(), /活塞.*燃烧/);
  assert.equal(await start.getAttribute("href"), "#challenge");
  await start.click();
  await page.waitForSelector("#probeRoom[open]");
  assert.equal(new URL(page.url()).hash, "#challenge");
  console.log(JSON.stringify(issues));
  assert.deepEqual(issues, []);
} finally {
  await browser.close();
}
