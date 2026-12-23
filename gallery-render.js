// Render static catalogue plates from the same Three.js assets as the two exhibits.
import { buildSync } from "esbuild";
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const script = buildSync({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import * as T from "three";
import {studio} from "./studio.js";
import {engine} from "./model.js";
import {studio as watchStudio,m,useCrystalReflection} from "./watch/studio.js";
import {makeCase,bracelet} from "./watch/case.js";
import {calibre} from "./watch/calibre.js";
import {pose} from "./watch/motion.js";
window.plate=(watch)=>{
 const scene=new T.Scene(), r=new T.WebGLRenderer({alpha:true,antialias:true});
 r.setSize(1800,1440);
 const cam=new T.PerspectiveCamera(30,1.25,0.1,1000);
 if(watch){
  watchStudio(scene,r);useCrystalReflection(m.glass);m.mark.emissive.setHex(0x494337);
  const world=new T.Group();scene.add(world);
  makeCase(world);calibre(world).tick(0);bracelet(world)(pose(0),true);
  world.rotation.z=-.56;
  cam.position.set(.46,-.31,.99).setLength(187);
  const target=new T.Vector3(1,-6,-12);
  cam.position.add(target);cam.lookAt(target);
 }else{
  const room=studio(scene,r);
  room.light(0,0,"preview");
  scene.background=null;
  for(const o of scene.children)if(!o.isLight && !o.isCamera)o.visible=false;
  engine(scene)(45,0,1);
  cam.position.set(.93,.6,1).setLength(25);
  cam.position.y+=1.6;cam.lookAt(0,1.6,0);
 }
 scene.background=null;
 r.setClearColor(0,0);
 r.render(scene,cam);
 const url=r.domElement.toDataURL("image/webp",.96);
 r.dispose();
 return url;
}`,
  },
  loader: { ".hdr": "binary" },
  bundle: true,
  write: false,
}).outputFiles[0].text;
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({ offline: true });
  await p.addScriptTag({ content: script });
  for (const name of ["v12", "m01"]) {
    const url = await p.evaluate(
      (watch) => window.plate(watch),
      name === "m01",
    );
    writeFileSync(
      "assets/" + name + ".webp",
      Buffer.from(url.split(",")[1], "base64"),
    );
  }
} finally {
  await browser.close();
}
