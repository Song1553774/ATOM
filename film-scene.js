import * as T from "three";
import { engine } from "./model.js";
import { m, useCrystalReflection } from "./watch/studio.js";
import { makeCase, bracelet } from "./watch/case.js";
import { calibre } from "./watch/calibre.js";
import { pose } from "./watch/motion.js";
import { bearing, dressWheel, sweep } from "./film-bearing.js";
import { rig, finishBells } from "./film-studio.js";

const { lerp: mix, smootherstep: ramp } = T.MathUtils;
const v = (...p) => new T.Vector3(...p);
const S = FILM_SCALE,
  W = 1920 * S,
  H = 1080 * S;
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
const jewelMount = new T.Group();
const chase = new T.PointLight(0xffbb69, 0, 0.94, 2);
const motor = rig((scene) => {
  move = engine(scene);
  move(0, 0, 1);
  finishBells(scene);
  scene.add(marks, chase);
  marks.position.set(5.45, 3.39, 1.96);
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * i) / 6;
    const baton = new T.Mesh(
      new T.BoxGeometry(0.014, 0.091, 0.024),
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
  marks.children.forEach((tick) => (tick.material.userData.filmProp = true));
  dressWheel(marks);
  marks.add(jewelMount);
  const jewel = bearing(jewelMount);
  jewel.rotation.y = Math.PI / 2;
  jewel.position.x = 0.134;
  jewel.scale.setScalar(0.2);
});
const watch = rig((scene) => {
  useCrystalReflection(m.glass);
  m.glass.specularIntensity = 0.035;
  const coat = m.glass.onBeforeCompile;
  m.glass.onBeforeCompile = (s) => {
    coat(s);
    s.fragmentShader = s.fragmentShader.replace(
      "totalSpecular += vec3",
      "totalSpecular *= .009; totalSpecular += .16*vec3",
    );
  };
  m.mark.emissive.setHex(0x5e503a);
  m.gold.color.setHex(0xf8b758);
  m.blue.color.setHex(0x5176ae);
  m.ruby.color.setHex(0x670017);
  m.ruby.metalness = 0.5;
  world.scale.setScalar(0.1);
  scene.add(world);
  makeCase(world);
  cal = calibre(world);
  const jewel = bearing(cal.bal);
  jewel.position.z = 0.98;
  // Flag rear reflections in the exposed balance window.
  const shade = new T.Mesh(
    new T.CircleGeometry(4.74, 128),
    new T.MeshBasicMaterial({ color: 0x051126 }),
  );
  shade.position.z = -0.48;
  cal.bal.add(shade);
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
// Static woven highlights for the watch plinth, in screen space behind the live asset.
function satin() {
  const c = canvas(),
    h = 360 * S,
    frame = c.createImageData(W, h);
  const square = (x) => x * x;
  for (let i = 0; i < W; i++) {
    const x = i / W;
    for (let j = 0; j < h; j++) {
      const y = j / h;
      const fold =
        0.113 * Math.sin(8 * x + 0.8) + 0.084 * Math.cos(15 * x + 0.15);
      const a = y - 0.53 + fold;
      const b = y - 0.79 - 0.068 * Math.sin(16 * x + 0.5) + 0.88 * fold;
      const light =
        Math.exp(-square((x - 0.11) * 6)) +
        0.87 * Math.exp(-square((x - 0.84) * 7));
      const sheen =
        light *
        (0.27 * Math.exp(-square(a * 5)) +
          Math.exp(-square(a * 31)) +
          0.82 * Math.exp(-square(b * 15)));
      const fibre =
        0.74 +
        0.38 *
          T.MathUtils.euclideanModulo(
            Math.sin(i * 47.14 + j * 87.54) * 536.12,
            1,
          );
      const n = (j * W + i) * 4;
      frame.data[n] = 255;
      frame.data[n + 1] = 195;
      frame.data[n + 2] = 148;
      frame.data[n + 3] = 109 * sheen * fibre;
    }
  }
  c.putImageData(frame, 0, H - h);
  return c.canvas;
}
const cloth = satin();
const streaks = canvas();
function stage(x, size, y, warm) {
  // Integrate the reflected model vertically to simulate an anisotropic
  // floor. Sample the actual highlights, so they follow the moving lens.
  const c = streaks;
  c.clearRect(0, 0, W, H);
  c.save();
  c.translate(0, H * 0.94);
  c.scale(1, -1);
  c.filter = "blur(" + 6 * S + "px)";
  for (let i = -3; i <= 3; i++) {
    c.globalAlpha = 0.19;
    c.drawImage(
      surface.canvas,
      0,
      0,
      W,
      H,
      0,
      -0.36 * H + 14 * i * S,
      W,
      0.85 * H,
    );
  }
  c.restore();
  c.save();
  c.globalCompositeOperation = "destination-in";
  const mask = c.createLinearGradient(0, 0.7 * H, 0, H);
  mask.addColorStop(0, "transparent");
  mask.addColorStop(0.47, "#0005");
  mask.addColorStop(0.73, "#000b");
  mask.addColorStop(1, "transparent");
  c.fillStyle = mask;
  c.fillRect(0, 0, W, H);
  c.restore();
  out.drawImage(
    c.canvas,
    (x - size * 0.5) * W,
    (y - size * 0.5) * H,
    W * size,
    H * size,
  );
  const floor = y + (warm ? 0.397 : 0.352) * size;
  const glints = warm
    ? [
        [0.007, 0.8],
        [0.028, 0.56],
        [-0.069, 0.52],
        [-0.056, 0.61],
        [0.089, 0.39],
      ]
    : [
        [-0.26, 0.35],
        [-0.21, 0.67],
        [-0.112, 0.81],
        [-0.085, 0.34],
        [-0.035, 0.67],
        [0.071, 0.83],
        [0.184, 0.36],
        [0.243, 0.79],
      ];
  out.save();
  out.globalCompositeOperation = "screen";
  for (const [u, gain] of glints) {
    const tint = warm ? "#ffd3a1" : Math.abs(u) > 0.158 ? "#b3deff" : "#ff9b4d";
    const xx = x + u * size,
      yy = floor + (0.073 + (warm ? 0 : 0.27 * u)) * size;
    out.save();
    out.globalAlpha *= gain;
    halo(xx, yy, 0.032 * size, 0.16 * size, tint + "44");
    halo(xx, yy, 0.009 * size, 0.147 * gain * size, tint + "88");
    halo(
      xx - 0.004 * size,
      yy - 0.009 * size,
      0.002 * size,
      0.08 * size,
      tint + "69",
    );
    out.restore();
  }
  out.restore();
}
// Light from the moving pin sweeps across the entrance pupil at the match.
function flash(t) {
  const power = Math.exp(-(((t - 8.5) / 0.119) ** 2));
  if (power < 0.001) return;
  const a = sweep.value - twist(t);
  const x = 0.5 + 0.124 * Math.cos(a),
    y = 0.5 - 0.221 * Math.sin(a);
  out.save();
  out.globalCompositeOperation = "screen";
  out.globalAlpha = power;
  halo(x, y, 0.62, 0.86, "#ff66234b");
  halo(x, y, 0.28, 0.47, "#ff893ac9");
  halo(x, y, 0.097, 0.18, "#ffde90a3");
  halo(1 - x, 1 - y, 0.12, 0.214, "#ff854141");
  halo(x, y, 0.54, 0.024, "#ffc39a77", -0.048);
  halo(x, y, 0.062, 0.11, "#ffedc2eb");
  halo(x, y, 0.76, 0.008, "#ffd293de", -0.048);
  halo(x, y, 0.22, 0.0034, "#fff8d9fc", -0.048);
  halo(x, y, 0.087, 0.003, "#fff7e2ca", 1.38);
  halo(1 - x, 1 - y, 0.064, 0.116, "#ff75552a");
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
    if (warm) halo(x, floor, 0.21 * size, 0.024 * size, "#000000ed");
    const reflection = render({ ...shot, floor: warm ? watchFloor : -1.61 });
    surface.clearRect(0, 0, W, H);
    surface.drawImage(reflection, 0, 0);
    stage(x, size, y, warm);
    if (!warm && shot.d > 15) {
      shot.footprint = (points) => {
        out.save();
        out.globalAlpha = ground * ramp(shot.d, 15, 19);
        out.beginPath();
        for (const p of points)
          out.lineTo((x + p.x * size * 0.5) * W, (y - p.y * size * 0.5) * H);
        out.closePath();
        out.fillStyle = "#000103";
        out.filter = "blur(" + 18 * S + "px)";
        out.fill();
        out.filter = "blur(" + 4 * S + "px)";
        out.fill();
        out.restore();
      };
    }
    out.globalAlpha = 0.12 * ground;
    out.filter = "blur(" + 14 * S + "px)";
    out.translate(0, 2 * H * y);
    out.scale(1, -1);
    out.drawImage(surface.canvas, left, top, W * size, H * size);
    out.restore();
  }
  out.drawImage(render(shot), left, top, W * size, H * size);
}
function engineShot(t, dual, exhibit = false) {
  const reveal = ramp(t, 2, 3.72),
    push = ramp(t, 5.22, 6.65),
    dive = ramp(t, 7.91, 8.5);
  const orbit = ramp(t, 2.8, 6.8),
    a = ramp(t, 6.12, 8.28);
  const target = v(-1.06 + 0.47 * t, 5.06, 1.32)
    .lerp(v(0, 1.6, 0), reveal)
    .lerp(v(5.584, 3.39, 1.96), push);
  const dir = v(-0.9, 0.14 + 0.034 * t, 0.95)
    .lerp(v(0.46 + 0.67 * orbit, 0.396 - 0.076 * orbit, 1), reveal)
    .lerp(v(1, 0.19 * (1 - a), 0.32 * (1 - a)), push);
  if (exhibit) {
    dir.lerp(v(0.82, 0.448, 1), 1 - push);
    target.lerp(v(0, 1.56, 0), 1 - push);
  }
  const wide = exhibit ? 24.2 : 20.3 - 0.65 * orbit;
  const d = mix(
    mix(3.16 + 0.12 * t, wide, reveal),
    mix(3.44, 2.46, a) * Math.pow(0.164 / 2.46, dive),
    push,
  );
  marks.visible = t > 5.9 && t < 8.63;
  const form = Math.max(0.0001, ramp(t, 5.93, 6.33));
  marks.children.forEach((o) => o.scale.setScalar(form));
  marks.children
    .slice(0, 12)
    .forEach(
      (b, i) =>
        (b.material.emissiveIntensity =
          (4.6 +
            26 * Math.exp(-(((t - 6.35 - 0.109 * i) / 0.079) ** 2)) +
            12 * Math.exp(-(((t - 7.88) / 0.08) ** 2))) *
          ramp(t, 6.23 + i * 0.108, 6.37 + i * 0.108)),
    );
  // Sweep one light over the twelve machined index marks. Its orbit
  // collapses onto the bearing as the camera accelerates towards it.
  const angle = (Math.PI * 2 * (t - 6.34)) / 1.308;
  const radius = 0.647 * (1 - ramp(t, 7.58, 8.18));
  chase.position.set(
    5.77,
    3.39 + radius * Math.cos(angle),
    1.96 - radius * Math.sin(angle),
  );
  chase.intensity = 0.94 * ramp(t, 6.2, 6.38) * (1 - ramp(t, 7.96, 8.27));
  move(150 * t + 102 * ramp(t, 7.52, 8.48), 0, 1);
  const pan = 0.16 * t - 0.49 + 0.44 * push;
  const zoom = dual ? ramp(t, 13.16, 14.94) : 0;
  const shot = dual
    ? {
        target: v(0, 1.56, 0),
        dir: v(0.65 + 0.09 * zoom, 0.38, 1),
        d: 24.2,
        exposure: 1.44,
        pan: 0.19 + 0.08 * (t - 14),
      }
    : {
        target,
        dir,
        d,
        roll: 0.064 * (1 - reveal) + 0.059 * push * (1 - a) + twist(t),
        pan: exhibit ? mix(0.32, pan, push) : pan,
        aperture: mix(0.081, 0, reveal) + 0.085 * push * (1 - dive),
        focus:
          d + 0.061 * push * (1 - dive) - (0.125 + 0.096 * t) * (1 - reveal),
        exposure:
          mix(
            0.43 + 0.12 * ramp(t, 0, 2),
            exhibit ? 1.46 - 0.4 * push : 1.06,
            reveal,
          ) +
          0.15 * push -
          0.53 * Math.exp(-(((t - 7.87) / 0.205) ** 2)) -
          0.05 * dive,
      };
  if (exhibit) {
    plate(
      motor,
      shot,
      mix(0.678, 0.5, push),
      mix(0.487, 0.5, push),
      mix(1.022, 1, push),
      1 - push,
      false,
    );
    return;
  }
  plate(
    motor,
    shot,
    dual ? mix(-0.23, 0.199, zoom) : 0.5,
    dual ? 0.502 : 0.5,
    dual ? 0.645 : 1,
    dual ? 1 : reveal * (1 - push),
    false,
  );
}
// One camera roll through both scales. At the cut both views centre on
// the same ruby at 0.82 mm, with identical lens, sensor and magnification.
function twist(t) {
  return 1.48 * ramp(t, 7.88, 9.07) - 1.48 * ramp(t, 9.07, 11.68);
}
function watchShot(t, exhibit = false) {
  const pull = ramp(t, 8.5, 9.43),
    swing = ramp(t, 9.03, 10.5),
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
  const target = v(
    -1.044 + 0.245 * swing,
    -0.137 + 0.006 * swing,
    0.153 - 0.045 * swing,
  ).lerp(v(0.1, -0.6, -1.2), wide);
  const dir = v(0.14 * swing, -0.77 * swing, 1).lerp(
    exhibit
      ? v(0.43, -0.214, 1)
      : v(0.37 + 0.22 * drift, -0.32 + 0.095 * drift, 1),
    wide,
  );
  const d = mix(
    0.082 * Math.pow(1.82 / 0.082, pull) + 0.143 * swing,
    exhibit ? 17.35 : 16.75 + 0.6 * drift,
    wide,
  );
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
    roll: -0.11 * swing * (1 - wide) + twist(t),
    focus: d + 0.021 * pull,
    aperture: 0.055 * pull * (1 - wide),
    pan: 0.17 * (t - 11.9) - 0.32 * dual,
    exposure: 1.16 - 0.285 * pull + 0.39 * wide + 0.25 * dual,
  };
  if (exhibit) {
    shot.pan += 0.2384 * wide;
    shot.exposure += 0.215 * wide;
    plate(
      watch,
      shot,
      mix(0.5, 0.69, wide),
      mix(0.5, 0.514, wide),
      mix(1, 0.894, wide),
      wide,
      true,
    );
    return;
  }
  plate(
    watch,
    shot,
    0.5 + dual * 0.307,
    mix(0.5, 0.49, wide),
    1 - 0.285 * dual,
    wide,
    true,
  );
}

