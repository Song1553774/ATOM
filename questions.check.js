import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const b = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    offline: true,
    reducedMotion: "reduce",
    viewport: { width: 1366, height: 768 },
  });
  p.setDefaultTimeout(7000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e));
  await p.goto(pathToFileURL("dist/ATOM-V12.html").href);
  await p.waitForTimeout(1200);
  await p.mouse.click(810, 352);
  await p.click("#askPart");
  const list = p.locator("#partQuestions button");
  await list.first().waitFor();
  assert.equal(await list.count(), 3);
  const first = await list.allTextContents();
  await p.locator("#angle").evaluate((el) => {
    el.value = 410;
    el.dispatchEvent(new Event("input"));
  });
  await p.waitForFunction(() =>
    document
      .querySelector("#partQuestions button")
      .textContent.includes("进气"),
  );
  assert.equal(await list.count(), 3);
  await p.fill("#question", "它是什么材料？");
  await list.nth(1).click();
  assert.equal(await p.inputValue("#question"), "它是什么材料？");
  await p.press("#question", "Enter");
  assert.ok(
    (await p.innerText("#answer")).includes(await p.textContent("#material")),
  );
  await p.waitForTimeout(1100);
  await p.screenshot({ path: "dist/questions.png" });
  for (const [x, y] of [
    [760, 291],
    [830, 410],
    [868, 331],
    [700, 349],
    [916, 370],
  ]) {
    await p.mouse.click(x, y);
    await p.waitForTimeout(250);
    if (
      (await list.count()) === 3 &&
      (await list.nth(1).innerText()) !== first[1]
    )
      break;
  }
  assert.equal(await list.count(), 3);
  assert.notDeepEqual(await list.allTextContents(), first);
  await list.first().click();
  assert.ok(
    (await p.innerText("#answer")).includes(
      (await p.textContent("#name")).split(" · ").at(-1),
    ),
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(750);
  await p.screenshot({ path: "dist/questions-mobile.png" });
  assert.equal(await list.count(), 3);
  await p.setViewportSize({ width: 1366, height: 768 });
  await p.fill("#question", "保留草稿");
  await p.click(".motionQuestion");
  await p.locator("#strokeGuide:not([hidden])").waitFor();
  assert.ok(await p.isVisible("#cut.active"));
  assert.match(await p.innerText("#sgStage"), /冲程/);
  assert.ok(await p.isVisible("#sgMarks"));
  assert.match(await p.innerText("#sgCylinder"), /缸/);
  assert.equal(await p.inputValue("#question"), "保留草稿");
  const angle = await p.inputValue("#angle");
  await p.waitForTimeout(1400);
  assert.notEqual(await p.inputValue("#angle"), angle);
  await p.screenshot({ path: "dist/part-demo.png" });
  await p.getByRole("button", { name: "停止演示" }).click();
  assert.ok(await p.isVisible("#assistant"));
  assert.equal(await p.inputValue("#question"), "保留草稿");
  const paused = await p.inputValue("#angle");
  await p.waitForTimeout(450);
  assert.equal(await p.inputValue("#angle"), paused);
  assert.deepEqual(errors, []);
  console.log("part selection, phase changes, drafts, motion and stop passed");
} finally {
  await b.close();
}
