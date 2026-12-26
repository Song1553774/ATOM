import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage({
    offline: true,
    reducedMotion: "reduce",
  });
  const model = page.frameLocator("#viewer iframe");
  const click = (id) => model.locator("#" + id).click();
  const problems = [];
  async function check(width, height, pairs, fits = []) {
    await page.setViewportSize({ width, height });
    const issues = await model.locator("body").evaluate(
      (body, { pairs, fits }) => {
        const failures = [];
        const find = (s) => body.querySelector(s);
        for (const [a, b] of pairs) {
          const r = find(a).getBoundingClientRect();
          const s = find(b).getBoundingClientRect();
          if (!r.width || !s.width) failures.push(`未显示 ${a} 或 ${b}`);
          else if (
            Math.min(r.right, s.right) > Math.max(r.left, s.left) + 1 &&
            Math.min(r.bottom, s.bottom) > Math.max(r.top, s.top) + 1
          )
            failures.push(`${a} 遮挡 ${b}`);
        }
        for (const selector of fits) {
          const el = find(selector);
          if (el.scrollWidth > el.clientWidth + 1)
            failures.push(selector + " 横向溢出");
        }
        return failures;
      },
      { pairs, fits },
    );
    for (const issue of issues) problems.push(`${width}×${height} ${issue}`);
  }

  await page.goto(pathToFileURL("dist/ATOM.html").href + "#v12");
  await model.locator("#modelNav").waitFor();
  await page.setViewportSize({ width: 901, height: 600 });
  const cylindersVisible = await model
    .locator("#cylinders")
    .evaluate(
      (grid) =>
        grid.getBoundingClientRect().bottom <=
        grid.closest("section").getBoundingClientRect().bottom,
    );
  if (!cylindersVisible) problems.push("选缸按钮被侧栏裁切");
  await check(
    320,
    568,
    [
      ["section > h2", "#startHero"],
      ["#startHero", "#stage"],
    ],
    [".director"],
  );
  assert.equal(
    await model.locator(".heroQuestion").isVisible(),
    false,
    "自由探索隐藏实验问题",
  );
  assert.equal(
    await model.locator("#openReport").isVisible(),
    false,
    "自由探索隐藏实验报告",
  );
  await click("help");
  await check(320, 568, [["dialog[open] h2", "dialog[open] p"]]);
  await click("close");
  await page.setViewportSize({ width: 390, height: 844 });
  await click("ask");
  await model.locator("#question").fill("比较1和7缸");
  await model.locator("#question").press("Enter");
  await model.locator("#pair b").first().waitFor();
  await check(390, 844, [["#tools", "#assistant"]], ["#assistant"]);
  if (
    await model
      .locator("#assistant")
      .evaluate((panel) => panel.scrollHeight > panel.clientHeight + 1)
  )
    problems.push("双缸对比时导师面板不能完整显示输入栏");
  await click("hideAI");
  await page.setViewportSize({ width: 320, height: 568 });
  await click("lab");
  await click("failed");
  for (const width of [320, 375, 390, 768]) {
    await check(
      width,
      844,
      [
        ["#academyLab", "#failed"],
        ["#startLesson", "#labState"],
        ["#tools", "#labPanel"],
        ["#modelNav", "#openReport"],
        ["#openReport", "#ask"],
      ],
      ["#labPanel"],
    );
  }
  await check(1250, 768, [["nav", "#help"]]);
  await check(901, 600, [["#tools", "#pulsePanel"]]);
  await click("switchLab");
  for (const width of [320, 390, 901]) {
    await check(
      width,
      width === 320 ? 568 : 844,
      [
        ["#startLesson", "#labTarget"],
        ["#academyLab", "#switchLab"],
        ...(width === 320 ? [["#referenceNote", "#stage canvas"]] : []),
      ],
      ["#labPanel", "#compareTracks"],
    );
  }

  await model.locator("#modelNav button").last().click();
  await model.locator("#guide").waitFor();
  for (const [width, height] of [
    [320, 568],
    [480, 320],
    [900, 1100],
    [1100, 580],
    [1366, 768],
  ]) {
    // The desktop home tutor takes the place of the compact watch intro.
    const intro = width >= 901 && height >= 580 ? "#homeTutor" : "aside";
    await check(
      width,
      height,
      [
        ["#modelNav", "nav"],
        ["nav", ".tools"],
        ["#modelNav", intro],
        ["nav", intro],
      ],
      ["header"],
    );
  }
  await click("enterCrown");
  for (const width of [320, 390, 810, 901, 1151, 1366]) {
    await check(
      width,
      768,
      [
        ["#modelNav", "#openReport"],
        ["nav", "#openReport"],
        ["#openReport", "#guide"],
      ],
      ["header"],
    );
  }
  assert.deepEqual(problems, []);
  console.log("PASS V12 and M01 responsive layout");
} finally {
  await browser.close();
}
