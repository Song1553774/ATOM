import { inspectBatch } from "./evidence-batch.js";
import { describeResearch } from "./inquiry-review.js";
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
    dir = await mkdtemp(join(tmpdir(), "atom-inquiry-"));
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
            "dist/inquiry-" +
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
      await c("alResearch");
      await shot("entry");
      const result = () => p.innerText("#irOut");
      const run = async () => {
        await c("irRun");
        await p.waitForSelector("#irPractice");
      };
      if (base) {
        for (const key of ["phase", "sequence"]) {
          await c("irPreset" + key);
          await c("irDraft");
          await p.waitForFunction(
            () => !document.querySelector("#irDraft").disabled,
          );
          console.log(key, (await p.innerText("#irForm")).slice(0, 86));
          assert.match(await p.innerText("#irForm"), mock ? /回退/ : /在线 AI/);
          await run();
          assert.match(await result(), /找到反例/);
          if (key === "sequence" && live) {
            await c("irRestrict");
            await p.waitForFunction(() =>
              document
                .querySelector("#irRevision")
                ?.innerText.includes("重新计算"),
            );
            console.log("interval", await p.innerText("#irRevision"));
            assert.match(await result(), /重新计算 511.*29 是反例.*541 是反例/);
          }
          await shot("api-" + key);
        }
        if (mock) {
          await p.fill(
            "#irText",
            "稍后，比较一号缸销高和运动方向是否对应同一冲程",
          );
          await c("irDraft");
          await p.waitForTimeout(60);
          await c("irPresetclock");
          await p.waitForTimeout(680);
          assert.match(await p.innerText("#irForm"), /上链的候选/);
        }
      } else {
        await p.selectOption("#irGuess", "counterexample");
        await run();
        assert.match(await result(), /预测吻合/);
        await shot("V");
        await p.locator("#irCursor").evaluate((e) => {
          e.value = "30";
          e.dispatchEvent(new Event("input", { bubbles: true }));
        });
        assert.match(await result(), /做功/);
        assert.match(await result(), /进气/);
        const checkScene = async (key) => {
          if (width !== 1366 || quick) return;
          await c("irScene");
          await p.waitForFunction(
            () =>
              /已核对|未能核对|不一致/.test(
                document.querySelector("#irProgress")?.textContent,
              ),
            null,
            { timeout: 48000 },
          );
          const msg = await p.innerText("#irProgress");
          console.log(key, msg);
          assert.match(msg, /已核对/);
          await p.locator("#irFrame").scrollIntoViewIfNeeded();
          await shot("scene-" + key);
        };
        await checkScene("V");
        await c("irPresetslots");
        await run();
        assert.match(await result(), /预算不足/);
        assert.match(await result(), /11/);
        await c("irRelax");
        await p.waitForSelector("#irPractice");
        assert.match(await result(), /预算内可定位/);
        await shot("windows");
        await c("irPresetsequence");
        await run();
        assert.match(await result(), /511/);
        assert.match(await result(), /90/);
        await c("irRestrict");
        await p.waitForFunction(() =>
          document.querySelector("#irRevision")?.innerText.includes("重新计算"),
        );
        assert.match(await result(), /重新计算 511/);
        await shot("M");
        await checkScene("M");
        await p.selectOption("#irReplay", "2");
        await run();
        assert.match(await result(), /570/);
        assert.match(await result(), /600/);
        await c("irPractice");
        await p.waitForSelector("#irGuess");
      }
      await c("irPresetclock");
      await run();
      assert.match(await result(), /120 秒/);
      await c("irStep");
      await p.waitForFunction(
        () => !document.querySelector("#irStep").disabled,
      );
      await c("irStep");
      assert.match(await result(), /本条路径定位完成/);
      if (live) assert.match(await result(), /在线 AI 提议/);
      await shot("adaptive");
      await c("irRelax");
      await p.waitForSelector("#irPractice");
      assert.match(await result(), /预算不足/);
      if (base) {
        if (mock) assert.equal(requests.length, 4);
        else {
          assert.deepEqual(
            requests.filter((x) => x.phase !== "repair").map((x) => x.phase),
            ["draft", "draft", "narrow", "revise"],
          );
          assert.ok(requests.filter((x) => x.phase === "repair").length <= 2);
        }
        for (const q of requests) {
          assert.equal(q.kind, "inquiry");
          assert.doesNotMatch(JSON.stringify(q), /hidden|secret/);
        }
      }
      if (!base) {
        for (const [source, target] of [
          ["phase", "M01"],
          ["sequence", "V12"],
        ]) {
          await c("irPreset" + source);
          await run();
          await c("irTransfer");
          assert.match(await result(), /跨机迁移/);
          assert.ok((await p.innerText("#irForm")).includes(target));
          await shot("transfer-" + target);
          await p.selectOption("#irGuess", "counterexample");
          await run();
          assert.match(await result(), /预测吻合/);
        }
      }
      const [d] = await Promise.all([p.waitForEvent("download"), c("alData")]);
      const data = await readFile(await d.path(), "utf8"),
        b = inspectBatch([data, data]);
      assert.equal(b.bad.length, 0);
      if (!base) assert.equal(b.transfer.correct, 2);
      assert.equal(b.duplicates, b.research.length);
      assert.ok(b.research.length >= 4);
      const path =
        "dist/inquiry-" +
        (base ? (mock ? "mock" : "live") : width) +
        ".atom.json";
      await writeFile(path, data);
      const cli = spawnSync(
        process.execPath,
        ["challenge/verify.js", path, path],
        { encoding: "utf8", windowsHide: true },
      );
      assert.equal(cli.status, 0);
      await c("alNew");
      await p.setInputFiles("#alImport", path);
      await p.waitForSelector("#alStats");
      for (const x of b.research) {
        const line = describeResearch(x);
        assert.ok(cli.stdout.includes(line));
        assert.ok((await p.textContent("#aiLab")).includes(line));
      }
      await shot("teacher");
      await c("alStudyNew0");
      await p.waitForSelector("#irRun");
      console.log("PASS research", b.research.length);
      if (!base) {
        await c("irPresetsequence");
        await p.selectOption("#irOp", "delta");
        await p.fill("#irMin", "-30");
        await p.fill("#irMax", "0");
        await run();
        assert.match(await result(), /限定范围成立/);
        await c("irPresetsequence");
        await p.selectOption("#irOp", "before");
        await p.fill("#irMin", "50");
        await run();
        assert.match(await result(), /首次达到阈值/);
        await shot("threshold");
        console.log("PASS advanced operators");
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
