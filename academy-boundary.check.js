import { build } from "esbuild";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage({ offline: true });
  await page.setContent(
    '<div id="commandHint"></div><form id="question"><input id="query"></form>',
  );
  const bundle = await build({
    entryPoints: ["academy-ui.js"],
    bundle: true,
    write: false,
    globalName: "lesson",
  });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const errors = await page.evaluate(async () => {
    const failures = [];
    const el = (id) => document.getElementById(id);
    const click = (id) => el(id).click();
    let t = 0.64,
      next = t,
      seconds = 0,
      now = 0;
    const frames = new Map();
    let id = 0;
    window.requestAnimationFrame = (fn) => {
      frames.set(++id, fn);
      return id;
    };
    window.cancelAnimationFrame = (n) => frames.delete(n);
    const flush = () => {
      const calls = [...frames.values()];
      frames.clear();
      for (const fn of calls) fn(now);
    };
    lesson.mountAcademy("m01", {
      prepare() {},
      view() {},
      clock() {
        return {
          set(s) {
            seconds = s;
          },
          end() {},
        };
      },
      practice() {
        return {
          state: () => ({ t, busy: next !== t }),
          to: (n) => {
            next = n;
          },
          end() {},
        };
      },
    });
    const ask = (text) => {
      el("query").value = text;
      return !el("question").dispatchEvent(
        new Event("submit", { cancelable: true }),
      );
    };
    for (const s of ["发动机和机械表有什么区别", "V12 和 M01 分别如何传动？"]) {
      if (!ask(s) || el("acCompare").getAttribute("aria-pressed") !== "true")
        failures.push(s);
      if (el("academy").open) click("acClose");
    }
    if (ask("请别启动拆装训练")) failures.push("ignored negative");
    click("academyOpen");
    click("acPlay");
    now = performance.now() + 1600;
    flush();
    click("acPlay");
    const initial = seconds;
    click("acStep");
    if (Math.abs(seconds - initial - 0.2) > 1e-7)
      failures.push("step should advance 0.2 s even from a fractional pause");
    click("acTrain");
    for (const key of [
      "screws",
      "plates",
      "train",
      "train",
      "plates",
      "screws",
    ]) {
      click("ac-" + key);
      if (t !== next && /完成/.test(el("acResult").textContent))
        failures.push("premature completion");
      if (t !== next && !el("ac-screws").disabled)
        failures.push("busy buttons");
      t = next;
      flush();
    }
    if (t !== 0.64 || !/完成/.test(el("acResult").textContent))
      failures.push("training incomplete");
    click("acClose");
    return failures;
  });
  assert.deepEqual(errors, []);
  console.log(
    "classroom negative/contrast intents, fractional stepping and completion timing passed",
  );
} finally {
  await browser.close();
}
