// Reproducible warm-light material review with the live M01 HDR pipeline.
// node watch/crystal-check.js [label] [--motion] [--metal]
import { build } from "esbuild";
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";

const name =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) || "current";
assert.match(name, /^[a-z0-9_-]+$/i);
const dir = "dist/crystal-" + name;
mkdirSync(dir, { recursive: true });
const js = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import * as T from 'three';
import {m,studio,useCrystalReflection} from './watch/studio.js';
import {makeCase,bracelet} from './watch/case.js';
import {calibre} from './watch/calibre.js';
import {batch} from './watch/parts.js';
import {lens} from './lens.js';
import {encodeReflectance} from './lighting.js';
const scene=new T.Scene(), camera=new T.PerspectiveCamera(30,1,0.18,1600);
const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
renderer.setSize(920,920);
document.body.append(renderer.domElement);
studio(scene,renderer);
useCrystalReflection(m.glass);
const root=new T.Group();
scene.add(root);
const head=new T.Group();
root.add(head);
const body=makeCase(head),cal=calibre(head),band=bracelet(root);
m.mark.emissive.setHex(0x5e503a);
root.traverse(o=>{if(o.isMesh)encodeReflectance(o.material)});
const sync=batch(head), draw=lens(renderer,scene,camera,false,true);
const c=document.createElement('canvas');
c.width=c.height=920;
const ctx=c.getContext('2d',{willReadFrequently:true});
window.take=([yaw,tilt,size,pan=0.32,separate=0,roll=0,y=0,z=0,time=0,strap=false,x=0])=>{
  cal.tick(time);
  body.glass.position.z=separate;
  root.rotation.z=roll;
  band({open:0,detach:0,pin:0},strap);
  const distance=size/(2*Math.tan(Math.PI/12));
  const target=new T.Vector3(x,y,separate?5.35+separate:z);
  camera.position.set(Math.sin(yaw),tilt,Math.cos(yaw)).setLength(distance).add(target);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  scene.environmentRotation.y=pan;
  renderer.shadowMap.needsUpdate=true;
  sync(true);
  draw(distance*0.1,0,false,2,0,camera);
  ctx.globalCompositeOperation='copy';
  ctx.drawImage(renderer.domElement,0,0);
  const alpha=ctx.getImageData(460,460,1,1).data[3];
  const bg=ctx.createRadialGradient(695,155,0,695,155,1030);
  bg.addColorStop(0,'#5c3e30');
  bg.addColorStop(.58,'#18151a');
  bg.addColorStop(1,'#080b10');
  ctx.globalCompositeOperation='destination-over';
  ctx.fillStyle=bg;
  ctx.fillRect(0,0,920,920);
  return [c.toDataURL("image/png"),alpha];
};
// Compare with the same dial at the same instant. The hand stack should
// stay clear, while part of the outer chapter ring catches a highlight.
window.compare = pose => {
  const read = () => ctx.getImageData(0,0,920,920).data;
  const front = read();
  m.glass.visible = false;
  window.take(pose);
  m.glass.visible = true;
  const bare = read();
  let center = 0, samples = 0, highlights = 0;
  for (let y=120;y<800;y++) for (let x=120;x<800;x++) {
    const r2 = (x-460)**2 + (y-460)**2;
    const i = (y*920+x)*4;
    const delta = front[i+1] - bare[i+1];
    if (r2<100**2) { center+=Math.abs(delta); samples++; }
    if (r2>230**2 && r2<320**2 && delta>20) highlights++;
  }
  return {center:center/samples,highlights};
};
`,
  },
  bundle: true,
  write: false,
  loader: { ".hdr": "binary" },
});
const b = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    offline: true,
    viewport: { width: 920, height: 920 },
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.addScriptTag({ content: js.outputFiles[0].text });
  const shots = {
    noon: [0.18, -0.29, 12, 0.32, 0, 0, 14, 3],
    hands: [0.29, -0.32, 19, 0.4, 0, 0, 3, 3.6],
    seconds: [-0.27, -0.18, 14, 0.38, 0, 0, -10, 2.8],
    ruby: [0.34, -0.25, 5.4, 0.28, 0, 0, -5.2, 2.1, 0, false, 4.8],
    balance: [-0.2, -0.21, 8, 0.48, 0, 0, -1.37, 1, 0, false, -10.44],
    face: [0, 0, 53],
    hero: [0.41, -0.24, 55, 0.32, 0, -0.55],
    lab: [0.205, -0.127, 54, 0.65],
    detail: [0.406, -0.197, 93, 0.32, 0, -0.55, -6, -12],
    live: [0.435, -0.284, 107, 0.32, 0, -0.48, -5.5, -10],
    rake: [0.94, -0.18, 53, 0.65],
    back: [3.05, 0.17, 54],
    lift: [0.67, -0.12, 50, 1.4, 88],
    rim: [1.32, 0.1, 49, 1.6, 88],
  };
  const metal = process.argv.includes("--metal");
  if (metal)
    Object.assign(shots, {
      watch: [0.406, -0.197, 93, 0.32, 0, -0.55, -6, -12, 0, true],
      bracelet: [0.28, 0.62, 31, 0.32, 0, 0, 31, -5, 0, true],
      case: [1.13, 0.04, 29, 0.48, 0, 0, 1, 0, 0, true, 17],
      train: [0.16, -0.22, 19, 0.48, 0, 0, 1, 0.5, 0, false, 2],
      clasp: [2.97, 0.27, 36, 0.63, 0, 0, -9, -49, 0, true],
    });
  if (metal && process.argv.includes("--motion")) {
    for (let i = 0; i < 240; i++) {
      const t = (i % 60) / 59;
      const pan = 0.05 + 0.72 * t;
      const views = [
        [
          0.12 + 0.35 * t,
          0.54 + 0.12 * t,
          32 - 3 * t,
          pan,
          0,
          0,
          31,
          -5,
          i / 30,
          true,
        ],
        [
          1.28 - 0.42 * t,
          0.04 - 0.18 * t,
          28 + 4 * t,
          pan,
          0,
          0,
          1,
          0,
          i / 30,
          true,
          17,
        ],
        [
          0.34 - 0.43 * t,
          -0.23 + 0.11 * t,
          19 - 2 * t,
          pan,
          0,
          0,
          1,
          0.5,
          i / 30,
          false,
          2,
        ],
        [
          0.63 - 0.23 * t,
          -0.22,
          78 + 15 * t,
          0.63 - 0.31 * t,
          0,
          -0.55,
          -6,
          -12,
          i / 30,
          true,
        ],
      ];
      shots["turn-" + String(i).padStart(3, "0")] = views[Math.floor(i / 60)];
    }
  } else if (process.argv.includes("--motion")) {
    for (let i = 0; i < 150; i++) {
      const phase = (Math.PI * 2 * i) / 150;
      shots["turn-" + String(i).padStart(3, "0")] = [
        0.36 - 0.61 * Math.cos(phase),
        -0.225 + 0.065 * Math.sin(phase),
        53,
        0.65 - 0.33 * Math.cos(phase),
        0,
        -0.31,
        0,
        0,
        i / 30,
      ];
    }
  }
  for (const [id, pose] of Object.entries(shots)) {
    const [data, alpha] = await p.evaluate((pose) => window.take(pose), pose);
    if (id === "lift")
      assert.ok(alpha > 0 && alpha < 128, "detached glass coverage " + alpha);
    if (id === "face") {
      assert.equal(alpha, 255, "solid dial behind crystal");
      const stats = await p.evaluate((pose) => window.compare(pose), pose);
      console.log("Face-on difference from uncovered dial", stats);
      assert.ok(stats.center < 12, "veil over the hands");
      assert.ok(stats.highlights > 500, "missing outer reflection");
    }
    assert.deepEqual(errors, []);
    assert.ok(data.length > 28000, id + " empty");
    writeFileSync(
      dir + "/" + id + ".png",
      Buffer.from(data.split(",")[1], "base64"),
    );
  }
  console.log(
    dir,
    Object.keys(shots).length,
    "warm views rendered without WebGL errors",
  );
} finally {
  await b.close();
}
