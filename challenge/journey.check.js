import { chromium } from "playwright-core";
import { observedAI } from "../ai-observation.js";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { challengeGuide } from "./coach.js";
const live = process.argv.includes("--live"),
  mobile = process.argv.includes("--mobile"),
  correct = process.argv.includes("--correct");
const variant = live
  ? "live"
  : mobile
    ? "phone"
    : correct
      ? "independent"
      : "offline";
const browser = await chromium.launch({ channel: "msedge" });
const p = await browser.newPage({
  offline: !live,
  viewport: mobile
    ? { width: 390, height: 844 }
    : process.argv.includes("--hd")
      ? { width: 1920, height: 1080 }
      : { width: 1366, height: 768 },
  reducedMotion: correct ? "no-preference" : "reduce",
});
p.setDefaultTimeout(45000);
let child,
  dir,
  base,
  requests = 0;
const errors = [],
  log = [];
p.on("pageerror", (e) => {
  errors.push(e.message);
  console.log("pageerror", e.message);
});
p.on("request", (r) => {
  if (!live && r.url().startsWith("http")) errors.push(r.url());
});
const shot = (name) =>
  p.screenshot({
    path: "dist/p2-" + variant + "-" + name + ".jpg",
    quality: 83,
    timeout: 30000,
  });
const click = (id) => p.locator("#pr-" + id).click();
const wait = (id) => p.waitForSelector("#pr-" + id + ":enabled");
const state = () =>
  p.locator("#prHost iframe").evaluate((f) => f.contentWindow.atomProbe.read());
