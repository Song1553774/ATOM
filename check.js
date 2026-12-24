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
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      errors.push(msg.text());
      console.error(msg.text());
    }
  });
  await page.goto(pathToFileURL("dist/ATOM-V12.html").href);
  await page.waitForSelector("canvas");
  await page.waitForSelector("body.screening");
  await page.waitForFunction(
    () => document.querySelector("#shot").value === "header",
  );
  await page.waitForTimeout(2400);
  await page.screenshot({ path: "dist/macro.png" });
  await page.waitForFunction(
    () => document.querySelector("#shot").value === "loom",
  );
  await page.waitForTimeout(2400);
  await page.screenshot({ path: "dist/loom.png" });
  await page.waitForSelector("body:not(.screening)", { timeout: 18000 });
  assert.equal(await page.inputValue("#shot"), "reset");
  await page.screenshot({ path: "dist/wide-end.png" });
  await page.click("#film");
  await page.waitForSelector("body.screening");
  await page.click("#film");
  await page.waitForSelector("body:not(.screening)");
  await page.click("#reset");
  await page.waitForTimeout(1200);
  await page.mouse.click(810, 352);
  await page.waitForSelector("#inspection:not([hidden])");
  assert.ok((await page.textContent("#material")).length > 0);
  assert.ok((await page.textContent("#role")).length > 0);
  await page.waitForTimeout(1300);
  await page.screenshot({ path: "dist/inspect.png" });
  await page.click("#dismiss");
  await page.waitForTimeout(400);
  await page.click("#reset");
  await page.locator("#play").click();
  await page.selectOption("#theme", "lab");
  await page.waitForTimeout(1100);
  await page.mouse.move(880, 380);
  for (let i = 0; i < 9; i++) await page.mouse.wheel(0, 900);
  await page.waitForTimeout(400);
  await page.screenshot({ path: "dist/distant.png" });
  await page.click("#reset");
  await page.waitForTimeout(1100);

  const scrub = async (a) => {
    await page.locator("#angle").evaluate((el, v) => {
      el.value = v;
      el.dispatchEvent(new Event("input"));
    }, a);
    await page.waitForFunction(
      (v) => document.querySelector("#deg").textContent === v + "°",
      a,
    );
  };
  await scrub(35);
  await page.selectOption("#theme", "obsidian");
  await page.waitForTimeout(300);
  await page.screenshot({ path: "dist/desktop.png" });
  for (const [theme, shot] of [
    ["studio", "header"],
    ["gallery", "intake"],
    ["lab", "drive"],
  ]) {
    await page.selectOption("#theme", theme);
    await page.selectOption("#shot", shot);
    await page.waitForTimeout(1250);
    await page.screenshot({ path: "dist/" + shot + ".png" });
  }
  await page.selectOption("#shot", "reset");
  await page.click("#monitor");
  assert.equal(await page.locator("#cylinders button").count(), 12);
  for (let n = 1; n <= 12; n++) {
    await page
      .locator("#cylinders button")
      .nth(n - 1)
      .click();
    await page.waitForFunction(
      (n) => document.querySelector("#part").textContent.startsWith(n + " 缸"),
      n,
    );
  }
  await scrub(720);
  await page.click("#step");
  await page.waitForFunction(
    () => document.querySelector("#deg").textContent === "60°",
  );
  await scrub(35);
  await page.locator("#step").click();
  await page.waitForFunction(
    () => document.querySelector("#angle").value % 60 === 0,
  );
  await page.locator("#cylinders button").nth(2).click();
  await page.waitForSelector('#part:text("3 缸")');
  await page.click("#cut");
  await scrub(95);
  await page.waitForTimeout(500);
  await page.screenshot({ path: "dist/cut.png" });
  await page.selectOption("#theme", "obsidian");
  for (const [i, view] of [
    "pistonDetail",
    "camDetail",
    "rodDetail",
  ].entries()) {
    await page.selectOption("#shot", view);
    await page
      .locator("#cylinders button")
      .nth(i === 1 ? 2 : 7)
      .click();
    await scrub(95);
    await page.waitForTimeout(1450);
    assert.equal(await page.inputValue("#shot"), view);
    await page.screenshot({ path: "dist/" + view + ".png" });
    await scrub(420);
    await scrub(95);
  }
  await page.selectOption("#theme", "lab");
  await page.selectOption("#shot", "header");
  await page.waitForSelector("#cut.active");
  await page.click("#expand");
  assert.equal(
    await page
      .locator('#shot option[value="rodDetail"]')
      .evaluate((el) => el.hidden),
    true,
  );
  const progress = async (n) =>
    page.locator("#timeline").evaluate((el, n) => {
      el.value = n;
      el.dispatchEvent(new Event("input"));
    }, n);
  await progress(4.5);
  await page.click("#macro");
  await page.waitForSelector("#fine");
  const turn = async (value) =>
    page.locator("#turn").evaluate((el, n) => {
      el.value = n;
      el.dispatchEvent(new Event("input"));
    }, value);
  await turn(700);
  await page.click("#extract");
  await page.waitForSelector('#boltState:text("已离孔")');
  assert.equal(await page.locator("#load").evaluate((el) => el.value), 0);
  await page.waitForTimeout(1450);
  await page.screenshot({ path: "dist/bolt.png" });
  await turn(200);
  await page.click("#fasten");
  await page.waitForSelector('#boltState:text("已紧固")');
  assert.equal(await page.locator("#load").evaluate((el) => el.value), 1);
  await page.click("#dismiss");
  await progress(5);
  await page.click("#next");
  await page.waitForFunction(
    () => document.querySelector("#timeline").value === "6",
  );
  await page.click("#back");
  await page.waitForFunction(
    () => document.querySelector("#timeline").value === "5",
  );
  await progress(8);
  await page.selectOption("#shot", "loom");
  await page.waitForSelector("#expand.active");
  await page.waitForTimeout(1800);
  await page.screenshot({ path: "dist/expanded-loom.png" });
  await page.selectOption("#shot", "reset");
  await page.waitForSelector("#expand.active");
  await page.waitForTimeout(1200);
  await page.screenshot({ path: "dist/open.png" });

  for (const [step, label] of [
    [8, "凸轮轴"],
    [9, "气门弹簧"],
    [11, "连杆大头盖"],
    [12, "活塞"],
    [13, "活塞销"],
    [14, "连杆"],
    [15, "主轴承盖"],
    [16, "曲轴"],
  ]) {
    await page.selectOption("#jump", String(step));
    await page.waitForFunction(
      (n) => Number(document.querySelector("#timeline").value) === n,
      step,
    );
    await page.click("#float");
    await page.waitForSelector('#float:text("返回装配")');
    assert.ok((await page.innerText("#name")).includes(label));
    if (step === 16) {
      await page.waitForTimeout(1450);
      await page.screenshot({ path: "dist/crank.jpg" });
    }
    await page.keyboard.press("Escape");
    await page.waitForSelector("#inspection", { state: "hidden" });
  }
  await page.click("#lines");
  assert.equal(await page.getAttribute("#lines", "aria-pressed"), "false");
  await page.click("#lines");
  await page.click("#back");
  await page.waitForFunction(
    () => document.querySelector("#timeline").value === "15",
  );
  await page.selectOption("#jump", "12");
  await page.waitForTimeout(1750);
  await page.screenshot({ path: "dist/pistons.jpg" });
  await progress(0.2);
  await page.click("#reverse");
  await page.waitForFunction(
    () => document.querySelector("#timeline").value === "0",
  );
  await page.click("#home");
  // The assistant must use the same crank angle and assembly controls as manual input.
  await page.click("#ask");
  const ask = async (text) => {
    await page.fill("#question", text);
    await page.press("#question", "Enter");
  };
  await ask("为什么一号气缸和七号气缸的运动状态不同？");
  await page.waitForSelector("#cut.active");
  await scrub(390);
  await page.waitForSelector('#pair b:text("1 缸 · 390° · 进气")');
  assert.match(await page.innerText("#pair"), /7 缸 · 330° · 排气/);
  assert.match(await page.innerText("#pair"), /进气门 25%/);
  assert.match(await page.innerText("#pair"), /排气门 25%/);
  assert.equal(await page.locator("#pins span:visible").count(), 2);
  await page.waitForTimeout(1450);
  await page.screenshot({ path: "dist/ai-pair.png" });
  await ask("查看十三缸活塞");
  await page.waitForSelector('#answer:text("无法确认目标")');
  assert.equal(await page.inputValue("#angle"), "390");
  await ask("查看三缸活塞销");
  await page.waitForSelector("#expand.active");
  await page.waitForFunction(
    () => +document.getElementById("timeline").value > 0,
  );
  await page.click("#auto");
  await page.waitForSelector('#auto:text("继续")');
  const stopped = await page.inputValue("#timeline");
  await ask("播放");
  await page.waitForSelector('#answer:text("请先回装")');
  assert.equal(await page.inputValue("#timeline"), stopped);
  await page.selectOption("#jump", "11");
  await ask("帮我拆到活塞连杆组，解释连杆的作用。");
  await page.waitForSelector('#context:text("3 缸 · 连杆")');
  assert.equal(await page.inputValue("#timeline"), "12");
  await page.waitForSelector('#float:text("返回装配")');
  assert.match(await page.innerText("#answer"), /曲柄销/);
  await page.waitForTimeout(1400);
  await page.screenshot({ path: "dist/ai-rod.png" });
  await ask("回装");
  await page.waitForSelector("#home.active");
  await page.click("#hideAI");
  await page.waitForTimeout(1750);
  await page.click("#orbit");
  await page.waitForSelector("#orbit.active");
  await page.waitForTimeout(300);
  await page.click("#top");
  await page.waitForSelector("#orbit:not(.active)");
  await page.waitForTimeout(1100);
  await page.screenshot({ path: "dist/top.png" });
  await page.click("#reset");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1100);
  await page.screenshot({ path: "dist/mobile.png" });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  await page.click("#help");
  await page.waitForSelector("dialog[open]");
  await page.click("#close");
  await page.click("#ask");
  await ask('比较1和7缸');
  await page.waitForSelector("#pair b");
  await page.waitForTimeout(1500);
  await page.screenshot({ path: "dist/ai-phone.png" });
  assert.ok(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        document.querySelector("#assistant").getBoundingClientRect().top >=
          document.querySelector("canvas").getBoundingClientRect().bottom,
    ),
  );
  assert.equal(errors.length, 0);
  console.log("offline controls passed");
} finally {
  await browser.close();
}
