import { inspectBatch } from "./evidence-batch.js";
import { describeDesign } from "./practice-design.js";
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdtemp, rm, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const browser = await chromium.launch({
  channel: process.env.ATOM_BROWSER || "msedge",
});
const live = process.argv.includes("--live"),
  mock = process.argv.includes("--mock"),
  quick = process.argv.includes("--quick");
let base = "",
  child,
  dir;
try {
  if (live || mock) {
    dir = await mkdtemp(join(tmpdir(), "atom-design-"));
    const s = createServer().listen(0, "127.0.0.1");
    await once(s, "listening");
    const port = s.address().port;
    await new Promise((r) => s.close(r));
    base = "http://127.0.0.1:" + port;
    child = spawn(process.execPath, ["assistant-server.js"], {
      windowsHide: true,
      env: { ...process.env, ATOM_PORT: String(port), ATOM_DATA_DIR: dir },
      stdio: ["ignore", "pipe", "inherit"],
    });
    await Promise.race([
      once(child.stdout, "data"),
      once(child, "exit").then(() => {
        throw Error("server failed");
      }),
    ]);
  }
  for (const [width, height] of base || quick
    ? [[1366, 768]]
    : [
        [1366, 768],
        [1920, 1080],
        [390, 844],
      ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      offline: !base,
      reducedMotion: "reduce",
    });
    const errors = [],
      requests = [];
    p.setDefaultTimeout(14000);
    p.on("pageerror", (e) => errors.push(e.message));
    if (base)
      p.on("request", (q) => {
        if (q.url().endsWith("/api/academy")) requests.push(q.postDataJSON());
      });
    if (mock)
      await p.route("**/api/academy", async (route) => {
        const b = route.request().postDataJSON();
        if (b.reason.includes("稍后"))
          await new Promise((r) => setTimeout(r, 500));
        await route
          .fulfill({
            json: {
              relation: "speed",
              affirm: true,
              cue: "伪造证据",
              evidenceIds: ["answer"],
              answer: 1,
            },
          })
          .catch(() => {});
      });
    if (!base)
      p.on("request", (r) => {
        if (r.url().startsWith("http")) errors.push("network");
      });
    const c = (id) => p.click("#" + id),
      text = () => p.innerText("#aiLab");
    const shot = async (id) => {
      assert.ok(
        await p
          .locator(".alMain")
          .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
        id,
      );
      if (!quick)
        await p.screenshot({
          path:
            "dist/design-" +
            (live ? "live" : mock ? "mock" : width) +
            "-" +
            id +
            ".jpg",
          quality: 90,
        });
    };
    try {
      await p.goto(
        (base ? base + "/atom" : pathToFileURL("dist/ATOM.html").href) +
          "#inquiry",
      );
      await p.waitForSelector("#alDesignV");
      await shot("start");
      async function attempt(key, point, x, y, answers, hint = false) {
        const v = key === "V";
        await c("alLockPoint");
        assert.equal(await p.locator("#mdReading").count(), 0);
        if (v || key === "option") await c("mdPoint" + point);
        else await p.fill("#mdTime", String(point));
        await c("mdP0" + x);
        await c("mdP1" + y);
        if (hint) await c("alMethod");
        await shot(key + "-choose");
        await c("alLockPoint");
        const val = await p.innerText("#mdReading");
        assert.doesNotMatch(
          await text(),
          /种子|实际工况|候选还剩|余量为|正确答案/,
        );
        assert.equal(
          await p.locator("#alLockPoint, #mdTime, iframe").count(),
          0,
        );
        await shot(key + "-read");
        const n = typeof answers === "number" ? answers : answers(val);
        await c("mdAnswer" + n);
        await c("alSubmitDesign");
        await p.waitForSelector("#alNextDesign");
        await shot(key + "-result");
      }
      for (const k of ["V", "M"]) {
        await c("alDesign" + k);
        if (k === "V")
          await attempt(k, 240, 0, 1, (val) => (val === "缺失" ? 0 : 1));
        else await attempt(k, 90, 0, 1, (val) => (val === "已耗尽" ? 0 : 1));
        assert.match(await text(), /独立设计成功/);
        console.log(width, k, "independent");
        const v = k === "V";
        assert.match(
          await p.innerText("#mdFinding"),
          v ? /最大间隔/ : /秒耗尽/,
        );
        await p.click("#mdArchive summary");
        const paired = await p.innerText("#mdArchive");
        assert.match(paired, /当前读数仍不能区分/);
        assert.match(paired, /模型支持/);
        assert.match(paired, /观测冲突/);
        await p.locator("#mdArchive").scrollIntoViewIfNeeded();
        await shot(k + "-paired");
        await p.click("#mdArchive summary");
        await p.fill(
          "#mdReason",
          v ? "我不觉得活塞会动就能证明点火" : "小秒针转速相同就能保证相同续航",
        );
        await c("mdCheck");
        await p.waitForSelector("#mdFlip");
        const answer = await p.innerText("#mdFinding");
        console.log(k, answer.slice(0, 45));
        assert.match(
          answer,
          live ? /在线 AI 解析/ : mock ? /本机回退/ : /本机规则/,
        );
        assert.match(answer, v ? /模型支持/ : /观测冲突/);
        await shot(k + "-claim");
        await c("mdFlip");
        assert.match(
          await p.innerText("#mdFinding"),
          v ? /观测冲突/ : /模型支持/,
        );
        if (mock && !v) {
          await p.fill("#mdReason", "稍后，小秒针转速相同就能说明续航");
          await c("mdCheck");
          await p.waitForTimeout(70);
        }
        await c("alNew");
      }
      if (!quick && !base) {
        await c("alDesignV");
        await attempt("V", 60, 1, 1, 2);
        assert.match(await text(), /正确保留判断/);
        await c("alNew");
        await c("alDesignM");
        await attempt("M", 60, 0, 1, (val) => (val === "已耗尽" ? 0 : 1), true);
        assert.match(await text(), /提示后完成/);
        await c("alNextDesign");
        await attempt("M", 125, 0, 1, (val) => (val === "已耗尽" ? 0 : 1));
        await c("alNextDesign");
        await attempt("M", 150, 0, 1, 2);
        for (const k of ["V", "M"]) {
          await c("alNew");
          await c("alDesign" + k);
          await p.click(".mdWhy summary");
          await c("mdBasis1");
          if (k === "V") await attempt(k, 60, 1, 1, 0);
          else await attempt(k, 30, 1, 1, 0);
          assert.match(
            await p.innerText("#alNextDesign"),
            k === "V" ? /活塞/ : /表冠/,
          );
          await c("alNextDesign");
          if (k === "V")
            await attempt(
              "option",
              1,
              1,
              0,
              (val) => (val === "是" ? 0 : 1),
              true,
            );
          else
            await attempt("option", 1, 0, 1, (val) => (val === "否" ? 0 : 1));
        }
        const [d] = await Promise.all([
          p.waitForEvent("download"),
          c("alData"),
        ]);
        const data = await readFile(await d.path(), "utf8");
        assert.doesNotMatch(data, /我不觉得|小秒针转速/);
        const path = "dist/design-" + width + ".atom.json";
        await writeFile(path, data);
        const b = inspectBatch([data, data]);
        assert.equal(b.duplicates, 10);
        assert.equal(b.bad.length, 0);
        const cli = spawnSync(
          process.execPath,
          ["challenge/verify.js", path, path],
          { encoding: "utf8", windowsHide: true },
        );
        assert.equal(cli.status, 0);
        await c("alNew");
        await p.locator("#aiLab details summary").last().click();
        await p.setInputFiles(
          "#alImport",
          [0, 1].map((i) => ({
            name: i + ".json",
            mimeType: "application/json",
            buffer: Buffer.from(data),
          })),
        );
        await p.waitForSelector("#alStats");
        assert.equal(await p.innerText("#alStats"), b.stats);
        for (const [i, g] of b.designs.entries()) {
          const line = describeDesign(g);
          assert.equal(await p.textContent("#mdSummary" + i), line);
          assert.ok(cli.stdout.includes(line));
        }
        assert.match(await text(), /换题独立通过 1/);
        assert.match(await text(), /后续另计 1/);
        assert.match(await text(), /提示后完成 1/);
        await shot("teacher");
        await c("alPractice0");
        assert.equal(await p.locator("#alLockPoint").count(), 1);
        await c("alNew");
        await p.locator("#aiLab details summary").first().click();
        await p.fill("#alCode", "test.setting");
        await c("alOpen");
        assert.match(await text(), /转动表冠/);
        console.log("PASS paired, hint, later, two-file CLI", b.stats);
        await c("alNew");
        await c("alDesignM");
        await p.evaluate(() => {
          Object.defineProperty(document, "hidden", {
            value: true,
            configurable: true,
          });
          document.dispatchEvent(new Event("visibilitychange"));
          delete document.hidden;
        });
        assert.match(await text(), /本轮已中断/);
      }
      if (base) {
        if (mock) await p.waitForTimeout(600);
        assert.equal(requests.length, mock ? 3 : 2);
        assert.equal(await p.locator("#mdFinding").count(), 0);
        for (const q of requests) {
          assert.equal(q.kind, "claim");
          assert.deepEqual(Object.keys(q.evidence).sort(), [
            "mode",
            "pair",
            "point",
            "reading",
          ]);
        }
      }
      await c("alExit");
      await p.waitForSelector("#aiLab", { state: "hidden" });
      assert.deepEqual(errors, []);
      console.log("PASS", width, requests.length);
    } catch (e) {
      console.log(errors, (await text()).slice(-380));
      await shot("failure");
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
  if (child && child.exitCode === null) {
    const done = once(child, "exit");
    child.kill();
    await done;
  }
  if (dir) await rm(dir, { recursive: true, force: true, maxRetries: 3 });
}
