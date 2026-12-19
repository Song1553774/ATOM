import { Scene, Matrix4 } from "three";
import { engine } from "./model.js";
import fs from "node:fs";
const scene = new Scene();
engine(scene)(35, 0, 1, false);
const groups = [];
for (const mesh of scene.children.filter((m) => m.visible)) {
  const g = mesh.geometry,
    m = mesh.material;
  const matrices = [];
  for (let i = 0; i < mesh.count; i++) {
    const mat = new Matrix4();
    mesh.getMatrixAt(i, mat);
    matrices.push(mat.toArray());
  }
  groups.push({
    vertices: Array.from(g.attributes.position.array),
    faces: g.index ? Array.from(g.index.array) : null,
    matrices,
    color: m.vertexColors ? [0.29, 0.21, 0.17] : m.color.toArray(),
    metal: m.metalness || 0,
    rough: m.roughnessMap ? m.roughness * 0.72 : m.roughness || 0.4,
  });
}
fs.mkdirSync("dist", { recursive: true });
fs.writeFileSync("dist/mesh.json", JSON.stringify(groups));
