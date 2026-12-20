import * as T from "three";

// One illustrative pulse per firing slot. Distances are schematic, not propagation speeds.
export function transferTrace(parent) {
  const root = new T.Group();
  parent.add(root);
  const points = Array.from({ length: 5 }, () => new T.Vector3());
  const geometry = new T.CylinderGeometry(0.031, 0.031, 1, 12);
  const axis = new T.Vector3(0, 1, 0),
    delta = new T.Vector3();
  const amber = new T.MeshBasicMaterial({
    color: 0xffa344,
    depthWrite: false,
    depthTest: false,
    transparent: true,
  });
  const segments = points.slice(1).map(() => {
    const bar = new T.Mesh(geometry, amber.clone());
    bar.renderOrder = 3;
    root.add(bar);
    return bar;
  });
  const tip = new T.Mesh(new T.SphereGeometry(0.077, 16, 12), amber);
  tip.renderOrder = 4;
  tip.material.color.setRGB(5, 2.9, 0.72);
  root.add(tip);
  const edge = new T.Mesh(
    new T.TorusGeometry(1.475, 0.028, 8, 80),
    amber.clone(),
  );
  edge.rotation.y = Math.PI / 2;
  edge.renderOrder = 3;
  root.add(edge);
  const start = [0, 10, 28, 36, 58];
  return (frame, q, flywheel) => {
    root.visible = !!frame;
    if (!frame) return;
    points[0].set(0, 3.21, 0).applyMatrix4(frame);
    points[1].set(0, q.pin, 0).applyMatrix4(frame);
    points[2].set(0, q.y, q.z).applyMatrix4(frame);
    points[3].set(0, 0, 0).applyMatrix4(frame);
    points[4].setFromMatrixPosition(flywheel.matrixWorld);
    edge.position.copy(points[4]);
    edge.material.opacity = 0.9 * T.MathUtils.smoothstep(q.phase, 49, 58);
    segments.forEach((bar, i) => {
      const f = T.MathUtils.clamp(
        (q.phase - start[i]) / (start[i + 1] - start[i]),
        0,
        1,
      );
      bar.visible = f > 0;
      if (!bar.visible) return;
      const a = points[i],
        b = points[i + 1];
      delta.subVectors(b, a);
      bar.position.lerpVectors(a, b, f * 0.5);
      bar.scale.y = delta.length() * f;
      bar.quaternion.setFromUnitVectors(axis, delta.normalize());
      bar.material.opacity =
        0.93 - 0.56 * T.MathUtils.smoothstep(q.phase - start[i + 1], 0, 22);
      tip.position.lerpVectors(a, b, f);
    });
    if (q.phase === 0) tip.position.copy(points[0]);
  };
}
