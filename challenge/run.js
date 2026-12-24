import { prepareScene } from "./scene.js";
import { accept } from "./director.js";

// Each experiment owns exactly one iframe. A visibility change invalidates both samples.
export async function measure(target, host, signal, describe, minutes = 15) {
  const watch = target === "watch";
  const frame = makeFrame(watch ? "m01" : "v12");
  frame.dataset.challenge = "";
  frame.inert = true;
  host.replaceChildren(frame);
  let changed = false;
  document.addEventListener(
    "visibilitychange",
    () => {
      changed = true;
    },
    { signal },
  );
  function assertActive() {
    signal.throwIfAborted();
    if (!frame.isConnected || changed || document.hidden)
      throw Error("页面切到后台，读数已作废。请保持页面可见，重新实验。");
  }
  async function settle(ok = () => true) {
    const start = performance.now();
    do {
      await new Promise((r) => requestAnimationFrame(r));
      assertActive();
      if (performance.now() - start > 30000)
        throw Error("等待模型超时，请检查 WebGL 2 后重试。");
    } while (!ok());
  }
  const probe = await prepareScene(frame, watch ? "m01" : "v12", settle);
  assertActive();
  const shots = [];
  const snap = () => {
    assertActive();
    const x = {
      ...probe.read(),
      seq: shots.length + 1,
      runId: 1,
      stamp: performance.now(),
      visible: true,
      hiddenEpoch: 0,
    };
    shots.push(x);
    return x;
  };
  async function dwell(ms) {
    const t = performance.now();
    await settle(() => performance.now() - t >= ms);
  }
  if (!watch) {
    for (let i = 0; i < 4; i++) {
      const failed = !!(i % 2);
      describe(
        (failed ? "失火" : "正常") + " · 第 " + (1 + (i >> 1)) + " 个角度",
        "保持气缸与角度一致，核对燃烧事件",
      );
      probe.pose(target, i < 2 ? 30 : 90, failed, i !== 0);
      await settle();
      await settle();
      const s = snap();
      describe(
        (failed ? "失火" : "正常") + " · " + s.angle.toFixed(0) + "°",
        "销高 " + s.pin.toFixed(4) + "　/　整机做功 " + s.count + " 次",
      );
      await dwell(610);
    }
  } else {
    for (const [op, label] of [
      ["drain", "加速至储备耗尽"],
      ["turn", "拨快分针 " + minutes + " 分钟"],
      ["wind", "表冠归位，上链一圈"],
    ]) {
      describe(label, "等待动作结束后采样");
      probe.turn(op, minutes - probe.read().minutes);
      await settle(
        () =>
          !probe.read().busy && (op !== "drain" || probe.read().reserve === 0),
      );
      await settle();
      const s = snap();
      describe(
        label,
        "调时 +" +
          s.minutes.toFixed(0) +
          " 分钟　/　储备 " +
          s.reserve.toFixed(1) +
          " 秒",
      );
      if (op !== "wind") await dwell(540);
    }
    describe("松手，观察小秒针", "采集运行窗口");
    await settle(
      () =>
        probe.read().time - shots[2].time >= 0.83 &&
        performance.now() - shots[2].stamp >= 830,
    );
    snap();
    probe.pause();
    snap();
    describe("只改变软件暂停状态", "保留储备，复测擒纵释放");
    await dwell(900);
    snap();
  }
  return { result: accept(target, shots, minutes), shots };
}
