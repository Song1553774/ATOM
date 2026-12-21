import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build } from "esbuild";

// ——— TASK-012 构建体积对比：有曲线 vs 无曲线（stub charts.js）————————
const read = (f) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");
const stub = {
  name: "stub-charts",
  setup(b) {
    b.onResolve({ filter: /^\.\/charts\.js$/ }, () => ({
      path: "charts-stub",
      namespace: "stub",
    }));
    b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({
      contents: "export function mountCharts() { return null; }",
      loader: "js",
    }));
  },
};
async function bundleSize(withCharts) {
  const result = await build({
    entryPoints: ["app.js"],
    bundle: true,
    loader: { ".hdr": "binary" },
    minify: true,
    write: false,
    plugins: withCharts ? [] : [stub],
  });
  return result.outputFiles[0].text.length;
}
const sizeFull = await bundleSize(true);
const sizeStub = await bundleSize(false);
const htmlSize = read("index.html")
  .replace("CSS_HERE", () => read("style.css"))
  .replace("JS_HERE", () => "x").length;
const htmlFull = htmlSize + sizeFull;
const htmlStub = htmlSize + sizeStub;
console.log(
  "构建体积：有曲线 " +
    (htmlFull / 1024).toFixed(1) +
    " KB / 无曲线 " +
    (htmlStub / 1024).toFixed(1) +
    " KB / 增量 " +
    ((htmlFull - htmlStub) / 1024).toFixed(1) +
    " KB",
);

// ——— 浏览器交互与帧耗时对比 ——————————————————————————
const b = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    viewport: { width: 1366, height: 768 },
    offline: true,
  });
  p.setDefaultTimeout(10000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e));
  await p.goto(pathToFileURL("dist/ATOM-V12.html").href);

  const read = () => p.evaluate(() => window.ATOMLab.read());
  const frameMs = () =>
    p.evaluate(async () => {
      const times = [];
      let last = performance.now();
      for (let i = 0; i < 90; i++) {
        await new Promise((r) => requestAnimationFrame(r));
        const now = performance.now();
        times.push(now - last);
        last = now;
      }
      return times.reduce((a, x) => a + x, 0) / times.length;
    });

  await p.click("#lab");
  assert.equal((await read()).active, true);
  // 默认收起：图表未创建
  assert.equal(await p.locator("#charts canvas").count(), 0);
  const frameClosed = await frameMs();

  await p.click("#chartsFold summary");
  await p.waitForTimeout(200);
  assert.ok(await p.locator("#charts .uplot").isVisible());
  assert.ok((await p.locator("#charts canvas").count()) >= 1);
  assert.ok(
    (await p.textContent("#chartsReadout")).includes("7 缸"),
  );
  const frameOpen = await frameMs();

  // 键盘微调：先暂停（进入实验默认在播放）；首按用于停掉慢放 demo，再验证差值
  await p.click("#play");
  assert.equal((await read()).playing, false);
  await p.focus("#charts");
  await p.keyboard.press("ArrowRight");
  const k1 = await read();
  await p.keyboard.press("ArrowLeft");
  assert.equal((await read()).angle, k1.angle - 1);
  await p.keyboard.press("Shift+ArrowLeft");
  assert.equal((await read()).angle, k1.angle - 11);
  assert.equal((await read()).playing, false);

  // 拖图：从左端拖到右端，游标停 ≤720，不跳回左端；机械状态 720° 与 0° 一致
  const box = await p.locator("#charts .u-over").boundingBox();
  const dragY = box.y + 40; // 避开面板底部被页面页脚覆盖的区域
  const mx = (x) => p.mouse.move(x, dragY);
  await mx(box.x + 10);
  await p.mouse.down();
  await mx(box.x + box.width - 10);
  await p.mouse.up();
  const dragged = await read();
  assert.ok(dragged.angle >= 650, "拖到右端应接近 720°，实际 " + dragged.angle);
  await p.focus("#charts"); // 拖拽后焦点可能离开图表，键盘微调前重新聚焦
  assert.equal(dragged.playing, false);
  // 从右端推进到 720°，再逐度回到 0°：验证 720° 与 0° 机械状态一致且不跳回左端
  for (let i = 0; i < 4; i++) await p.keyboard.press("Shift+ArrowRight");
  const atEnd = await read();
  assert.equal(atEnd.angle, 720, "右端应收敛到 720°，实际 " + atEnd.angle);
  await p.focus("#charts");
  while ((await read()).angle > 0) await p.keyboard.press("ArrowLeft");
  const at0 = await read();
  assert.equal(at0.angle, 0);
  assert.ok(Math.abs(at0.pin - atEnd.pin) < 1e-12, "720° 与 0° 机械位置应一致");
  assert.equal(at0.phase, atEnd.phase);

  // 播放时游标同步（读数跟踪当前角）
  await p.click("#play");
  await p.waitForFunction(() => window.ATOMLab.read().playing);
  await p.waitForFunction(() => window.ATOMLab.read().angle > 0);
  await p.waitForTimeout(200);
  await p.evaluate(() => window.ATOMLab.command({ action: "pause" }));
  const now = await read();
  assert.ok(
    (await p.textContent("#chartsReadout")).includes(Math.round(now.angle) + "°"),
    "读数未同步到当前角 " + now.angle,
  );

  // 换缸：1 2 直接到 12 缸（点火顺序 8 在大数字位），读数与曲线目标更新
  await p.keyboard.type("12");
  assert.equal((await read()).target, 12);
  assert.ok((await p.textContent("#chartsReadout")).includes("12 缸"));
  await p.keyboard.press("7");
  assert.equal((await read()).target, 7);

  // 退出再进入：不多重绑定（canvas 不重复，方向键每次只移 1°）
  await p.click("#lab");
  assert.equal((await read()).active, false);
  assert.equal(await p.locator("#charts canvas").count(), 0);
  await p.click("#lab");
  assert.equal((await read()).active, true);
  await p.click("#chartsFold summary");
  await p.waitForTimeout(200);
  assert.ok((await p.locator("#charts canvas").count()) >= 1);
  assert.equal(await p.locator("#charts .uplot").count(), 1);
  await p.focus("#charts");
  await p.keyboard.press("ArrowRight"); // 停掉重进后的慢放
  const base = await read();
  await p.keyboard.press("ArrowLeft");
  assert.equal((await read()).angle, base.angle - 1, "方向键每次只移 1°");
  await p.keyboard.press("ArrowRight");
  assert.equal((await read()).angle, base.angle, "退出再进入无重复绑定");

  // 手机 390×844：曲线折叠隐藏，模型与时间轴仍可操作
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(600);
  assert.equal(
    await p.locator("#chartsFold").evaluate((el) => getComputedStyle(el).display),
    "none",
  );
  await p.evaluate(() => window.ATOMLab.command({ action: "select", n: 1 }));
  assert.equal((await read()).target, 1);
  await p.evaluate(() => window.ATOMLab.command({ action: "play" }));
  await p.waitForFunction(() => window.ATOMLab.read().angle > 0);
  await p.evaluate(() => window.ATOMLab.command({ action: "pause" }));
  assert.equal((await read()).playing, false);

  assert.equal(errors.length, 0, errors.join("\n"));
  console.log(
    "charts browser check passed（收起帧耗时 " +
      frameClosed.toFixed(1) +
      " ms / 展开 " +
      frameOpen.toFixed(1) +
      " ms / 差值 " +
      (frameOpen - frameClosed).toFixed(1) +
      " ms）",
  );
} finally {
  await b.close();
}
