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
    dir = await mkdtemp(join(tmpdir(), "atom-physics-"));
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
    p.on("pageerror", (e) => errors.push(e.stack ?? e.message));
    if (base)
      p.on("request", (q) => {
        if (q.url().endsWith("/api/academy")) requests.push(q.postDataJSON());
      });
    if (mock)
      await p.route("**/api/academy", async (route) => {
        const b = route.request().postDataJSON();
        if (b.text?.includes("稍后"))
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
            "dist/physics-" +
            (live ? "live" : mock ? "mock" : width) +
            "-" +
            id +
            ".jpg",
          quality: 90,
        });
    };
    try {
      p.setDefaultTimeout(20000);
      await p.goto(
        (base ? base + "/atom" : pathToFileURL("dist/ATOM.html").href) +
          "#inquiry",
      );
      assert.equal(await p.locator("#alPhysics").count(), 1);
      await c("alPhysics");
      const ready = async () => {
        await p.waitForSelector("#pxSync[data-ready=yes]", { timeout: 30000 });
        console.log("3D", await p.innerText("#pxSync"));
      };
      const out = () => p.innerText("#pxResult");
      if (!base) {
        await ready();
        await shot("gas");
        await p.selectOption("#pxMode", "miss");
        await p.selectOption("#pxGraph", "pv");
        await p.fill("#pxPhase", "-30");
        await p.locator("#pxPhase").press("Tab");
        await ready();
        assert.match(await out(), /失火/);
        await shot("pv");
        await p.selectOption("#pxMode", "normal");
        await c("pxOptimize");
        assert.match(await out(), /压缩比/);
      }
      const done = async () =>
        p.waitForFunction(() => !document.querySelector("#pxGo")?.disabled);
      if (base) {
        await p.fill(
          "#pxText",
          "V12 第7缸，压缩比11，失火，曲轴相位30度，计算缸压",
        );
        await c("pxGo");
        await done();
        assert.equal(await p.inputValue("#pxCylinder"), "7");
        assert.match(await p.innerText("#pxMsg"), live ? /在线 AI/ : /本机/);
      }
      for (const m of ["V", "M"]) {
        if (m === "M") {
          await c("pxM");
          await ready();
          await shot("time");
          await c("pxCalibrate");
          assert.match(await out(), /复测/);
          await shot("trim");
          if (!base) {
            await p.selectOption("#pxSupply", "600");
            await c("pxCalibrate");
            assert.match(await out(), /供能/);
            await p.selectOption("#pxSupply", "-1");
          }
        }
        await c("pxBlind");
        assert.equal(await p.locator("#pxHost iframe").count(), 0);
        await c("pxAuto");
        await p.waitForSelector("#pxSolved", { timeout: 35000 });
        console.log("DIAG", m, (await p.innerText("#pxSolved")).slice(0, 120));
        await shot("blind-" + m);
        await p.waitForSelector("#pxYes");
        await c("pxYes");
        assert.match(await p.innerText("#pxBridge"), /复算/);
        await shot("transfer-" + m);
        if (!base && m === "M") {
          const [fd] = await Promise.all([
            p.waitForEvent("download"),
            c("pxExport"),
          ]);
          const path = "dist/physics-" + width + ".atom.json";
          const data = await readFile(await fd.path(), "utf8");
          await writeFile(path, data);
          const cli = spawnSync(
            process.execPath,
            ["challenge/verify.js", path, path],
            { encoding: "utf8", windowsHide: true },
          );
          assert.equal(cli.status, 0);
          assert.match(cli.stdout, /同轮重复 2 轮/);
          await c("pxBack");
          await p.setInputFiles("#alImport", path);
          await p.waitForSelector("#pxTeach0");
          assert.match(await text(), /预测吻合/);
          await shot("teacher");
          await c("pxTeach0");
          await p.waitForSelector("#pxError");
          await p.fill("#pxError", "0.5");
          await p.locator("#pxError").press("Tab");
          assert.match(await p.innerText("#pxPrecision"), /2/);
          await c("pxAuto");
          await p.waitForSelector("#pxSolved");
          await shot("precision");
        }
        await c("pxExplore");
      }
      if (live) {
        for (const x of requests) {
          assert.equal(x.kind, "physics");
          assert.doesNotMatch(JSON.stringify(x), /hidden|secret/);
        }
        assert.ok(requests.filter((x) => x.phase === "next").length >= 2);
      }
      if (mock) {
        await p.fill("#pxText", "稍后 V12 压缩比11，计算缸压");
        await c("pxGo");
        await p.waitForTimeout(30);
        await c("pxM");
        await p.waitForTimeout(650);
        assert.equal(await p.getAttribute("#pxM", "aria-pressed"), "true");
      }
      await c("alExit");
      await p.waitForSelector("#aiLab", { state: "hidden" });
      assert.deepEqual(errors, []);
      console.log("PASS physics", width, requests.length);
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
