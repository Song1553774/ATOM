import { chromium } from "playwright-core";
import { strict as assert } from "node:assert";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
const src =
  pathToFileURL(process.argv[2] || "dist/ATOM.html").href + "#inquiry";
const dest = process.argv[3] || "dist/controls46";
fs.mkdirSync(dest, { recursive: true });
const b = await chromium.launch({
  channel: process.env.ATOM_BROWSER || "msedge",
});
try {
  for (const width of [1440, 390]) {
    const p = await b.newPage({
      offline: true,
      viewport: { width, height: width < 500 ? 844 : 945 },
      reducedMotion: "reduce",
    });
    const errors = [];
    p.on("pageerror", (err) => errors.push(err.message));
    p.setDefaultTimeout(9500);
    const el = (id) => p.locator("#" + id),
      click = (id) => el(id).click(),
      read = (id) => el(id).innerText();
    const snap = async (name) => {
      const overflow = await p.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      assert(overflow <= 1);
      await p.screenshot({
        path: dest + "/" + name + width + ".jpg",
        quality: 93,
      });
    };
    const run = async () => {
      await click("irRun");
      await el("irFollow").waitFor();
    };
    for (const [id, pattern] of [
      ["M", /实际走时/],
      ["V", /销高/],
    ]) {
      await p.goto("about:blank");
      await p.goto(src);
      await click("alResearch");
      await click("irPair" + id);
      await p.waitForSelector("#irOut .axLedger");
      assert.match(await read("irOut"), pattern);
      assert.match(await read("irOut"), /历史在线首案/);
      assert.match(await read("irOut"), /尚未确认/);
      await snap("pair" + id);
      await run();
      assert.match(await read("irOut"), /反例/);
      await click("irFollow");
      await el("irAdopt").waitFor();
      assert.match(await read("irContrast"), /原观察.*反例/);
      assert.match(await read("irContrast"), /新观察.*符合/);
      if (id === "M") assert.match(await read("irContrast"), /0 秒 → 48 秒/);
      await snap("compare" + id);
      await click("irAdopt");
      assert.match(await read("irProof"), /按修改条件/);
      assert.equal(await el("irContrast").count(), 0);
      await run();
      assert.match(await read("irOut"), /上次/);
      assert.equal(await el("irGuess").count(), 0);
      await el("irText").fill("换一道题");
      assert.equal(await el("irFollow").count(), 0);
      assert(await el("irRun").isDisabled());
    }
    await el("irText").fill(
      "V12 第1缸，两次曲轴角相差了180度，活塞高度相同，运动方向也相同，就一定是同一个冲程吗？",
    );
    await click("irDraft");
    await run();
    await click("irFollow");
    assert.match(await read("irContrast"), /180° → 360°/);
    assert.match(await read("irContrast"), /前提未满足/);
    await click("irAdopt");
    await run();
    assert.match(await read("irOut"), /720 个反例|720\n反例/);
    assert.deepEqual(errors, []);
    console.log(
      "PASS",
      width,
      "real draft replay, automatic contrast, adoption, 180/360, invalidate",
    );
    await p.close();
  }
} finally {
  await b.close();
}
