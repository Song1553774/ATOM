import { reflections } from "./film-studio.js";
import { lastStep } from "./assembly.js";
import { obsidian } from "./obsidian.js";
import { buildSet } from "./set.js";
import * as T from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import environmentBytes from "./assets/studio-small-03.hdr";
export function studio(scene, renderer) {
  renderer.toneMappingExposure = 1.0;
  // Other themes use the photographic HDR. Decode it on first selection.
  let original;
  function loadHDR() {
    const { data, width, height, type } = new HDRLoader().parse(
      environmentBytes.buffer,
    );
    const source = new T.DataTexture(data, width, height, T.RGBAFormat, type);
    source.colorSpace = T.LinearSRGBColorSpace;
    source.mapping = T.EquirectangularReflectionMapping;
    source.flipY = true;
    source.needsUpdate = true;
    const pmrem = new T.PMREMGenerator(renderer);
    const environment = pmrem.fromEquirectangular(source).texture;
    source.dispose();
    pmrem.dispose();
    return environment;
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  let shadowAngle = -Infinity,
    shadowState;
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
  const orange = new T.PointLight(0xff7131, 7, 8);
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

  const softboxes = reflections(renderer, false);
  // Fill the open cylinder banks without bleaching the outer casings.
  const room = new T.Scene();
  room.background = new T.Color(0.035, 0.04, 0.052);
  const generator = new T.PMREMGenerator(renderer);
  function card(x, y, z, w, h, tint, power) {
    const panel = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        color: new T.Color(tint).multiplyScalar(power),
        side: T.DoubleSide,
      }),
    );
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    room.add(panel);
  }
  card(-2, 6, -4, 11, 1, 0xd1e4ff, 17);
  card(1, 6, 2, 9, 1.45, 0xfff7ee, 6.1);
  card(5, 2, -3, 0.75, 7, 0xffd5ad, 7);
  card(-6, 2, 2, 1, 6, 0xbde0ff, 9);
  card(0, 1, 7, 8, 0.6, 0xfff0d5, 5);
  // Narrow neutral reflectors and low bounce recover the cylindrical silhouettes.
  card(-1, 0.4, -6, 9.6, 0.48, 0xe5efff, 4.4);
  card(0, -4, 2, 9, 1.45, 0xf1ede8, 0.82);
  card(4.3, 1.3, 4.6, 0.55, 5, 0xf8fbff, 3.7);
  card(-5.2, 1.7, -1.4, 1.15, 6, 0xe4eaff, 2.2);
  const sectionBoxes = generator.fromScene(room, 0.012).texture;
  generator.dispose();
  room.children.forEach((m) => {
    m.geometry.dispose();
    m.material.dispose();
  });
  const dark = obsidian(scene);
  const setTheme = buildSet(scene, floor);
  let sectioned = false,
    sectionMix = 0,
    sectionGoal = 0,
    sectionFrom = 0,
    sectionStart = 0,
    activeTheme;
  // 剖视过渡：灯光颜色与环境强度/旋转按 0..1 渐变，环境贴图在过渡中点切换。
  const keyBase = new T.Color(0xfff2da),
    keyCut = new T.Color(0xfffaf4),
    rimBase = new T.Color(0xbfdcff),
    rimCut = new T.Color(0xd4e5fd);
  const noMotion = () =>
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  const theme = (value) => {
    activeTheme = value;
    setTheme(value);
    const black = value === "obsidian";
    renderer.toneMapping = T.AgXToneMapping;
    scene.environment = black
      ? sectionMix >= 0.5
        ? sectionBoxes
        : softboxes
      : (original ??= loadHDR());
    dark.floor.visible = dark.sweep.visible = black;
    floor.visible = !black;
    orange.visible = !black;
    if (black) scene.background = dark.sky;
    key.position.set(black ? -8 : 5, black ? 16 : 11, black ? 12 : 4);
    rim.position.set(black ? 2 : -4, black ? 4 : 6, -6);
    key.intensity = black ? 2.84 - 0.54 * sectionMix : 2.85;
    rim.intensity = black ? 6.35 - 1.75 * sectionMix : 4;
    scene.environmentIntensity = black ? 0.84 + 0.045 * sectionMix : 0.64;
    if (black) {
      renderer.toneMappingExposure = 1.54 - 0.32 * sectionMix;
      key.color.lerpColors(keyBase, keyCut, sectionMix);
      rim.color.lerpColors(rimBase, rimCut, sectionMix);
      scene.environmentRotation.y = 0.32 + 0.63 * sectionMix;
      return;
    }
    renderer.toneMappingExposure = value === "gallery" ? 0.94 : 0.98;
    key.color.setHex(value === "gallery" ? 0xffcb99 : 0xfff4e5);
    rim.color.setHex(
      value === "lab" ? 0x9ccaf5 : value === "gallery" ? 0xffd8b0 : 0xe2e6ef,
    );
    scene.environmentRotation.y = value === "studio" ? 1.65 : 0.8;
  };
  theme("obsidian");
  const position = (e) => {
    const descent = 2.9 * T.MathUtils.smootherstep(e * lastStep, 9, 10);
    dark.floor.position.y = -1.65 - e * 1.73 - descent;
    floor.position.y = -1.67 - e * 1.65 - descent;
    floor.scale.setScalar(1 + e * 0.46);
  };
  return {
    position,
    get dark() {
      return activeTheme === "obsidian";
    },
    theme,
    section(on) {
      if (sectioned === on) return;
      sectioned = on;
      sectionGoal = on ? 1 : 0;
      if (noMotion()) {
        sectionMix = on ? 1 : 0;
        theme(activeTheme);
        return;
      }
      sectionFrom = sectionMix;
      sectionStart = performance.now();
    },
    tick(time, travel) {
      if (travel !== undefined) {
        sectionMix = T.MathUtils.smootherstep(travel, 0.26, 0.8);
        theme(activeTheme);
        return;
      }
      if (sectionMix === sectionGoal) return;
      const k = Math.min(1, (time - sectionStart) / 620);
      sectionMix =
        sectionFrom +
        (sectionGoal - sectionFrom) * T.MathUtils.smootherstep(k, 0, 1);
      theme(activeTheme);
    },
    light(time, angle, signature, quality) {
      const state = activeTheme + signature;
      // The key is fixed in world space. Camera motion alone does not move a shadow.
      if (shadowState !== state || Math.abs(angle - shadowAngle) >= 1.25) {
        shadowAngle = angle;
        shadowState = state;
        renderer.shadowMap.needsUpdate = true;
      }
      dark.prepare(time, state, quality, sectionMix);
      if (!dark.sweep.visible) return;
      dark.sweep.target.position.set(Math.sin(time * 0.00055) * 6, 2, 0);
      dark.sweep.position.x = Math.cos(time * 0.00055) * 6;
    },
  };
}
