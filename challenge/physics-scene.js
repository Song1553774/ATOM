import { prepareScene } from "./scene.js";
import { sample, watch } from "./physics-model.js";
export function linkScene(host, label, q, signal) {
  const v = q.model === "V",
    model = v ? "v12" : "m01";
  const f = makeFrame(model);
  f.dataset.challenge = "";
  f.dataset.physics = "";
  f.dataset.inquiry = "";
  f.inert = true;
  host.replaceChildren(f);
  const started = performance.now();
  let state = q,
    probe,
    detail = false,
    shown,
    run = 0;
  const active = () => f.isConnected && !signal.aborted;
  async function settle(test = () => true) {
    do {
      await new Promise((r) => requestAnimationFrame(r));
      if (!active() || performance.now() - started > 30000)
        throw Error("加载超时");
    } while (!test());
  }
  function show() {
    if (!probe || !active()) return;
    const k = ++run,
      q = state,
      s = v ? sample(q) : watch(q);
    label.dataset.ready = "no";
    if (detail !== shown) {
      f.dataset.macro = detail ? "yes" : "no";
      if (!v) probe.instrumentView(detail);
      shown = detail;
    }
    if (v) {
      probe.thermal(q.cylinder, s.t, s.p);
      probe.pose(q.cylinder, (q.phase + 720) % 720, q.mode === "miss", false);
    } else
      probe.metrology(
        s.clock,
        q.minutes + q.offset / 60,
        q.power < 0 ? 600 : Math.max(0, q.power - s.spent),
      );
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!active() || run !== k) return;
        const r = probe.read(),
          ok = v
            ? r.angle === s.angle &&
              Math.abs(r.pin - s.pin) < 1e-7 &&
              r.target === q.cylinder
            : Math.abs(r.time - s.clock) < 1e-7 &&
              Math.abs(r.minutes - q.minutes - q.offset / 60) < 1e-7;
        label.textContent = ok
          ? v
            ? "相位与销高已核对"
            : "机芯时基与调时量已核对"
          : "场景不同步 · 仅看计算";
        label.dataset.ready = ok ? "yes" : "mismatch";
      }),
    );
  }
  prepareScene(f, model, settle)
    .then((p) => {
      probe = p;
      show();
    })
    .catch(() => {
      if (active()) {
        label.textContent = "三维未就绪 · 仅看计算";
        label.dataset.ready = "unavailable";
      }
    });
  return (q, macro = detail) => {
    state = q;
    detail = macro;
    show();
  };
}
