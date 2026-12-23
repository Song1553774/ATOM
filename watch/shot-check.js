// Exercise the product camera with a deterministic clock, without shipping test hooks.
import { buildSync } from "esbuild";
import { readFileSync, mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const read = name => readFileSync("watch/" + name, "utf8");
const dir = "dist/shots";
mkdirSync(dir, { recursive: true });
const js = buildSync({
  stdin: {
    resolveDir: process.cwd() + "/watch",
    contents: read("main.js") + `
    window.capture = (t, key, end, render) => {
      focus(key, false);
      hasBand = key !== "front";
      film = key === "auto" && t > 0;
      progress = t;
      outro = end;
      layout();
      setCamera();
      cam.updateMatrixWorld();
      if (render) {
        ui();
        cal.tick(0);
        sync(true);
        r.render(scene, cam);
        $("#loading").hidden = true;
      }
      const point = obj => {
        const v = obj.getWorldPosition(V()).project(cam);
        return [innerWidth*(1+v.x)/2, innerHeight*(1-v.y)/2];
      };
      const eye = head.worldToLocal(cam.position.clone());
      const gaps = [body.glass, cal.hands, cal.dial, body.bezel].map((o,i) => {
        const v = eye.clone().sub(o.position);
        const radius = Math.hypot(v.x, v.y);
        const outer = [18.52, 16, 19, 21][i];
        const inner = i === 3 ? 18.5 : 0;
        const z = [5.5, 3.8, 2.6, 4.2][i];
        return Math.hypot(Math.max(0, radius-outer, inner-radius),
          Math.max(0, Math.abs(v.z-z)-1.3)) - cam.near * 1.25;
      });
      return {gaps, screw:point(cal.screws[0][0]), wheels:cal.rotors.map(point)};
    };`,
  },
  bundle:true, loader:{".hdr":"binary"}, write:false,
}).outputFiles[0].text;
const browser = await chromium.launch({channel:"msedge"});
try {
  const page = await browser.newPage({offline:true});
  await page.setContent(read("index.html").replace("CSS_HERE", () => read("style.css")).replace("JS_HERE",""));
  await page.evaluate(() => window.requestAnimationFrame = () => 0);
  await page.addScriptTag({content: js});
  for (const [width,height] of [[1280,720],[1920,1080],[390,844]]) {
    await page.setViewportSize({width,height});
    const result = await page.evaluate(() => {
      window.onresize();
      const min = [Infinity, Infinity, Infinity, Infinity], at = [];
      let margin = Infinity;
      for (let i=485;i<=845;i++) {
        const {gaps,screw:[x,y]} = capture(i/1000,"auto",0,false);
        gaps.forEach((d,k) => { if (d<min[k]) { min[k]=d; at[k]=i; } });
        if(i>=640 && i<=750) margin=Math.min(margin,x,y,innerWidth-x,innerHeight-y);
      }
      const checks = [485,550,640,700,750,845];
      const forward = checks.map(t => capture(t/1000,"auto",0,false));
      const reverse = checks.reverse().map(t => capture(t/1000,"auto",0,false)).reverse();
      if (JSON.stringify(forward)!==JSON.stringify(reverse)) throw Error("Camera hysteresis");
      const {wheels} = capture(1,"auto",0,true);
      const bottom = document.querySelector("footer").getBoundingClientRect().top;
      return {min,at,margin,wheels,clearance:bottom-Math.max(...wheels.map(p=>p[1]))};
    });
    console.log(width,JSON.stringify(result));
    for (const [i,[x,y]] of result.wheels.entries()) {
      assert.ok(x > 16 && x < width-16 && y > 16);
      for (const [a,b] of result.wheels.slice(0,i))
        assert.ok(Math.hypot(x-a,y-b) > 20);
    }
    if (width===1280) {
      for (const k of [0,0.485,0.55,0.6,0.64,0.7,0.75,0.845,1,"front","clasp","side","end"]) {
        await page.evaluate(k => capture(typeof k==="number"?k:0,
          typeof k==="string" && k!=="end" ? k : "auto",k==="end"?1:0,true),k);
        await page.screenshot({path:dir+"/"+k+".jpg",quality:92,animations:"disabled"});
      }
    }
    assert.ok(result.margin>0 && result.clearance>16 && result.min.every(d=>d>0));
  }
} finally { await browser.close(); }
