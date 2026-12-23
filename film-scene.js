import * as T from "three";
import { engine } from "./model.js";
import { m, useCrystalReflection } from "./watch/studio.js";
import { makeCase, bracelet } from "./watch/case.js";
import { calibre } from "./watch/calibre.js";
import { pose } from "./watch/motion.js";
import { rig } from "./film-studio.js";

const { lerp: mix, smootherstep: ramp } = T.MathUtils;
const v = (...p) => new T.Vector3(...p);
const W = 1920,
  H = 1080;
function canvas() {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  return c.getContext("2d");
}
const out = canvas(),
  surface = canvas();
let move, cal, watchFloor;
const world = new T.Group(),
  marks = new T.Group();
const motor = rig((scene) => {
  move = engine(scene);
  scene.add(marks);
  marks.position.set(5.45, 3.39, 1.96);
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * i) / 6;
    const baton = new T.Mesh(
      new T.BoxGeometry(0.014, 0.094, 0.022),
      new T.MeshStandardMaterial({
        color: 0xffcf84,
        metalness: 0.76,
        roughness: 0.18,
        emissive: 0xffbd61,
      }),
    );
    baton.rotation.x = -a;
    baton.position.set(0, 0.647 * Math.cos(a), -0.647 * Math.sin(a));
    marks.add(baton);
  }
  // The hub picks up the concentric red bearing just before the match cut.
  for (const [radius, width, tint] of [
    [0.144, 0.009, 0xf4c58e],
    [0.113, 0.027, 0x730318],
    [0.072, 0.005, 0xf3d6ae],
  ]) {
    const ring = new T.Mesh(
      new T.TorusGeometry(radius, width, 24, 100),
      new T.MeshStandardMaterial({
        color: tint,
        metalness: 0.78,
        roughness: 0.16,
      }),
    );
    ring.rotation.y = Math.PI / 2;
    ring.position.x = 0.079;
    marks.add(ring);
  }
});
const watch = rig((scene) => {
  useCrystalReflection(m.glass);
  m.glass.specularIntensity = 0.035;
  const coat = m.glass.onBeforeCompile;
  m.glass.onBeforeCompile = (s) => {
    coat(s);
    s.fragmentShader = s.fragmentShader.replace(
      "totalSpecular += vec3",
      "totalSpecular *= .055; totalSpecular += vec3",
    );
  };
  m.mark.emissive.setHex(0x5e503a);
  m.gold.color.setHex(0xf8b758);
  m.blue.color.setHex(0x4366a3);
  m.ruby.color.setHex(0x670017);
  m.ruby.metalness = 0.5;
  world.scale.setScalar(0.1);
  scene.add(world);
  makeCase(world);
  cal = calibre(world);
  bracelet(world)(pose(0), true);
}, true);

function halo(x, y, rx, ry, tint, angle = 0) {
  out.save();
  out.translate(x * W, y * H);
  out.rotate(angle);
  out.scale(rx * W, ry * H);
  const g = out.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, tint);
  g.addColorStop(1, "transparent");
  out.fillStyle = g;
  out.fillRect(-1, -1, 2, 2);
  out.restore();
}
function plate(render, shot, x, y, size, ground, warm) {
  const left = W * (x - size / 2),
    top = H * (y - size / 2);

  if (ground > 0.01) {
    out.save();
    out.globalAlpha = ground;
    const floor = y + size * (warm ? 0.382 : 0.332);
    halo(x, floor, 0.47 * size, 0.13 * size, warm ? "#9f643a66" : "#4e8ab2a3");
    halo(x, floor, 0.35 * size, 0.025 * size, "#000000ed");
    const reflection = render({ ...shot, floor: warm ? watchFloor : -1.61 });
    surface.clearRect(0, 0, W, H);
    surface.drawImage(reflection, 0, 0);
    out.globalAlpha = 0.37 * ground;
    out.filter = "blur(8px)";
    out.translate(0, 2 * H * y);
    out.scale(1, -1);
    out.drawImage(surface.canvas, left, top, W * size, H * size);
    out.restore();
  }
  out.drawImage(render(shot), left, top, W * size, H * size);
}
function engineShot(t, dual) {
  const reveal = ramp(t, 2, 3.72),
    push = ramp(t, 5.22, 6.65),
    dive = ramp(t, 7.91, 8.59);
  const orbit = ramp(t, 2.8, 6.8),
    a = ramp(t, 6.1, 8.42);
  const target = v(2.36 - 0.95 * t, 5.21, 1.38)
    .lerp(v(0, 1.6, 0), reveal)
    .lerp(v(5.53, 3.39, 1.96), push);
  const dir = v(1, 0.53, 0.5 + 0.075 * t)
    .lerp(v(0.5 + 0.71 * orbit, 0.365 - 0.08 * orbit, 1), reveal)
    .lerp(v(1, 0.19 * (1 - a), 0.32 * (1 - a)), push);
  const wide = 21.4 - 0.65 * orbit;
  const d = mix(
    mix(3.62 + 0.24 * t, wide, reveal),
    mix(3.48, 2.71, a) * Math.pow(0.153, dive),
    push,
  );
  marks.visible = t > 5.9 && t < 8.63;
  marks.children.forEach((o) =>
    o.scale.setScalar(Math.max(0.001, ramp(t, 5.98, 6.3))),
  );
  marks.children
    .slice(0, 12)
    .forEach(
      (b, i) =>
        (b.material.emissiveIntensity =
          4 * ramp(t, 6.24 + i * 0.12, 6.41 + i * 0.12)),
    );
  move(150 * t, 0, 1);
  const pan = 0.16 * t - 0.49;
  const zoom = dual ? ramp(t, 13.16, 14.94) : 0;
  const shot = dual
    ? {
        target: v(0, 1.56, 0),
        dir: v(0.59 + 0.11 * zoom, 0.4, 1),
        d: 24,
        exposure: 1.38,
        pan: 0.19 + 0.08 * (t - 14),
      }
    : {
        target,
        dir,
        d,
        roll: -0.12 * (1 - reveal) + 0.07 * push * (1 - a),
        pan,
        aperture: mix(0.147, 0, reveal) + 0.131 * push * (1 - dive),
        focus: d + 0.05 * push,
        exposure: 0.58 + 0.67 * reveal,
      };
  plate(
    motor,
    shot,
    dual ? mix(-0.23, 0.218, zoom) : 0.5,
    0.5,
    dual ? 0.65 : 1,
    dual ? 1 : reveal * (1 - push),
    false,
  );
}
function watchShot(t) {
  const pull = ramp(t, 8.48, 9.58),
    swing = ramp(t, 8.6, 11.65),
    wide = ramp(t, 10.85, 12.38);
  const drift = ramp(t, 11.42, 15.85),
    dual = ramp(t, 13.16, 14.94);
  // Slow the escapement for the macro, then return to real time without a phase jump.
  const elapsed = t - 8.5;
  const blend = T.MathUtils.clamp(elapsed - 2.7, 0, 1);
  cal.tick(
    0.23 * elapsed +
      0.77 * (blend ** 3 * (1 - 0.5 * blend) + Math.max(0, elapsed - 3.7)),
  );
  world.rotation.z = -0.55 * wide;
  const target = v(-1.044 + 0.24 * swing, -0.137, 0.144).lerp(
    v(0.1, -0.6, -1.2),
    wide,
  );
  const dir = v(0.32 * swing, -0.65 * swing, 1).lerp(
    v(0.28 + 0.28 * drift, -0.36 + 0.09 * drift, 1),
    wide,
  );
  const d = mix(0.237 + 1.38 * pull + 0.3 * swing, 17.8 - 0.18 * drift, wide);
  if (watchFloor === undefined && wide > 0.01) {
    const z = world.rotation.z;
    world.rotation.z = -0.55;
    watchFloor = new T.Box3().setFromObject(world, true).min.y;
    world.rotation.z = z;
  }
  const shot = {
    target,
    dir,
    d,
    roll: 0.14 * swing * (1 - wide),
    focus: d + 0.012,
    aperture: 0.123 * pull * (1 - wide),
    pan: 0.17 * (t - 11.9),
    exposure: 0.97 + 0.22 * wide,
  };
  plate(watch, shot, 0.5 + dual * 0.3, 0.493, 1 - 0.273 * dual, wide, true);
}

