import { chromium } from "playwright-core";
import { observedAI } from "../ai-observation.js";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { inspect } from "./audit.js";
import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
const live = process.argv.includes("--live"),
  mobile = process.argv.includes("--phone"),
  mock = process.argv.includes("--mock");
const mode = live ? "live" : mock ? "mock" : mobile ? "phone" : "local";
const browser = await chromium.launch({
  channel: process.env.ATOM_BROWSER || "msedge",
});
const page = await browser.newPage({
  viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 768 },
  reducedMotion: "reduce",
  offline: !(live || mock),
});
page.setDefaultTimeout(50000);
const click = (id) => page.click("#al" + id);
const log = [],
  errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const shot = (id) =>
  page.screenshot({
    path: "dist/d36-" + mode + "-" + id + ".jpg",
    quality: 88,
  });
let child,
  dir,
  base,
  sent = 0;
try {
  if (live || mock) {
    dir = await mkdtemp(join(tmpdir(), "atom-director-"));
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
    await page.route("**/*", (r) => {
      const req = r.request();
      if (!req.url().startsWith(base + "/")) return r.abort();
      if (req.method() === "POST") {
        if (req.url() !== base + "/api/academy" || ++sent > 5) {
          errors.push("unexpected request");
          return r.abort();
        }
        if (mock && sent === 3)
          return r.fulfill({
            json: { basis: "director", focus: "unknown", cue: "分针", ask: "" },
          });
        if (mock && sent === 2)
          return r.fulfill({
            json: {
              basis: "director",
              focus: "slot",
              cue: "第7缸",
              ask: "如何用时序检查失火缸？",
            },
          });
        if (mock)
          return r.fulfill({
            json: { basis: "director", focus: "motion", cue: "forged" },
          });
      }
      return r.continue();
    });
  } else
    page.on("request", (r) => {
      if (r.url().startsWith("http")) errors.push("external");
    });
  await page.goto(
    (base ? base + "/atom" : pathToFileURL("dist/ATOM.html").href) + "#home",
  );
  await shot("home");
  await page.click("#labStart");
  await page.waitForSelector("#alInput");
  await shot("ask");
  const text = () => page.innerText("#aiLab");
  async function propose(q, id) {
    await page.fill("#alInput", q);
    if (live) {
      const [r] = await Promise.all([
        page.waitForResponse("**/api/academy", { timeout: 12000 }),
        click("Plan"),
      ]);
      const {data,headers:h,status} = await observedAI(r);
      log.push({
        request: r.request().postDataJSON(),
        status,
        upstream: h["x-atom-status"],
        ms: Number(h["x-atom-ms"]),
        tokens: Number(h["x-atom-tokens"]),
        model: h["x-atom-model"],
        data,
      });
      console.log(id, status, data?.focus, h["x-atom-ms"]);
      assert.ok(
        status === 200 &&
          h["x-atom-status"] === "200" &&
          Number(h["x-atom-tokens"]) > 0 &&
          data.focus === id &&
          data.ask?.endsWith("？") &&
          q.includes(data.cue),
      );
    } else await click("Plan");
    await page.waitForSelector("#alYes", { timeout: 9000 });
    if (live) assert.match(await text(), /在线 AI 规划/);
  }
  async function run(id, choice = "Maybe") {
    await click(choice);
    await page.waitForSelector("#alScene iframe");
    assert.equal(await page.locator("iframe").count(), 1);
    await page.waitForFunction(
      () =>
        document.querySelector("#alRead")?.textContent.includes("销高") ||
        document.querySelector("#alRead")?.textContent.includes("储备") ||
        document.querySelector("#alSave") ||
        !document.querySelector("#alScene"),
    );
    await shot("run-" + id);
    await page.waitForFunction(
      () => !document.querySelector("#alScene"),
      null,
      { timeout: 90000 },
    );
    assert.equal(await page.locator("#alSave").count(), 1, await text());
    assert.equal(await page.locator("iframe").count(), 0);
    assert.ok(
      await page
        .locator(".alMain")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
    await shot("result-" + id);
    console.log((await text()).slice(0, 115));
  }
  if (!live && !mock && !mobile) {
    for (const q of [
      "1缸和7缸都失火了，会少几次做功？",
      "能否对比上链一圈和两圈？",
      "拨快40分钟",
      "3和8缸失火",
      "把第三缸和第八缸分别断火，比较排气温度",
      "请让3缸断火，保持曲轴不动，看看活塞还会不会动",
      "上链一圈能走多久？",
    ]) {
      await page.fill("#alInput", q);
      await click("Plan");
      assert.equal(await page.locator("#alYes,iframe").count(), 0);
      assert.ok(await page.innerText("#alMsg"));
    }
    await click("Zero");
    await click("Duration");
    assert.match(await text(), /60 模拟秒/);
    await click("Edit");
    await propose("我只拨快5分钟能让表重新走起来吗？", "dial");
    await run("five");
    assert.match(await text(), /调时 \+5 分钟/);
    assert.match(await text(), /复验码 dial.m5/);
    await click("Exit");
    await page.waitForSelector("#aiLab", { state: "hidden" });
    await page.click("#labStart");
    await page.locator("#alExamplesBtn").click({ timeout: 2000 });
    await page.waitForSelector("#alExample0");
    await shot("cases");
    await click("Example4");
    assert.match(await text(), /历史 AI 规划/);
    await run("replay", "No");
    assert.match(await text(), /历史 AI 规划/);
    await click("Exit");
    await page.waitForSelector("#aiLab", { state: "hidden" });
    await page.click("#labStart");
    await page.waitForSelector("#alInput");
  }
  if (mock) {
    await propose("七缸失火活塞会停吗", "motion");
    assert.match(await text(), /本地回退/);
    await click("Yes");
    await page.waitForSelector("#alScene iframe");
    await page.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
    await page.waitForSelector("#aiLab [role=alert]");
    assert.match(await text(), /后台/);
    await click("Cancel");
    assert.equal(await page.locator("iframe").count(), 0);
    await click("Yes");
    await page.waitForSelector("#alScene iframe");
    await click("Cancel");
    assert.equal(await page.locator("iframe").count(), 0);
    await click("Edit");
    await page.fill("#alInput", "第7缸失火活塞还在动");
    await click("Plan");
    await page.waitForSelector("#alPickLocal", { timeout: 5000 });
    await click("PickLocal");
    assert.match(await text(), /手动选择本地建议/);
    await click("Edit");
    await page.fill("#alInput", "拨快分针能恢复走时吗");
    await click("Plan");
    await page.waitForSelector("#alYes", { timeout: 3500 });
    assert.match(await text(), /在线未识别.*本地建议/);
    await click("Edit");
    await page.uncheck("#alCloud");
    await propose("第7缸失火活塞还在动", "motion");
    assert.equal(sent, 3);
  } else if (mobile) {
    await propose("上链后有储备就能证明在走时吗", "power");
    await run("power", "No");
    assert.match(await text(), /复验码 power/);
  } else {
    await propose("三缸和八缸分别失火，总做功次数能区分故障位置吗？", "slot");
    await shot("plan");
    await run("slot", "Yes");
    assert.match(await text(), /复验码 slot.3.8/);
    assert.match(await text(), /出现反例/);
    await propose(
      "我觉得只要第十二缸的活塞还上下运动，就说明这个缸还在燃烧。",
      "motion",
    );
    await run("motion", "Yes");
    assert.match(await text(), /复验码 motion.12/);
    if (live) {
      await click("New");
      await propose("停表后调时拨动分针能替代上链吗？", "dial");
      await run("dial");
      await propose("发条里还有储备，我认为表就一定在走时。", "power");
      await run("power");
    }
    await click("New");
    await propose(
      "比较活塞和分针，两台机器的部件都在动就能证明有动力吗？",
      "both",
    );
    await run("both");
    assert.equal(await page.locator(".alWide > .alSheet article").count(), 2);
    const [download] = await Promise.all([
      page.waitForEvent("download", { timeout: 4000 }),
      click("Data"),
    ]);
    const saved = "dist/d36-" + mode + ".atom.json";
    await download.saveAs(saved);
    const txt = await readFile(saved, "utf8"),
      data = JSON.parse(txt);
    assert.equal(inspect(data).length, live ? 5 : 3);
    assert.doesNotMatch(
      txt,
      /learner|失火|cue|reason|source|question|user|model|email/i,
    );
    await page.evaluate(() => {
      window.print = () => {
        window.samplePaper = document.getElementById("alPaper").cloneNode(true);
      };
    });
    await click("Save");
    await page.evaluate(() =>
      document.getElementById("aiLab").append(window.samplePaper),
    );
    assert.equal(await page.locator("#alPaper .alSheet").count(), live ? 5 : 3);
    await page.pdf({
      path: "dist/d36-" + mode + ".pdf",
      format: "A4",
      margin: { top: "14mm", bottom: "14mm", left: "12mm", right: "12mm" },
    });
    await page.evaluate(() => document.getElementById("alPaper").remove());
    await click("New");
    await page.locator("#aiLab details summary").last().click();
    data.rounds.at(-1).samples.at(-1)[5].reserve += 1;
    await page.setInputFiles("#alImport", [
      {
        name: "a.json",
        mimeType: "application/json",
        buffer: Buffer.from(txt),
      },
      {
        name: "duplicate.json",
        mimeType: "application/json",
        buffer: Buffer.from(txt),
      },
      {
        name: "broken.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(data)),
      },
    ]);
    await page.waitForSelector("#alStats");
    assert.match(await text(), /计入 1 份.*重复 1 份.*未通过 1 份/);
    await shot("review");
    await click("Repeatslot");
    assert.match(await text(), /教师复核/);
    await click("Edit");
    await page.locator("#aiLab details summary").first().click();
    await page.fill("#alCode", "slot.3.8");
    await click("Open");
    assert.match(await text(), /复验码/);
  }
  await click("Exit");
  await page.waitForSelector("#aiLab", { state: "hidden" });
  assert.equal(await page.locator("iframe").count(), 0);
  assert.equal(await page.locator(".alSheet").count(), 0);
  assert.deepEqual(errors, []);
  console.log("PASS", mode, sent);
} catch (e) {
  console.log(errors, (await textSafe()).slice(-450));
  await shot("failed");
  throw e;
} finally {
  await browser.close();
  if (child && child.exitCode === null) {
    const end = once(child, "exit");
    child.kill();
    await end;
  }
  if (dir) await rm(dir, { recursive: true, force: true, maxRetries: 3 });
  if (live) await writeFile("dist/d36-live.json", JSON.stringify(log, null, 2));
}
async function textSafe() {
  return page
    .locator("body")
    .innerText()
    .catch(() => "");
}
