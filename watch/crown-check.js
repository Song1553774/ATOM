import { chromium } from "playwright-core";
import { build } from "esbuild";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { describe, validThread } from "./context.js";

const b = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    offline: true,
    reducedMotion: "reduce",
    viewport: { width: 1280, height: 720 },
  });
  p.setDefaultTimeout(30000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const url = pathToFileURL("dist/ATOM-M01.html").href;
  const wait = (selector) => p.waitForSelector(selector, { state: "attached" });
  const click = (id) => p.click("#" + id);
  const lab = p.locator("#crownLab");
  const value = async (attr) => Number(await lab.getAttribute("data-" + attr));
  const drag = async (x, y, dx, dy) => {
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + dx, y + dy, { steps: 4 });
    await p.mouse.up();
  };
  async function ask(text) {
    if (!(await p.isVisible("#guidePanel"))) await click("guide");
    await p.fill("#query", text);
    await click("send");
  }
  await p.goto(url);
  await wait("#view[data-time]");
  await click("run");
  await wait('#run[aria-pressed="false"]');
  const frozen = await p.getAttribute("#view", "data-time");
  // The studio camera puts the crown to the right of the dial at 1280 × 720.
  // Confirm the model hover target before relying on a fixed pointer location.
  await p.mouse.move(977, 343);
  assert.equal(await p.getAttribute("#view", "data-hover"), "crown");
  await p.mouse.click(977, 343);
  await wait('#crownLab[data-mode="winding"]');
  assert.ok(await p.isVisible("#labClock"));
  await click("wholeTurn");
  await wait('#crownLab[data-turns="1"]');
  assert.equal(await value("minutes"), 0);
  await drag(1014, 328, 32, 0);
  await wait('#crownLab[data-mode="setting"]');
  await drag(1030, 328, 0, -90);
  assert.equal(await value("minutes"), 30);
  await p.mouse.wheel(0, 100);
  await wait('#crownLab[data-minutes="29"]');
  await click("plus");
  await click("xray");
  await click("macro");
  await p.waitForTimeout(350);
  await p.screenshot({ path: "dist/crown-detail.jpg" });
  assert.equal(await p.getAttribute("#view", "data-time"), frozen);
  await click("labAsk");
  await ask("现在调了多少分钟？");
  assert.match(await p.textContent("#answer"), /30 分钟.*180°.*15°/);
  await ask("如果调到下午三点半会怎样？");
  assert.ok(await p.isVisible("#guidePanel"));
  assert.equal(await value("minutes"), 30);
  await ask("帮我把时间调到下午三点半");
  await p.waitForFunction(() =>
    document.querySelector("#labClock").textContent.startsWith("03:30"),
  );
  await wait('#crownLab[data-mode="winding"]');
  await click("labQuiz");
  await p.click("#predictions button:first-child");
  await click("wholeTurn");
  await p.waitForFunction(() =>
    document.querySelector("#labTip").textContent.includes("你预测了 15°"),
  );
  assert.match(await p.textContent("#labStats"), /360°.*30°/);
  await p.screenshot({ path: "dist/crown-challenge.jpg" });
  await click("exitCrown");
  await wait('#view[data-links="true"]');
  await click("explode");
  await wait('#view[data-t="1"]');
  await click("home");
  await wait('#view[data-t="0"]');
  await click("enterCrown");
  await p.waitForFunction(() =>
    document.querySelector("#labClock").textContent.startsWith("04:30"),
  );
  await click("exitCrown");
  await click("run");
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await ask("调到 11:59");
  await p.waitForFunction(
    () =>
      document.querySelector("#labClock").textContent.startsWith("11:59") &&
      document.querySelector("#crownLab").dataset.mode === "winding",
  );
  assert.ok(
    Number(await p.getAttribute("#view", "data-time")) > Number(frozen),
  );
  await click("setMode");
  await click("wholeTurn");
  await p.waitForTimeout(200);
  await click("minus");
  const interrupted = await value("minutes");
  await p.waitForTimeout(500);
  assert.equal(await value("minutes"), interrupted);
  await p.setViewportSize({ width: 390, height: 844 });
  await click("labQuiz");
  await p.click("#predictions button:nth-child(2)");
  await click("wholeTurn");
  await p.waitForFunction(() =>
    document.querySelector("#labTip").textContent.includes("预测正确"),
  );
  await p.screenshot({ path: "dist/crown-mobile.jpg" });
  await p.keyboard.press("Escape");
  assert.ok(!(await p.isVisible("#labClock")));
  console.log(
    "Crown drag, fine steps, winding, offline tutor, quiz, persistence, live motion and takeover passed",
  );
  // Exercise the service-mode transport without connecting to any real provider.
  let payload;
  await p.route("http://localhost:4173/**", async (r) => {
    if (r.request().url().endsWith("/api/watch")) {
      payload = r.request().postDataJSON();
      return r.fulfill({
        json: { answer: "测试导师已收到表冠状态", action: "none" },
      });
    }
    if (!r.request().isNavigationRequest()) return r.fulfill({ json: {} });
    const { readFileSync } = await import("node:fs");
    return r.fulfill({
      contentType: "text/html; charset=utf-8",
      body: readFileSync("dist/ATOM-M01.html", "utf8").replace(
        '<html lang="zh-CN">',
        '<html lang="zh-CN" data-watch-online>',
      ),
    });
  });
  await p.goto("http://localhost:4173/watch");
  await wait("#view[data-time]");
  await click("enterCrown");
  await click("setMode");
  await click("plus");
  await click("xray");
  await ask("当前传动路径是什么？");
  await wait("#answer:not(:empty)");
  assert.ok(validThread(payload.scene, payload.history));
  const data = describe(payload.scene).crown;
  assert.equal(data.手动调整分钟, 1);
  assert.match(data.传动路径, /拨针轮/);
  assert.equal(data.透视, true);
  assert.ok(describe(payload.scene).energy.模拟剩余秒 > 0);
  assert.match(await p.textContent("#answer"), /测试导师/);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await ask("把动力耗尽");
  await wait('#energyBox[data-level="empty"]');
  await ask("为什么停表了？");
  await wait("#answer:not(:empty)");
  assert.ok(validThread(payload.scene, payload.history));
  assert.equal(describe(payload.scene).energy.状态, "动力耗尽");
  assert.equal(payload.scene.running, false);
  assert.equal(payload.scene.energy.reserve, 0);
  await click("observe");
  await wait('#energyBox[data-level="low"]');
  await ask("还能走多久？");
  await wait("#answer:not(:empty)");
  assert.equal(payload.scene.running, true);
  assert.ok(
    payload.scene.energy.reserve > 0 && payload.scene.energy.reserve <= 60,
  );
  assert.equal(describe(payload.scene).energy.状态, "走时中");
  assert.deepEqual(errors, []);
  console.log("Mock watch transport and validated scene passed");
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `
    import {Group} from "three";
    import {calibre} from "./watch/calibre.js";
    import {rotate,crownState} from "./watch/crown.js";
    const c=calibre(new Group()),state=crownState();
    function sample(n,setting){
      state.setting=setting;state.pull=Number(setting);
      rotate(state,n);c.tick(9,state);
      const {minute,hour,small}=c.pickTargets;
      return [minute,hour,small,...c.rotors,c.fork,...c.works.wind,...c.works.set].map(o=>o.rotation.z);
    }
    window.samples=[sample(0,false),sample(1,false),sample(.5,true),sample(-.5,true)];
    const geo=c.mainspring.geometry;
    window.coils=[0,300,600].map(reserve=>{
      c.tick(9,{...state,reserve});
      const pos=geo.attributes.position, mid=(pos.count-4)/2;
      return [Math.hypot(pos.getX(mid),pos.getY(mid)),pos.getX(pos.count-4),pos.getY(pos.count-4)];
    });
  `,
    },
    bundle: true,
    write: false,
    loader: { ".hdr": "binary" },
  });
  await p.addScriptTag({ content: bundle.outputFiles[0].text });
  const [a, w, s, r] = await p.evaluate(() => window.samples);
  const [loose, half, tight] = await p.evaluate(() => window.coils);
  assert.ok(loose[0] > half[0] && half[0] > tight[0]);
  assert.deepEqual(loose.slice(1), tight.slice(1));
  assert.deepEqual(a.slice(0, 9), w.slice(0, 9));
  assert.ok(w.slice(9, 14).every((angle, i) => angle !== a[i + 9]));
  assert.deepEqual(w.slice(2, 14), s.slice(2, 14));
  assert.ok(s.slice(14).every((angle, i) => angle !== w[i + 14]));
  assert.ok(
    Math.abs(s[0] - w[0] + Math.PI) < 1e-8 &&
      Math.abs(s[1] - w[1] + Math.PI / 12) < 1e-8,
  );
  assert.deepEqual(w, r);
  console.log(
    "3D shaft separation, gear motion, reverse and 12:1 hands passed",
  );
} finally {
  await b.close();
}