async function hint(focus) {
  const review = p.locator("#pr-recall");
  assert.equal(await review.count(), 1, "missing evidence review");
  await review.click();
  const card = p.locator("#prRecall");
  await card.waitFor();
  assert.equal(await card.getAttribute("data-focus"), focus);
  if (!live) return;
  const [req] = await Promise.all([
    p.waitForRequest((r) => r.url() === base + "/api/academy"),
    click("coach"),
  ]);
  await p.waitForFunction(() =>
    /^(在线 AI 选题|本地回退)/.test(
      document.querySelector("#prTip")?.textContent || "",
    ),
  );
  const res = await req.response();
  if (!res || (await p.innerText("#prTip")).startsWith("本地回退")) {
    log.push({
      request: req.postDataJSON(),
      status: res?.status() ?? null,
      basis: "fallback",
    });
    throw new Error(
      "Local fallback shown for " +
        focus +
        ". Online selection was not verified.",
    );
  }
  const {data,headers,status} = await observedAI(res);
  const row = {
    request: res.request().postDataJSON(),
    status,
    upstream: headers["x-atom-status"],
    model: headers["x-atom-model"],
    tokens: Number(headers["x-atom-tokens"]),
    ms: Number(headers["x-atom-ms"]),
    data,
  };
  log.push(row);
  console.log(row);
  const guide = challengeGuide(row.request.model, row.request.mistake);
  assert.ok(guide && Object.hasOwn(guide.questions, data?.focus));
  assert.equal(data.answer.trim(), guide.questions[data.focus]);
  await p.waitForFunction(() =>
    document.getElementById("prTip")?.textContent.startsWith("在线 AI 选题"),
  );
  assert.ok(
    row.status === 200 && row.upstream === "200" && row.tokens > 0 && row.model,
  );
}
try {
  if (live) {
    if (process.argv.includes("--served")) base = "http://127.0.0.1:4189";
    else {
      dir = await mkdtemp(join(tmpdir(), "atom-p2-"));
      const srv = createServer().listen(0, "127.0.0.1");
      await once(srv, "listening");
      const port = srv.address().port;
      await new Promise((r) => srv.close(r));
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
    await p.route("**/*", (r) => {
      const req = r.request();
      if (!req.url().startsWith(base + "/")) return r.abort();
      if (
        req.method() === "POST" &&
        (req.url() !== base + "/api/academy" || ++requests > 4)
      ) {
        errors.push("unexpected POST");
        return r.abort();
      }
      return r.continue();
    });
  }
  await p.goto(
    (live ? base + "/atom" : pathToFileURL("dist/ATOM.html").href) + "#home",
    { timeout: 60000 },
  );
  await shot("home");
  await p.click("#challengeStart");
  await wait("no");
  assert.equal(await p.locator("iframe").count(), 1);
  await click(correct ? "no" : "yes");
  for (let i = 0; i < 4; i++) {
    await click("sample");
    await wait(i === 3 ? "burn" : "sample");
    const s = await state();
    console.log("cylinder", s.target, s.angle, s.failed, s.pin);
    assert.equal(s.angle, i < 2 ? 90 : 150);
    assert.equal(s.failed, Boolean(i % 2));
  }
  assert.ok(
    await p.locator("#prHost iframe").evaluate((f) => {
      const rect = f.contentDocument
        .querySelector("#stage canvas")
        .getBoundingClientRect();
      return (
        rect.top >= -1 &&
        rect.bottom <= f.clientHeight + 1 &&
        rect.height >= f.clientHeight * 0.8
      );
    }),
    "canvas is clipped",
  );
  await shot("v12");
  if (!correct) {
    await click("pin");
    await hint("pair");
    await click("pulse");
    await hint("pulse");
  }
  await click("overview");
  await wait("pair");
  assert.equal((await state()).comparing, false);
  await click("burn");
  await click("next");
  await wait("yes");
  assert.equal(await p.locator("iframe").count(), 1);
  await click(correct ? "no" : "unsure");
  await click("empty");
  await wait("adjust");
  const a = await state();
  console.log("empty", a);
  assert.equal(a.reserve, 0);
  if (!correct) {
    await p.locator("#prDial").fill("8");
    await click("manual");
    await wait("adjust");
    assert.ok(Math.abs((await state()).minutes - 8) < 0.001);
  }
  await click("adjust");
  await wait("wind");
  const b = await state();
  assert.equal(b.time, a.time);
  assert.ok(Math.abs(b.minutes - 15) < 0.001);
  await shot("watch");
  await click("wind");
  await wait("seconds");
  const c = await state();
  console.log("restored", c);
  assert.ok(c.time > b.time && c.reserve > 0 && c.reserve <= 60);
  if (!correct) {
    await click("hands");
    await hint("offset");
    await click("reserve");
    await hint("seconds");
  }
  await click("seconds");
  if (!live && !correct) {
    await click("pauseTest");
    await p.waitForSelector("#prExtra");
    assert.equal((await state()).running, false);
  }
  await click("next");
  await wait("submitTransfer");
  const quiz = p.locator("#prCompare");
  assert.ok(await quiz.isVisible());
  assert.doesNotMatch(
    await p.innerText("#prPanel"),
    /暂停组|正确答案|调时改变显示|走时组/,
  );
  assert.equal(await p.locator("iframe").count(), 0);
  await shot("transfer");
  const aMoves =
    Number(await p.locator("#caseA [data-beats]").getAttribute("data-beats")) >
    0;
  const choose = async (reason) => {
    await p.locator("#prGroup" + (aMoves ? "A" : "B")).check();
    await p.locator("#prReason-" + reason).check();
    await click("submitTransfer");
  };
  if (!correct) {
    await choose("reserve");
    await click("retryTransfer");
  }
  await choose("motion");
  await wait("again");
  assert.ok(
    await p
      .locator("#pr-copy")
      .evaluate((b) => b.getBoundingClientRect().bottom <= innerHeight),
  );
  await shot("summary");
  const recordText = await p.innerText("#prPanel");
  assert.match(recordText, correct ? /独立题首次答对/ : /复答后改正/);
  await p.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async () => {
          throw Error("denied");
        },
      },
    }),
  );
  await click("copy");
  const copied = await p.locator("#prResult textarea").inputValue();
  assert.match(copied, /独立判断/);
  assert.match(copied, /首次判断/);
  if (!live && !correct) assert.match(copied, /暂停加试.*60/);
  if (live) assert.match(copied, /在线 AI/);
  if (!mobile && !live)
    await p.pdf({
      path: "dist/challenge-" + variant + ".pdf",
      format: "A4",
      printBackground: true,
    });
  const text = await p.innerText("#prResults");
  assert.equal(
    (text.match(correct ? /独立完成/g : /复核后改正/g) || []).length,
    2,
  );
  assert.equal(await p.locator("iframe").count(), 0);
  assert.ok(
    await p
      .locator("#prPanel")
      .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
  );
  await shot("copy-fallback");
  assert.match(await p.innerText("#prPanel"), /下一步/);
  await click("v12");
  await click("v12");
  await wait("yes");
  await click("no");
  await click("sample");
  await wait("sample");
  assert.equal((await state()).target, 1);
  if (correct) {
    for (let j = 0; j < 3; j++) await click("sample");
    await wait("burn");
    assert.match(await p.innerText("#prPanel"), /空槽在 0°/);
    await click("burn");
    await click("next");
    await wait("again");
    assert.match(await p.textContent("#prResults"), /跨零/);
  }
  await p.keyboard.press("Escape");
  await p.waitForSelector("#probeRoom", { state: "hidden" });
  assert.equal(await p.locator("iframe").count(), 0);
  await p.click("#challengeStart");
  await p.goBack();
  await p.waitForSelector("#probeRoom", { state: "hidden" });
  assert.equal(requests, live && !correct ? 4 : 0);
  assert.deepEqual(errors, []);
  console.log("PASS", variant, requests);
} catch (e) {
  console.log(
    await p
      .locator("body")
      .innerText()
      .then((s) => s.slice(-700))
      .catch(() => ""),
  );
  await shot("failure").catch(() => {});
  throw e;
} finally {
  await browser.close();
  if (child && child.exitCode === null) {
    const end = once(child, "exit");
    child.kill();
    await end;
  }
  if (dir) await rm(dir, { recursive: true, force: true, maxRetries: 3 });
  if (live)
    await writeFile("dist/p2-live.json", JSON.stringify(log, null, 2) + "\n");
}
