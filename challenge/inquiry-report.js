import {
  sensors,
  probes,
  statement,
  prettyStep,
  pointName,
  readingName,
} from "./inquiry-spec.js";
import { verdict } from "./inquiry-review.js";
export const showValue = (key, v) => {
  if (key === "direction") return v < 0 ? "向下" : v > 0 ? "向上" : "不变";
  if (key === "running") return v ? "运行" : "已停";
  if (key === "ignition") return v ? "燃烧" : "缺失";
  return typeof v === "number" ? Number(v.toFixed(6)) : "" + v;
};
const units = {
  reserve: " 秒",
  elapsed: " 秒",
  gap: "°",
  angle: "°",
  minutes: " 分钟",
  phase: "°",
  display: " 秒",
};
export const nameOf = (q) => (q.model === "V" ? "V12" : "M01");
export function synopsis(q) {
  if (q.goal === "identify")
    return (
      probes[q.sensor] +
      " · " +
      q.candidates.length +
      " 种假设 · 上限 " +
      q.budget +
      " 次" +
      (q.model === "M"
        ? q.reset
          ? " · 允许重演"
          : " · 时间只向前"
        : q.sensor === "window"
          ? " · 最长 " + q.width + " 槽"
          : "")
    );
  const f = sensors[q.model];
  return (
    (q.same.length
      ? "当" + q.same.map((x) => f[x]).join("、") + "相同时，"
      : "") +
    f[q.test] +
    "是否始终" +
    statement(q) +
    "？"
  );
}
const metric = (x, l) =>
  "<div><strong>" + x + "</strong><small>" + l + "</small></div>";
