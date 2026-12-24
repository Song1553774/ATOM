import { names, reasons, describeAnswer, sampleRows } from "./record.js";
export const button = (id, text, primary = false) =>
  `<button id="pr-${id}" ${primary ? 'class="pr-go"' : ""}>${text}<span aria-hidden="true">→</span></button>`;
export const row = (name, value) =>
  `<div class="pr-row"><span>${name}</span><strong>${value}</strong></div>`;

const rows = (items) => items.map(([a, b]) => row(a, b)).join("");
const details = (items, label) =>
  "<details><summary>" + label + "</summary>" + rows(items) + "</details>";
export function quiz(t, review) {
  const head =
    '<small class="pr-tag">03　/　独立判断</small><h2 tabindex="-1">哪组能证明腕表在自己走？</h2>';
  if (review)
    return (
      head +
      "<p>你的选择　" +
      describeAnswer(t.latest) +
      "</p><p>两组都有储备。比较松开表冠之后，哪组的小秒针和擒纵仍在运动。</p>" +
      button("retryTransfer", "再看两组数据", true) +
      button("skipTransfer", "保留首答并查看复盘")
    );
  return (
    head +
    '<p>两次采样都已松开表冠。选一组数据，再选出支持你判断的证据。</p><div id="prCompare">' +
    Object.entries(t.groups)
      .map(
        ([name, s]) =>
          '<label id="case' +
          name +
          '"><input type="radio" id="prGroup' +
          name +
          '" name="prGroup" value="' +
          name +
          '"> ' +
          name +
          ' 组 <span data-beats="' +
          s.beats +
          '"></span>' +
          rows(sampleRows(s)) +
          "</label>",
      )
      .join("") +
    '</div><fieldset id="prReasons"><legend>你的依据</legend>' +
    Object.entries(reasons)
      .map(
        ([id, text]) =>
          '<label><input type="radio" id="prReason-' +
          id +
          '" name="prReason" value="' +
          id +
          '"> ' +
          text +
          "</label>",
      )
      .join("") +
    '</fieldset><div class="pr-bottom">' +
    button("submitTransfer", "提交判断", true) +
    button("skipTransfer", "跳过，查看复盘") +
    '</div><small role="status" id="prMissing"></small>'
  );
}
export function recap(r) {
  return (
    '<small class="pr-tag">04　/　探究记录</small><h2 tabindex="-1">运动从哪里来？</h2>' +
    '<div class="pr-outcome"><strong>独立判断　' +
    r.status +
    "</strong>" +
    rows(r.rows) +
    details(r.details, "核对两组样本与作答次数") +
    "</div>" +
    '<p class="pr-next">下一步　' +
    r.next +
    "</p>" +
    '<div class="pr-bottom pr-tools">' +
    button("copy", "复制记录", true) +
    button("print", "打印 / 保存 PDF") +
    button("again", "重新挑战") +
    '</div><div id="prResult" role="status"></div>' +
    '<div id="prResults">' +
    r.cards
      .map(
        (p) =>
          "<article><small>" +
          p.model.toUpperCase() +
          "　/　" +
          names[p.model] +
          "</small><h3>" +
          p.question +
          "</h3>" +
          rows(p.rows) +
          "<b>" +
          p.status +
          "</b>" +
          details(p.details, "展开读数与提示记录") +
          button(p.model, "重做本题") +
          "</article>",
      )
      .join("") +
    "</div>" +
    '<p>调时能改变显示，储备说明有能量。只有松手后持续走时才能证明表正在走。暂停组使用软件暂停，不代表真实机芯故障。</p><pre id="prPaper"></pre>'
  );
}
export function recall(focus, e) {
  switch (focus) {
    case "pair":
      return (
        "<strong>同角对照 · 正常 / 失火</strong>" +
        e.angles
          .map((a, i) =>
            row(
              a + "° 销高",
              e.normal[i].toFixed(4) + " / " + e.failed[i].toFixed(4),
            ),
          )
          .join("") +
        "<small>位置相同，再核对两侧的燃烧标记。</small>"
      );
    case "pulse":
      return (
        row("时序空槽", e.n + " 缸 · " + e.missing + "°") +
        row("相邻做功", e.neighbors.join("° → ") + "°")
      );
    case "offset":
      return (
        row("手动拨针", "+" + e.minutes + " 分钟") +
        row("调时后储备", e.reserve + " 秒")
      );
    case "seconds":
      return (
        row("松手后 " + e.elapsed.toFixed(1) + " 秒", e.beats + " 次释放") +
        row("小秒针转角", "+" + e.angle.toFixed(1) + "°") +
        row("采样时储备", e.remaining.toFixed(1) + " 秒")
      );
  }
  return "";
}
