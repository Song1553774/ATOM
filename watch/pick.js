import { Raycaster, Vector2 } from "three";

// The batch copies each source transform exactly. Test the original meshes once,
// including hidden batch sources, so moving instances resolve to their own groups.
export function installPicking(canvas, camera, world, body, cal, open) {
  const ids = new Map();
  for (const [key, obj] of Object.entries({
    ...body,
    ...cal,
    ...cal.pickTargets,
  }))
    if (obj?.isObject3D) ids.set(obj, key);
  cal.rotors.forEach((obj, i) =>
    ids.set(obj, ["barrel", "centre", "third", "fourth", "escape"][i]),
  );
  for (const [obj] of cal.screws) ids.set(obj, "screw");
  const band = world.getObjectByName("Bracelet");
  band.traverse((obj) => {
    if (obj.name === "Clasp") ids.set(obj, "clasp");
    if (obj.name.startsWith("Link ")) ids.set(obj, "link");
  });
  const bandMeshes = new Set();
  band.traverse((obj) => {
    if (obj.isMesh) bandMeshes.add(obj);
  });
  function identify(object) {
    for (let node = object; node; node = node.parent) {
      const id = ids.get(node) || node.watchPart;
      if (id) return { id, root: node };
    }
  }
  const sources = new Map(), owners = new Map();
  world.traverse((obj) => {
    if (!obj.isMesh || obj.isInstancedMesh) return;
    const owner = identify(obj);
    if (!owner) return;
    owners.set(obj, owner);
    const key = owner.id;
    if (!sources.has(key)) sources.set(key, []);
    sources.get(key).push(obj);
  });
  const ray = new Raycaster();
  // Only source meshes with a part identity can win. Cache the two lists
  // so a tap doesn't traverse batch copies, highlights and the entire watch.
  const assembled = Array.from(owners.keys());
  const unstrapped = assembled.filter(obj => !bandMeshes.has(obj));
  function hit(x, y) {
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new Vector2(
        (2 * (x - rect.left)) / rect.width - 1,
        1 - (2 * (y - rect.top)) / rect.height,
      ),
      camera(),
    );
    ray.near = ray.camera.near;
    const meshes = band.visible ? assembled : unstrapped;
    let windowPart = null;
    for (const { object, point } of ray.intersectObjects(meshes, false)) {
      const part = owners.get(object);
      if (!part) continue;
      const hit = { ...part, object, local: object.worldToLocal(point) };
      if (
        (part.id === "glass" || part.id === "back") &&
        object.material.transparent
      ) {
        windowPart ??= hit;
        continue;
      }
      return hit;
    }
    return windowPart;
  }
  let down;
  canvas.addEventListener("pointerdown", (e) => {
    down =
      e.isPrimary && e.button === 0
        ? { x: e.clientX, y: e.clientY, id: e.pointerId }
        : null;
  });
  canvas.addEventListener("pointermove", (e) => {
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5)
      down = null;
  });
  canvas.addEventListener("pointercancel", () => {
    down = null;
  });
  canvas.addEventListener("pointerup", (e) => {
    const start = down;
    down = null;
    if (
      !start ||
      start.id !== e.pointerId ||
      Math.hypot(e.clientX - start.x, e.clientY - start.y) > 5
    )
      return;
    open(hit(e.clientX, e.clientY));
  });
  return { sources, owners, band, bandMeshes, hit };
}
