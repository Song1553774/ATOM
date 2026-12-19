export const order = [1, 7, 5, 11, 3, 9, 6, 12, 2, 8, 4, 10],
  stages = ["做功", "排气", "进气", "压缩"],
  colors = ["#ff9045", "#b6a4ff", "#51e4dc", "#61aaff"];
export const R = 0.68,
  L = 2.04,
  rad = Math.PI / 180;
export const bankAngle = (n) => (n <= 6 ? -30 : 30) * rad;
export function state(angle, n) {
  const phase = (((angle - order.indexOf(n) * 60) % 720) + 720) % 720;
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
