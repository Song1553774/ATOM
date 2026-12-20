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
      (await list.first().innerText()) !== first[0]
    )
      break;
  }
  assert.equal(await list.count(), 3);
  assert.notEqual(await list.first().innerText(), first[0]);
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
  assert.deepEqual(errors, []);
  console.log(first, await list.allTextContents());
} finally {
  await b.close();
}
