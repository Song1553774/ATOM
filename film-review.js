// Offline contact print and frame viewer. R1 concepts and R2 master are
// local review sources, never embedded into the public gallery.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
const shots = [
  [0, 45, "进气口"],
  [85, 138, "V12 全景"],
  [178, 228, "十二刻度"],
  [255, 311, "红宝石与摆轮"],
  [347, 390, "M01 全景"],
  [422, 483, "双机落版"],
];
const count = 510;
const args = ["-loglevel", "error", "-threads", "3"];
function output(file, params) {
  return execFileSync(
    process.env.FFMPEG || "ffmpeg",
    [...args, "-i", file, ...params, "pipe:1"],
    { maxBuffer: 96 * 1024 * 1024 },
  );
}
function decode(file, n) {
  const data = output(file, [
    "-an",
    "-vf",
    "scale=640:360:flags=lanczos",
    "-q:v",
    "3",
    "-f",
    "mjpeg",
  ]);
  const frames = [];
  for (let start = 0; start < data.length; ) {
    const end = data.indexOf(Buffer.from([255, 217]), start);
    if (end < 0 || data[start] !== 255 || data[start + 1] !== 216)
      throw Error("Invalid review JPEG");
    frames.push(
      "data:image/jpeg;base64," +
        data.subarray(start, end + 2).toString("base64"),
    );
    start = end + 2;
  }
  if (frames.length !== n)
    throw Error(file + " unexpected frame count " + frames.length);
  return frames;
}
function samples(file, n) {
  const data = output(file, [
    "-an",
    "-vf",
    "scale=160:90",
    "-pix_fmt",
    "rgb24",
    "-f",
    "rawvideo",
  ]);
  const stride = 160 * 90 * 3;
  if (data.length !== stride * n) throw Error("Unexpected sample count");
  return Array.from({ length: n }, (_, i) =>
    data.subarray(i * stride, (i + 1) * stride),
  );
}
// Compare relative luma and the dark/highlight populations with each concept.
// Independently report frame-to-frame differences to catch holds and jumps.
function measure(bytes, prior) {
  let luma = 0,
    dark = 0,
    hot = 0,
    delta = 0,
    red = 0,
    blue = 0;
  for (let i = 0; i < bytes.length; i += 3) {
    const y = 0.2126 * bytes[i] + 0.7152 * bytes[i + 1] + 0.0722 * bytes[i + 2];
    luma += y;
    dark += y < 27;
    hot += y > 180;
    red += bytes[i];
    blue += bytes[i + 2];
    if (prior)
      delta +=
        Math.abs(bytes[i] - prior[i]) +
        Math.abs(bytes[i + 1] - prior[i + 1]) +
        Math.abs(bytes[i + 2] - prior[i + 2]);
  }
  const n = bytes.length / 3;
  return [
    luma / n,
    (100 * dark) / n,
    (100 * hot) / n,
    (red - blue) / n,
    delta / (3 * n),
  ].map((v) => +v.toFixed(3));
}
const refs = shots.map((_, i) => "dist/ATOM-Twelve-R1/0" + (i + 1) + ".png");
const files = ["dist/ATOM-Twelve-R2.mp4", "dist/ATOM-Twelve.mp4"];
const metrics = refs.map((f) => measure(samples(f, 1)[0]));
const runs = files.map((file) =>
  samples(file, count).map((frame, i, list) => measure(frame, list[i - 1])),
);
const rows = [
  "frame,seconds,concept,R2mean,R3mean,refMean,R3darkPct,refDarkPct,R3highPct,refHighPct,R3redMinusBlue,refRedMinusBlue,R3delta",
];
for (let i = 0; i < count; i++) {
  const index = shots.findLastIndex(([start]) => i >= start);
  const [y, d, h, c, motion] = runs[1][i],
    ref = metrics[index];
  rows.push(
    [
      i,
      (i / 30).toFixed(4),
      index + 1,
      runs[0][i][0],
      y,
      ref[0],
      d,
      ref[1],
      h,
      ref[2],
      c,
      ref[3],
      motion,
    ].join(","),
  );
}
writeFileSync("dist/ATOM-frames.csv", rows.join("\n"));
const data = {
  shots,
  refs: refs.map((f) => decode(f, 1)[0]),
  versions: files.map((f) => decode(f, count)),
};
const html = readFileSync("film-review.html", "utf8").replace(
  "EVIDENCE_DATA",
  () => JSON.stringify(data),
);
writeFileSync("dist/ATOM-Review.html", html);
console.table(
  shots.map(([, i, name], k) => ({
    name,
    concept: metrics[k][0],
    R2: runs[0][i][0],
    R3: runs[1][i][0],
    oldShadow: runs[0][i][1],
    newShadow: runs[1][i][1],
    refShadow: metrics[k][1],
  })),
);
console.log(
  "Match cut",
  runs[1].slice(252, 259).map((row) => row[4]),
  "largest interframe change",
  Math.max(...runs[1].map((row) => row[4])),
);
