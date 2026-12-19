import * as T from "three";

// Finish the macro glide at rest. The return is an arc in orbit space, with
// a logarithmic dolly so that projected scale changes smoothly at both ends.
export const returnStart = 11,
  wideArrival = 14.85,
  filmDuration = 15.45;
export function dollyBack(start, look, end, wide) {
  const from = new T.Spherical().setFromVector3(start.clone().sub(look));
  const to = new T.Spherical().setFromVector3(end.clone().sub(wide));
  const arc = new T.Spherical();
  const turn = Math.atan2(
    Math.sin(to.theta - from.theta),
    Math.cos(to.theta - from.theta),
  );
  return (elapsed, position, target) => {
    const u = T.MathUtils.smootherstep(elapsed, returnStart, wideArrival);
    if (u >= 1) {
      position.copy(end);
      target.copy(wide);
      return;
    }
    target.lerpVectors(look, wide, u);
    arc.radius = from.radius * Math.pow(to.radius / from.radius, u);
    arc.theta = from.theta + turn * u;
    arc.phi =
      T.MathUtils.lerp(from.phi, to.phi, u) - 0.145 * Math.sin(Math.PI * u);
    position.setFromSpherical(arc).add(target);
  };
}
