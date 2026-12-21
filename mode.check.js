import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const b = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    viewport: { width: 1366, height: 768 },
    offline: true,
  });
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.error(e);
  });
  await p.goto(pathToFileURL("dist/ATOM-V12.html").href);

  const sectioned = () =>
    p.evaluate(() => document.body.classList.contains("sectioned"));
  const active = (id) =>
    p.evaluate(
      (x) => document.getElementById(x).classList.contains("active"),
      id,
    );
  const animations = () =>
    p.evaluate(
      () =>
        document.querySelector("#stage canvas")?.getAnimations().length ?? 0,
    );
  const canvasOpacity = () =>
    p.evaluate(
      () =>
        parseFloat(
          getComputedStyle(document.querySelector("#stage canvas")).opacity,
        ),
    );
  const markerTransition = () =>
    p.evaluate(
      () => getComputedStyle(document.querySelector("#marker")).transitionDuration,
    );

  assert.equal(await sectioned(), false);
  assert.equal(await active("home"), true);

  // 进入剖视：画布淡入过渡启动、sectioned 与活动按钮即时切换。
  await p.click("#cut");
  assert.equal(await sectioned(), true);
  assert.equal(await active("cut"), true);
  assert.ok((await animations()) >= 1, "entering cut must start a transition");
  await p.screenshot({ path: "dist/review-010/cut-during.png" });
  await p.waitForTimeout(950);
  assert.ok(
    Math.abs((await canvasOpacity()) - 1) < 0.001,
    "canvas opacity returns to 1 after the cut transition",
  );
  await p.screenshot({ path: "dist/review-010/cut-after.png" });

  // 离开剖视回整机：同样起过渡，sectioned 清除。
  await p.click("#home");
  assert.equal(await sectioned(), false);
  assert.equal(await active("home"), true);
  assert.ok((await animations()) >= 1, "leaving cut must start a transition");

  // 整机 -> 拆解：拆解面板出现、样式类还原；拆解 -> 整机：面板收起。
  await p.click("#expand");
  assert.equal(await sectioned(), false);
  assert.equal(await active("expand"), true);
  assert.equal(await p.locator("#procedure").isVisible(), true);
  await p.screenshot({ path: "dist/review-010/expand.png" });
  await p.click("#home");
  assert.equal(await active("home"), true);
  assert.equal(await p.locator("#procedure").isVisible(), false);
  await p.waitForTimeout(700);

  // 剖视相关 DOM 元素带配色过渡。
  assert.notEqual(await markerTransition(), "0s");

  // 减少动态效果：剖视仍切换，但不起画布动画，也不带 CSS 过渡。
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.click("#cut");
  assert.equal(await sectioned(), true);
  assert.equal(await animations(), 0);
  assert.equal(await markerTransition(), "0s");
  await p.click("#home");
  assert.equal(await sectioned(), false);

  assert.equal(errors.length, 0, "page errors: " + errors.join("; "));
  console.log("mode transitions passed");
} finally {
  await b.close();
}
