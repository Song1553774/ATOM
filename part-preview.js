import * as T from "three";
import { reflections } from "./film-studio.js";

// A still part only draws again on interaction. Geometry and maps belong to
// the main model. Only preview materials and a small display buffer are ours.
export function partPreview(box, highlight) {
  const canvas = box.querySelector("canvas"),
    labels = box.querySelector("svg");
  const world = new T.Scene(),
    pivot = new T.Group(),
    group = new T.Group();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 1000);
  let renderer, frame, drag, anchor, key;
  const bounds = new T.Box3(),
    viewBox = new T.Box3(),
    matrix = new T.Matrix4();
  let halfHeight;
  const materials = new Map();
  const center = new T.Vector3();
  world.add(pivot);
  pivot.add(group);
  function initialize() {
    renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(980, 430, false);
    renderer.toneMapping = T.AgXToneMapping;
    renderer.toneMappingExposure = 1.38;
    world.environment = reflections(renderer, true);
    world.environmentRotation.y = 0.32;
    const main = new T.DirectionalLight(0xfff2de, 3.6);
    main.position.set(-25, 45, 35);
    const rim = new T.DirectionalLight(0xc7ddff, 5.1);
    rim.position.set(20, 40, -25);
    world.add(main, rim);
  }
  function materialOf(src) {
    if (materials.has(src)) return materials.get(src);
    const mat = src.clone();
    // The studio encodes reflectance in alpha for the full-screen pass.
    // In the transparent part view opaque metal must stay opaque.
    mat.customProgramCacheKey = () => src.customProgramCacheKey() + "-preview";
    mat.onBeforeCompile = (shader, r) => {
      src.onBeforeCompile(shader, r);
      if (!src.transparent)
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <dithering_fragment>",
          "#include <dithering_fragment>\n gl_FragColor.a=1.;",
        );
    };
    if (mat.transmission) {
      mat.transmission = 0;
      mat.transparent = true;
      mat.opacity = 0.36;
    }
    materials.set(src, mat);
    return mat;
  }
  function render() {
    if (!renderer || !group.children.length) return;
    // Keep even a long stem inside the viewport when it turns upright.
    pivot.updateMatrix();
    matrix.multiplyMatrices(camera.matrixWorldInverse, pivot.matrix);
    viewBox.copy(bounds).applyMatrix4(matrix);
    const extent = Math.max(
      -viewBox.min.y,
      viewBox.max.y,
      (-viewBox.min.x * 43) / 98,
      (viewBox.max.x * 43) / 98,
    );
    const h = Math.max(halfHeight, extent * 1.03);
    camera.top = h;
    camera.bottom = -h;
    camera.left = (-h * 98) / 43;
    camera.right = -camera.left;
    camera.updateProjectionMatrix();
    renderer.render(world, camera);
  }
  function queue() {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = null;
        render();
      });
  }
  function reset() {
    pivot.rotation.set(0, 0, 0);
    labels.style.opacity = "";
    queue();
  }
  function rotate(x, y) {
    pivot.rotation.y += x;
    pivot.rotation.x = T.MathUtils.clamp(
      pivot.rotation.x + y,
      -Math.PI / 2,
      Math.PI / 2,
    );
    labels.style.opacity = "0";
    queue();
  }
  canvas.onpointerdown = (e) => {
    if (e.button || !e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY];
  };
  canvas.onpointermove = (e) => {
    if (!drag || !canvas.hasPointerCapture(e.pointerId)) return;
    rotate((e.clientX - drag[0]) * 0.018, (e.clientY - drag[1]) * 0.018);
    drag = [e.clientX, e.clientY];
  };
  canvas.onlostpointercapture = () => (drag = null);
  canvas.ondblclick = reset;
  canvas.onkeydown = (e) => {
    const turn = {
      ArrowRight: [0.18, 0],
      ArrowLeft: [-0.18, 0],
      ArrowUp: [0, -0.18],
      ArrowDown: [0, 0.18],
    }[e.key];
    if (turn) rotate(...turn);
    else if (e.key === "Home" || e.key === "Enter") reset();
    else return;
    e.preventDefault();
  };
  box.onpointerenter = () => highlight?.(true);
  box.onpointerleave = () => highlight?.(false);
  canvas.onfocus = () => highlight?.(true);
  canvas.onblur = () => highlight?.(false);
  function clear() {
    anchor = key = null;
    group.clear();
    for (const m of materials.values()) m.dispose();
    materials.clear();
    highlight?.(false);
  }
  function show({ root, meshes, id, name, watch }) {
    if (!root || !meshes.length) {
      clear();
      box.hidden = true;
      return;
    }
    if (root === anchor && id === key) return;
    clear();
    box.hidden = false;
    key = id;
    anchor = root;
    if (!renderer) initialize();
    const inv = root.matrixWorld.clone().invert();
    for (const node of meshes) {
      const copy = new T.Mesh(node.geometry, materialOf(node.material));
      copy.matrix.multiplyMatrices(inv, node.matrixWorld);
      copy.matrixAutoUpdate = false;
      group.add(copy);
    }
    group.position.set(0, 0, 0);
    pivot.rotation.set(0, 0, 0);
    group.rotation.set(0, 0, 0);
    const crown = watch && id === "crown";
    if (crown) group.rotation.x = -Math.PI / 2;
    bounds.setFromObject(group, true);
    bounds.getCenter(center);
    if (crown) center.set(18.7, 0, 0);
    group.position.copy(center).negate();
    bounds.translate(group.position);
    const size = bounds.getSize(new T.Vector3());
    const wide = size.y > size.x * 1.65 && size.y > size.z * 1.4;
    const eye = crown
      ? [26.3, 4, 49]
      : watch
        ? [0.38, -0.31, 1]
        : [0.51, 0.43, 1];
    camera.position
      .set(...eye)
      .normalize()
      .multiplyScalar(180);
    camera.lookAt(0, 0, 0);
    if (crown) camera.rotateZ(-0.11);
    else if (wide) camera.rotateZ(-1.2);
    camera.updateMatrixWorld();
    const span = viewBox
      .copy(bounds)
      .applyMatrix4(camera.matrixWorldInverse)
      .getSize(size);
    halfHeight = crown ? 4.643 : Math.max(0.01, span.y * 0.59, span.x * 0.265);
    labels.innerHTML = crown
      ? `<path d="M106 100 74 56H34M239 113l31 37h48" stroke="#a6a6a6" fill="none"/>
      <circle cx="106" cy="100" r="3.6"/><circle cx="239" cy="113" r="3.6"/>
      <text x="34" y="46">柄轴</text><text x="284" y="140">表冠</text>`
      : !watch && root.userData.part === "piston"
        ? `
      <path d="M145 61 90 44H36M201 128l54 20h58" stroke="#a6a6a6" fill="none"/>
      <circle cx="145" cy="61" r="3.6"/><circle cx="201" cy="128" r="3.6"/>
      <text x="36" y="34">活塞顶</text><text x="281" y="138">裙部</text>`
        : "";
    labels.style.opacity = "";
    canvas.setAttribute(
      "aria-label",
      name + "，拖动或用方向键旋转，双击或按 Home 复位",
    );
    render();
  }
  return { show, clear };
}
