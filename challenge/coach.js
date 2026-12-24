import { requestAI } from "../ai-fetch.js";
const guides = {
  v12: {
    pin: [
      "学生用销高判断是否燃烧",
      {
        mark: "同一角度，两边的销高相同。燃烧标记也相同吗？",
        drive: "如果曲轴还在转，连杆会怎样带动失火缸的活塞？",
      },
    ],
    pulse: [
      "只看整机次数，尚未定位具体气缸",
      {
        slot: "沿时序找出空槽。那个角度原本对应哪个气缸？",
        locate: "整机都少了一次做功。换一个失火缸，哪条证据会跟着移动？",
      },
    ],
  },
  m01: {
    hands: [
      "学生把调时当作恢复走时",
      {
        tick: "松手后观察小秒针。它能自己连续走两步吗？",
        offset: "调时后只改变了指针位置。动力储备发生变化了吗？",
      },
    ],
    reserve: [
      "学生仅凭有储备判断正在走时",
      {
        pause: "按下暂停时也可以有储备。怎样证明时间仍在推进？",
        train: "除了发条，还能从表盘上哪根指针看到轮系持续运动？",
      },
    ],
  },
};
export function challengeGuide(model, mistake) {
  if (!Object.hasOwn(guides, model) || !Object.hasOwn(guides[model], mistake))
    return null;
  const [context, questions] = guides[model][mistake];
  return { summary: "", basis: "model", context, questions };
}
export async function askCoach(
  model,
  mistake,
  signal,
  send = fetch,
  timeout = 4000,
  trace,
) {
  const guide = challengeGuide(model, mistake);
  if (!guide || signal.aborted) return null;
  const stop = AbortSignal.any([signal, AbortSignal.timeout(timeout)]);
  try {
    const res = await requestAI("/api/academy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "challenge", model, mistake }),
      signal: stop,
    },trace,send);
    if (res.status !== 200) return null;
    const { focus } = await res.json();
    return !stop.aborted &&
      typeof focus === "string" &&
      Object.hasOwn(guide.questions, focus)
      ? guide.questions[focus]
      : null;
  } catch {
    return null;
  }
}

export function focusTarget(model, mistake) {
  if (!challengeGuide(model, mistake)) return null;
  return { pin: "pair", pulse: "pulse", hands: "offset", reserve: "seconds" }[
    mistake
  ];
}
