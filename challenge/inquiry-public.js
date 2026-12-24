import { int, check, keys, validateActions } from "./inquiry-spec.js";
import { vTrack, readV } from "./inquiry-v12.js";
import { mTrack, readM } from "./inquiry-m01.js";
export function runTrack(q, initial, actions) {
  check(q.goal === "compare" && int(initial, ...q.range));
  validateActions(q.model, actions);
  return q.model === "V"
    ? vTrack(q.cylinder, initial, actions)
    : mTrack(initial, actions);
}
export function allowed(q, p, last = -1) {
  return (
    keys(p, "point width") &&
    int(p.width, 1, q.width) &&
    (!q.points.length || q.points.includes(p.point)) &&
    (q.model === "V"
      ? int(p.point, 0, 720 - 60 * p.width) && p.point % 60 === 0
      : int(p.point, 0, 600) && (q.reset || p.point > last))
  );
}
export function observe(q, n, p) {
  check(
    q.goal === "identify" && allowed(q, p) && q.candidates.includes(n),
    "测量权限不符",
  );
  return q.model === "V" ? readV(n, q.sensor, p) : readM(n, p.point);
}
export function publicTrace(q, readings) {
  check(Array.isArray(readings) && readings.length <= q.budget);
  let last = -1,
    candidates = q.candidates;
  return readings.map(({ probe, reading }) => {
    check(allowed(q, probe, last), "测点越界或不能倒回");
    last = probe.point;
    candidates = candidates.filter((n) => observe(q, n, probe) === reading);
    check(candidates.length, "读数与公开条件冲突");
    return { probe: { point: probe.point, width: probe.width }, reading };
  });
}
