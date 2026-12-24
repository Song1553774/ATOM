// Keep the V12 result when an M01 observation is interrupted, skipped or repeated.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
const browser = await chromium.launch({ channel: "msedge" });
const errors = [];
try {
  const p = await browser.newPage({
    offline: true,
    reducedMotion: "reduce",
    viewport: { width: 390, height: 844 },
  });
  p.setDefaultTimeout(45000);
  p.on("pageerror", (e) => errors.push(e.message));
  const click = (id) => p.locator("#pr-" + id).click();
  await p.goto(pathToFileURL("dist/ATOM.html").href + "#challenge");
  await click("yes");
  for (let i = 0; i < 4; i++) await click("sample");
  await click("burn");
  await click("next");
  const turn = async () => {
    await click("no");
    await click("empty");
    await click("adjust");
    await click("wind");
    await click("seconds");
    await p.waitForSelector("#pr-next:enabled");
  };
  await turn();
  await p.evaluate(() => {
    document.querySelector("#pr-next").click();
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await p.waitForSelector("#prError");
  assert.match(await p.innerText("#prError"), /中断/);
  await click("skipTransfer");
  await p.waitForSelector("#prPaper", { state: "attached" });
  assert.match(await p.textContent("#prPaper"), /已跳过/);
  await click("m01");
  await click("m01");
  await turn();
  await click("next");
  await click("submitTransfer");
  assert.match(await p.innerText("#prMissing"), /依据/);
  await click("skipTransfer");
  await p.waitForSelector("#prPaper", { state: "attached" });
  const r = await p.textContent("#prPaper");
  assert.match(r, /7 缸/);
  assert.match(r, /A 组/);
  assert.match(r, /B 组/);
  assert.match(r, /未作答/);
  assert.equal(await p.locator("iframe").count(), 0);
  assert.equal(
    await p
      .locator("#prPanel")
      .evaluate((el) => el.scrollWidth > el.clientWidth + 1),
    false,
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS interrupted sampling, skip, retake M01, missing answer, both windows, V12 preserved",
  );
} finally {
  await browser.close();
}
