import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { validThread, describe } from "./context.js";
const live = process.argv.includes("--live");
const base = "http://127.0.0.1:4173";
const sample = {
  part: "bridges",
  band: true,
  running: true,
  reverse: false,
  t: 0.7,
};
assert.ok(validThread(sample, []));
assert.ok(!validThread({ ...sample, part: "constructor" }, []));
assert.ok(!validThread({ ...sample, t: 1.01 }, []));
assert.ok(
  !validThread(
    sample,
    Array(5).fill({ text: "a", answer: "b", scene: sample }),
  ),
);
assert.match(describe(sample).state.join(), /螺钉旋出进度/);
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({
    offline: !live,
    viewport: { width: 1280, height: 720 },
    reducedMotion: "reduce",
  });
  const errors = [],
    sent = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (!live && /^https?:/.test(r.url())) errors.push(r.url());
    if (r.url() === base + "/api/watch") sent.push(r.postDataJSON());
  });
  await p.goto(
    live ? base + "/watch" : pathToFileURL("dist/ATOM-M01.html").href,
  );
  await p.waitForSelector("#view[data-time]");
  async function seek(n) {
    await p.locator("#progress").evaluate((el, n) => {
      el.value = n;
      el.dispatchEvent(new Event("input"));
    }, n);
    await p.waitForFunction(
      (n) => +document.querySelector("#view").dataset.t === n / 1000,
      n,
    );
  }
  async function pick(x, y, title, askNow = true) {
    await p.mouse.click(x, y);
    await p.waitForSelector("#partCard");
    assert.equal(await p.textContent("#partName"), title);
    assert.ok(!(await p.isVisible("#guidePanel")));
    if (!askNow) return;
    await p.click("#partAsk");
    await p.waitForSelector("#guidePanel[open]", { timeout: 4000 });
    assert.equal(await p.textContent("#guideTitle"), title);
    assert.ok(await p.getAttribute("#view", "data-highlight"));
  }
  async function ask(text, expected) {
    await p.fill("#query", text);
    await p.click("#send");
    await p.waitForFunction(
      (text) => document.querySelector("#asked").textContent === text,
      text,
    );
    const answer = await p.textContent("#answer");
    console.log(text, answer);
    assert.match(await p.textContent("#source"), live ? /在线 AI/ : /离线讲解/);
    assert.match(answer, expected);
  }
  await pick(790, 127, "钢带链节", false);
  await p.waitForSelector("#inspection.floating");
  await p.mouse.click(450, 350);
  await p.waitForSelector("#inspection[hidden]", { state: "attached" });
  await seek(1000);
  for (const [x, y, label] of [
    [862, 301, "发条盒"],
    [847, 366, "二轮"],
    [888, 422, "三轮"],
    [797, 428, "擒纵轮"],
  ]) {
    await pick(x, y, label, false);
  }
  await p.keyboard.press("Escape");
  await p.waitForSelector('#view[data-highlight=""]');
  await pick(840, 474, "四轮");
  assert.equal(await p.getAttribute("#view", "data-highlight"), "fourth");
  await ask("它有什么用？", /四轮|小秒/);
  await ask("那它转一圈要多久？", /分钟|60秒|60 秒/);
  await p.screenshot({
    path: "dist/thread-" + (live ? "live" : "offline") + ".png",
  });
  await p.keyboard.press("Escape");
  await p.waitForSelector('#view[data-highlight=""]');
  await seek(700);
  await pick(640, 360, "机芯夹板");
  assert.match(await p.textContent("#sceneNote"), /70%.*回装/);
  await ask("现在选中的是哪个部件？当前进度和方向是什么？", /夹板/);
  await p.screenshot({
    path: "dist/scene-" + (live ? "live" : "offline") + ".png",
  });
  if (live) {
    assert.deepEqual(
      sent.map((s) => s.history.length),
      [0, 1, 2],
    );
    assert.deepEqual(
      sent.map((s) => s.scene.part),
      ["fourth", "fourth", "bridges"],
    );
    assert.equal(sent[2].scene.reverse, true);
    assert.match(await p.textContent("#answer"),/70%|百分之七十/);
    assert.match(await p.textContent("#answer"),/装回|回装|组装|复装/);
    await p.keyboard.press("Escape");
    await p.click("#guide");
    await ask("回顾前两轮，我在问夹板之前点选的那个零件叫什么？",/四轮/);
    assert.equal(sent.at(-1).scene.part,null);
    assert.equal(sent.at(-1).history.length,3);
    const r = await fetch(base + "/api/watch", {
      method: "POST",
      headers: { origin: base, "Content-Type": "application/json" },
      body: JSON.stringify({
        text: "test",
        scene: { ...sample, part: "unknown" },
      }),
    });
    assert.equal(r.status, 400);
  }
  if(!live){
    for(let n=0;n<4;n++)await ask("当前进度？",/70%/);
    assert.equal(await p.locator("#thread p").count(),4);
  }
  await p.click("#clearChat");
  assert.equal(await p.textContent("#thread"), "");
  assert.equal(await p.textContent("#answer"), "");
  await p.keyboard.press("Escape");
  await p.mouse.move(640, 360);
  await p.mouse.down();
  await p.mouse.move(720, 370, { steps: 5 });
  await p.mouse.up();
  assert.ok(!(await p.isVisible("#guidePanel")));
  await p.setViewportSize({ width: 390, height: 844 });
  await seek(1000);
  await pick(294, 426, "发条盒", false);
  await p.waitForSelector("#inspection.docked");
  await p.click("#partZoom");
  await p.waitForFunction(() => document.querySelector("#camera").value === "free");
  assert.equal(await p.getAttribute("#view", "data-highlight"), "barrel");
  await p.click("#partAsk");
  await p.waitForSelector("#guidePanel[open]");
  await p.screenshot({ path: "dist/thread-mobile.png" });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
