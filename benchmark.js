import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const full = process.argv.includes("--full");
  const page = await browser.newPage({
    viewport: full
      ? { width: 1920, height: 1080 }
      : { width: 1366, height: 768 },
    offline: true,
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.addInitScript((sync) => {
    const probe = new Uint8Array(4);
    window.draws = 0;
    const gl = WebGL2RenderingContext.prototype,
      draw = gl.drawArrays;
    gl.drawArrays = function (...args) {
      // Three.js FullScreenQuad submits one non-indexed triangle to present the frame.
      const result = draw.apply(this, args);
      if (
        args[0] === this.TRIANGLES &&
        args[2] === 3 &&
        this.getParameter(this.FRAMEBUFFER_BINDING) === null
      ) {
        window.draws++;
        if (sync)
          this.readPixels(
            this.drawingBufferWidth >> 1,
            this.drawingBufferHeight >> 1,
            1,
            1,
            this.RGBA,
            this.UNSIGNED_BYTE,
            probe,
          );
      }
      return result;
    };
  }, process.argv.includes("--sync"));
  await page.goto(
    pathToFileURL(
      process.argv.slice(2).find((arg) => arg.endsWith(".html")) ??
        "dist/ATOM-V12.html",
    ).href,
  );
  await page.waitForSelector("canvas");
  if (full) {
    await page.addStyleTag({
      content:
        "#stage{position:fixed!important;inset:0!important;width:1920px;height:1080px}",
    });
    await page.waitForFunction(
      () => document.querySelector("canvas").width === 1920,
    );
  }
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
  for (const mode of ["film", "home", "cut", "pistonDetail"]) {
    if (mode === "pistonDetail") await page.selectOption("#shot", mode);
    else await page.click("#" + mode);
    if (mode !== "film") await page.waitForTimeout(2100);
    const result = await page.evaluate(async (mode) => {
      const canvas = document.querySelector("canvas"),
        times = [],
        widths = new Set();
      const start = performance.now();
      const angle = document.querySelector("#angle");
      const initial = angle.value;
      let prev,
        prior = window.draws;
      for (let i = 0; i < 6000; i++) {
        const stamp = await new Promise(requestAnimationFrame);
        if (prior === window.draws) continue;
        prior = window.draws;
        if (prev !== undefined) times.push(stamp - prev);
        prev = stamp;
        widths.add(canvas.width);
        if (mode === "film") {
          if (
            !document.body.classList.contains("screening") ||
            stamp - start > 19500
          )
            break;
        } else if (stamp - start > 3500) break;
      }
      if (initial === angle.value || times.length < 5)
        throw new Error(
          "No running draw sequence for benchmark: " +
            initial +
            " / " +
            angle.value +
            " frames " +
            times.length,
        );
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
    }, mode);
    if (errors.length) throw Error(errors.join("\n"));
    console.log(mode, result);
  }
} finally {
  await browser.close();
}
