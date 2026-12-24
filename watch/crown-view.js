import { MeshBasicMaterial } from "three";
import { m as finish } from "./studio.js";

// Tag before batching so a single instance buffer never spans two paths.
export function markLayers(body, cal) {
  const tag = (root, layer) =>
    root.traverse((o) => {
      if (o.isMesh) o.crownLayer = layer;
    });
  for (const id of ["body", "bezel", "glass", "back"]) tag(body[id], "case");
  tag(cal.dial, "dial");
  tag(cal.hands, "hands");
  tag(body.crown, "crown");
  tag(cal.mainspring, "springStrip");
  tag(cal.bal, "balance");
  for (const [layer, parts] of Object.entries(cal.works))
    for (const part of parts) tag(part, layer);
}
export function crownView(head) {
  const meshes = [],
    variants = new Map();
  head.traverse((o) => {
    if (o.isMesh && o.visible) meshes.push([o, o.material, o.castShadow]);
  });
  function material(original, layer, active) {
    const key = original.id + ":" + layer + ":" + active;
    if (variants.has(key)) return variants.get(key);
    let m;
    if (layer === "springBed" && active !== "set") {
      m = new MeshBasicMaterial({ color: 0x111c29 });
    } else if (
      (layer === "balance" && active === "wind") ||
      (layer === "drum" && active !== "set") ||
      layer === "crown" ||
      layer === "input" ||
      layer === active ||
      (layer === "hands" && active !== "barrel") ||
      (layer === "springStrip" && active !== "set") ||
      (active === "barrel" && layer === "wind")
    ) {
      m = original.clone();
      // PhysicalMaterial.clone drops the machining shader's custom tangent frame.
      if (original.anisotropy > 0) {
        m.onBeforeCompile = original.onBeforeCompile;
        m.customProgramCacheKey = original.customProgramCacheKey;
      }
      if (
        (layer === active || layer === "input") &&
        [finish.gold, finish.turn].includes(original)
      ) {
        m.color.setHex(0x65cfb9);
        m.metalness = 0.82;
        m.roughness = 0.28;
      }
      if (m.emissive && layer !== "balance" && layer !== "drum") {
        m.emissive.setHex(
          layer === "springStrip"
            ? 0xd47515
            : layer === "crown"
              ? 0xba541a
              : layer === "hands"
                ? 0x453527
                : 0x008775,
        );
        m.emissiveIntensity = 0.55;
        if (layer === "springStrip") {
          m.color.setHex(0xffcc78);
          m.metalness = 0.64;
          m.emissiveIntensity = 0.62;
        }
      }
    } else {
      const opacity =
        { case: 0.048, dial: 0.23, wind: 0.13, set: 0.13 }[layer] ?? 0.055;
      m = new MeshBasicMaterial({
        color: 0x8ba4b9,
        transparent: true,
        opacity,
        depthWrite: false,
      });
    }
    variants.set(key, m);
    return m;
  }
  let previous;
  return (active) => {
    if (previous === active) return;
    previous = active;
    for (const [o, original, shadow] of meshes) {
      o.material = active ? material(original, o.crownLayer, active) : original;
      o.castShadow = active ? false : shadow;
    }
  };
}