function titles(t) {
  out.save();
  out.fillStyle = "#fff0db";
  out.textAlign = "center";
  function title(str, size, y, delay, spacing) {
    out.globalAlpha = ramp(t, delay, delay + 0.72);
    out.font = "500 " + size + 'px "Segoe UI","Microsoft YaHei",sans-serif';
    out.letterSpacing = spacing + "px";
    out.fillText(str, W / 2 + spacing / 2, y);
  }
  title("十二次点火，一圈刻度。", 25, 653, 14.39, 6);
  title("ATOM", 80, 463, 14.67, 25);
  title("万物解构", 27, 536, 14.84, 20);
  out.restore();
}
function draw(t) {
  out.fillStyle = "#040508";
  out.fillRect(0, 0, W, H);
  const dual = ramp(t, 13.16, 14.94),
    warm = t >= 8.5;
  if (!warm || dual > 0) {
    const x = warm ? mix(-0.23, 0.218, dual) : 0.5;
    halo(x, 0.4, 0.54 - 0.25 * dual, 0.68, "#295585");
    halo(x + 0.17, 0.24, 0.25, 0.53, "#4576a78c", -0.75);
    halo(x, 0.39, 0.36, 0.32, "#4b99ce6b");
  }
  if (warm) {
    halo(0.48 + 0.32 * dual, 0.45, 0.58 - 0.32 * dual, 0.77, "#4d3021");
    halo(0.15 + 0.79 * dual, 0.04, 0.105, 0.74, "#ffbd7d9b", 0.74);
  }
  if (t > 8.38 && t < 8.62) {
    engineShot(t, false);
    out.globalAlpha = ramp(t, 8.38, 8.62);
    watchShot(t);
    out.globalAlpha = 1;
  } else {
    if (!warm || dual > 0) engineShot(t, warm);
    if (warm) watchShot(t);
  }
  if (dual) titles(t);
  const shade = out.createRadialGradient(960, 540, 260, 960, 540, 1240);
  shade.addColorStop(0, "transparent");
  shade.addColorStop(1, "#000107b3");
  out.fillStyle = shade;
  out.fillRect(0, 0, W, H);
  out.fillStyle = "black";
  out.globalAlpha = 1 - ramp(t, 0, 0.65);
  out.fillRect(0, 0, W, H);
  out.globalAlpha = 1;
}
const shutter = canvas();
window.frame = (t) => {
  // Sample the faster camera travel across a short shutter interval.
  const moving =
    (t >= 2 && t < 3.72) ||
    (t >= 5.22 && t < 6.65) ||
    (t >= 7.85 && t < 9.62) ||
    (t >= 10.85 && t < 12.38) ||
    (t >= 13.16 && t < 14.94);
  if (moving) {
    draw(t - 1 / 285);
    shutter.drawImage(out.canvas, 0, 0);
    draw(t + 1 / 285);
    out.globalAlpha = 0.5;
    out.drawImage(shutter.canvas, 0, 0);
    out.globalAlpha = 1;
  } else draw(t);
  return out.canvas.toDataURL("image/jpeg", 0.968);
};
