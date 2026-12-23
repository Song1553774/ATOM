import {
  BufferGeometry,
  BufferAttribute,
  DynamicDrawUsage,
  Sphere,
  Vector3,
} from "three";
import { mesh, tau } from "./parts.js";
import { m } from "./studio.js";
import { capacity, secondsPerTurn, initialReserve } from "./crown.js";

// A coiled steel strip, viewed from the dial. Its outer hook is fixed in
// the barrel's frame. Shift coil density towards the arbor as charge rises.
// The angular travel follows the 12:32 and 37:66 winding reductions.
export function mainspring(parent, outer) {
  const segments = 864,
    inner = 1.31,
    width = 0.092;
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(
    new Float32Array((segments + 1) * 4 * 3),
    3,
  ).setUsage(DynamicDrawUsage);
  const faces = [];
  for (let i = 0; i < segments; i++) {
    for (let edge = 0; edge < 4; edge++) {
      const a = 4 * i + edge,
        b = 4 * i + ((edge + 1) % 4);
      faces.push(a, b, b + 4, a, b + 4, a + 4);
    }
  }
  geometry.setAttribute("position", position);
  geometry.setIndex(faces);
  geometry.boundingSphere = new Sphere(new Vector3(), outer + 0.3);
  const strip = mesh(parent, geometry, m.turn, 0, 0, -0.245);
  strip.name = "Mainspring";
  let previous = -1;
  function update(reserve = initialReserve) {
    const charge = reserve / capacity;
    if (Math.abs(previous - charge) < 0.0003 && charge !== 0 && charge !== 1)
      return;
    if (previous === charge) return;
    previous = charge;
    const turns =
      10 + (((charge * (capacity / secondsPerTurn) * 12) / 32) * 37) / 66;
    for (let i = 0; i <= segments; i++) {
      const f = i / segments;
      const angle = (f - 1) * turns * tau;
      const r =
        inner + (outer - inner) * (f + 0.65 * (1 - 2 * charge) * f * (1 - f));
      const x = Math.cos(angle),
        y = Math.sin(angle);
      position.setXYZ(i * 4, r * x, r * y, 0.11);
      position.setXYZ(i * 4 + 1, (r + width) * x, (r + width) * y, 0.11);
      position.setXYZ(i * 4 + 2, (r + width) * x, (r + width) * y, -0.11);
      position.setXYZ(i * 4 + 3, r * x, r * y, -0.11);
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  update();
  return { strip, update };
}