function titles(t) {
  out.save();
  out.fillStyle = "#fff0db";
  out.textAlign = "center";
  function title(str, size, y, delay, spacing) {
    out.globalAlpha = ramp(t, delay, delay + 0.72);
    size *= S;
    spacing *= S;
    y *= S;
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
  sweep.value = 0.51 + 0.28 * t + 2.69 * ramp(t, 7.71, 9.22);
  out.fillStyle = "#040508";
  out.fillRect(0, 0, W, H);
  const dual = ramp(t, 13.16, 14.94),
    warm = t >= 8.5;
  if (!warm || dual > 0) {
    const x = warm ? mix(-0.23, 0.199, dual) : 0.5;
    out.globalAlpha = ramp(t, 1.95, 3.55) * (1 - 0.75 * dual);
    halo(x, 0.4, 0.54 - 0.25 * dual, 0.78, "#326193");
    halo(x + 0.17, 0.24, 0.25, 0.53, "#4576a78c", -0.75);
    halo(x, 0.39, 0.38, 0.41, "#60bbef95");
    out.globalAlpha = 1;
  }
  if (warm) {
    halo(0.48 + 0.32 * dual, 0.45, 0.61 - 0.35 * dual, 0.78, "#523329");
    halo(0.19 + 0.75 * dual, 0.04, 0.13, 0.83, "#ffce9fe6", 0.74);
    out.globalAlpha = ramp(t, 11.46, 12.33) * (1 - dual);
    out.drawImage(cloth, 0, 0);
    out.globalAlpha = 1;
  }
  if (!warm || dual > 0) engineShot(t, warm);
  if (warm) watchShot(t);
  flash(t);
  if (dual) titles(t);
  const shade = out.createRadialGradient(
    W / 2,
    H / 2,
    260 * S,
    W / 2,
    H / 2,
    1240 * S,
  );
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
    (t >= 7.77 && t < 9.62) ||
    (t >= 10.85 && t < 12.38) ||
    (t >= 13.16 && t < 14.94);
  if (moving) {
    const count = t > 7.76 && t < 9.56 ? 5 : 3;
    for (let k = 0; k < count; k++) {
      draw(t + ((k + 0.5) / count - 0.5) / 75);
      shutter.globalAlpha = 1 / (k + 1);
      shutter.drawImage(out.canvas, 0, 0);
    }
    out.drawImage(shutter.canvas, 0, 0);
  } else draw(t);
  return out.canvas.toDataURL("image/jpeg", 0.985);
};

// Reuse the film's lens, focus pulls and ruby match. At either endpoint
// the UI can take over with an identical, higher resolution still.
export function galleryFrame(index, still) {
  const samples =
    still || index < 5 || index > 73 ? 1 : index >= 29 && index <= 47 ? 7 : 4;
  for (let k = 0; k < samples; k++) {
    const frame = index + ((k + 0.5) / samples - 0.5) * 0.44;
    const stops = [
      [0, 5.22],
      [19.5, 6.65],
      [30.3, 7.92],
      [45.3, 9.5],
      [56.7, 10.85],
      [77, 12.38],
    ];
    const i = stops.findIndex(([at], i) => i > 0 && at >= frame);
    const [from, start] = stops[i - 1],
      [to, end] = stops[i];
    const t = mix(start, end, (frame - from) / (to - from));
    const blue = 1 - ramp(t, 5.22, 6.65),
      gold = ramp(t, 10.85, 12.38);
    out.fillStyle = "#040508";
    out.fillRect(0, 0, W, H);
    out.save();
    out.globalAlpha = blue * 0.775;
    halo(0.678, 0.426, 0.484, 0.71, "#2e5681");
    halo(0.835, 0.24, 0.21, 0.53, "#4576a78c", -0.75);
    halo(0.678, 0.39, 0.38, 0.41, "#60bbef95");
    out.globalAlpha = blue * 0.65;
    halo(0.554, 0.091, 0.116, 0.695, "#8ebfe478", -0.681);
    halo(0.557, 0.24, 0.208, 0.357, "#7fbae750", -0.681);
    out.globalAlpha = gold;
    halo(0.69, 0.45, 0.45, 0.78, "#523329");
    halo(0.838, 0.04, 0.13, 0.83, "#ffce9fe6", 0.74);
    halo(0.69, 0.408, 0.2, 0.44, "#a46e497c");
    out.globalAlpha = 1;
    const floor = out.createLinearGradient(0, H * 0.785, 0, H);
    floor.addColorStop(0, "#05080b00");
    floor.addColorStop(0.085, "#070b1180");
    floor.addColorStop(0.65, "#080a0f");
    floor.addColorStop(1, "#070a0e");
    out.fillStyle = floor;
    out.fillRect(0, 0, W, H);
    out.globalAlpha = blue;
    halo(0.678, 0.823, 0.423, 0.075, "#538fc747");
    out.globalAlpha = gold;
    halo(0.69, 0.84, 0.345, 0.087, "#d7954a42");
    out.restore();
    sweep.value = 0.51 + 0.28 * t + 2.69 * ramp(t, 7.71, 9.22);
    if (t < 8.5) engineShot(t, false, true);
    else watchShot(t, true);
    flash(t);
    out.save();
    const vignette = out.createRadialGradient(
      0.5 * W,
      0.5 * H,
      260 * S,
      0.5 * W,
      0.5 * H,
      1220 * S,
    );
    vignette.addColorStop(0, "transparent");
    vignette.addColorStop(1, "#000107b3");
    out.fillStyle = vignette;
    out.fillRect(0, 0, W, H);
    out.globalAlpha = blue + gold;
    const top = out.createLinearGradient(0, 0, 0, H * 0.19);
    top.addColorStop(0, "#03060bd9");
    top.addColorStop(1, "#04060900");
    out.fillStyle = top;
    out.fillRect(0, 0, W, H);
    const left = out.createLinearGradient(0, 0, W * 0.56, 0);
    left.addColorStop(0, "#070a0ef9");
    left.addColorStop(0.5, "#070a0ee6");
    left.addColorStop(1, "#08090b00");
    out.fillStyle = left;
    out.fillRect(0, 0, W, H);
    out.restore();
    shutter.save();
    shutter.filter =
      "brightness(" +
      mix(1.08, 1.145, blue + gold) +
      ") contrast(1.05) saturate(1.16)";
    shutter.globalAlpha = 1 / (k + 1);
    shutter.drawImage(out.canvas, 0, 0);
    shutter.restore();
  }
  return shutter.canvas.toDataURL(
    still ? "image/webp" : "image/jpeg",
    still ? 0.96 : 0.985,
  );
}
