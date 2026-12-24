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
    reducedMotion: "no-preference",
  });
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.error(e);
  });
  // Observe the rendered V12 scene, including the real layout / resize cycle.
  await p.addInitScript(() => {
    window.__THREE_DEVTOOLS__ = new EventTarget();
    function observe({ detail }) {
      if (!detail.isScene) return;
      window.__THREE_DEVTOOLS__.removeEventListener("observe", observe);
      detail.onAfterRender = (renderer, scene, camera) => {
        window.eye = camera.position.toArray();
      };
    }
    window.__THREE_DEVTOOLS__.addEventListener("observe", observe);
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

  const waitSection = (value) =>
    p.waitForFunction(
      (value) =>
        Number(document.querySelector("#stage").dataset.section) === value,
      value,
    );
  const midway = async () => {
    await p.waitForFunction(() => {
      const f = Number(document.querySelector("#stage").dataset.section);
      return f > 0.2 && f < 0.8;
    });
    assert.equal(await animations(), 0, "no canvas fade");
  };
  const select = async (id) => {
    await p.click("#" + id);
    assert.equal(await active(id), true);
    assert.equal(await sectioned(), id === "cut");
    assert.equal(await p.locator("#procedure").isVisible(), id === "expand");
  };
  const loomDistanceAt = async (step) => {
    await p.waitForFunction(
      (s) => +document.querySelector("#timeline").value >= s,
      step,
    );
    // Approximate location of the near bank's ignition connectors.
    const [x, y, z] = await p.evaluate(() => window.eye);
    return Math.hypot(x - 1, y - 4, z - 3.5);
  };
  // At 1× the first operation spans 3.6 s. Sample actual slider travel
  // between rendered frames, independently of the selected option.
  const firstStepRate = () =>
    p.locator("#timeline").evaluate(async (slider) => {
      const frame = () => new Promise(requestAnimationFrame);
      const start = await frame(), from = +slider.value;
      let end;
      do end = await frame(); while (end - start < 600);
      return (3600 * (+slider.value - from)) / (end - start);
    });

  await p.waitForSelector("body.screening");
  await select("cut");
  await midway();
  await p.screenshot({ path: "dist/review-010/cut-during.png" });
  await waitSection(1);
  await p.screenshot({ path: "dist/review-010/cut-after.png" });
  await select("home");
  await midway();
  await waitSection(0);
  await select("expand");
  const start = await loomDistanceAt(0.02);
  const rate = await firstStepRate();
  assert.ok(Math.abs(rate - 1.5) < 0.15, "默认拆解应为 1.5×，实测 " + rate);
  const loom = await loomDistanceAt(0.55);
  assert.ok(loom < start * 0.75, "拆解应从整机推近点火线束");
  const intake = await loomDistanceAt(1.8);
  assert.ok(intake > loom * 1.4, "第二步应拉开镜头展示进气总成");
  await select("cut");
  await midway();
  await waitSection(1);
  await select("expand");
  await midway();
  assert.equal(+(await p.inputValue("#timeline")), 0);
  await waitSection(0);
  await loomDistanceAt(0.1);
  await p.setViewportSize({ width: 390, height: 844 });
  const speed = p.getByRole("combobox", { name: "拆装速度" });
  await speed.selectOption("0.5");
  assert.ok(Math.abs((await firstStepRate()) - 0.5) < 0.1, "途中切换慢放");
  const phone = await loomDistanceAt(0.55);
  assert.ok(phone > loom && phone < start, "窄屏应适配线束特写并保持跟拍");
  await p.setViewportSize({ width: 1366, height: 768 });
  await p.click("#auto");
  await speed.selectOption("2");
  assert.equal(await firstStepRate(), 0, "暂停时切速不应自动播放");
  await p.click("#auto");
  assert.ok(Math.abs((await loomDistanceAt(0.8)) - loom) < 0.5, "恢复原取景");
  for (const [width, height] of [[360, 667], [820, 415]]) {
    await p.setViewportSize({ width, height });
    const box = await speed.boundingBox();
    assert.ok(
      box && box.x + box.width <= width && box.y + box.height <= height,
      width + "×" + height + " 拆装速度应在首屏可见",
    );
  }
  await p.setViewportSize({ width: 1366, height: 768 });
  await select("home");
  await waitSection(0);

  await select("cut");
  await midway();
  await select("home");
  await waitSection(0);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await select("cut");
  await waitSection(1);
  assert.equal(await animations(), 0);
  await select("home");
  await waitSection(0);

  assert.equal(errors.length, 0, "page errors: " + errors.join("; "));
  console.log("mode transitions passed");
} finally {
  await b.close();
}
