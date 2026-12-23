import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({
    offline: true,
    reducedMotion: "reduce",
    viewport: { width: 1366, height: 768 },
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.goto(pathToFileURL("dist/ATOM-V12.html").href);
  await p.waitForSelector('#stage[data-section="0"]');
  const line = p.locator("#selectionLine");
  const card = p.locator("#inspection");
  const point = () => p.locator("#selectionLine circle").evaluate((circle) =>
    [circle.cx.baseVal.value, circle.cy.baseVal.value]);
  const pick = async (x, y) => {
    await p.mouse.click(x, y);
    await card.waitFor();
    assert.ok(!(await p.isVisible("#assistant")));
  };
  const seek = async (angle) => {
    await p.locator("#angle").evaluate((el, a) => {
      el.value = a;
      el.dispatchEvent(new Event("input"));
    }, angle);
    await p.waitForFunction((a) => document.querySelector("#deg").textContent === a + "°", angle);
  };
  await pick(810, 352);
  await line.waitFor();
  assert.equal(await card.getAttribute("data-part"), "cover");
  const first = await point();
  const angle = await p.inputValue("#angle");
  await p.waitForFunction((a) => document.querySelector("#angle").value !== a, angle);
  assert.deepEqual(await point(), first, "a static hit must not trigger a camera move");
  await p.mouse.move(810, 352);
  await p.mouse.down();
  await p.mouse.move(870, 360, { steps: 5 });
  await p.mouse.up();
  assert.notDeepEqual(await point(), first);
  await p.keyboard.press("Escape");
  await card.waitFor({ state: "hidden" });
  await p.click("#cut");
  await p.waitForSelector('#stage[data-section="1"]');
  await seek(66);
  await p.waitForTimeout(1500);
  await pick(755, 352);
  await line.waitFor();
  assert.equal(await card.getAttribute("data-part"), "piston");
  const start = await point();
  await seek(135);
  assert.ok(Math.abs((await point())[1] - start[1]) > 2);
  await p.screenshot({ path: "dist/v12-piston-selection.png" });
  await p.click("#partZoom");
  await p.waitForSelector("#inspection.docked");
  assert.equal(await p.inputValue("#angle"), "135");
  await p.click("#dismiss");
  await p.click("#home");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1500);
  await pick(195, 390);
  assert.ok(await p.isVisible("#inspection.docked"));
  const box = await card.boundingBox(), footer = await p.locator("footer").boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 390 && box.y + box.height <= footer.y);
  await p.click("#askPart");
  await p.waitForSelector("#partQuestions button");
  assert.ok(!(await card.isVisible()));
  assert.deepEqual(errors, []);
  console.log("V12 selection, camera, moving pin, zoom, mobile and tutor passed");
} finally {
  await browser.close();
}
