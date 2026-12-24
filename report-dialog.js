import { analysis } from "./analysis-ui.js";
import { requestAI } from "./ai-fetch.js";
import { esc, fmtTime } from "./report-format.js";
import { tutorHeaders } from "./memory-client.js";
import { reportStyle, entryStyle } from "./report-style.js";

const icon = (path) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
const sparkle = icon(
  "M10 3Q10 12 1 12Q10 12 10 21Q10 12 19 12Q10 12 10 3ZM19 1V7M16 4H22",
);
const download = icon("M12 3V15M7 10L12 15L17 10M4 15V20H20V15");

export function installReportButton(before, open) {
  const style = document.createElement("style");
  style.textContent = entryStyle;
  document.head.append(style);
  const button = document.createElement("button");
  button.type = "button";
  button.id = "openReport";
  button.setAttribute("aria-haspopup", "dialog");
  button.innerHTML =
    icon("M5 3H14L19 8V21H5ZM14 3V8H19M9 12H15M9 16H13") + "实验报告";
  button.onclick = open;
  before.before(button);
}

export function downloadCsv(text, fileName) {
  const blob = new Blob([text], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
export function printReport(html) {
  const iframe = document.createElement("iframe");
  iframe.setAttribute("data-atom-report", "1");
  iframe.style.cssText =
    "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  document.body.append(iframe);
  const doc = iframe.contentDocument;
  doc.open();
  doc.write(html);
  doc.close();
  const printWindow = (win) => {
    try {
      win.focus();
      win.print();
    } catch {
      /* 打印被拦截时保留现场，不改变实验状态 */
    }
  };
  // 测试钩子：浏览器专项可在点击前替换 window.__atomReportPrint 拦截打印对话框。
  const print = window.__atomReportPrint || printWindow;
  if (doc.readyState === "complete") print(iframe.contentWindow);
  else
    iframe.addEventListener("load", () => print(iframe.contentWindow), {
      once: true,
    });
  setTimeout(() => iframe.remove(), 60000);
}

function mountTutor(
  box,
  { online, intro, topics, url, request, validate, evidence },
  notes,
) {
  const panel = box.querySelector(".rTutor");
  panel.innerHTML = `<div class="rLine"><h3>${sparkle} 报告解读</h3><span class="rSource">本地讲解</span></div>
    <p>${esc(intro)}</p>
    <div class="rThread" role="log" aria-label="报告问答"></div>
    <div class="rActions">${online ? '<button class="rPrimary" id="rExplain">AI 解读本次实验</button>' : ""}
      ${topics.map(([q], i) => `<button data-topic="${i}">${esc(q)}${icon("M9 6L15 12L9 18")}</button>`).join("")}</div>
    ${
      online
        ? `<form><input name="question" maxlength="90" autocomplete="off" aria-label="向 AI 提问" placeholder="针对这份报告提问…">
      <button type="submit" aria-label="发送问题">${icon("M12 20V4M5 11L12 4L19 11")}</button></form>
      <div class="rHint">提问会发送报告摘要、问题及最近 3 轮问答。</div>`
        : '<div class="rHint">当前为离线讲解。使用已配置 AI 的服务版可自由提问。</div>'
    }`;
  const thread = panel.querySelector(".rThread");
  function snapshotTrace(anchor) {
    const trace = analysis(anchor);
    for (const [title,value] of evidence) trace.add(title,value);
    return trace;
  }
  snapshotTrace(panel.querySelector("p")).finish();
  const lifetime = new AbortController();
  box.addEventListener("close", () => lifetime.abort());
  const form = panel.querySelector("form");
  const buttons = panel.querySelectorAll("button");
  let busy = false;
  async function ask(question, fallback) {
    if (!question || busy || !box.open) return;
    const item = document.createElement("div");
    const title = document.createElement("b");
    const reply = document.createElement("p");
    title.textContent = question;
    item.append(title, reply);
    thread.append(item);
    const trace = snapshotTrace(reply);
    let source = "本地讲解",
      answer = fallback;
    if (online) {
      busy = true;
      buttons.forEach((b) => (b.disabled = true));
      trace.add("对话上下文","最近 "+Math.min(notes.length,3)+" 轮问答");
      item.scrollIntoView({ block: "nearest" });
      try {
        const res = await requestAI(url, {
          method: "POST",
          headers: tutorHeaders(),
          body: JSON.stringify(request(question, notes)),
          signal: AbortSignal.any([
            lifetime.signal,
            AbortSignal.timeout(20000),
          ]),
        },trace);
        const result = res.ok && validate(await res.json());
        if (!result) throw Error();
        source = "在线 AI";
        answer = result.answer;
      } catch {
        source = "在线暂不可用 · 本地讲解";
      } finally {
        busy = false;
        buttons.forEach((b) => (b.disabled = false));
      }
    }
    if (!box.open) return;
    trace.finish("解读来源",answer ? source : "未取得有效回答",source === "在线 AI");
    if (answer) {
      notes.push({ question, source, answer });
      reply.textContent = source + " · " + answer;
    } else {
      reply.textContent = "暂时无法连接 AI，请重试或查看本地讲解。";
      if (!form.question.value) form.question.value = question;
    }
    thread.scrollTop = item.offsetTop;
  }
  panel
    .querySelectorAll("[data-topic]")
    .forEach((b, i) => (b.onclick = () => ask(...topics[i])));
  if (online) {
    panel.querySelector("#rExplain").onclick = () =>
      ask(
        "请结合本次读数解释实验结果，并给出下一步验证建议。",
        topics[0][1] + topics[2][1],
      );
    form.onsubmit = (e) => {
      e.preventDefault();
      if (busy) return;
      const question = form.question.value.trim();
      form.question.value = "";
      ask(question);
    };
  }
}

export function showReportDialog({
  title,
  label,
  time,
  overview,
  detail,
  tutor,
  actions,
  model,
  history,
}) {
  const notes = [];
  const box = document.createElement("dialog");
  box.id = "labReport";
  box.dataset.model = model;
  box.setAttribute("aria-labelledby", "rTitle");
  box.innerHTML = `<style>${reportStyle}</style>
    <div class="rBar"><div><h2 id="rTitle">${esc(title)}</h2>
      <div class="rMeta">${esc(label)} · <time>${fmtTime(time)}</time> · <span role="status">${history?"保存中…":"历史记录"}</span></div></div>
      ${history?'<button id="rHistory">'+icon("M3 4V10H9M3 10A9 9 0 1 1 5 18M12 7V12L16 15")+'历史报告</button>':""}
      <button id="rCsv">${download} 导出 CSV</button>
      <button id="rPrint" title="在打印窗口选择另存为 PDF">${icon("M6 9V3H18V9M6 17H3V9H21V17H18M6 14H18V21H6Z")} 保存 PDF</button>
      <button id="rClose" autofocus aria-label="关闭报告">${icon("M5 5L19 19M19 5L5 19")}</button>
    </div>
    <div class="rScroll">
      <div class="rOverview">
        ${overview}
      </div>
      <div class="rTutor"></div>
      <div class="rDetail">
        ${detail}
      </div>
    </div>`;
  mountTutor(box, tutor, notes);
  if(history){
    history.saved.then(status=>box.querySelector(".rMeta span").textContent=status);
    box.querySelector("#rHistory").onclick=()=>{
      box.close();
      history.open();
    };
  }
  box.querySelector("#rClose").onclick = () => box.close();
  box.querySelector("#rPrint").onclick = () => actions.print(notes);
  box.querySelector("#rCsv").onclick = actions.csv;
  box.onclose = () => box.remove();
  document.body.append(box);
  box.showModal();
}
