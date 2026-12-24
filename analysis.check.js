import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];
try {
  for (const model of ["V12", "M01"]) {
    const watch = model === "M01";
    const p = await browser.newPage({
      offline: true,
      viewport: { width: 1366, height: 768 },
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(12000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    await p.goto(
      pathToFileURL("dist/ATOM.html").href + "#" + model.toLowerCase(),
    );
    const ui = p.frameLocator("#viewer iframe");
    const q = (selector) => ui.locator(selector);
    await q(watch ? "#view[data-time]" : "#stage[data-section]").waitFor();
    async function ask(field, text) {
      await q(field).fill(text);
      await q(field).press("Enter");
    }
    await ask(
      "#homeTutor .htAsk input",
      watch ? "摆轮为什么会振动？" : "活塞为什么会上来？",
    );
    const quick = q(".htExchange .aiTrace");
    assert.equal(await quick.count(), 1, "inline analysis");
    await quick.locator("summary").click();
    assert.match(await quick.innerText(), watch ? /摆轮/ : /排气|压缩/);
    await quick.locator("summary").click();
    await p.screenshot({ path: "dist/analysis-" + model + "-inline.png" });
    if (!watch) {
      await ask("#homeTutor .htAsk input", "第三缸失火后活塞还动吗？");
      await quick.locator("summary").click();
      assert.match(await quick.innerText(), /3 缸.*同一转角/);
      assert.match(await quick.innerText(), /60°.*120°/);
    }
    await q(watch ? "#guide" : "#ask").click();
    const field = watch ? "#query" : "#question";
    await ask(field, watch ? "还能走多久？" : "曲轴为什么要有配重？");
    const trace = q(".atAnswer .aiTrace");
    await trace.waitFor();
    assert.match(await trace.innerText(), watch ? /储备\s*[\d.]+%/ : /曲轴.*°/);
    assert.match(await q("#answer").innerText(), watch ? /剩余/ : /配重/);
    assert.equal((await trace.locator(".aiStep").count()) >= 2, true);
    await p.screenshot({ path: "dist/analysis-" + model + ".png" });
    await ask(field, watch ? "摆轮为什么会振动？" : "现在是什么冲程？");
    assert.equal(await trace.count(), 1);
    assert.match(await trace.innerText(), watch ? /摆轮/ : /进气门/);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(350);
    assert.ok(
      await trace.evaluate(
        (el) =>
          el.scrollWidth <= el.clientWidth + 1 &&
          el.getBoundingClientRect().right <= innerWidth,
      ),
    );
    await p.screenshot({ path: "dist/analysis-" + model + "-phone.png" });
    if (!watch) {
      await p.setViewportSize({ width: 1366, height: 768 });
      await ask(field, "十缸做功时一缸也能做功吗");
      assert.match(await trace.innerText(), /重叠 120°/);
      await p.screenshot({ path: "dist/analysis-cylinder.png" });
      await q("#hideAI").click();
      await q("#lab").click();
      await q("#startLesson").click();
      await q("#responses").getByText("活塞会停", { exact: true }).click();
      const plan = q("#lesson .aiTrace");
      await plan.locator("summary").click();
      assert.match(await plan.innerText(), /规划观测/);
      await p.screenshot({ path: "dist/analysis-lab.png" });
    }
    await p.close();
    console.log(model, "offline full, inline, follow-up and mobile passed");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
