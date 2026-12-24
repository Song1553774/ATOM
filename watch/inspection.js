import {partLeader} from "../home-tutor.js";
import {atlasLeader} from "../tutor-atlas.js";
import { Box3, Matrix4, Vector3 } from "three";
import { parts } from "./context.js";

const el = (id) => document.getElementById(id);
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

// Project the original meshes rather than the much larger instanced batches.
// Only recompute the free space on a view change, not every tick of the watch.
function freeSpace(camera, { owners, band, bandMeshes }) {
  const vp = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const m = new Matrix4(), box = new Box3(), bounds = new Box3();
  for (const obj of owners.keys()) {
    if (!band.visible && bandMeshes.has(obj)) continue;
    const geometry = obj.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    box.copy(geometry.boundingBox).applyMatrix4(m.multiplyMatrices(vp, obj.matrixWorld));
    if (box.max.z < -1 || box.min.z > 1) continue;
    bounds.union(box);
  }
  return {
    left: (1 + bounds.min.x) * innerWidth / 2,
    right: (1 + bounds.max.x) * innerWidth / 2,
    top: (1 - bounds.max.y) * innerHeight / 2,
    bottom: (1 - bounds.min.y) * innerHeight / 2,
  };
}

export function inspection(camera, picking, demo, openGuide, zoom, release) {
  const layer = el("inspection"), card = el("partCard");
  const path = layer.querySelector("path"), dot = layer.querySelector("circle");
  const panel = el("guidePanel"), footer = document.querySelector("footer");
  let selected, pin, placement;
  const line = layer.querySelector("svg");
  const point = new Vector3();
  const leader=atlasLeader();
  const tutor = openGuide.tutor, label = partLeader(line);

  function clear() {
    leader(null);
    if (!selected) return;
    selected = null;
    tutor.select(null);
    layer.hidden = true;
    demo.preview(null);
    release();
  }
  function pick(hit) {
    if (!hit) return clear();
    selected = hit;
    tutor.select(hit.id);
    layer.dataset.part=hit.id;
    placement = null;
    const [name, , , fact] = parts[hit.id];
    el("partName").textContent = name;
    el("partFact").textContent = fact;
    demo.preview(hit.id, hit.root);
  }
  function ask() {
    if (!selected) return;
    layer.hidden = true;
    // Keep the tutor in one predictable location, irrespective of the hit.
    openGuide(selected.id);
  }
  el("partClose").onclick = clear;
  el("partZoom").onclick = () => zoom(anchor().clone());
  el("partAsk").onclick = ask;
  el("guide").onclick = () => panel.open ? panel.close() : selected ? ask() : openGuide();
  panel.addEventListener("close", () => {
    if (!panel.open) clear();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !document.querySelector("dialog[open]")) clear();
  });

  function anchor() {
    return point.copy(selected.local).applyMatrix4(selected.object.matrixWorld);
  }
  function place(macro, split) {
    const w = innerWidth, h = innerHeight;
    const floor = Math.round(footer.getBoundingClientRect().top) - 12;
    const margin = Math.max(24, Math.round(w * 0.045));
    const top = Math.max(84, h * 0.12);
    const room = !macro && w > 850 && h >= 550 && !demo.active;
    if (room) {
      layer.className = "floating";
      const cw = card.offsetWidth, ch = card.offsetHeight;
      const space = freeSpace(camera, picking);
      const right = w - margin - cw;
      const y = clamp(pin.y - ch / 2, top, floor - ch);
      const gap = cw + margin + 18;
      if (space.left >= gap && (!split || y > el("status").getBoundingClientRect().bottom + 12))
        return { x: Math.max(margin, space.left - cw - 52), y, cw, ch };
      if (space.right <= w - gap) return { x: right, y, cw, ch };
      if (split && w >= 1040 && space.top > top + 90) {
        layer.className = "floating overhead";
        const width = card.offsetWidth, height = card.offsetHeight;
        if (top + height + 8 < space.top) {
          const x = clamp(pin.x - width / 2, margin, w - margin - width);
          if (x < el("status").getBoundingClientRect().right + 12)
            layer.classList.add("replacesStatus");
          return { x, y: top, cw: width, ch: height, above: true };
        }
        layer.className = "floating";
      }
      if (space.top > top + ch + 12) return { x: right, y: top, cw, ch };
      if (space.bottom < floor - ch - 12)
        return { x: clamp(pin.x - cw / 2, margin, right), y: floor - ch, cw, ch };
    }
    layer.className = "docked";
    return { x: (w - card.offsetWidth) / 2, y: floor - card.offsetHeight };
  }
  function update(dirty, macro, split) {
    if (!selected || panel.open) return;
    if(dirty) tutor.select(selected.id);
    // Anchor the label to the stationary side of the oscillating wheel.
    const rim = tutor.docked && selected.id==="bal";
    const p = (rim ? point.set(-4.65,0,0.44).applyMatrix4(selected.root.matrixWorld) : anchor()).project(camera);
    pin = { x: (p.x + 1) * innerWidth / 2, y: (1 - p.y) * innerHeight / 2 };
    layer.hidden = false;
    if(tutor.docked){
      if(layer.className!=="linked") layer.className="linked";
      placement=null;
      const visible=pin.y>66 && pin.y<innerHeight - Math.max(86,innerHeight*.114) && Math.abs(p.x)<0.98 && Math.abs(p.z)<1;
      line.style.visibility=visible?"":"hidden";
      if(visible)label(pin.x,pin.y,parts[selected.id][0],innerWidth);
      return;
    }
    if (dirty || !placement) {
      label(0,0,"");
      placement = place(macro, split);
      card.style.left = Math.round(placement.x) + "px";
      card.style.top = Math.round(placement.y) + "px";
    }
    const { x, y, cw, ch, above } = placement;
    if (!cw) return;
    const visible = Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && Math.abs(p.z) < 1;
    line.style.visibility = visible ? "" : "hidden";
    if (!visible) return;
    const end = pin.x < x ? x : x + cw;
    const mid = y + ch / 2;
    const start = above
      ? `M${clamp(pin.x, x + 18, x + cw - 18)} ${y + ch} v12`
      : `M${end} ${mid} H${end + (pin.x < x ? -22 : 22)}`;
    path.setAttribute("d", `${start} L${pin.x} ${pin.y}`);
    dot.setAttribute("cx", pin.x);
    dot.setAttribute("cy", pin.y);
  }
  return { pick, clear, update, get active() { return !!selected; }, get id(){return selected?.id},
    get root(){return selected?.root},
    label(cam,right){
      if(!selected||!right)return leader(null);
      const pos=selected.id==="crown"?point.set(24.5,0,0).applyMatrix4(selected.root.matrixWorld):anchor();
      leader(pos.project(cam),{left:0,top:0,width:innerWidth,height:innerHeight},parts[selected.id][0],right);
    }
  };
}
