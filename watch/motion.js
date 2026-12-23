// Coordinates in mm. Front is +Z. One reversible progress parameter, no timers.
export const ease = (x, a, b) => {
  let t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const pose = (t) => ({
  open: ease(t, 0, 0.16),
  pin: ease(t, 0.16, 0.205),
  detach: ease(t, 0.205, 0.29),
  crown: ease(t, 0.29, 0.38),
  bezel: ease(t, 0.32, 0.54),
  glass: ease(t, 0.32, 0.54),
  back: ease(t, 0.36, 0.59),
  hands: ease(t, 0.46, 0.65),
  dial: ease(t, 0.54, 0.71),
  screws: ease(t, 0.64, 0.75),
  plates: ease(t, 0.75, 0.87),
  train: ease(t, 0.87, 1),
});
export function chain(u) {
  let y = 22,
    z = -1.9;
  const links = [];
  for (let i = 0; i < 12; i++) {
    const angle =
      (-Math.PI / 180) *
      ((22 + (152 * i) / 11) * (1 - u) + (10 + (8 * i) / 11) * u);
    links.push({ y, z, angle });
    y += 6.3 * Math.cos(angle);
    z += 6.3 * Math.sin(angle);
  }
  return links.concat({ y, z, angle: -Math.PI * (1 - u) - 0.32 * u });
}
// Barrel, centre, third, small seconds, escape. Pitch circles are shared by
// each driving wheel and the pinion on the following arbor.
export const train = [
  { x: -4.6, y: 9.6, teeth: 80 },
  { x: 0, y: 0, teeth: 72, leaves: 32 },
  { x: 4.8, y: -5.2, teeth: 80, leaves: 12 },
  { x: 0, y: -10, teeth: 90, leaves: 8 },
  { x: -5.9, y: -10.7, teeth: 15, leaves: 9, r: 2.48 },
];
export const rate = [1 / 9000];
for (let k = 1; k < train.length; k++) {
  const a = train[k - 1],
    b = train[k],
    d = Math.hypot(a.x - b.x, a.y - b.y);
  a.r = (d * a.teeth) / (a.teeth + b.leaves);
  b.pin = d - a.r;
  rate.push((-rate[k - 1] * a.teeth) / b.leaves);
  // At zero, a tooth centre meets a space on the next pinion.
  const alpha = Math.atan2(b.y - a.y, b.x - a.x);
  b.phase =
    alpha + Math.PI + (Math.PI + a.teeth * (alpha - (a.phase || 0))) / b.leaves;
}

// The fork switches near the middle of each beat. Hold the train between impulses.
export function releasedTime(seconds) {
  const beats = seconds * 5;
  const whole = Math.floor(beats);
  return (whole + ease(beats - whole, 0.37, 0.63)) / 5;
}
export const advanceTime = (time, dt, running, progress) =>
  running && progress === 0 ? time + dt : time;

const layers = [
  [15, -52], [1, -45], [-10, -51], [-20, -43], [-11, -37],
];
export function spread(i, u) {
  const [y, z] = layers[i], start = -1.25 + 0.47 * i;
  return {
    y: train[i].y + (y - train[i].y) * ease(u, 0.48, 1),
    z: start - 45 * u + (z - start + 45) * ease(u, 0.6, 1),
  };
}

export function shot(t) {
  return {
    cut: ease(t, 0.485, 0.64) * (1 - ease(t, 0.71, 0.845)),
    screw: ease(t, 0.61, 0.68) * (1 - ease(t, 0.71, 0.765)),
    lug: ease(t, 0.06, 0.17) * (1 - ease(t, 0.205, 0.285)),
  };
}
