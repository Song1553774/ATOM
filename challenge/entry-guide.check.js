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
  const mode = live ? "live" : mock ? "mock" : "local",
    times = [];
  const url = base
    ? base + "/atom"
    : pathToFileURL(process.env.ATOM_GUIDE_FILE || "dist/ATOM.html").href;
  for (const [width, height] of quick || live
    ? [[1366, 768]]
    : [
        [1366, 768],
        [1280, 720],
        [1920, 1080],
        [390, 844],
      ])
    for (const start of ["V", "M"]) {
      const p = await browser.newPage({
        viewport: { width, height },
        offline: !base,
        reducedMotion: "reduce",
        acceptDownloads: true,
      });
      const errors = [],
        requests = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("request", (q) => {
        if (q.url().includes("api/academy")) requests.push(q.postDataJSON());
        if (!base && /^https?:/.test(q.url())) errors.push(q.url());
      });
      if (mock)
        await p.route("**/api/academy", (r) => r.fulfill({ status: 502 }));
      const c = (id) => p.click("#" + id),
        txt = (id) => p.innerText("#" + id),
        shot = (label) =>
          p.screenshot({
            path:
              "dist/guide-" +
              (base ? mode + "-" : "") +
              width +
              "-" +
              label +
              ".jpg",
            quality: 86,
          });
      const visible = async (...ids) => {
        for (const id of ids) {
          const b = await p.locator("#" + id).boundingBox();
          assert.ok(
            b &&
              b.y >= -1 &&
              b.y + b.height <= height + 1 &&
              b.x >= -1 &&
              b.x + b.width <= width + 1 &&
              b.width > 1,
            [id, width, JSON.stringify(b)].join(":"),
          );
        }
      };
      p.setDefaultTimeout(9500);
      try {
        const t = Date.now();
        await p.goto(url);
        await p.waitForSelector("#enterLab");
        await c("enterLab");
        await p.waitForSelector("#caseV");
        times.push(Date.now() - t);
        assert.equal(await p.isVisible("#intro"), false);
        if (start === "V") await shot("home");
        await visible("caseV", "caseM");
        await c("case" + start);
        await p.waitForSelector("#gdTitle");
        await shot("start-" + start);
        assert.equal(await p.isDisabled("#gdRead"), true);
        await c("gdSuggest");
        await p.waitForSelector("#gdRead:enabled", { timeout: 35000 });
        console.log(mode, width, start, (await txt("gdHint")).slice(0, 86));
        if (mock) assert.match(await txt("gdHint"), /在线未采用/);
        if (base) assert.ok(requests.length);
        await shot("plan-" + start);
        if (!live) {
          await c(start === "V" ? "gdSetexclude" : "gdSetwide");
          await p.waitForSelector("#gdRead:enabled");
          assert.match(await txt("gdRead"), start === "V" ? /30/ : /24/);
          await c(start === "V" ? "gdSetbefore" : "gdSetonly");
          await p.waitForSelector("#gdRead:enabled");
          assert.match(await txt("gdHint"), /暂不能/);
        }
        await c("gdRead");
        await c("gdAnswerunknown");
        await shot("result-" + start);
        await visible("gdResult", "gdTransfer");
        if (!live) assert.match(await txt("gdResult"), /还剩/);
        await c("gdTransfer");
        const other = start === "V" ? "M" : "V";
        await c(other === "V" ? "gdPick1" : "gdPick0");
        await c("gdRead");
        await p.locator(".gdAnswers button").first().click();
        await shot("transfer-" + other);
        await visible("gdResult", "gdTransfer");
        assert.match(await txt("gdResult"), /唯一/);
        await c("gdTeach");
        assert.equal(await p.locator(".gdNotebook article").count(), 2);
        const down = p.waitForEvent("download");
        await c("gdSave");
        const path = await (await down).path();
        await p.setInputFiles("#gdLoad", path);
        await p.waitForFunction(() =>
          document.querySelector("#gdErr")?.textContent.includes("复核完成"),
        );
        assert.equal(await p.locator(".gdNotebook article").count(), 2);
        if (width === 1366) {
          await c("gdAgain0");
          await p.waitForFunction(
            () =>
              document
                .querySelector("#gdTitle")
                ?.textContent.includes("换一组"),
            undefined,
            { timeout: 30000 },
          );
          console.log("RETRY", await p.innerText(".gdLimits"));
          await shot("practice-" + start);
          await c("gdPick0");
          await c("gdRead");
          await c("gdAnswerunknown");
          assert.match(await p.innerText(".gdChoice"), /为什么这样出题/);
        }
        await c("gdHistory");
        await c("gdArchive" + start);
        await c("gdReplay");
        assert.match(await txt("gdReplayReport"), /复验通过/);
        await c("gdReplayChange");
        assert.match(await txt("gdReplayReport"), /本机重新规划/);
        await c("gdVerify");
        assert.match(await txt("gdProof"), /当前通过/);
        if (!base && (width === 1366 || width === 390)) {
          await c("gdTeach");
          await c("gdData");
          await c("gdData" + start);
          await c("gdDemo");
          await c("gdCompute");
          assert.match(await txt("gdFinding"), /请确认/);
          await c("gdConfirm");
          await c("gdCompute");
          assert.match(await txt("gdFinding"), /教学样例/);
          await shot("data-" + start);
          const out = p.waitForEvent("download");
          await c("gdExportData");
          const record = await (await out).path();
          await p.fill(start === "V" ? "#gdY1" : "#gdY2", "132");
          assert.equal(await p.isDisabled("#gdExportData"), true);
          await c("gdCompute");
          assert.match(await txt("gdFinding"), /冲突|都不符合/);
          await p.setInputFiles("#gdCheckFile", record);
          await p.waitForFunction(() =>
            document
              .querySelector("#gdFinding")
              .textContent.includes("导入复算"),
          );
        }
        await c("gdHome");
        await p.waitForSelector("#m01Link");
        assert.deepEqual(errors, []);
      } catch (e) {
        console.log(
          "failed",
          width,
          start,
          errors,
          (await p.locator("body").innerText()).slice(-410),
        );
        await shot("error");
        throw e;
      } finally {
        await p.close();
      }
    }
  const sorted = times.slice().sort((a, b) => a - b);
  console.log({
    mode,
    times,
    median:
      (sorted[Math.floor(times.length / 2)] +
        sorted[Math.floor((times.length - 1) / 2)]) /
      2,
    max: Math.max(...times),
  });
} finally {
  await browser.close();
  if (child && child.exitCode === null) {
    const done = once(child, "exit");
    child.kill();
    await done;
  }
  if (dir) await rm(dir, { recursive: true, force: true, maxRetries: 3 });
}
