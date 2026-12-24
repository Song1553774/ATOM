export const equal = (a, b) =>
  a === b ||
  (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-8);
export function evaluateClaim(q, tracks) {
  const [a, b] = tracks.map((t) => t.last),
    values = [a[q.test], b[q.test]],
    [x, y] = values;
  const applicable =
    tracks.every((t) => t.valid) && q.same.every((k) => equal(a[k], b[k]));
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
    }[q.op];
  return {
    applicable,
    holds,
    values,
    evidenceIds: [...new Set([...q.same, q.test])].flatMap((k) => [
      "A." + k,
      "B." + k,
    ]),
  };
}
