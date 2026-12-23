// Offline authoring only. Use the film studio for 4K stills and matched
// 1080p clips. A separately encoded return trip plays on normal video decoders.
import { buildSync } from "esbuild";
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const dir = "dist/gallery-frames";
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: "msedge" });
async function render(still) {
  const code = buildSync({
    stdin: {
      resolveDir: process.cwd(),
      contents:
        'import {galleryFrame} from "./film-scene.js"; window.render=galleryFrame;',
    },
    define: { FILM_SCALE: still ? "2" : "1" },
    loader: { ".hdr": "binary" },
    bundle: true,
    write: false,
  }).outputFiles[0].text;
  const p = await browser.newPage({ offline: true });
  await p.addScriptTag({ content: code });
  for (const i of still ? [0, 77] : Array.from({ length: 78 }, (_, i) => i)) {
    const data = await p.evaluate(
      ([i, still]) => window.render(i, still),
      [i, still],
    );
    const path = still
      ? "assets/" + (i ? "m01" : "v12") + ".webp"
      : dir + "/" + i + ".jpg";
    writeFileSync(path, Buffer.from(data.split(",")[1], "base64"));
  }
  await p.close();
}
try {
  await render(true);
  await render(false);
} finally {
  await browser.close();
}
for (const reverse of [false, true]) {
  const filter =
    "scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p";
  execFileSync(
    process.env.FFMPEG || "ffmpeg",
    [
      "-v",
      "error",
      "-y",
      "-framerate",
      "30",
      "-i",
      dir + "/%d.jpg",
      "-frames:v",
      "78",
      "-vf",
      filter + (reverse ? ",reverse" : ""),
      "-c:v",
      "libx264",
      "-crf",
      "16",
      "-preset",
      "medium",
      "-colorspace",
      "bt709",
      "-color_primaries",
      "bt709",
      "-color_trc",
      "bt709",
      "-movflags",
      "+faststart",
      "assets/to-" + (reverse ? "v12" : "m01") + ".mp4",
    ],
    { stdio: "inherit" },
  );
}
