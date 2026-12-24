import * as T from "three";
import { catalog } from "./catalog.js";
import { selectionFinish } from "./selection-finish.js";
import { partCard } from "./part-card.js";

export function inspector(scene, camera, host, redraw) {
  const { tint, rim, resize, show, emphasize } = selectionFinish(redraw);
  const at = new T.Vector3(), local = new T.Vector3();
  let anchor = null, selectedPart;

  const outline = new T.Group();
  scene.add(outline);
  const panel = document.getElementById("inspection");
  let joint;
  const pivot = new T.Group();
  scene.add(pivot);
  const batches = scene.children.filter(
    (m) => m.isInstancedMesh && m.userData.source,
  );
  const card = partCard(panel, host, camera, batches);
  let solo = false,
    canFloat = false;
  function clear() {
    if (solo) {
      for (const mesh of batches) mesh.layers.enable(0);
      scene.add(outline);
      outline.position.set(0, 0, 0);
      solo = false;
    }
    anchor = null;
    selectedPart=null;
    show(false);
    card.reset();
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
    selectedPart=part;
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
    show(true);
    const bounds = new T.Box3();
    function highlight(o) {
      if (!o.visible || (o !== part && o.userData.part)) return;
      if (o.isMesh) {
        for (const material of [rim, tint]) {
          const overlay = new T.Mesh(o.geometry, material);
          overlay.matrixAutoUpdate = false;
          overlay.source = o;
          overlay.matrix.copy(o.matrixWorld);
          overlay.renderOrder = material === rim ? 11 : 12;
          outline.add(overlay);
          if (material === tint) bounds.expandByObject(overlay);
        }
      }
      o.children.forEach(highlight);
    }
    highlight(part);
    const radius = bounds.getBoundingSphere(new T.Sphere()).radius;
    const target = radius < 2 || !point ? bounds.getCenter(new T.Vector3()) : point.clone();
    anchor = node;
    local.copy(node.isMesh && point ? point : target).applyMatrix4(
      new T.Matrix4().copy(node.matrixWorld).invert(),
    );
    return { target, cylinder, radius };
  }
  function sync() {
    resize(host.clientWidth, host.clientHeight);
    for (const mesh of outline.children) {
      mesh.visible = true;
      for (let p = mesh.source; p; p = p.parent) {
        if (!p.visible) {
          mesh.visible = false;
          break;
        }
      }
      mesh.matrix.copy(mesh.source.matrixWorld);
      mesh.matrixWorldNeedsUpdate = true;
    }
  }
  function position() {
    return anchor && at.copy(local).applyMatrix4(anchor.matrixWorld);
  }
  return {
    position,
    emphasize,
    getPart(defaultPart){
      const root=selectedPart || defaultPart;
      if(!root)return null;
      const meshes=[];
      function collect(node){
        if(node!==root && node.userData.part)return;
        if(node.isMesh && (!selectedPart||node.visible))meshes.push(node);
        node.children.forEach(collect);
      }
      collect(root);
      return {root,meshes};
    },
    layout(macro) {
      if (!anchor) return;
      card.place(position(), macro, solo);
    },
    get solo() {
      return solo;
    },
    get canFloat() {
      return canFloat;
    },
    isolate() {
      for (const mesh of batches) mesh.layers.disable(0);
      show(false);
      for (const mesh of [...outline.children]) {
        if (mesh.material === rim) outline.remove(mesh);
        else mesh.material = mesh.source.material;
      }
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
