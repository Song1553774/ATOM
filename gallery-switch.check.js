import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({
  channel: process.env.ATOM_BROWSER || "msedge",
});
const url = pathToFileURL(
  process.env.ATOM_SWITCH_FILE || "dist/ATOM.html",
).href;
try {
  const p = await browser.newPage({
    offline: true,
    viewport: { width: 1366, height: 768 },
    reducedMotion: "no-preference",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  const click = (id) => p.click("#" + id),
    shown = (id) => p.waitForSelector("#" + id),
    shot = async (label) => {
      await p.mouse.move(1, 1);
      await p.waitForTimeout(840);
      await p.screenshot({
        path: "dist/switch-" + label + ".jpg",
        quality: 90,
      });
    };
  p.setDefaultTimeout(11000);
  await p.goto(url);
  assert.equal(
    await p.isVisible("#intro"),
    true,
    "Automatic film on initial launch",
  );
  await p.waitForFunction(
    () => document.querySelector("#intro video").currentTime > 0.25,
  );
  await shot("intro");
  await click("skip");
  await shown("enterLab");
  await shot("hall");
  assert.equal(await p.isVisible("#caseV"), false);
  await click("enterLab");
  await shown("caseV");
  await shot("lab");
  await click("gdRecords");
  await shown("gdReplay");
  await click("gdLobby");
  await click("gdTeacher");
  await shown("gdSave");
  await click("gdLobby");
  await shown("caseM");
  assert.equal(await p.isVisible("#v12Link"), false);
  await click("caseV");
  await click("gdPick1");
  await click("gdLobby");
  await shown("leaveLab");
  await click("leaveLab");
  await shown("v12Link");
  assert.equal(await p.isVisible("#intro"), false);
  await p.goBack();
  await shown("caseM");
  await click("caseV");
  assert.equal(await p.getAttribute("#gdPick1", "aria-pressed"), "true");
  await click("gdHome");
  await shown("m01Link");
  await click("replay");
  await click("introLab");
  await shown("caseM");
  assert.equal(await p.locator("#intro video").evaluate((v) => v.paused), true);
  await click("caseM");
  await shown("gdStep");
  await p.keyboard.press("Escape");
  await p.waitForSelector("#caseDesk", { state: "hidden" });
  await p.waitForURL("**#experiments");
  await shown("leaveLab");
  await p.keyboard.press("Escape");
  await shown("v12Link");
  for (const [width, height] of [
    [390, 844],
    [360, 640],
    [844, 390],
    [1920, 1080],
  ]) {
    await p.setViewportSize({ width, height });
    await shot("hall-" + width);
    await click("enterLab");
    await shown("caseV");
    await shot("lab-" + width);
    await click("leaveLab");
    await shown("m01Link");
  }
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.goto(url + "#experiments");
  await p.reload();
  await shown("caseM");
  assert.equal(await p.isVisible("#intro"), false);
  await click("leaveLab");
  await shown("v12Link");
  await p.goto(url);
  await p.reload();
  await shown("enterLab");
  assert.equal(await p.isVisible("#intro"), false);
  assert.deepEqual(errors, []);
  console.log(
    "PASS auto intro, skip, hall, lab, task selection restored, back, replay shortcut, Escape, viewport changes, reduced motion and direct routes. 0 HTTP.",
  );
} finally {
  await browser.close();
}
