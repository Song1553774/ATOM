import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
const desktop = { width: 1440, height: 900 },
  phone = { width: 390, height: 844 };
const errors = [];
try {
  const p = await browser.newPage({
    offline: true,
    reducedMotion: "reduce",
    viewport: desktop,
  });
  p.setDefaultTimeout(16000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  const q = (s) => p.locator(s);
  async function seek(selector, value) {
    await q(selector).evaluate((el, value) => {
      el.value = value;
      el.dispatchEvent(new Event("input"));
    }, value);
  }
  async function shot(name) {
    await p.mouse.move(10, 110);
    await p.waitForTimeout(450);
    const issues = await p.evaluate(() => {
      const issues = [];
      for (const sel of [
        ".atlasBody",
        ".atScroll",
        ".atEntry",
        ".atFoot",
        ".atStrip",
      ]) {
        const el = document.querySelector(sel),
          b = el.getBoundingClientRect();
        if (
          b.left < -0.5 ||
          b.right > innerWidth + 0.5 ||
          b.bottom > innerHeight + 0.5 ||
          !b.width ||
          el.scrollWidth > el.clientWidth + 1
        )
          issues.push(sel);
      }
      return issues;
    });
    assert.deepEqual(issues, [], name);
    await p.screenshot({ path: "dist/atlas-" + name + ".png" });
  }
  async function checkPreview() {
    const canvas = q(".atFigure canvas");
    await canvas.waitFor();
    await q(".atlasPin:not([hidden]) span").waitFor();
    const pin = await q(".atlasPin span").boundingBox(),
      panel = await q(".atlasBody").boundingBox();
    assert.ok(pin.x + pin.width < panel.x);
    const pixels = () => canvas.evaluate((el) => el.toDataURL());
    const original = await pixels();
    await canvas.press("ArrowRight");
    await p.waitForTimeout(160);
    assert.ok(
      original !== (await pixels()),
      "rotation should change the actual pixels",
    );
    await canvas.dblclick();
    await p.mouse.move(12, 112);
    await p.waitForTimeout(230);
    assert.ok(original === (await pixels()), "reset should restore the part");
    await p.click(".atMore");
    await q(".atMenu button").first().waitFor();
    await p.keyboard.press("Escape");
    assert.ok(await q(".atMenu").isHidden());
    await p.click(".atSource");
    assert.ok(await q("#source").isVisible());
    await p.click(".atSource");
  }
  async function backAndForth() {
    const answer = await q("#answer").textContent();
    await p.click(".atBack");
    await q(".atOverview").waitFor();
    await p.click(".atResume");
    assert.equal(await q("#answer").textContent(), answer);
    assert.ok(await q("#answer").isVisible());
  }
  if (!process.argv.includes("--v12")) {
    await p.goto(pathToFileURL("dist/ATOM-M01.html").href);
    await q("#view[data-time]").waitFor();
    await p.waitForFunction(
      () =>
        parseFloat(document.querySelector("#reserveBadge").textContent) <= 59,
    );
    await seek("#progress", 100);
    await q('#view[data-t="0.1"]').waitFor();
    await seek("#progress", 50);
    await q('#view[data-t="0.05"]').waitFor();
    await p.waitForTimeout(320);
    await p.mouse.click(1043, 436);
    await q('#view[data-highlight="crown"]').waitFor();
    await p.click("#guide");
    await q("#guidePanel[open] .atFigure canvas").waitFor();
    assert.equal(await q("#guideTitle").innerText(), "表冠与柄轴");
    await shot("M01");
    await checkPreview();
    await q("#examples button").last().click();
    await q(".atFacts div").first().waitFor();
    assert.match(await q(".atFacts").innerText(), /合拢表扣/);
    assert.ok(
      (await q(".atFacts").innerText()).includes(
        await q("#reserveBadge").innerText(),
      ),
    );
    await shot("M01-answer");
    await backAndForth();
    await p.click("#observe");
    await q(".atScroll > details:not([hidden]) summary").click();
    assert.match(await q("#thread").innerText(), /拆装时，M01 会自动停表/);
    await p.click("#clearChat");
    assert.ok(await q(".atScroll > details").isHidden());
    await p.setViewportSize(phone);
    await shot("M01-mobile");
    await p.setViewportSize(desktop);
    await p.click(".atPlay");
    await q("#dtPanel").waitFor();
    assert.ok(await q("#guidePanel").isHidden());
    console.log("M01 preview, answer, history, mobile and guided steps passed");
  }
  if (!process.argv.includes("--m01")) {
    await p.goto(pathToFileURL("dist/ATOM-V12.html").href);
    await q('#stage[data-section="0"]').waitFor();
    await p.click("#cut");
    await p.click("#ask");
    await seek("#angle", 410);
    await p.waitForTimeout(1350);
    await p.mouse.click(592, 476);
    await q('#inspection[data-part="piston"]').waitFor({ state: "attached" });
    await q("#partQuestions .motionQuestion").waitFor();
    assert.match(await q("#context").innerText(), /8 缸 · 活塞/);
    await shot("V12");
    await checkPreview();
    await q("#partQuestions button").nth(1).click();
    await shot("V12-answer");
    const facts = await q(".atFacts").innerText();
    assert.match(facts, /410°/);
    await backAndForth();
    await p.setViewportSize(phone);
    await shot("V12-mobile");
    await p.setViewportSize(desktop);
    await seek("#angle", 610);
    await p.waitForTimeout(250);
    assert.equal(await q(".atFacts").innerText(), facts);
    await p.click("#fresh");
    await p.click(".atMore");
    await p.click('.atMenu [data-query*="七号"]');
    await q("#pair b").first().waitFor();
    await seek("#angle", 390);
    await q('#pair b:text("1 缸 · 390° · 进气")').waitFor();
    await shot("V12-pair");
    await p.click("#hideAI");
    await p.click("#expand");
    await p.click("#ask");
    await p.click("#fresh");
    await q(".atPlay").waitFor();
    const panel = await q("#assistant").boundingBox(),
      timeline = await q("#timeline").boundingBox();
    assert.ok(timeline.y >= panel.y + panel.height);
    await p.click(".atPlay");
    await q("#dtPanel").waitFor();
    console.log(
      "V12 preview, phase snapshot, mobile, pair and assembly controls passed",
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
