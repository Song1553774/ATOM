import { buildSync } from "esbuild";
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
const preview = process.argv.includes("--preview");
const dir = preview ? "dist/proof" : "dist/frames";
mkdirSync(dir, { recursive: true });
const code = buildSync({
  entryPoints: ["film-scene.js"],
  loader: { ".hdr": "binary" },
  bundle: true,
  write: false,
}).outputFiles[0].text;
const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage({ offline: true });
  page.on("console", (msg) => {
    if (msg.type() === "error") console.error(msg.text());
  });
  await page.addScriptTag({ content: code });
  const times = preview
    ? [
        1, 2.7, 3.2, 5.7, 6.3, 7.85, 8.4, 8.65, 10, 11.4, 12, 13.9, 14.4, 15.5,
        16.8,
      ]
    : Array.from({ length: 408 }, (_, i) => i / 24);
  for (const [i, t] of times.entries()) {
    const url = await page.evaluate((t) => window.frame(t), t);
    writeFileSync(
      dir + "/" + String(i).padStart(3, "0") + ".jpg",
      Buffer.from(url.split(",")[1], "base64"),
    );
    if (i % 48 === 0) console.log(i, new Date());
  }
} finally {
  await browser.close();
}
const ff = (...args) =>
  execFileSync(process.env.FFMPEG || "ffmpeg", ["-v", "error", "-y", ...args], {
    stdio: "inherit",
  });
const input = ["-framerate", "24", "-i", dir + "/%03d.jpg"];
if (preview)
  ff(
    ...input,
    "-vf",
    "scale=400:226,tile=3x5",
    "-frames:v",
    "1",
    "dist/proof.jpg",
  );
else {
  const encode = [
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
  ];
  ff(
    ...input,
    "-i",
    // Reuse the embedded track when rebuilding from a clean checkout.
    process.env.SCORE || "assets/twelve.mp4",
    "-map",
    "0:v:0",
    "-map",
    "1:a:0",
    ...encode,
    ...(process.env.SCORE ? ["-c:a", "aac", "-b:a", "192k"] : ["-c:a", "copy"]),
    "-t",
    "17",
    "-crf",
    "16",
    "-vf",
    "eq=contrast=1.095:brightness=0.012:saturation=1.18",
    "dist/ATOM-Twelve.mp4",
  );
  ff(
    "-i",
    "dist/ATOM-Twelve.mp4",
    "-vf",
    "scale=1280:720",
    ...encode,
    "-crf",
    "20",
    "-c:a",
    "copy",
    "assets/twelve.mp4",
  );
}
