// Offline assembled geometry, full component hierarchy, standard PBR fallback.
// WebGL-only material hooks and the timeline stay in the interactive edition.
import { build } from "esbuild";
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const js = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {Group,Box3,Vector3} from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {makeCase,bracelet} from './watch/case.js'
import {calibre} from './watch/calibre.js'
import {pose} from './watch/motion.js'
import {m} from './watch/studio.js'
window.assemble=async()=>{
 const root=new Group();root.name='ATOM M01'
 for(const [key,v] of Object.entries(m))v.name=key
 const body=makeCase(root),c=calibre(root)
 for(const [key,g] of Object.entries({...c,...body}))if(g.isGroup)g.name=key
 c.rotors.forEach((g,i)=>g.name=['Barrel','Centre','Third','Seconds','Escape'][i])
 c.tick(0)
 bracelet(root)(pose(0),true)
 // The viewport uses batches. Export the source meshes once, at their pivots.
 const batches=[]
 root.traverse(o=>{if(o.isInstancedMesh)batches.push(o);else o.visible=true})
 for(const o of batches)o.removeFromParent()
 root.scale.setScalar(.001)
 root.updateMatrixWorld()
 const dims=new Box3().setFromObject(root,true).getSize(new Vector3()).toArray()
 const buffer=await new GLTFExporter().parseAsync(root,{binary:true})
 const data=await new Promise(resolve=>{const f=new FileReader();f.onload=()=>resolve(f.result);f.readAsDataURL(new Blob([buffer]))})
 return {dims,data:data.split(',')[1]}
}
`,
  },
  bundle: true,
  loader: { ".hdr": "binary" },
  minify: true,
  write: false,
});
const b = await chromium.launch({ channel: "msedge" });
try {
  const p = await b.newPage({ offline: true });
  await p.addScriptTag({ content: js.outputFiles[0].text });
  const { data, dims } = await p.evaluate(() => window.assemble());
  assert.ok(dims[0] > 0.045 && dims[0] < 0.046);
  const glb = Buffer.from(data, "base64");
  assert.equal(glb.toString("ascii", 0, 4), "glTF");
  const obj = JSON.parse(glb.toString("utf8", 20, 20 + glb.readUInt32LE(12)));
  assert.equal(obj.nodes.filter((o) => o.name?.startsWith("Link ")).length, 24);
  const glass = obj.materials.find((o) => o.name === "glass");
  assert.equal(glass.pbrMetallicRoughness.metallicFactor, 0);
  assert.equal(
    glass.extensions.KHR_materials_transmission.transmissionFactor,
    1,
  );
  assert.equal(glass.extensions.KHR_materials_ior.ior, 1.76);
  assert.equal(glass.extensions.KHR_materials_volume.thicknessFactor, 0.8);
  assert.ok(obj.materials.some((o) => o.name === "buckle"));
  mkdirSync("dist", { recursive: true });
  writeFileSync("dist/ATOM-M01.glb", glb);
  console.log(
    "GLB metres",
    dims,
    "materials",
    obj.materials.length,
    "bytes",
    glb.length,
  );
} finally {
  await b.close();
}
