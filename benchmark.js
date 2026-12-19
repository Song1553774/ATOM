import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
    offline: true,
    reducedMotion: "reduce",
  });
  page.on("pageerror", (err) => console.error(err.message));
  await page.goto(pathToFileURL("dist/ATOM-V12.html").href);
  await page.waitForSelector("canvas");
  const info = await page.evaluate(() => {
    const canvas = document.querySelector("canvas"),
      gl = canvas.getContext("webgl2");
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    return {
      gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unavailable",
      width: canvas.width,
      height: canvas.height,
    };
  });
  console.log(info);
  for (const mode of ["home", "cut", "pistonDetail"]) {
    if (mode === "pistonDetail") await page.selectOption("#shot", mode);
    else await page.click("#" + mode);
    await page.waitForTimeout(2100);
    const result = await page.evaluate(async () => {
      const canvas = document.querySelector("canvas"),
        times = [],
        widths = new Set();
      const start = performance.now();
      let prev;
      for (let i = 0; i < 181; i++) {
        const stamp = await new Promise(requestAnimationFrame);
        if (prev !== undefined) times.push(stamp - prev);
        prev = stamp;
        widths.add(canvas.width);
        if (stamp - start > 5500 && i >= 12) break;
      }
      times.sort((a, b) => a - b);
      return {
        frames: times.length,
        meanFPS: Math.round(
          (1000 * times.length) / times.reduce((a, b) => a + b),
        ),
        medianMs: +times[Math.floor(times.length * 0.5)].toFixed(1),
        p95Ms: +times[Math.floor(times.length * 0.95)].toFixed(1),
        widths: [...widths],
      };
    });
    console.log(mode, result);
  }
} finally {
  await browser.close();
}
