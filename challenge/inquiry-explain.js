import { equal } from "./inquiry-claims.js";
import { sensors } from "./inquiry-spec.js";
import { secondsPerTurn } from "../watch/crown.js";
export function explain(q, e) {
  const lines = [];
  if (q.model === "M") {
    for (const [idx, steps] of [q.a, q.b].entries()) {
      const { frames } = e.tracks[idx];
      const track = idx ? "B" : "A";
      steps.forEach(([action, value], i) => {
        const left = frames[i].reserve,
          right = frames[i + 1].reserve;
        if (action === "wind" && right - left < value * secondsPerTurn)
          lines.push(
            "轨迹 " +
              track +
              " 第 " +
              (i + 1) +
              " 步触及上限，少存入 " +
              (value * secondsPerTurn - right + left) +
              " 秒。",
          );
        if ((action === "wait" || action === "run") && left < value)
          lines.push(
            "轨迹 " +
              track +
              " 第 " +
              (i + 1) +
              " 步提前停走，余下 " +
              (value - left) +
              " 秒没有动力。",
          );
      });
    }
  } else {
    const [a, b] = e.tracks.map((t) => t.last);
    if (Math.abs(a.phase - b.phase) === 360 && equal(a.pin, b.pin))
      lines.push("两次曲轴相差一圈。活塞位置每 360° 重复，四冲程周期为 720°。");
    if (a.ignition !== b.ignition && a.phase === b.phase)
      lines.push(
        "同一相位下，失火改变目标槽的燃烧事件。运动轨迹仍由曲轴决定。",
      );
  }
  const fields = sensors[q.model];
  const differing = Object.keys(fields).filter(
    (f) =>
      f !== q.test &&
      !q.same.includes(f) &&
      !equal(e.tracks[0].last[f], e.tracks[1].last[f]),
  );
  if (differing.length)
    lines.push(
      "要区分这两个副本，还可核对" +
        differing
          .slice(0, 2)
          .map((f) => fields[f])
          .join("、") +
        "。",
    );
  return lines.join(" ");
}
