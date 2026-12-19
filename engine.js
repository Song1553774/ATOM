export const order = [1, 3, 4, 2],
  stages = ["做功", "排气", "进气", "压缩"],
  colors = ["#ff9045", "#b6a4ff", "#51e4dc", "#61aaff"];
export const R = 0.68,
  L = 2.04,
  rad = Math.PI / 180;
export function state(angle, n) {
  const phase = (((angle - order.indexOf(n) * 180) % 720) + 720) % 720;
  const a = phase * rad,
    z = R * Math.sin(a),
    y = R * Math.cos(a);
  const pin = y + Math.sqrt(L * L - z * z);
  const lift = (start) =>
    phase >= start && phase < start + 180
      ? 0.16 * Math.sin((phase - start) * rad) ** 2
      : 0;
  return {
    phase,
    stage: Math.floor(phase / 180),
    z,
    y,
    pin,
    exhaust: lift(180),
    intake: lift(360),
  };
}
