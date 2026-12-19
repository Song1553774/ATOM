import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
    offline: true,
  });
  const errors = [];
  page.on("pageerror", (err) => {
    errors.push(err);
    console.error(err);
  });
  await page.goto(pathToFileURL("dist/ATOM-V12.html").href);
  await page.waitForSelector("canvas");
  await page.locator("#play").click();
  await page.screenshot({ path: "dist/desktop.png" });
  await page.locator("#step").click();
  await page.waitForFunction(
    () => document.querySelector("#angle").value % 60 === 0,
  );
  await page.locator("#cylinders button").nth(2).click();
  await page.waitForSelector('#part:text("3 缸")');
  await page.click("#cut");
  await page.waitForTimeout(500);
  await page.screenshot({ path: "dist/cut.png" });
  await page.click("#expand");
  await page.waitForSelector("#expand.active");
  await page.waitForTimeout(1200);
  await page.screenshot({ path: "dist/open.png" });
  await page.click("#home");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1100);
  await page.screenshot({ path: "dist/mobile.png" });
  assert.equal(errors.length, 0);
  console.log("offline controls passed");
} finally {
  await browser.close();
}
