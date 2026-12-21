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
  const started = () =>
    p.waitForFunction(() => +document.querySelector("#timeline").value > 0);

  await select("cut");
  await midway();
  await p.screenshot({ path: "dist/review-010/cut-during.png" });
  await waitSection(1);
  await p.screenshot({ path: "dist/review-010/cut-after.png" });
  await select("home");
  await midway();
  await waitSection(0);
  await select("expand");
  await started();
  await select("cut");
  await midway();
  await waitSection(1);
  await select("expand");
  await midway();
  assert.equal(+(await p.inputValue("#timeline")), 0);
  await waitSection(0);
  await started();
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
