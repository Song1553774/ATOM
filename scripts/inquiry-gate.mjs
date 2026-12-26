// Fixed original split: 24 solvable cases per machine, excluding guard cases.
export function improvement(base, online) {
  const models = ["V", "M"];
  const strict = models.every((k) => online[k] > base[k]);
  const atCeiling = models.filter((k) => base[k] === 24);
  return {
    strict,
    atCeiling,
    noLossAtCeiling: models.every((k) =>
      base[k] === 24 ? online[k] === 24 : online[k] > base[k],
    ),
  };
}