export const bar = (q, r) => {
  const unit = q.model === "V" ? "°" : " 秒";
  const title = (b) =>
    (b.lo === b.hi ? b.lo : b.lo + " – " + b.hi) +
    unit +
    " · " +
    { same: "符合", conflict: "反例", excluded: "前提未满足" }[b.state];
  return (
    '<h3>成立边界</h3><div class="irBand">' +
    r.bounds
      .map(
        (b) =>
          '<span class="ir' +
          b.state +
          '" title="' +
          title(b) +
          '" style="flex:' +
          (b.hi - b.lo + 1) +
          '"></span>',
      )
      .join("") +
    '</div><div class="irRanges">' +
    r.bounds
      .map(
        (b, i) =>
          '<button data-bound="' +
          i +
          '"><i class="ir' +
          b.state +
          '"></i>' +
          title(b) +
          "</button>",
      )
      .join("") +
    "</div>"
  );
};
function line(q, track, steps) {
  const v = q.model === "V",
    f = v ? "pin" : "reserve";
  const vals = track.frames.map((x) => x[f]),
    x = (i) => 12 + (vals.length === 1 ? 128 : (256 * i) / (vals.length - 1)),
    y = (n) => 82 - 66 * (v ? (n - 1.32) / 1.46 : n / 600);
  return (
    '<svg viewBox="0 0 280 98" role="img" aria-label="' +
    (v ? "销高" : "储备") +
    '按操作步骤变化"><path d="M12 16H268 M12 49H268 M12 82H268" stroke="#384859" stroke-dasharray="3 4"/><polyline fill="none" stroke="currentColor" stroke-width="2.6" points="' +
    vals.map((n, i) => x(i) + "," + y(n)).join(" ") +
    '"/>' +
    vals
      .map(
        (n, i) =>
          '<circle r="4" fill="currentColor" cx="' +
          x(i) +
          '" cy="' +
          y(n) +
          '"/>',
      )
      .join("") +
    "</svg><small>" +
    (v ? "销高 · 模型单位" : "储备 · 模拟秒") +
    "，横轴为操作顺序</small><ol>" +
    vals
      .map(
        (n, i) =>
          "<li>" +
          (i ? prettyStep(steps[i - 1]) : "初态") +
          "　<b>" +
          showValue(f, n) +
          "</b></li>",
      )
      .join("") +
    "</ol>"
  );
}
import { explain } from "./inquiry-explain.js";
export function witnessView(q, e) {
  const v = q.model === "V",
    unit = v ? "°" : " 秒",
    f = sensors[q.model],
    fields = [
      ...new Set([
        ...q.same,
        q.test,
        ...(v
          ? ["phase", "pin", "stage", "intake", "exhaust"]
          : ["reserve", "elapsed", "minutes"]),
      ]),
    ];
  return (
    '<div class="irTwin">' +
    e.tracks
      .map(
        (t, i) =>
          "<div><b>轨迹 " +
          (i ? "B" : "A") +
          "　" +
          (v ? t.last.angle + "°" : "经过 " + t.last.time + " 秒") +
          "</b>" +
          line(q, t, i ? q.b : q.a) +
          "</div>",
      )
      .join("") +
    "</div><table><thead><tr><th>读数</th><th>轨迹 A</th><th>轨迹 B</th></tr></thead><tbody>" +
    fields
      .map(
        (k) =>
          "<tr" +
          (k === q.test ? ' class="irFocus"' : "") +
          "><td>" +
          f[k] +
          "</td>" +
          e.tracks
            .map(
              (t) =>
                "<td>" + showValue(k, t.last[k]) + (units[k] || "") + "</td>",
            )
            .join("") +
          "</tr>",
      )
      .join("") +
    '</tbody></table><p class="alNote">' +
    (v
      ? "同一缸、相同起始相位条件。冲程标签与燃烧事件分开核对。"
      : "同一初始储备。每圈增加 60 模拟秒，上限 600 秒。表盘读数按 12 小时取余。") +
    '</p><p class="irVerdict">' +
    (e.reached
      ? "首次达到阈值，" +
        e.reached
          .map(
            (step, i) =>
              (i ? "B" : "A") + (step < 0 ? " 未达到" : " 第 " + step + " 步"),
          )
          .join("，") +
        "。"
      : q.op === "delta"
        ? "差值 A − B 为 " +
          showValue("delta", e.values[0] - e.values[1]) +
          "。"
        : "") +
    (!e.applicable
      ? "该初态不满足前提。"
      : e.holds
        ? "在这个初态下判断成立。"
        : "该初态推翻了原判断。") +
    explain(q, e) +
    "</p>"
  );
}
export function compareReport(q, r) {
  const v = q.model === "V",
    first = r.witness || r.example,
    unit = v ? "°" : " 秒";
  return (
    "<h2>" +
    verdict[r.status] +
    "</h2><p>" +
    synopsis(q) +
    '</p><div class="irMetrics">' +
    metric(r.coverage + " / " + r.total, "已检查初态") +
    metric(r.support, "符合") +
    metric(r.failed, "反例") +
    metric(r.excluded, "排除") +
    "</div>" +
    bar(q, r) +
    '<p class="alNote">点击区间查看起点。只对已检查的整数' +
    (v ? "角度" : "模拟秒") +
    "有效。" +
    (r.witness ? "标出满足前提的最小初值，完整复算后显示。" : "") +
    "</p>" +
    (first
      ? '<div class="irActions"><button id="irInitial">首个' +
        (r.witness ? "反例" : "符合项") +
        "</button>" +
        (r.support && r.failed
          ? '<button id="irRestrict">修订假设，复核成立区间</button>'
          : "") +
        '</div><div id="irRevision" aria-live="polite"></div>'
      : "") +
    '<label id="irCursorTitle" for="irCursor">' +
    (v ? q.cylinder + " 缸 · 初始曲轴角" : "初始储备") +
    ' <b id="irAt"></b></label><input id="irCursor" type="range" min="' +
    q.range[0] +
    '" max="' +
    q.range[1] +
    '" step="1" value="' +
    (first?.initial ?? q.range[0]) +
    '"><div id="irEvidence"></div><button id="irScene">在三维模型中复核 A / B</button><p id="irProgress" role="status"></p><div id="irFrame"></div>'
  );
}
export function policyReport(q, r) {
  const t = r.tree;
  const one = (n, depth = 0) =>
    !n.probe
      ? "<li>" +
        (n.candidates.length === 1 ? "定位 " : "仍有 ") +
        n.candidates.join("、") +
        "</li>"
      : "<li><b>" +
        pointName(q, n.probe) +
        "</b><ul>" +
        Object.entries(n.children)
          .map(
            ([k, x]) =>
              "<li>" +
              readingName(q, +k) +
              " → " +
              x.candidates.join("、") +
              "<ul>" +
              one(x, depth + 1) +
              "</ul></li>",
          )
          .join("") +
        "</ul></li>";
  const split = t.probe
    ? Object.entries(t.children)
        .map(
          ([k, n]) => readingName(q, +k) + "剩 " + n.candidates.length + " 种",
        )
        .join("，")
    : "";
  const reason =
    q.sensor === "slot"
      ? "每次最坏只能排除一个正常气缸。"
      : q.sensor === "window"
        ? "窗口只返回有无缺口，不能把扫描多个槽视为单槽成本。"
        : q.sensor === "count"
          ? "每个候选的总次数相同。"
          : q.reset
            ? "可重置到同一初态，回看更早的观察时刻。"
            : "只许向前。先等得太久会让多个候选都停下，无法再区分。";
  return (
    "<h2>" +
    verdict[r.status] +
    "</h2><p>" +
    synopsis(q) +
    '</p><div class="irMetrics">' +
    metric(r.cost ?? "—", "保证定位所需次数") +
    metric(q.budget, "许可次数") +
    metric(r.worstRemaining, "预算内最坏剩余") +
    metric(
      q.model === "V" ? t.scans : t.elapsed + " 秒",
      q.model === "V" ? "完整路径最多扫槽" : "完整路径最长耗时",
    ) +
    '</div><p class="irVerdict">' +
    reason +
    "</p>" +
    (t.probe
      ? "<h3>首测建议　" + pointName(q, t.probe) + "</h3><p>" + split + "。</p>"
      : "") +
    '<p class="alNote">已逐一重放 ' +
    q.candidates.length +
    " 个候选，最坏重置 " +
    t.resets +
    " 次。" +
    (r.allBranches
      ? "按最坏测量次数选方案，等价方案再比较成本。"
      : "有候选始终产生相同读数，增加次数也无法保证定位。") +
    "</p>" +
    '<div class="irActions">' +
    (q.sensor === "slot"
      ? '<button id="irRelax">允许窗口观测，重新规划</button>'
      : q.model === "M"
        ? '<button id="irRelax">' +
          (q.reset ? "禁止重演" : "允许重演") +
          "，重新规划</button>"
        : "") +
    '</div><section class="irLive"><h3>用随机工况运行策略</h3><div id="irPath" aria-live="polite"></div><button id="irStep" class="alGo">执行一次测量</button></section><details><summary>查看完整分支与预算外步骤</summary><div class="irTree"><ul>' +
    one(t) +
    "</ul></div></details>"
  );
}
