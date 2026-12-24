// Fixed camera only. Inspect the rendered frame, not just the motion state.
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.ATOM_BROWSER || "msedge",
});
const problems = [];
try {
  for (const [width, height] of [
    [1366, 768],
    [1920, 1080],
  ]) {
    const p = await browser.newPage({
      offline: true,
      viewport: { width, height },
      deviceScaleFactor: 1,
      reducedMotion: width === 1366 ? "reduce" : "no-preference",
    });
    p.setDefaultTimeout(45000);
    p.on("pageerror", (e) => problems.push(e.message));
    const click = (id) => p.click("#pr-" + id + ":enabled");
    const shot = async (name) => {
      const png = await p.screenshot({
        path: "dist/m01-" + width + "-" + name + ".png",
      });
      const counts = await p.evaluate(async (src) => {
        const img = new Image();
        img.src = "data:image/png;base64," + src;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0);
        const px = ctx.getImageData(
          c.width * 0.16,
          c.height * 0.17,
          c.width * 0.34,
          c.height * 0.53,
        ).data;
        let dark = 0,
          copper = 0,
          green = 0;
        for (let i = 0; i < px.length; i += 4) {
          const r = px[i],
            g = px[i + 1],
            b = px[i + 2];
          if (Math.max(r, g, b) < 4) dark++;
          if (r > 125 && r > b + 28 && r > g + 10) copper++;
          if (g > 100 && g > r + 18 && b > r + 10) green++;
        }
        return { dark, copper, green, fraction: (dark * 4) / px.length };
      }, png.toString("base64"));
      console.log(width, name, counts);
      if (
        counts.fraction >= 0.01 ||
        counts.green < 300 ||
        (name !== "set" && counts.copper < 250)
      )
        problems.push(width + " " + name + " 检查发条和轮系材质");
    };
    await p.goto(pathToFileURL("dist/ATOM.html").href + "#challenge");
    await click("no");
    for (let i = 0; i < 4; i++) await click("sample");
    await click("burn");
    await click("next");
    await click("no");
    await click("empty");
    await click("adjust");
    await p.waitForSelector("#pr-wind:enabled");
    await shot("set");
    await click("wind");
    await p.waitForSelector("#pr-seconds:enabled");
    await shot("wind");
    await p.waitForTimeout(2200);
    await shot("wait");
    const s = await p
      .locator("#prHost iframe")
      .evaluate((f) => f.contentWindow.atomProbe.read());
    assert.ok(s.time > 360 && s.reserve > 0 && s.reserve < 60);
    await p.close();
  }
  assert.deepEqual(problems, []);
} finally {
  await browser.close();
}
