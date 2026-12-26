export const equal = (a, b) =>
  a === b ||
  (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-8);
export function evaluateClaim(q, tracks) {
  const [a, b] = tracks.map((t) => t.last),
    values = [a[q.test], b[q.test]],
    [x, y] = values;
  const reached =
    q.op === "before"
      ? tracks.map((t) =>
          t.frames.findIndex((frame) => frame[q.test] >= q.limits[0] - 1e-8),
        )
      : null;
  const inside = (n) =>
    q.limits && n >= q.limits[0] - 1e-8 && n <= q.limits[1] + 1e-8;
  const applicable =
    (!reached || reached.every((step) => step >= 0)) &&
    tracks.every((t) => t.valid) &&
    q.same.every((k) => equal(a[k], b[k]));
  const e = equal(x, y);
  const holds =
    applicable &&
    {
      eq: e,
      ne: !e,
      lt: x < y && !e,
      le: e || x < y,
      gt: x > y && !e,
      ge: e || x > y,
      sign: Math.sign(equal(x, 0) ? 0 : x) === Math.sign(equal(y, 0) ? 0 : y),
      delta: inside(x - y),
      band: inside(x) && inside(y),
      before: reached && reached[0] < reached[1],
    }[q.op];
  return {
    applicable,
    holds,
    values,
    ...(reached ? { reached } : {}),
    evidenceIds: [...new Set([...q.same, q.test])].flatMap((k) => [
      "A." + k,
      "B." + k,
    ]),
  };
}
