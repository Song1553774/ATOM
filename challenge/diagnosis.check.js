import { coachRequest } from "./diagnostic-coach.js";
import { trial } from "./diagnosis.js";
import cases from "../checks/intent-cases.json" with { type: "json" };
import { chromium } from "playwright-core";
import { observedAI } from "../ai-observation.js";
import assert from "node:assert/strict";
import { once } from "node:events";
import { inspectBatch } from "./evidence-batch.js";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
const live = process.argv.includes("--live"),
  mock = process.argv.includes("--mock"),
  fast = process.argv.includes("--quick");
const browser = await chromium.launch({
  channel: process.env.ATOM_BROWSER || "msedge",
});
let base = "",
  child,
  dir,
  posts = [];
try {
  if (live || mock) {
    dir = await mkdtemp(join(tmpdir(), "atom-blind-"));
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
  for (const [width, height] of base || fast
    ? [[1366, 768]]
    : [
        [1366, 768],
        [1920, 1080],
        [390, 844],
      ]) {
    const flag = live ? "live" : mock ? "mock" : width;
    const page = await browser.newPage({
      viewport: { width, height },
      reducedMotion: "reduce",
      offline: !base,
    });
    page.setDefaultTimeout(13000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    if (base)
      await page.route("**/*", async (route) => {
        const req = route.request();
        if (!req.url().startsWith(base + "/")) return route.abort();
        if (req.method() === "POST") {
          posts.push(req.postDataJSON());
          if (req.url() !== base + "/api/academy") return route.abort();
          if (mock) {
            if (posts.length === 2)
              await new Promise((r) => setTimeout(r, 700));
            return route
              .fulfill({
                json: {
                  cue: "做功次数",
                  evidenceIds: ["count"],
                  nextProbe: "slot",
                  ask: "缺口在第三缸吗？",
                },
              })
              .catch(() => {});
          }
        }
        return route.continue();
      });
    else
      page.on("request", (req) => {
        if (req.url().startsWith("http")) errors.push("external");
      });
    const click = (id) => page.click("#" + id);
    const text = () => page.innerText("#aiLab");
    const shot = async (name) => {
      assert.ok(
        await page
          .locator(".alMain")
          .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        name,
      );
      if (!fast)
        await page.screenshot({
          path: "dist/blind-" + flag + "-" + name + ".jpg",
          quality: 90,
        });
    };
    try {
      await page.goto(
        (base ? base + "/atom" : pathToFileURL("dist/ATOM.html").href) +
          "#inquiry",
      );
      await page.waitForSelector("#alBlindV");
      await shot("start");
      if (!fast) {
        await click("alCoachHistory");
        await shot("archive");
        assert.match(await text(), /缺失角度/);
        assert.match(await text(), /燃烧标记/);
        await click("alHistoryM");
        assert.match(await text(), /长时余量/);
        assert.match(await text(), /调时前后余量/);
        await shot("archiveM");
        await click("alEdit");
      }
      async function lock(key, first, basis, reason) {
        assert.doesNotMatch(await text(), /种子|定位成功|提示后定位/);
        await click("dgfirst" + first);
        await click("dgbasis" + basis);
        if (reason) await page.fill("#dgText", reason);
        await click("alLock");
      }
      if (live || mock) {
        for (const [index, [key, reason, p]] of cases.coaching.entries()) {
          if (mock && index > 1) break;
          await click("alBlind" + key);
          await lock(key, 0, "free", reason);
          const res = live ? page.waitForResponse("**/api/academy") : null;
          await click("alHint");
          if (mock && index === 1) {
            await page.waitForTimeout(100);
            await click("alExit");
            await page.click("#labStart");
            await page.waitForTimeout(900);
            assert.equal(await page.locator("#dgTip").count(), 0);
            break;
          }
          await page.waitForSelector("#dgTip");
          assert.deepEqual(
            posts.at(-1),
            coachRequest(trial(key, 0), 0, reason),
          );
          if (live) {
            const {data, status, headers} = await observedAI(await res);
            console.log(
              key,
              p,
              status,
              data.nextProbe,
              headers["x-atom-ms"],
              data.ask,
            );
            assert.equal(data.nextProbe, p);
            assert.match(await text(), /在线 AI 追问/);
          } else {
            assert.match(await text(), /本地引导/);
            assert.doesNotMatch(await text(), /缺口在第三缸/);
          }
          await shot(p);
          await click("alNew");
        }
        assert.equal(posts.length, mock ? 2 : 4);
      } else {
        for (const [i, key] of (fast
          ? ["V", "M"]
          : ["V", "M", "V", "M", "V", "M"]
        ).entries()) {
          const v = key === "V",
            shared = v ? "count" : "speed",
            p = v ? "slot" : "endurance",
            hint = i >= 2 && i < 4,
            guess = i >= 4;
          await click(i === 0 ? "alBlindV" : "alCross");
          await shot(key + "-intro");
          await lock(key, hint ? 0 : 2, hint ? shared : "open");
          if (hint) {
            await click("alHint");
            assert.match(await text(), /本地引导/);
            await shot(key + "-tip");
          }
          await click("alProbe" + shared);
          assert.match(await text(), /还剩 2 种/);
          await click("alProbe" + p);
          assert.match(await text(), /还剩 1 种/);
          await shot(key + "-probe");
          const content = await page.innerText(".dgGrid table");
          const n = v
            ? content.includes("240°")
              ? 3
              : 8
            : content.includes("停止")
              ? 1
              : 2;
          await click("alDecide");
          await click("dgfinal" + n);
          await click("dgproof" + (guess ? shared : p));
          await click("alReveal");
          const status = guess
            ? "猜中但依据不足"
            : hint
              ? "提示后定位"
              : "未用提示完成";
          assert.ok((await text()).includes(status), await text());
          console.log(width, key, status);
          if (!i || i === 1) await shot(key + "-result");
        }
        if (!fast) {
          const download = async () => {
            const [d] = await Promise.all([
              page.waitForEvent("download"),
              click("alData"),
            ]);
            return readFile(await d.path(), "utf8");
          };
          const original = await download();
          assert.equal(await download(), original);
          assert.doesNotMatch(
            original,
            /reason|user|learner|source|prompt|cue|ask|[\u4e00-\u9fff]/i,
          );
          const file = "dist/blind-" + width + ".atom.json";
          await writeFile(file, original);
          const b = inspectBatch([original]);
          assert.equal(b.rows.length, 6);
          assert.equal(
            b.groups.reduce((s, g) => s + g.assisted, 0),
            2,
          );
          const alt = JSON.parse(original),
            bad = structuredClone(alt);
          alt.rounds[0].hint = true;
          bad.rounds[1].observed.endurance = 99;
          const files = [
            original,
            original,
            JSON.stringify(alt),
            JSON.stringify(bad),
          ];
          await click("alNew");
          await page.locator("#aiLab details summary").last().click();
          await page.setInputFiles(
            "#alImport",
            files.map((s, i) => ({
              name: i + ".json",
              mimeType: "application/json",
              buffer: Buffer.from(s),
            })),
          );
          const stats = await page.innerText("#alStats");
          assert.equal(stats, inspectBatch(files).stats);
          console.log("batch", stats);
          await shot("teacher");
          await click("alInspect0");
          assert.match(await page.innerText("#alTrace0"), /实际补测/);
          assert.match(await page.innerText("#alTrace0"), /首轮证据不足/);
          await click("alInspect0");
          assert.equal(await page.locator("#alTrace0 .alSheet").count(), 0);
          const paths = await Promise.all(
            files.map(async (s, i) => {
              const p = "dist/blind-" + width + "-" + i + ".json";
              await writeFile(p, s);
              return p;
            }),
          );
          const check = spawnSync(
            process.execPath,
            ["challenge/verify.js", ...paths],
            { encoding: "utf8", windowsHide: true },
          );
          assert.equal(check.status, 1);
          assert.equal(check.stdout.split(/\r?\n/)[0], stats);
          await click("alTrain0");
          assert.match(await text(), /变式复练/);
          await click("alNew");
          await page.locator("#aiLab details summary").first().click();
          await page.fill("#alCode", "train.V");
          await click("alOpen");
          assert.match(await text(), /1 缸应在 0°/);
          await click("alNew");
          await click("alLastBlind");
        }
        await click("alVariant");
        assert.match(await text(), /变式复练/);
        await click("alExit");
        await page.waitForSelector("#aiLab", { state: "hidden" });
        await page.click("#labStart");
        await page.waitForSelector("#alBlindM");
        assert.equal(await page.locator("#alLastBlind").count(), 0);
        await click("alBlindM");
        await lock("M", 1, "free", "我想看表针");
        await page.evaluate(() => {
          Object.defineProperty(document, "hidden", {
            value: true,
            configurable: true,
          });
          document.dispatchEvent(new Event("visibilitychange"));
          delete document.hidden;
        });
        assert.match(await text(), /盲测已中断/);
        await click("alNew");
        assert.equal(await page.locator("#alLastBlind").count(), 0);
        await click("alExit");
      }
      assert.deepEqual(errors, []);
      console.log("PASS", flag);
    } catch (e) {
      console.log(errors, (await text()).slice(0, 400));
      await shot("failure");
      throw e;
    } finally {
      await page.close();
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
