import * as T from "three";
import { m } from "./studio.js";
import {
  ring,
  box,
  group,
  plate,
  shape,
  tube,
  text,
  screw,
  wheel,
  bearing,
  tau,
  radial,
  ridgePrism,
  facet,
} from "./parts.js";
import { train, rate } from "./motion.js";
import { clockSeconds } from "./crown.js";
import { mainspring } from "./mainspring.js";
import {
  slotScrew,
  jewelBearing,
  linedBridge,
  linedBridgePair,
  giltEscapeWheel,
  giltWheel,
} from "./sample.js";

// Sword hands: a flat dark border under a faceted dauphine body whose two
// slopes share a centre ridge, plus a light centre strip tapering along the
// face. Same pivot, root, tip direction and a lower top than the old stack
// (0.20 vs 0.27 mm), so crystal clearance only improves.
function hand(p, length, width, z) {
  const g = group(p, 0, 0, z);
  const outline = (w, L, root) => [
    [-w * 0.45, root],
    [w * 0.45, root],
    [w * 0.54, L * 0.71],
    [0, L],
    [-w * 0.54, L * 0.71],
  ];
  plate(g, m.ink, shape(outline(width, length, -1.69)), 0, 0.05, 0.012);
  ridgePrism(
    g,
    m.brightCut,
    outline(width * 0.91, length - 0.3, -1.69),
    0.035,
    [
      [-1.69, 0.075],
      [0, 0.135],
      [(length - 0.3) * 0.71, 0.135],
      [length - 0.3, 0.018],
    ],
  );
  ridgePrism(g, m.mark, outline(width * 0.38, length - 0.6, 2), 0.145, [
    [2, 0.02],
    [0, 0.05],
    [(length - 0.6) * 0.71, 0.05],
    [length - 0.6, 0.008],
  ]);
  return g;
}
function spiral(p, R, turns, z, r, mat) {
  const pts = [];
  for (let i = 0; i <= 540; i++) {
    const t = i / 540,
      a = tau * t * turns;
    pts.push([(0.47 + t * R) * Math.cos(a), (0.47 + t * R) * Math.sin(a), z]);
  }
  return tube(p, mat, pts, r, 768);
}
export function calibre(root) {
  const base = group(root),
    bridges = group(root),
    dial = group(root),
    hands = group(root);
  const screws = [],
    rotors = [];
  ring(base, m.bridge, 18.32, 15.9, -1.47, 1.55, 0.117);
  const mainplate = new T.Shape();
  mainplate.absarc(0, 0, 16.12, 0, tau, false);
  const window = new T.Path();
  window.absarc(-10.44, -1.37, 5.14, 0, tau, true);
  mainplate.holes.push(window);
  const mainMesh = plate(base, m.plateMain, mainplate, -2.06, 0.38, 0.062);
  mainMesh.userData.sample = "perlage";
  ring(base, m.gold, 16.04, 15.87, -1.44, 0.12);
  // Back side: coiled barrel, ratchet and winding train under a stepped bridge.
  const rear = group(base, 0, 0, -2.3);
  const ratchets = [];
  rear.rotation.y = Math.PI;
  for (const [x, y, r, n] of [
    [4.6, 9.6, 6.32, 66],
    [-5, 8.71, 3.29, 36],
    [-10, 4.1, 3.43, 37],
  ]) {
    const g = group(rear, x, y, 0.29);
    ratchets.push(g);
    wheel(g, r, n, 0);
    ring(g, m.turn, r - 0.46, 0.68, 0.06, 0.26);
    for (let j = 0; j < 5; j++)
      ring(
        g,
        m.smoke,
        r * 0.72 - 0.14 * j,
        r * 0.72 - 0.14 * j - 0.045,
        0.199,
        0.022,
        0.005,
      );
    radial(g, 8, r * 0.61, 0.2, (h) => ring(h, m.ink, 0.112, 0, 0, 0.024));
    ring(g, m.edge, r - 0.81, r - 0.93, 0.202, 0.035);
    screw(g, 0, 0, 0.18, 1.08);
  }
  plate(
    rear,
    m.bridge,
    shape([
      [-14, 5],
      [-15.71, 0],
      [-13, -8],
      [-5, -14],
      [5, -14],
      [10, -8],
      [5, -4],
      [1.9, -2],
      [-1, 2],
      [-8, -1],
    ]),
    0.57,
    0.63,
    0.114,
  );
  for (const [x, y] of [
    [0, 0],
    [-4.8, -5.2],
    [0, -10],
    [5.9, -10.7],
  ])
    bearing(rear, x, y, 0.95);
  text(rear, "A T O M", -7, -3.72, 0.92, 6.98, 1.52);
  text(rear, "M 0 1   /   1 8 0 0 0", -7.6, -5.14, 0.92, 7.3, 0.83);
  // Concentric finishing and open balance cock on the rear.
  ring(rear, m.smoke, 5.31, 5.18, 0.055, 0.038, 0.009, 10.44, -1.37);
  const cock = group(rear, 10.44, -1.37, 0.47);
  ring(cock, m.turn, 0.4, 0, -1.48, 3.79);
  plate(
    cock,
    m.turn,
    shape([
      [-0.96, -0.58],
      [0.75, -0.91],
      [4.91, -4.13],
      [5.61, -1.12],
      [0.7, 1.11],
      [-0.83, 0.76],
    ]),
    0.74,
    0.48,
    0.049,
  );
  bearing(cock, 0, 0, 1.04);
  screw(cock, 4.35, -2.08, 1.04);
  for (const [x, y] of [
    [-12.4, -6.63],
    [2.2, -12.58],
    [-14.31, 0.54],
  ])
    screw(rear, x, y, 0.95, 0.68);
  radial(base, 8, 17.15, -0.69, (g, i) => screw(g, 0, 0, 0, 0.49), 0.22);
  // Dial-side winding and setting works. These stay with the pillar plate.
  // This 32-tooth wheel shares the rear 37-tooth wheel's arbor.
  const winding = group(base, 10, 4.1, -0.42);
  wheel(winding, 2.9, 32, 0);
  ring(winding,m.turn,0.47,0,-1.1,2.2);
  ring(winding, m.turn, 2.1, 0.68, 0.32, 0.41);
  screw(winding, 0, 0, 0.59, 0.76);
  const idler = group(base, 14.3, 2.68, -0.42);
  wheel(idler, 1.63, 18, 0, true);
  screw(idler, 0, 0, 0.24, 0.58);
  plate(
    base,
    m.smoke,
    shape([
      [8.38, 6.05],
      [9.48, 7.76],
      [13.59, 8.03],
      [15.26, 5.12],
      [12.94, 4.62],
    ]),
    0.43,
    0.28,
    0.075,
  );
  screw(base, 13.25, 6.24, 0.63, 0.57);
  const slider = group(base, 14.74, 0, 0);
  slider.rotation.y = Math.PI / 2;
  ring(slider, m.turn, 1.22, 0.56, 0, 1.64, 0.13);
  radial(slider, 12, 1.21, 0, (g) => box(g, m.edge, 0, 0, 0, 0.22, 0.26, 1.27));
  // Dial-side teaching section. Two planes share a 4.8 mm centre distance:
  // 12:36 and 10:40. The setting wheel is driven only while engaged.
  const yoke = group(base, 14.02, -3.32, 1.35);
  plate(yoke,m.turn,shape([[-0.44,-0.1],[0,-0.52],[0.44,-0.1],[0.32,2.6],
    [0.72,3.56],[0.37,3.69],[-0.25,2.81]]),0,0.24,0.04);
  screw(yoke,0,0,0.12,0.4);
  // Lift the dial-side module before removing the bridges below it.
  const motionWorks = group(dial);
  const setting = group(motionWorks,10.4,0,2.45), compound = group(motionWorks,4.8,0,2.45),
    cannon = group(motionWorks,0,0,2.45), hourWheel = group(motionWorks,0,0,2.91);
  wheel(setting,2,20,0);
  ring(setting,m.turn,0.45,0,-1.4,2.8);
  wheel(setting,2,20,-2.85);
  screw(setting,0,0,0.18,0.48);
  wheel(compound,3.6,36,0);
  wheel(compound,0.96,10,0.46,true);
  screw(compound,0,0,0.62,0.38);
  wheel(cannon,1.2,12,0,true);
  wheel(hourWheel,3.84,40,0);
  const works = {input:[slider,yoke], wind:[winding,idler,...ratchets],
    set:[setting,compound,cannon,hourWheel]};
  for (const g of Object.values(works).flat()) g.userData.moving = true;
  let powerSpring;
  const alt = [-1.25, -0.78, -0.31, 0.16, 0.63];
  for (const [i, t] of train.entries()) {
    const g = group(root, t.x, t.y, alt[i]);
    g.userData.moving = true;
    rotors.push(g);
    if (i === 4) {
      giltEscapeWheel(g, t.r, t.teeth, 0);
      g.userData.sample = "gilt";
    } else {
      giltWheel(g, t.r, t.teeth, 0);
    }
    if (i) wheel(g, t.pin, t.leaves, -0.47, true);
    if (i === 0) {
      ring(g, m.gold, t.r - 0.39, t.r - 0.92, -0.12, 0.57, 0.07).crownLayer="drum";
      ring(g, m.bridge, t.r - 0.86, 0, -0.47, 0.14).crownLayer="springBed";
      powerSpring=mainspring(g,t.r-0.98);
      ring(g, m.turn, 1.31, 0, 0.1, 0.43).crownLayer="drum";
    }
    ring(g, m.turn, 0.38, 0, -alt[i], 2.63, 0.045);
    // Shoulder between the arbor end (1.315) and the sample tip (2.15).
    if (i === 4) ring(g, m.turn, 0.14, 0, 1.72 - alt[i], 0.89, 0.006);
    ring(g, m.pale, 0.79, 0.36, 0.24, 0.23);
  }
  const bal = group(root, -10.44, -1.37, 0.55),
    rim = group(bal);
  rim.userData.moving = true;
  ring(rim, m.gold, 4.88, 4.37, 0.26, 0.66, 0.079);
  ring(rim, m.pale, 4.87, 4.73, 0.606, 0.052);
  radial(rim, 3, 2.3, 0.22, (n) => box(n, m.gold, 0, 0, 0, 0.4, 4.52, 0.29));
  radial(rim, 12, 4.59, 0.62, (n) => ring(n, m.smoke, 0.135, 0, 0, 0.12));
  const spring = spiral(bal, 3.63, 11, -0.25, 0.063, m.blue);
  spring.userData.moving = true;
  // Twist the tube about its arbor. TubeGeometry UV.x measures arc length.
  const { position, normal, uv } = spring.geometry.attributes;
  const rest = position.array.slice(), normals = normal.array.slice();
  function wind(angle) {
    for (let i = 0; i < position.count; i++) {
      const a = angle * (1 - uv.getX(i)), c = Math.cos(a), s = Math.sin(a);
      const j = 3 * i;
      position.setXY(i, c * rest[j] - s * rest[j + 1], s * rest[j] + c * rest[j + 1]);
      normal.setXY(i, c * normals[j] - s * normals[j + 1], s * normals[j] + c * normals[j + 1]);
    }
    position.needsUpdate = normal.needsUpdate = true;
  }
  bearing(bal, 0, 0, 0.71, 0.78);
  const fork = group(root, -8.59, -7.41, 0.64);
  fork.userData.moving = true;
  plate(
    fork,
    m.turn,
    shape([
      [-0.35, -0.24],
      [-1.98, -1.32],
      [-1.83, -1.71],
      [0.04, -0.65],
      [2.5, 0.02],
      [2.39, 0.51],
      [0.21, 0.07],
      [-0.52, 1.61],
      [-1.13, 1.52],
    ]),
    0,
    0.27,
    0.035,
  );
  for (const [x, y] of [
    [2.36, 0.17],
    [-1.94, -1.51],
  ])
    box(fork, m.ruby, x, y, 0, 0.48, 0.79, 0.45);
  bearing(fork, 0, 0, 0.21, 0.4);
  // Open bridges: perimeter chamfer and satin face are separate reflectors.
  ring(bridges, m.bridge, 18.32, 16.52, 1.44, 1.25, 0.1);
  function bridge(i, a) {
    linedBridgePair(bridges, a, train[i]);
  }
  bridge(0, [
    [-12.65, 11.12],
    [-10.29, 14.05],
    [-5.46, 10.96],
    [-3.15, 10.5],
    [2.92, 15.88],
    [6.87, 15.92],
    [0.97, 8.81],
    [-3.6, 8.14],
    [-5.43, 8.24],
  ]);
  bridge(1, [
    [-2.61, 15.98],
    [1.93, 16.9],
    [1.17, 8.62],
    [0.79, 3.4],
    [2.16, 1.3],
    [11.63, 4.35],
    [14.64, 8.18],
    [16.69, 4.38],
    [13.97, 2.07],
    [2.19, -0.72],
    [1.24, -1.79],
    [-0.91, -2.28],
    [-2.15, -0.94],
    [-2.07, 1.34],
    [-0.91, 3.4],
  ]);
  bridge(2, [
    [16.97, -3.78],
    [15.01, -8.33],
    [7.19, -7.54],
    [3.66, -5.54],
    [4.52, -3.97],
    [6.04, -3.69],
    [9.39, -4.81],
  ]);
  linedBridge(bridges, [
    [-14.5, -8.47],
    [-11.1, -12.69],
    [-6.12, -12.03],
    [-4.58, -11.29],
    [-5.66, -9.53],
    [-9.3, -9.33],
  ], train[4]);
  for (const [i, { x, y }] of train.entries())
    if (y !== -10) {
      if (x === -5.9 && y === -10.7)
        jewelBearing(bridges, rotors[4], x, y, 1.99, 0.74);
      else if (i === 1)
        jewelBearing(bridges, null, x, y, 1.99, 0.74, {
          mark: false,
          pivot: "none",
        });
      else
        jewelBearing(bridges, rotors[i], x, y, 1.99, 0.74, {
          mark: false,
          pivot: "arbor",
        });
    }
  for (const [x, y] of [
    [-10.5, 12.69],
    [14.08, 4.47],
    [13.16, -6.21],
    [-10.9, -10.9],
    [0.06, 6.36],
  ]) {
    const s =
      x === -10.9 && y === -10.9
        ? slotScrew(bridges, x, y, 1.99, 0.68)
        : slotScrew(bridges, x, y, 1.99, 0.68, { mark: false });
    ring(s, m.turn, 0.34, 0, -0.75, 1.5);
    for (let i = 0; i < 7; i++)
      ring(s, m.smoke, 0.386, 0.31, -0.19 - 0.175 * i, 0.065);
    screws.push([s, s.rotation.z]);
  }
  // Chapter ring, raised facets, twin marker at noon, open subsidiary dial.
  ring(dial, m.chapter, 18.63, 15.95, 2.54, 1.02, 0.089);
  ring(dial, m.edge, 16.02, 15.87, 2.94, 0.31);
  ring(dial, m.pale, 18.36, 18.27, 3.09, 0.095);
  radial(dial, 60, 17.83, 3.13, (g, i) =>
    box(g, m.mark, 0, 0, 0, i % 5 ? 0.094 : 0.21, 0.56, 0.064, 0.015),
  );
  radial(dial, 12, 16.37, 3.22, (g, i) => {
    for (const x of i === 0 ? [-0.54, 0.54] : [0]) {
      facet(g, m.brightCut, x, 0, 0, 0.66, 2.16, 0.34, 0.075);
      box(g, m.mark, x, 0, 0.175, 0.39, 1.84, 0.07, 0.028);
    }
  });
  plate(
    dial,
    m.dark,
    shape([
      [-5.69, 14.86],
      [5.69, 14.86],
      [4.41, 10.86],
      [-4.41, 10.86],
    ]),
    2.61,
    0.47,
    0.11,
  );
  text(dial, "A T O M", 0, 12.98, 2.87, 9.26, 1.87);
  text(dial, "M E C H A N I C A L", 0, 11.61, 2.87, 6.52, 0.69, "#d9bf89");
  const sub = group(dial, 0, -10, 2.3);
  ring(sub, m.chapter, 5.35, 3.93, 0, 0.58, 0.051);
  ring(sub, m.edge, 5.37, 5.25, 0.32, 0.12);
  ring(sub, m.edge, 3.98, 3.89, 0.31, 0.1);
  radial(sub, 60, 4.85, 0.35, (g, i) =>
    box(
      g,
      m.mark,
      0,
      0,
      0,
      i % 5 ? 0.057 : 0.129,
      i % 5 ? 0.34 : 0.66,
      0.066,
      0,
    ),
  );
  const small = group(hands, 0, -10, 3.14);
  small.userData.moving = true;
  box(small, m.brightCut, 0, 1.54, 0, 0.16, 6.16, 0.134);
  ring(small, m.gold, 0.51, 0, 0, 0.38);
  ring(small, m.blue, 0.27, 0, 0.21, 0.08);
  const hour = hand(hands, 10.72, 1.78, 3.61),
    minute = hand(hands, 15.02, 1.15, 4.05);
  hour.userData.moving = minute.userData.moving = true;
  ring(hands, m.turn, 0.46, 0, 2.6625, 2.725);
  ring(small, m.turn, 0.32, 0, -0.9375, 1.855);
  ring(hands, m.edge, 1.08, 0, 4.37, 0.36, 0.094);
  ring(hands, m.gold, 0.73, 0, 4.58, 0.12);
  ring(hands, m.blue, 0.42, 0, 4.68, 0.12);
  return {
    pickTargets: { hour, minute, small, sub, spring, motionWorks, clutch:slider, yoke },
    base,
    bridges,
    dial,
    hands,
    rotors,
    bal,
    fork,
    screws,
    works,
    mainspring:powerSpring.strip,
    tick(t, state) {
      powerSpring.update(state?.reserve);
      const time = clockSeconds(t),
        indicated = time + (state?.minutes ?? 0)*60,
        phase = t * Math.PI * 5;
      hour.rotation.z = (-indicated * tau) / 43200;
      minute.rotation.z = (-indicated * tau) / 3600;
      cannon.rotation.z = minute.rotation.z;
      compound.rotation.z = (Math.PI - 12*cannon.rotation.z)/36;
      hourWheel.rotation.z = (Math.PI - 10*compound.rotation.z)/40;
      setting.rotation.z = (Math.PI - 36*compound.rotation.z)/20;
      const pull = state?.pull ?? 0, drive = (state?.wound ?? 0)*tau*12;
      slider.position.x = 14.74-1.47*pull;
      slider.rotation.z = -(state?.turns ?? 0)*tau;
      yoke.rotation.z = -0.11+pull*0.43;
      idler.rotation.z = drive/18;
      winding.rotation.z = -drive/32;
      // Rear assembly is mirrored about Y.
      ratchets[2].rotation.z = -winding.rotation.z;
      ratchets[1].rotation.z = -ratchets[2].rotation.z*37/36;
      ratchets[0].rotation.z = -ratchets[1].rotation.z*36/66;
      small.rotation.z = (-time * tau) / 60;
      rim.rotation.z = 3.5 * Math.sin(phase);
      wind(rim.rotation.z);
      fork.rotation.z = 0.14 * Math.tanh(7 * Math.cos(phase));
      rotors.forEach(
        (g, i) => (g.rotation.z = (train[i].phase || 0) + time * tau * rate[i]),
      );
    },
  };
}
