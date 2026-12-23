import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    offline: true,
    viewport: { width: 800, height: 540 },
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text().slice(0, 300));
  });
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  const wait = (selector) =>
    p.waitForSelector("#view" + selector, { timeout: 120000 });
  const dataset = () =>
    p.locator("#view").evaluate((el) => ({ ...el.dataset }));
  const click = (id) => p.locator("#" + id).evaluate((el) => el.click());
  await p.goto(pathToFileURL("dist/ATOM-M01.html").href);
  await wait('[data-t="0"]');
  await p.click("#film");
  await wait('[data-state="opening"]');
  const frozen = (await dataset()).time;
  await wait('[data-t="1"][data-state="closing"]');
  assert.equal((await dataset()).time, frozen);
  await wait('[data-t="0"][data-state="still"]');
  assert.ok(+(await dataset()).time > +frozen);
  assert.equal(await p.textContent("#step"), "恢复走时");
  await click("explode");
  await p.waitForFunction(
    () => +document.querySelector("#view").dataset.t > 0.32,
  );
  await click("home");
  await wait('[data-state="closing"]');
  await wait('[data-t="0"]');
  await click("run");
  await p.waitForSelector('#run[aria-pressed="false"]');
  const stopped = (await dataset()).time;
  await click("film");
  await p.waitForFunction(() => +document.querySelector("#view").dataset.t > 0.07);
  await click("action");
  await wait('[data-state="still"]');
  await p.locator("#progress").evaluate(el => {
    el.value = "690";
    el.dispatchEvent(new Event("input"));
  });
  await wait('[data-t="0.69"]');
  await click("restore");
  await wait('[data-t="0"][data-state="still"]');
  assert.equal((await dataset()).time, stopped);
  await p.selectOption("select", "power");
  await p.waitForFunction(() => document.querySelector("#step").textContent === "二轮");
  assert.equal((await dataset()).time, stopped);
  await click("reset");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await click("film");
  await wait('[data-t="0"][data-state="still"]');
  await click("cut");
  await wait('[data-t="0.64"]');
  await click("strap");
  await wait('[data-links="false"]');
  await p.setViewportSize({ width: 390, height: 844 });
  await p.selectOption("select", "clasp");
  await wait('[data-links="true"][data-t="0"]');
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  assert.deepEqual(errors, []);
  console.log("M01 offline film, freeze, reverse, cut, mobile clasp passed");
} finally {
  await b.close();
}
