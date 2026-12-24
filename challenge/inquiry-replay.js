import { prepareScene } from "./scene.js";
import { equal } from "./inquiry-claims.js";
import { assertQuestion } from "./inquiry-spec.js";
export async function replayTrace(q, example, host, signal, progress) {
  assertQuestion(q);
  const v = q.model === "V",
    model = v ? "v12" : "m01";
  const frame = makeFrame(model);
  frame.inert = true;
  frame.dataset.challenge = "";
  frame.dataset.inquiry = "";
  host.replaceChildren(frame);
  const verified = [],
    mismatch = [],
    unavailable = ["画面像素识别", "实机传感器"];
  let invalid = document.hidden;
  const cancel = () => {
    if (document.hidden) invalid = true;
  };
  document.addEventListener("visibilitychange", cancel);
  const settle = async (ok = () => true) => {
    const start = performance.now();
    do {
      await new Promise((r) => requestAnimationFrame(r));
      signal.throwIfAborted();
      if (!frame.isConnected || invalid || performance.now() - start > 30000)
        throw Error("已中断，请保持当前页面可见后重试。");
    } while (!ok());
  };
  try {
    const probe = await prepareScene(frame, model, settle);
    for (const [i, track] of example.tracks.entries()) {
      const name = i ? "B" : "A",
        actions = i ? q.b : q.a;
      for (const [step, s] of track.frames.entries()) {
        progress(
          name +
            "　/　" +
            (step ? "第 " + step + " 步" : "初态") +
            "　·　" +
            (v ? s.angle + "°" : "储备 " + s.reserve + " 秒"),
        );
        if (v) probe.pose(q.cylinder, s.phase, !s.ignition, false);
        else probe.research(example.initial, actions.slice(0, step));
        await settle();
        await settle();
        const read = probe.read();
        const map = v
          ? {
              angle: read.angle,
              pin: read.pin,
              intake: read.intake,
              exhaust: read.exhaust,
              stage: read.stroke,
              count: read.count,
              phase: read.phase,
              gap: read.gap,
              ignition: Number(!read.events[read.start / 60].missing),
            }
          : {
              reserve: read.reserve,
              minutes: read.minutes,
              elapsed: read.time,
            };
        for (const [k, value] of Object.entries(map))
          (equal(value, s[k]) ? verified : mismatch).push({
            name,
            step,
            k,
            expected: s[k],
            value,
          });
        if (mismatch.length) return { verified, mismatch, unavailable };
        if (!Object.hasOwn(map, q.test) && !unavailable.includes(q.test))
          unavailable.push(q.test);
        await new Promise((r) => setTimeout(r, step ? 430 : 230));
      }
    }
    return { verified, mismatch, unavailable };
  } finally {
    document.removeEventListener("visibilitychange", cancel);
  }
}
