import * as T from "three";
import { studio } from "./studio.js";
import { engine } from "./model.js";
import {
  studio as watchStudio,
  m,
  useCrystalReflection,
} from "./watch/studio.js";
import { makeCase, bracelet } from "./watch/case.js";
import { calibre } from "./watch/calibre.js";
import { pose } from "./watch/motion.js";

const W = 1920,
  H = 1080;
function canvas() {
  const el = document.createElement("canvas");
  el.width = W;
  el.height = H;
  return el.getContext("2d");
}
const out = canvas(),
  layer = canvas(),
  blur = canvas();
function rig(setup) {
  const scene = new T.Scene(),
    r = new T.WebGLRenderer({ alpha: true, antialias: true });
  r.setSize(W, H);
  const cam = new T.PerspectiveCamera(30, W / H, 0.02, 1000);
  setup(scene, r);
  scene.background = null;
  r.setClearColor(0, 0);
  const key = new T.DirectionalLight();
  scene.add(key);
  return (target, dir, d, roll, warm, power) => {
    key.color.setHex(warm ? 0xffbf83 : 0x9bcaff);
    key.intensity = power;
    key.position.set(...dir);
    key.position.y += 1;
    key.position.x += Math.sin(time * 2) * 0.35;
    cam.position
      .set(...dir)
      .setLength(d)
      .add(target);
    cam.lookAt(target);
    cam.rotateZ(roll);
    r.render(scene, cam);
    return r.domElement;
  };
}
let move, cal, parts;
const world = new T.Group(),
  marks = new T.Group();
