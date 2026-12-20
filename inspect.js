import * as T from "three";
import { catalog } from "./catalog.js";
const tint = new T.MeshBasicMaterial({
  color: 0xff982d,
  transparent: true,
  opacity: 0.61,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -2,
});
const accent = tint.clone();
accent.opacity = 0.23;
export function inspector(scene) {
  const outline = new T.Group();
  scene.add(outline);
  const panel = document.getElementById("inspection");
  let joint;
  const pivot = new T.Group();
  scene.add(pivot);
  const batches = scene.children.filter(
    (m) => m.isInstancedMesh && m.userData.source,
  );
  let solo = false,
    canFloat = false;
  function clear() {
    if (solo) {
      for (const mesh of batches) mesh.layers.enable(0);
      scene.add(outline);
      outline.position.set(0, 0, 0);
      solo = false;
    }
    canFloat = false;
    joint = null;
    document.getElementById("socket").hidden = true;
    outline.clear();
    panel.hidden = true;
  }
  function pick(hit) {
    return select(hit.object.userData.source[hit.instanceId], hit.point);
  }
  function select(node, point) {
    clear();

    let cylinder, part;
    for (let p = node; p; p = p.parent) {
      cylinder ??= p.userData.n;
      if (!part && catalog[p.userData.part]) part = p;
    }
    if (!part) return;
    canFloat = [
      "cam",
      "camCap",
      "spring",
      "keepers",
      "retainer",
      "pin",
      "rodCap",
      "rod",
      "mainCap",
      "piston",
      "crank",
      "fly",
      "intakeValve",
      "exhaustValve",
    ].includes(part.userData.part);
    joint = part.userData.joint;
    const [name, material, role] = catalog[part.userData.part];
    document.getElementById("name").textContent =
      (cylinder ? cylinder + " 缸 · " : "") + name;
    document.getElementById("material").textContent = material;
    document.getElementById("role").textContent = role;
    panel.dataset.part = part.userData.part;
    panel.hidden = false;
    const bounds = new T.Box3();
    function highlight(o) {
      if (!o.visible || (o !== part && o.userData.part)) return;
      if (o.isMesh) {
        const overlay = new T.Mesh(o.geometry, tint);
        overlay.matrixAutoUpdate = false;
        overlay.source = o;
        if (joint) overlay.material = accent;
        overlay.matrix.copy(o.matrixWorld);
        overlay.renderOrder = 3;
        outline.add(overlay);
        bounds.expandByObject(overlay);
      }
      o.children.forEach(highlight);
    }
    highlight(part);
    const radius = bounds.getBoundingSphere(new T.Sphere()).radius;
    const target =
      radius < 2 ? bounds.getCenter(new T.Vector3()) : point.clone();
    return { target, cylinder, radius };
  }
  function sync() {
    for (const mesh of outline.children) {
      mesh.matrix.copy(mesh.source.matrixWorld);
      mesh.matrixWorldNeedsUpdate = true;
    }
  }
  return {
    get solo() {
      return solo;
    },
    get canFloat() {
      return canFloat;
    },
    isolate() {
      for (const mesh of batches) mesh.layers.disable(0);
      for (const mesh of outline.children) mesh.material = mesh.source.material;
      const bounds = new T.Box3().setFromObject(outline, true);
      outline.position.copy(bounds.getCenter(new T.Vector3())).negate();
      pivot.add(outline);
      pivot.position.set(0, 2, 0);
      pivot.rotation.y = 0;
      solo = true;
      const span = bounds.getSize(new T.Vector3());
      return {
        radius: bounds.getBoundingSphere(new T.Sphere()).radius,
        wide: span.x > 2.5 * Math.max(span.y, span.z),
      };
    },
    animate(t) {
      pivot.rotation.y = 0.24 * Math.sin(t * 0.00047);
      pivot.position.y = 2 + 0.019 * Math.sin(t * 0.0011);
    },
    pick,
    select,
    sync,
    clear,
    get joint() {
      return joint;
    },
  };
}
