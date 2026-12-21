// ——— TASK-012 运动曲线图表（uPlot）——————————————————————————
// 渲染所选缸 0°–720° 的位移、归一化速度、排气与进气升程。
// 本缸相位冲程色带按 0/720 跨零分段；拖图/触摸/键盘微调接管播放并暂停，
// 反写回 app.update；退出实验或关闭面板时销毁，避免重复绑定与旧动画回写。
import uPlot from "uplot";
import { cycle, sample } from "./telemetry.js";
import { order, colors } from "./engine.js";

const HEIGHT = 206;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const round = (v) => Math.round(v);

function makeData(target) {
  const rows = cycle(target);
  return [
    rows.map((_, i) => i),
    rows.map((r) => r.displacement),
    rows.map((r) => r.velocity),
    rows.map((r) => r.exhaust),
    rows.map((r) => r.intake),
  ];
}

export function mountCharts({ container, readout, snapshot, seek }) {
  if (!container) return null;
  let u = null;
  let cyl = -1;
  let dragging = false;
  let syncing = false;
  let lastFloor = -1;
  let rafId = 0;

  function drawBands(self) {
    // 本缸相位四段冲程色带，全局角 0/720 跨零分段，绘制在曲线之下。
    const target = cyl >= 0 ? cyl : snapshot().target;
    const start = order.indexOf(target) * 60;
    const x0 = self.valToPos(0, "x", true),
      x1 = self.valToPos(720, "x", true);
    if (!isFinite(x0) || !isFinite(x1) || x1 <= x0) return;
    const yTop = self.valToPos(1, "y", true),
      yBot = self.valToPos(0, "y", true);
    const ctx = self.ctx;
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const g0 = (start + i * 180) % 720,
        g1 = (start + (i + 1) * 180) % 720;
      const segs = g0 < g1 ? [[g0, g1]] : g1 > 0 ? [[g0, 720], [0, g1]] : [[g0, 720]];
      ctx.fillStyle = colors[i] + "26";
      for (const [a0, a1] of segs) {
        const xa = self.valToPos(a0, "x", true),
          xb = self.valToPos(a1, "x", true);
        ctx.fillRect(xa, yTop, xb - xa, yBot - yTop);
      }
    }
    ctx.restore();
  }

  function updateReadout(angle) {
    if (!readout) return;
    const s = snapshot();
    const r = sample(angle, s.target);
    readout.textContent =
      s.target +
      " 缸 · 起点 " +
      s.start +
      "° · 曲轴 " +
      round(angle) +
      "° · 相位 " +
      Math.floor(r.phase) +
      "° · " +
      r.stroke +
      " · 位移 " +
      (r.displacement * 100).toFixed(1) +
      "% · 速度 " +
      r.velocity.toFixed(2) +
      " · 排气 " +
      r.exhaust.toFixed(2) +
      " · 进气 " +
      r.intake.toFixed(2);
  }

  function moveCursor(angle) {
    if (!u) return;
    syncing = true;
    try {
      u.setCursor({ left: u.valToPos(angle, "x"), top: 10 });
    } finally {
      syncing = false;
    }
  }

  function eventAngle(e) {
    const rect = u.over.getBoundingClientRect();
    let a = u.posToVal(e.clientX - rect.left, "x");
    return round(clamp(a, 0, 720));
  }

  function seekAngle(angle) {
    const a = round(clamp(angle, 0, 720));
    moveCursor(a);
    seek(a);
  }

  function onSetCursor(self) {
    if (syncing) return;
    let a = self.posToVal(self.cursor.left, "x");
    if (!isFinite(a)) return;
    a = round(clamp(a, 0, 720));
    updateReadout(a);
    if (dragging) seekAngle(a);
  }

  function onUp() {
    dragging = false;
  }

  function onResize() {
    if (!u) return;
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      const w = container.clientWidth || u.width;
      u.setSize(w, HEIGHT);
    });
  }

  function ensure() {
    if (u) return u;
    const target = cyl >= 0 ? cyl : snapshot().target;
    cyl = target;
    u = new uPlot(
      {
        width: container.clientWidth || 320,
        height: HEIGHT,
        scales: {
          x: { time: false, min: 0, max: 720 },
          y: { min: 0, max: 1 },
          vel: { min: -1, max: 1 },
        },
        series: [
          {},
          {
            label: "位移",
            scale: "y",
            stroke: "#8fd0ff",
            width: 2,
            points: { show: false },
          },
          {
            label: "速度",
            scale: "vel",
            stroke: "#ffb47b",
            width: 2,
            points: { show: false },
          },
          {
            label: "排气",
            scale: "y",
            stroke: "#ff9a9a",
            width: 1.4,
            points: { show: false },
          },
          {
            label: "进气",
            scale: "y",
            stroke: "#7de2a0",
            width: 1.4,
            points: { show: false },
          },
        ],
        axes: [
          {
            scale: "x",
            stroke: "#7f93a6",
            grid: { stroke: "rgba(160,190,215,.08)" },
            ticks: { stroke: "#5b7184" },
            values: (self, splits) =>
              splits.map((v) => (v % 60 === 0 ? round(v) + "°" : "")),
            size: 24,
            gap: 4,
            font: "11px Consolas, monospace",
          },
          {
            scale: "y",
            stroke: "#7f93a6",
            grid: { stroke: "rgba(160,190,215,.08)" },
            ticks: { stroke: "#5b7184" },
            values: (self, s) => s.map((v) => v.toFixed(1)),
            size: 30,
            gap: 4,
            font: "10px Consolas, monospace",
          },
          {
            scale: "vel",
            side: 3,
            stroke: "#7f93a6",
            grid: { show: false },
            ticks: { stroke: "#5b7184" },
            values: (self, s) => s.map((v) => v.toFixed(1)),
            size: 30,
            gap: 4,
            font: "10px Consolas, monospace",
          },
        ],
        cursor: {
          y: false,
          x: true,
          drag: { x: false, y: false, setScale: false },
          points: { show: false },
        },
        legend: { show: false },
        select: { show: false },
        hooks: {
          drawClear: [drawBands],
          setCursor: [onSetCursor],
          destroy: [
            () => {
              u = null;
            },
          ],
        },
      },
      makeData(target),
      container,
    );
    u.over.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      dragging = true;
      seekAngle(eventAngle(e));
    });
    u.over.addEventListener("mousemove", (e) => {
      if (dragging) seekAngle(eventAngle(e));
    });
    u.over.addEventListener("touchstart", (e) => {
      e.preventDefault();
      dragging = true;
      seekAngle(eventAngle(e.touches[0]));
    }, { passive: false });
    u.over.addEventListener("touchmove", (e) => {
      e.preventDefault();
      seekAngle(eventAngle(e.touches[0]));
    }, { passive: false });
    u.over.addEventListener("touchend", onUp);
    u.over.addEventListener("touchcancel", onUp);
    window.addEventListener("mouseup", onUp);
    window.addEventListener("resize", onResize);
  function onKey(ev) {
    if (!u || ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
    ev.stopPropagation();
    ev.preventDefault();
    const s = snapshot();
    const delta = ev.shiftKey ? 10 : 1;
    seekAngle(s.angle + (ev.key === "ArrowRight" ? delta : -delta));
  }
  function bindKeys() {
    if (container.__chartsKeys) return;
    container.__chartsKeys = true;
    container.addEventListener("keydown", onKey);
  }
    if (container.getAttribute("tabindex") == null)
      container.setAttribute("tabindex", "0");
    bindKeys();
    updateReadout(snapshot().angle);
    return u;
  }

  function setCylinder(target) {
    cyl = target;
    if (!u) return;
    u.setData(makeData(target));
    u.redraw();
    updateReadout(snapshot().angle);
  }

  function sync(angle) {
    if (!u || dragging) return;
    updateReadout(angle);
    const f = Math.floor(angle);
    if (f === lastFloor) return;
    lastFloor = f;
    moveCursor(angle);
  }

  function destroy() {
    if (u) {
      u.destroy();
      u = null;
    }
    window.removeEventListener("mouseup", onUp);
    window.removeEventListener("resize", onResize);
    cancelAnimationFrame(rafId);
  }

  return { ensure, setCylinder, sync, destroy, get ready() { return !!u; } };
}