const motor = rig((scene, r) => {
  studio(scene, r).light(0, 0, "preview");
  for (const o of scene.children)
    if (!o.isLight && !o.isCamera) o.visible = false;
  move = engine(scene);
  scene.add(marks);
  marks.position.set(5.45, 3.39, 1.96);
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * i) / 6;
    const baton = new T.Mesh(
      new T.BoxGeometry(0.018, 0.092, 0.022),
      new T.MeshBasicMaterial({ color: 0xffca88, toneMapped: false }),
    );
    baton.rotation.x = -a;
    baton.position.set(0, 0.644 * Math.cos(a), -0.644 * Math.sin(a));
    marks.add(baton);
  }
});
const watch = rig((scene, r) => {
  watchStudio(scene, r);
  useCrystalReflection(m.glass);
  m.mark.emissive.setHex(0x494337);
  scene.add(world);
  const shell = makeCase(world);
  cal = calibre(world);
  bracelet(world)(pose(0), true);
  parts = [
    ...Object.values(shell),
    cal.hands,
    cal.dial,
    world.getObjectByName("Bracelet"),
  ];
});
const v = (...a) => new T.Vector3(...a);
const ease = (x) => T.MathUtils.smoothstep(x, 0, 1);
function halo(x, y, r, color) {
  const g = out.createRadialGradient(x * W, y * H, 0, x * W, y * H, r * H);
  g.addColorStop(0, color);
  g.addColorStop(1, "transparent");
  out.fillStyle = g;
  out.fillRect(0, 0, W, H);
}
function plate(img, x, y, size, focus) {
  const left = W * (x - size / 2),
    top = H * (y - size / 2);
  if (!focus) {
    out.save();
    out.globalAlpha = 0.32;
    out.filter = "blur(14px)";
    out.translate(0, H * (y + 0.532 * size));
    out.scale(1, -0.32);
    out.drawImage(img, left, -H * size, W * size, H * size);
    out.restore();
  }
  layer.clearRect(0, 0, W, H);

  layer.drawImage(img, left, top, W * size, H * size);
  out.drawImage(layer.canvas, 0, 0);
  if (focus) {
    blur.clearRect(0, 0, W, H);
    blur.filter = "blur(10px)";
    blur.drawImage(layer.canvas, 0, 0);
    blur.filter = "none";
    const mask = blur.createRadialGradient(
      W * focus,
      H * 0.5,
      200,
      W * focus,
      H * 0.5,
      1020,
    );
    mask.addColorStop(0, "transparent");
    mask.addColorStop(1, "black");
    blur.globalCompositeOperation = "destination-in";
    blur.fillStyle = mask;
    blur.fillRect(0, 0, W, H);
    blur.globalCompositeOperation = "source-over";
    out.drawImage(blur.canvas, 0, 0);
  }
}
let time;
window.frame = (t) => {
  time = t;
  out.fillStyle = "#060709";
  out.fillRect(0, 0, W, H);
  const dual = t >= 14,
    warm = t >= 8.5;
  if (!warm || dual) halo(dual ? 0.22 : 0.5, 0.43, 0.78, "#254058");
  if (warm) halo(dual ? 0.81 : 0.62, 0.29, 0.85, "#543523");
  marks.visible = t >= 6 && t < 8.5;
  if (!warm || dual) move(t * 150, 0, 1);
  if (warm) {
    cal.tick(t - 8.5);
    world.rotation.z = t < 11.5 ? 0 : -0.56;
    for (const node of parts) node.visible = t >= 11.5;
  }
  if (t < 3) {
    plate(
      motor(
        v(1.9 - 0.86 * t, 5.23, 1.36),
        [1, 0.58, 0.46 + t * 0.14],
        4.35 + 0.45 * t,
        -0.14,
        false,
        0.55,
      ),
      0.5,
      0.5,
      1,
      0.43,
    );
  } else if (t < 6) {
    const u = (t - 3) / 3;
    plate(
      motor(
        v(0, 1.65, 0),
        [0.48 + 0.68 * u, 0.71 - 0.27 * u, 1],
        23 - 3 * (1 - u) ** 3,
        0,
        false,
        0.55,
      ),
      0.5,
      0.51,
      1,
    );
  } else if (t < 8.5) {
    const u = (t - 6) / 2.5;
    marks.children.forEach((o, i) => (o.visible = i < Math.floor(u * 16)));
    plate(
      motor(
        v(5.42, 3.39, 1.96),
        [1, 0.19 * (1 - u), 0.43 * (1 - u)],
        3.84 - 0.98 * u - 2.49 * u ** 12,
        0,
        false,
        0.9,
      ),
      0.5,
      0.5,
      1,
      0.5,
    );
  } else if (t < 11.5) {
    const u = (t - 8.5) / 3;
    plate(
      watch(
        v(-10.44 + 2.4 * u, -1.37, 1.32),
        [0.38 * u, -0.56 * u, 1],
        2 + 15 * (1 - (1 - u) ** 6) + 4 * u,
        0.18 * u,
        true,
        0.59,
      ),
      0.5,
      0.5,
      1,
      0.42,
    );
  } else if (t < 14) {
    const u = (t - 11.5) / 2.5;
    plate(
      watch(
        v(1, -6, -12),
        [0.06 + 0.46 * u, -0.4 + 0.12 * u, 1],
        186 - 28 * (1 - u) ** 3,
        0,
        true,
        0.59,
      ),
      0.5,
      0.5,
      1,
    );
  } else {
    const u = (t - 14) / 3;
    plate(
      motor(v(0, 1.6, 0), [0.88 + 0.14 * u, 0.6, 1], 25, 0, false, 0.49),
      0.203,
      0.5,
      0.66,
    );
    plate(
      watch(v(1, -6, -12), [0.52 - 0.12 * u, -0.31, 1], 187, 0, true, 0.27),
      0.807,
      0.5,
      0.75,
    );
    out.save();
    out.fillStyle = "#fff0db";
    out.textAlign = "center";
    function title(str, size, y, delay, spacing) {
      out.globalAlpha = ease((t - 14 - delay) * 2.1);
      out.font = "500 " + size + 'px "Segoe UI","Microsoft YaHei",sans-serif';
      out.letterSpacing = spacing + "px";
      out.fillText(str, W / 2 + spacing / 2, y);
    }
    title("十二次点火，一圈刻度。", 24, 641, 0, 6);
    title("ATOM", 76, 478, 0.38, 25);
    title("万物解构", 26, 544, 0.55, 20);
    out.restore();
  }
  const shade = out.createRadialGradient(960, 540, 460, 960, 540, 1270);
  shade.addColorStop(0, "transparent");
  shade.addColorStop(1, "#010205cf");
  out.fillStyle = shade;
  out.fillRect(0, 0, W, H);
  out.fillStyle = "black";
  out.globalAlpha =
    1 -
    ease(t / 0.55) *
      ease(Math.abs(t - 8.5) / 0.13) *
      ease(Math.abs(t - 14) / 0.28);
  out.fillRect(0, 0, W, H);
  out.globalAlpha = 1;
  return out.canvas.toDataURL("image/jpeg", 0.965);
};
