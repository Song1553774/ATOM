import * as T from "three";
import { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";

// Ports are real model nodes, so both banks and reverse travel share the same paths.
export function assemblyGuides(scene, paths) {
  const group = new T.Group();
  scene.add(group);
  const geometry = new LineSegmentsGeometry();
  geometry.setPositions(new Float32Array(paths.length * 6));
  const material = new LineMaterial({
    color: 0x75dcff,
    linewidth: 1.8,
    transparent: true,
    opacity: 0.86,
    dashed: true,
    dashSize: 0.081,
    gapSize: 0.044,
    depthWrite: false,
    depthTest: false,
  });
  const line = new LineSegments2(geometry, material);
  line.frustumCulled = false;
  line.renderOrder = 8;
  material.color.multiplyScalar(2);
  line.computeLineDistances();
  const {
    instanceStart,
    instanceEnd,
    instanceDistanceStart,
    instanceDistanceEnd,
  } = geometry.attributes;
  const pins = new T.InstancedMesh(
    new T.SphereGeometry(0.033, 10, 8),
    new T.MeshBasicMaterial({
      color: 0xffad55,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    }),
    paths.length * 2,
  );
  pins.frustumCulled = false;
  pins.renderOrder = 9;
  group.add(line, pins);
  group.visible = false;
  const m = new T.Matrix4(),
    a = new T.Vector3(),
    b = new T.Vector3();
  return (time, enabled) => {
    group.visible = enabled && time > 7;
    if (!group.visible) return;
    let n = 0;
    const active = Math.ceil(time);
    for (const { base, part, stage } of paths) {
      if (stage !== active) continue;
      a.setFromMatrixPosition(base.matrixWorld);
      b.setFromMatrixPosition(part.matrixWorld);
      if (stage === 9 && a.z < 0) continue;
      const length = a.distanceTo(b);
      if (length < 0.046) continue;
      instanceStart.setXYZ(n, a.x, a.y, a.z);
      instanceEnd.setXYZ(n, b.x, b.y, b.z);
      instanceDistanceStart.setX(n, 0);
      instanceDistanceEnd.setX(n, length);
      pins.setMatrixAt(2 * n, m.makeTranslation(a));
      pins.setMatrixAt(2 * n + 1, m.makeTranslation(b));
      n++;
    }
    geometry.instanceCount = n;
    pins.count = n * 2;
    instanceStart.data.needsUpdate =
      instanceDistanceStart.data.needsUpdate =
      pins.instanceMatrix.needsUpdate =
        true;
  };
}
