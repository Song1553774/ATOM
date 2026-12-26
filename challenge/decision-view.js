import { driftAt, downEvidence } from "./experiment-decision.js";

function signed(x) {
  return (x > 0 ? "+" : "") + x + " 秒";
}
export function showEvidence(r, text, { screen, btn, escape, physics }) {
  const drift = r.kind === "drift";
  const block = drift ? driftView(r) : motionView(r);
  screen(
    '<section class="alPage axCase" id="alEvidence"><div class="irBar"><div class="alTag">ATOM　 /　' +
      (drift ? "M01　校表对照" : "V12　反例搜索") +
      "　 /　本机复算</div>" +
      btn("Edit", "返回原题") +
      "</div><p>" +
      escape(text) +
      "</p>" +
      block +
      "</section>",
  );
  if (drift) {
    const hour = document.getElementById("alHour"),
      out = document.getElementById("alCompare"),
      stop = document.getElementById("alStop");
    let interrupted = false;
    const redraw = () => {
      stop.setAttribute("aria-pressed", String(interrupted));
      if (interrupted) {
        out.textContent =
          "停表会改变两条轨迹。请补充停表区间，连续运行预测已撤回。";
        return;
      }
      if (!hour.value || !hour.validity.valid) {
        out.textContent = "请填入 1 至 168 的整数小时。";
        return;
      }
      const [a, b] = driftAt(r, hour.valueAsNumber);
      out.innerHTML =
        '<div class="axRead"><div>初始偏差固定<b>' +
        signed(a) +
        "</b></div><div>偏差随时间累积<b>" +
        signed(b) +
        "</b></div></div><h3>" +
        (a === b
          ? "两种解释不能区分，保留两者。"
          : "预测相差 " +
            Number(Math.abs(a - b).toFixed(5)) +
            " 秒，可以区分两种解释。") +
        "</h3>";
    };
    hour.oninput = redraw;
    stop.onclick = () => {
      interrupted = !interrupted;
      stop.textContent = interrupted ? "恢复连续运行" : "如果中途停表";
      redraw();
    };
    const enter = document.getElementById("alCal");
    enter.onclick = () => {
      if (!interrupted && hour.value && hour.validity.valid)
        physics(
          "M01 每天" +
            (r.rate < 0 ? "慢" : "快") +
            Math.abs(r.rate) +
            "秒，连续供能，过了" +
            hour.value +
            "小时差多少",
        );
    };
    const sync = () => {
      enter.disabled = interrupted || !hour.value || !hour.validity.valid;
    };
    hour.addEventListener("input", sync);
    stop.addEventListener("click", sync);
    redraw();
  }
}
function driftView(r) {
  const [a, b] = driftAt(r, r.hour);
  const next =
    Array.from({ length: 168 }, (_, i) => i + 1).find(
      (h) => h >= 2 * r.hour && new Set(driftAt(r, h)).size > 1,
    ) ??
    Array.from({ length: 168 }, (_, i) => i + 1).find(
      (h) => h !== r.hour && new Set(driftAt(r, h)).size > 1,
    );
  return (
    '<h2>换个时刻，还能读到相同偏差吗？</h2><div class="axLedger"><b>01　保留两个独立解释</b><div>A　初始 ' +
    signed(r.offset) +
    "，日差为零</div><div>B　从零起步，日差 " +
    signed(r.rate) +
    "</div></div><h3>第 " +
    r.hour +
    " 小时　 /　" +
    signed(a) +
    " 与 " +
    signed(b) +
    "</h3><p>" +
    (a === b
      ? "两个模型的预测重合。此时的读数不能排除任何一个。"
      : "两个预测已经不同。先核对题面是否与实际读数相符。") +
    '</p><div class="axLedger"><b>02　改变观察时刻</b><p>' +
    (next
      ? "优先比较两倍时长，再在七天内搜索能分开的整点。可直接改动下方时刻。"
      : "七天内未找到能分开的整点。") +
    '</p><label>观察时刻（小时） <input type="number" id="alHour" min="1" max="168" step="1" required value="' +
    (next ?? r.hour) +
    '"></label></div><div role="status" id="alCompare"></div><div class="alActions"><button id="alStop">如果中途停表</button><button id="alCal" class="alGo">在物理诊断室核算 B →</button></div><p>两条假设均按连续供能、恒定日差计算。偏差 = 初始偏差 + 日差 × 运行小时 ÷ 24。这是教学预测，未测量实物。</p>'
  );
}
function motionView(r) {
  const [a, b] = downEvidence(r);
  return (
    "<h2>同样下行，冲程不同。</h2><p>固定第 " +
    r.cylinder +
    ' 缸，扫描一个完整周期。用相邻一度的活塞销高度变化判断方向，检查两个下行冲程的中段。</p><div class="axRead">' +
    [a, b]
      .map(
        (s) =>
          "<div>曲轴 " +
          s.angle +
          "°<b>" +
          s.stage +
          " · 下行</b>进气门升程 " +
          s.intake.toFixed(3) +
          "<br>销高 " +
          s.pin.toFixed(3) +
          "</div>",
      )
      .join("") +
    '</div><div class="axLedger"><b>反例　/　' +
    b.angle +
    "°</b><p>此时活塞向下，处于进气冲程。仅凭下行无法推出正在做功。继续观察进气门或相位，才能把两者区分开。</p></div><p>读数来自同一个教学模型，角度以整机曲轴为基准，销高与升程使用模型单位。</p>"
  );
}
