import { buildSync } from "esbuild";
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
const preview = process.argv.includes("--preview");
const dir = preview ? "dist/proof" : "dist/frames-r2";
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
  const errors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.addScriptTag({ content: code });
  const times = preview
    ? [
        0.75, 1.68, 2.85, 3.65, 5.2, 5.99, 6.62, 7.8, 8.3, 8.46, 8.54, 8.81,
        9.85, 10.85, 11.5, 12.5, 13.25, 14.1, 15, 16.8,
      ]
    : Array.from({ length: 510 }, (_, i) => i / 30);
  for (const [i, t] of times.entries()) {
    const url = await page.evaluate((t) => window.frame(t), t);
    if (errors.length) throw new Error(errors.join("\n"));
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
const input = ["-framerate", "30", "-i", dir + "/%03d.jpg"];
if (preview)
  ff(
    ...input,
    "-vf",
    "scale=360:202,tile=4x5",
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
    "eq=contrast=1.13:brightness=0.038:saturation=1.17",
    "dist/ATOM-Twelve.mp4",
  );
  ff(
    "-i",
    "dist/ATOM-Twelve.mp4",
    "-vf",
    "scale=1280:720:flags=lanczos",
    ...encode,
    "-crf",
    "18",
    "-profile:v",
    "baseline",
    "-maxrate",
    "4300k",
    "-bufsize",
    "5600k",
    "-g",
    "30",
    "-refs",
    "1",
    "-bf",
    "0",
    "-tune",
    "fastdecode",
    "-c:a",
    "copy",
    "assets/twelve.mp4",
  );
}
