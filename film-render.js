import { buildSync } from "esbuild";
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const preview = process.argv.includes("--preview");
const dir = preview ? "dist/proof" : "dist/frames-r4";
mkdirSync(dir, { recursive: true });
const code = buildSync({
  define: { FILM_SCALE: preview ? "1" : "2" },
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
        0.7, 1.5, 2.12, 2.7, 4.6, 6.3, 7.14, 7.65, 7.9, 8.25, 8.5, 8.88, 9.78,
        10.42, 11.6, 12.5, 13, 14.24, 15.6, 16.7,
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
    "-colorspace",
    "bt709",
    "-color_primaries",
    "bt709",
    "-color_trc",
    "bt709",
    "-color_range",
    "tv",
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
    "15",
    "-preset",
    "veryfast",
    "-vf",
    // Gradually lift studio midtones for the wide shots. Keep deep
    // blacks for the trumpet, jewel and hairspring macros.
    "scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,eq=contrast=1.12:brightness=.039:saturation=1.14:gamma='0.94+.217*clip((t-2.1)/1.42,0,1)-.22*clip((t-7.7)/.72,0,1)+.235*clip((t-10.85)/1.38,0,1)-.037*clip((t-13.4)/1.6,0,1)':eval=frame",
    "dist/ATOM-Twelve-4K.mp4",
  );
  ff(
    "-i",
    "dist/ATOM-Twelve-4K.mp4",
    "-vf",
    "scale=1920:1080:flags=lanczos",
    ...encode,
    "-crf",
    "17",
    "-profile:v",
    "baseline",
    "-maxrate",
    "11500k",
    "-bufsize",
    "14800k",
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
    "dist/ATOM-Twelve.mp4",
  );
  copyFileSync("dist/ATOM-Twelve.mp4", "assets/twelve.mp4");
}
