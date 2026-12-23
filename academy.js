import { createExperiment } from "./experiment.js";
import { rate, releasedTime, pose } from "./watch/motion.js";

export function diagnosis(n = 1 + Math.floor(Math.random() * 12)) {
  const lab = createExperiment();
  if (!lab.command({ action: "select", n })) throw RangeError("无效缸号");
  lab.command({ action: "misfire" });
  const { events, start } = lab.read(0);
  const prev = events[(events.findIndex((x) => x.missing) + 11) % 12].angle;
  const next = events[(events.findIndex((x) => x.missing) + 1) % 12].angle;
  const gap = (next - prev + 720) % 720;
  return {
    view: {
      order: events.map((e) => e.n),
      pulses: events.map((e) => !e.missing),
    },
    grade(cylinder, interval) {
      return {
        n,
        missing: start,
        neighbors: [prev, next],
        gap,
        score: Number(cylinder === n) + Number(interval === gap),
      };
    },
  };
}

export function watchReading(t) {
  if (!Number.isFinite(t) || t < 0 || t > 60)
    throw RangeError("观察窗口 0–60 秒");
  const movement = releasedTime(t);
  return {
    beats: Math.floor(movement * 5 + 1e-9),
    degrees: rate.map((r) => Number((Math.abs(r) * 360 * movement).toFixed(3))),
  };
}

export const stages = [
  ["screws", "固定螺钉", 0.64, 0.75],
  ["plates", "夹板", 0.75, 0.87],
  ["train", "轮系", 0.87, 1],
];
export function training(t, part, reverse = false) {
  const local = pose(t);
  const step = (reverse ? [...stages].reverse() : stages).find(([id]) =>
    reverse ? local[id] > 0 : local[id] < 1,
  );
  if (!step) return { ok: false, done: true };
  const [expected, name, start, end] = step;
  return {
    expected,
    name,
    ok: part === expected,
    next: part === expected ? (reverse ? start : end) : t,
  };
}

export function defense(session, n) {
  if (!session || session.ended) return null;
  const block = session.blocks?.at(-1);
  if (!block || block.n !== n) return null;
  const p = session.pairs.findLast(
    (x) => x.valid && x.n === n && x.block === block.id && x.exp === session.id,
  );
  if (!p) return null;
  const get = (id, condition) =>
    session.samples.find(
      (s) =>
        s.id === id &&
        s.status === "kept" &&
        s.condition === condition &&
        s.n === n &&
        s.block === block.id &&
        s.exp === session.id,
    );
  const a = get(p.normal, "normal"),
    b = get(p.failed, "misfire");
  if (
    !a ||
    !b ||
    !(Math.abs(a.angle - b.angle) < 1e-6 && Math.abs(a.pin - b.pin) < 1e-9) ||
    !Number.isFinite(b.gap)
  )
    return null;
  return {
    key: [session.id, block.id, p.normal, p.failed].join("/"),
    n,
    angle: p.angle,
    normal: a.pin,
    failed: b.pin,
    gap: b.gap,
    count: b.count,
  };
}
