// Offline V12 inspection, using the production film rig and animation hierarchy.
import { build } from "esbuild";
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const label = process.argv[2] || "current";
assert.match(label, /^[a-z0-9_-]+$/i);
const dir = "dist/v12-" + label;
mkdirSync(dir, { recursive: true });
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {Vector3} from "three";
import {rig,finishBells} from "./film-studio.js";
import {engine} from "./model.js";
let move;
const frame=rig(scene=>{
  move=engine(scene);
  move(0,0,1);
  finishBells(scene);
});
const ctx=document.createElement("canvas").getContext("2d");
ctx.canvas.width=1920;
ctx.canvas.height=1080;
window.take=([point,eye,d,angle=15,cut=false,pan=.32])=>{
  move(angle,0,1,cut);
  const target=typeof point==="string"?move.details[7][point].getWorldPosition(new Vector3()):new Vector3(...point);
  const canvas=frame({target,dir:new Vector3(...eye),d,pan,exposure:1.38});
  const bg=ctx.createRadialGradient(1140,170,5,1140,170,1250);
  bg.addColorStop(0,"#203656");
  bg.addColorStop(1,"#04070b");
  ctx.fillStyle=bg;
  ctx.fillRect(0,0,1920,1080);
  ctx.drawImage(canvas,0,0);
  return ctx.canvas.toDataURL("image/jpeg",.97);
}
`,
  },
  define: { FILM_SCALE: "1" },
  bundle: true,
  write: false,
  loader: { ".hdr": "binary" },
});
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({ offline: true });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 1000));
  });
  await p.addScriptTag({ content: bundle.outputFiles[0].text });
  const shots = {
    hero: [[0, 1.75, 0], [0.82, 0.448, 1], 20],
    port: [[2.58, 5.17, 1.33], [0.46, 1, 0.18], 4.7],
    drive: [[5.34, 3.39, 1.96], [1, 0.29, 0.38], 4.3],
    timing: [[5.16, 1.76, 0], [1, 0.17, 0.12], 10],
    block: [[1.46, 2.4, 2.56], [0.3, 0.52, 1], 7.5],
    piston: ["pistonDetail", [0.52, 0.67, 1], 4.4, 49, true],
    rings: ["pistonDetail", [-0.27, 0.22, 1], 3, 15, true],
    rod: ["rodDetail", [0.22, 0.28, 1], 4.55, 100, true],
    crank: [[2.87, 0.05, 0], [0.26, 0.25, 1], 6.2, 40, true],
    section: [[0, 1.4, 0], [0.65, 0.31, 1], 16, 47, true],
  };
  if (process.argv.includes("--motion")) {
    for (let i = 0; i < 300; i++) {
      const t = (i % 60) / 59;
      const views = [
        [
          [2.44 + 0.4 * t, 5.17, 1.33],
          [0.48 - 0.35 * t, 1, 0.18],
          4.95 - 0.55 * t,
          15,
          false,
          0.2 + 0.45 * t,
        ],
        [
          [5.34, 3.39, 1.96],
          [1, 0.29, 0.38 - 0.29 * t],
          4.75 - 0.56 * t,
          15 + 185 * t,
          false,
          0.15 + 0.33 * t,
        ],
        [
          "pistonDetail",
          [-0.27 + 0.42 * t, 0.22 + 0.06 * t, 1],
          3.28 - 0.31 * t,
          15 + 64 * t,
          true,
          0.14 + 0.31 * t,
        ],
        [
          "rodDetail",
          [-0.19 + 0.41 * t, 0.11 + 0.17 * t, 1],
          4.55,
          53 + 94 * t,
          true,
          0.25 + 0.28 * t,
        ],
        [
          [0, 1.75, 0],
          [0.92 - 0.31 * t, 0.55 - 0.13 * t, 1],
          18.8 + 2.9 * t,
          147 + 178 * t,
          false,
          0.09 + 0.58 * t,
        ],
      ];
      shots["turn-" + String(i).padStart(3, "0")] = views[Math.floor(i / 60)];
    }
  }
  for (const [key, pose] of Object.entries(shots)) {
    const url = await p.evaluate((a) => window.take(a), pose);
    assert.deepEqual(errors, []);
    assert.ok(url.length > 32000, key + " empty");
    writeFileSync(
      dir + "/" + key + ".jpg",
      Buffer.from(url.split(",")[1], "base64"),
    );
  }
  console.log(dir, Object.keys(shots).length, "views passed");
} finally {
  await browser.close();
}
