import * as T from "three";

// Shared by the engine and the watch. Keep the underlying metal visible.
export function selectionFinish(redraw) {
  const tint = new T.MeshBasicMaterial({
    color: 0xff881f,
    transparent: true,
    opacity: 0.105,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    toneMapped: false,
  });
  // Expand back faces by a constant number of CSS pixels. The scene depth
  // occludes hidden edges, even on repeated instances of the same geometry.
  const rim = tint.clone();
  rim.side = T.BackSide;
  rim.polygonOffset = false;
  // Keep the contour bright after the studio tone curve.
  rim.color.setRGB(2.4, 0.59, 0.045);
  const pixel = new T.Vector2();
  rim.onBeforeCompile = (shader) => {
    shader.uniforms.pixel = { value: pixel };
    shader.vertexShader = "uniform vec2 pixel;\n" + shader.vertexShader.replace(
      "#include <project_vertex>",
      `#include <project_vertex>
       vec3 n = normalize(normalMatrix * normal);
       vec2 d = n.xy - mvPosition.xy * n.z / mvPosition.z;
       gl_Position.xy += d / max(length(d), .1) * pixel * gl_Position.w;`,
    );
  };
  let fade, emphasis = false;
  function reveal() {
    const start = performance.now();
    function step(now) {
      const t = Math.min(1, Math.max(12, now - start) / 180);
      const strength = 1 - (1 - t) ** 3;
      tint.opacity = (emphasis ? 0.25 : 0.105) * strength;
      rim.opacity = 0.93 * strength;
      redraw();
      if (t < 1) fade = requestAnimationFrame(step);
    }
    step(start + (matchMedia("(prefers-reduced-motion: reduce)").matches ? 180 : 12));
  }
  return {
    tint, rim,
    emphasize(on) {
      if (emphasis === on) return;
      emphasis = on;
      tint.opacity = on ? 0.25 : 0.105;
      redraw();
    },
    resize(width, height) {
      pixel.set(4.2 / width, 4.2 / height);
    },
    show(on) {
      cancelAnimationFrame(fade);
      if (on) reveal();
    },
  };
}
