import {partLeader} from "./home-tutor.js";
import {atlasLeader} from "./tutor-atlas.js";
import { Box3, Matrix4, Vector3 } from "three";

// All card coordinates are relative to main. The WebGL viewport shifts when
// the assembly controls or tutor take space, so never project against the window.
export function partCard(panel, host, camera, batches) {
  const main = host.parentElement;
  const leader = document.getElementById("selectionLine");
  const line = leader.querySelector("path"), dot = leader.querySelector("circle");
  const label=partLeader(leader);
  const atlasPin=atlasLeader();
  const tutor = document.getElementById("assistant");
  const socket = document.getElementById("socket");
  const zoom = document.getElementById("partZoom");
  const controls = main.querySelector(".director");
  const monitor = main.querySelector("aside");
  const vp = new Matrix4(), previous = new Matrix4();
  const m = new Matrix4(), box = new Box3(), pin = new Vector3();
  let layout, signature;

  // Test the projected extents of live batch instances, not their reflection
  // floor or hidden assembly sources. Stop as soon as the left lane is occupied.
  function hasRoom(edge) {
    for (const batch of batches) {
      if (!batch.visible) continue;
      const g = batch.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      for (let i = 0; i < batch.count; i++) {
        const src = batch.userData.source[i];
        box.copy(g.boundingBox).applyMatrix4(m.multiplyMatrices(vp, src.matrixWorld));
        if (box.max.z < -1 || box.min.z > 1 || box.min.y > 1 || box.max.y < -1) continue;
        if (box.min.x < edge) return false;
      }
    }
    return true;
  }
  function reset() {
    atlasPin(null);
    layout = null;
    leader.toggleAttribute("hidden", true);
    panel.className = "";
    zoom.hidden = false;
  }
  function place(point, macro, solo) {
    if (!tutor.hidden) {
      if(!solo) atlasPin(pin.copy(point).project(camera),host.getBoundingClientRect(),document.getElementById("name").textContent);
      else atlasPin(null);
      leader.toggleAttribute("hidden", true);
      layout = null;
      return;
    }
    atlasPin(null);
    const phone = innerWidth <= 900;
    const tools = !socket.hidden;
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    pin.copy(point).applyMatrix4(vp);
    if (panel.closest(".htSlot")){
      const placement = macro ? "docked" : "floating";
      if(panel.className!==placement) panel.className=placement;
      zoom.hidden=solo;
      const visible=Math.abs(pin.x)<.98 && Math.abs(pin.y)<.94 && Math.abs(pin.z)<1;
      leader.toggleAttribute("hidden",!visible);
      if (visible)label(host.offsetLeft+host.clientWidth*(1+pin.x)/2,host.offsetTop+host.clientHeight*(1-pin.y)/2,document.getElementById("name").textContent,main.clientWidth);
      layout=null;
      return;
    }
    label(0,0,"");
    const key = [phone, macro, solo, tools, host.clientWidth, host.clientHeight, main.clientWidth].join();
    if (!layout || key !== signature || !previous.equals(vp)) {
      previous.copy(vp);
      signature = key;
      const base = main.getBoundingClientRect(), stage = host.getBoundingClientRect();
      const left = stage.left - base.left, top = stage.top - base.top;
      const x = left + stage.width * (1 + pin.x) / 2;
      const y = top + stage.height * (1 - pin.y) / 2;
      const floor = controls.getBoundingClientRect().top - base.top - 10;
      zoom.hidden = solo || tools && macro;
      panel.className = "floating";
      const gap = 16, width = panel.offsetWidth;
      const floating = !phone && !solo && !macro &&
        (!monitor.offsetHeight || stage.height > panel.offsetHeight + monitor.offsetHeight + 50) &&
        hasRoom((width + gap - left) * 2 / stage.width - 1);
      panel.className = floating ? "floating" : "docked";
      let tx = 0, ty = 0;
      if (phone) {
        ty = base.height - panel.offsetHeight - 4;
      } else if (floating) {
        const limit = monitor.offsetHeight ? monitor.getBoundingClientRect().top - base.top - gap : base.height - gap;
        ty = Math.max(gap, Math.min(y - panel.offsetHeight / 2, limit - panel.offsetHeight));
      } else {
        tx = Math.max(0, left + (stage.width - panel.offsetWidth) / 2);
        ty = floor - panel.offsetHeight;
        // Keep a low pick visible, including in a tight macro shot.
        if (!solo && y >= ty - gap && x >= tx && x <= tx + panel.offsetWidth) ty = gap;
      }
      panel.style.left = Math.round(tx) + "px";
      panel.style.top = Math.round(ty) + "px";
      layout = { floating, left, top, width: stage.width, height: stage.height,
        startX: tx + panel.offsetWidth, startY: ty + panel.offsetHeight / 2 };
    }
    const hidden = !layout.floating || Math.abs(pin.x) > 1 || Math.abs(pin.y) > 1 || Math.abs(pin.z) > 1;
    leader.toggleAttribute("hidden", hidden);
    if (hidden) return;
    const { left, top, width, height, startX, startY } = layout;
    const px = left + width * (1 + pin.x) / 2;
    const py = top + height * (1 - pin.y) / 2;
    line.setAttribute("d", `M${startX} ${startY} h22 L${px} ${py}`);
    dot.setAttribute("cx", px);
    dot.setAttribute("cy", py);
  }
  return { reset, place };
}
