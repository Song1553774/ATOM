// Read back the actual exported tooth planes and axle transforms in local mm.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { train } from "./motion.js";
const glb = readFileSync("dist/ATOM-M01.glb");
const end = 20 + glb.readUInt32LE(12);
const { nodes, meshes, accessors, bufferViews, materials } =
  JSON.parse(glb.subarray(20, end));
assert.equal(nodes.filter(n => n.name?.startsWith("Link ")).length, 24);
const glass = materials.find(m => m.name === "glass").extensions;
assert.equal(glass.KHR_materials_transmission.transmissionFactor, 1);
assert.equal(glass.KHR_materials_ior.ior, 1.76);
const axes = ["Barrel", "Centre", "Third", "Seconds", "Escape"].map((name,i) => {
  const n = nodes.find(o => o.name === name);
  const [x,y,z] = n.matrix.slice(12,15);
  assert.ok(Math.hypot(x-train[i].x, y-train[i].y, z+1.25-i*0.47)<1e-6);
  return {name, x, y, z, angle: Math.atan2(n.matrix[1], n.matrix[0]), n};
});
function section(axis, offset) {
  for (const k of axis.n.children) {
    const child = nodes[k];
    if (child.mesh == null || Math.abs((child.matrix?.[14] ?? 0)-offset)>1e-6) continue;
    const a = accessors[meshes[child.mesh].primitives[0].attributes.POSITION];
    if (Math.abs(a.max[2]-a.min[2]-0.31)>1e-5) continue;
    assert.equal(a.componentType,5126);
    const v = bufferViews[a.bufferView];
    let tip = 0, root = Infinity;
    for (let i=0; i<a.count; i++) {
      const p = end+8+(v.byteOffset??0)+(a.byteOffset??0)+i*(v.byteStride??12);
      if (Math.abs(glb.readFloatLE(p+8)) > 0.150) continue;
      const r = Math.hypot(glb.readFloatLE(p), glb.readFloatLE(p+4));
      tip = Math.max(tip,r);
      if (offset) root = Math.min(root,r);
    }
    return {z:axis.z+offset,tip,root};
  }
  assert.fail(axis.name+" missing tooth plane");
}
for (let i=1; i<axes.length; i++) {
  const a=axes[i-1], b=axes[i], wheel=section(a,0), pin=section(b,-0.47);
  const d=Math.hypot(b.x-a.x,b.y-a.y), alpha=Math.atan2(b.y-a.y,b.x-a.x);
  assert.ok(Math.abs(wheel.z-pin.z)<1e-6);
  assert.ok(Math.abs(Math.cos((alpha-a.angle)*train[i-1].teeth+
    (alpha+Math.PI-b.angle)*train[i].leaves)+1)<1e-6);
  assert.ok(wheel.tip>train[i-1].r && pin.root<train[i].pin && pin.tip>train[i].pin);
  // The two radial extrema need not lie on the line of centres simultaneously.
  assert.ok(d-wheel.tip-pin.root > 0.02);
  console.log(a.name,b.name,"z",pin.z.toFixed(2),"tip/root envelope (mm)",
    (d-wheel.tip-pin.root).toFixed(4));
}
