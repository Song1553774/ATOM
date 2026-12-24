export function shapeOf(q) {
  const ops = (a) => a.map(([op]) => op).join("/");
  return JSON.stringify(
    q.goal === "compare"
      ? [q.model, ops(q.a), ops(q.b), q.same.toSorted(), q.test, q.op]
      : [
          q.model,
          q.goal,
          q.sensor,
          q.reset,
          !!q.points?.length,
          q.candidates?.length,
          q.width > 1 ? "aggregate" : "single",
        ],
  );
}
