import { buildSet } from "./set.js";
import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
export function studio(scene, renderer) {
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const room = new RoomEnvironment();
  const panel = (color, scale, position, intensity) => {
    const o = new T.Mesh(
      new T.PlaneGeometry(...scale),
      new T.MeshBasicMaterial({
        color: new T.Color(color).multiplyScalar(intensity),
        side: T.DoubleSide,
      }),
    );
    o.position.set(...position);
    o.lookAt(0, 0, 0);
    room.add(o);
  };
  panel(0xddeeff, [8, 1], [-1, 3, -3], 14);
  panel(0xffeedf, [1, 5], [3, 1, 2], 8);
  panel(0xaccaff, [5, 0.4], [0, 1, 3], 6);
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(room, 0.013).texture;
  scene.environmentIntensity = 0.36;
  room.dispose();
  pmrem.dispose();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const key = new T.DirectionalLight(0xfff4e5, 2.85);
  key.position.set(5, 11, 4);
  key.castShadow = true;
  Object.assign(key.shadow.camera, {
    left: -11,
    right: 11,
    bottom: -11,
    top: 11,
    near: 0.1,
    far: 34,
  });
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.normalBias = 0.021;
  key.shadow.bias = -0.00022;
  scene.add(key);
  const rim = new T.DirectionalLight(0xaedaff, 4);
  rim.position.set(-4, 6, -6);
  scene.add(rim);
  const orange = new T.PointLight(0xff5410, 16, 8);
  orange.position.set(-3, -1.2, 3);
  scene.add(orange);
  const floor = new T.Group();
  scene.add(floor);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const c = canvas.getContext("2d"),
    g = c.createRadialGradient(128, 128, 8, 128, 128, 128);
  g.addColorStop(0, "rgba(0,0,0,1)");
  g.addColorStop(0.53, "rgba(0,0,0,.78)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(17, 10),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  floor.add(shadow);
  function strokes(points, color, opacity) {
    const lines = new T.LineSegments(
      new T.BufferGeometry().setFromPoints(points),
      new T.LineBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
      }),
    );
    floor.add(lines);
  }
  const at = (r, a) => new T.Vector3(r * Math.cos(a), 0, r * Math.sin(a));
  let marks = [],
    accent = [];
  for (let i = 0; i < 360; i++) {
    let a = (i * Math.PI) / 180,
      d = Math.PI / 180;
    marks.push(
      at(7.1, a),
      at(i % 10 ? 7.16 : 7.32, a),
      at(6.94, a),
      at(6.94, a + d),
    );
    if (i % 90 < 16) accent.push(at(7.02, a), at(7.02, a + d));
  }
  strokes(marks, 0xa1bcd7, 0.24);
  strokes(accent, 0xff6225, 0.9);
  const theme = buildSet(scene, floor);
  theme("lab");
  const position = (e) => {
    floor.position.y = -1.67 - e * 1.65;
    floor.scale.setScalar(1 + e * 0.46);
  };
  return { position, theme };
}
