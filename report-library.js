import { analysis } from "./analysis-ui.js";
import { requestAI } from "./ai-fetch.js";
import { notebook } from "./ui/icons.js";
import { library, persist } from "./report-store.js";
import {
  brief,
  titles,
  comparison,
  comparisonRequest,
} from "./report-compare.js";
import { esc, fmtTime } from "./report-format.js";
import { showReport } from "./report-ui.js";
import { showWatchReport } from "./watch/report-ui.js";
import { downloadCsv, printReport } from "./report-dialog.js";
import { buildCsv, buildReportHtml, csvFileName } from "./report.js";
import { tutorHeaders } from "./memory-client.js";
import { libraryStyle } from "./report-library-style.js";

const online = () =>
  document.documentElement.matches("[data-deepseek],[data-watch-online]") ||
  (!!document.getElementById("accountButton") &&
    window.atomReportAccount?.()?.canPlan !== false);
const stamp = (t) =>
  fmtTime(t) + ":" + String(new Date(t).getSeconds()).padStart(2, "0");
const svg = (d) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
const close = svg("M5 5L19 19M19 5L5 19");
const bin = svg("M3 6H21M9 6V3H15V6M5 6L6 21H18L19 6M10 10V17M14 10V17");
const arrow = svg("M9 5L16 12L9 19");
const stack = notebook;

function view({ kind, snap, image }, history) {
  const options = { history, online: online() };
  if (kind !== "engine") return showWatchReport(snap, image, options);
  showReport(
    snap,
    image,
    {
      csv: () => downloadCsv(buildCsv(snap), csvFileName(snap)),
      print: (notes) =>
        printReport(buildReportHtml(snap, { frameImage: image, notes })),
    },
    options,
  );
}
export function openSavedReport({ entry, saved }) {
  view(entry, { saved, open: () => openLibrary(saved) });
}
export function installLibrary() {
  window.atomPersistReport = (entry, session) =>
    persist(structuredClone(entry), session);
  document.getElementById("reportCenter").onclick = () => openLibrary();
}

async function openLibrary(pending) {
  if (document.getElementById("reportLibrary")) return;
  const box = document.createElement("dialog");
  box.id = "reportLibrary";
  box.setAttribute("aria-labelledby", "rlTitle");
  box.innerHTML = `<style>${libraryStyle}</style>
  <div class="rlHead"><div><h2 id="rlTitle">实验报告</h2><div id="rlScope">正在读取本机记录…</div></div>
  <button id="rlClose" aria-label="关闭历史报告" autofocus>${close}</button></div>
  <div id="rlFilter"><label>实验类型 <select aria-label="实验类型"><option value="">全部实验</option>
  ${Object.entries(titles)
    .map(([key, title]) => '<option value="' + key + '">' + title + "</option>")
    .join("")}</select></label><span></span></div>
  <div id="rlBody"></div><div id="rlFoot"></div>`;
  const find = (s) => box.querySelector(s);
  const body = find("#rlBody"),
    foot = find("#rlFoot"),
    filter = find("#rlFilter"),
    select = find("select");
  let db,
    items = [],
    picked = [],
    controller;
  document.body.append(box);
  box.onclose = () => {
    controller?.abort();
    box.remove();
  };
  find("#rlClose").onclick = () => box.close();
  box.showModal();
  function message(text) {
    body.textContent = text;
    foot.replaceChildren();
  }
  async function detail(id) {
    try {
      const entry = await db.read(id);
      if (!box.open) return;
      if (!entry) throw Error();
      view(entry, null);
    } catch {
      message("这份报告无法读取，请关闭后重新打开报告库。");
    }
  }
  function update() {
    const chosen = picked[0]?.kind;
    const cards = visible();
    for (const [i, row] of [...body.querySelectorAll(".rlRow")].entries()) {
      const item = cards[i];
      const check = row.querySelector("input");
      check.checked = picked.includes(item);
      check.disabled =
        !check.checked &&
        (picked.length === 2 || (!!chosen && chosen !== item.kind));
      row.classList.toggle("chosen", check.checked);
    }
    find("#rlCount").textContent =
      picked.length === 0
        ? "勾选两份同类报告进行对比"
        : picked.length === 1
          ? "再选一份" + titles[chosen]
          : "已选 2 份，按时间先后对比";
    find("#rlCompare").disabled = picked.length !== 2;
    find("#rlClear").hidden = !picked.length;
  }
  function visible() {
    return items.filter((c) => !select.value || c.kind === select.value);
  }
  function list() {
    controller?.abort();
    filter.hidden = false;
    const cards = visible();
    find("#rlFilter span").textContent = cards.length + " 份 · 最新在前";
    if (!cards.length) {
      body.innerHTML = `<div class="rlEmpty">${stack}<strong>${items.length ? "该实验暂无报告" : "还没有实验报告"}</strong>在 V12 失火实验、M01 表冠或传动实验中操作后，报告会自动保存在这里。</div>`;
      foot.replaceChildren();
      return;
    }
    body.innerHTML = cards
      .map(
        (card) => `<div class="rlRow" data-kind="${card.kind}">
      <label><input type="checkbox" aria-label="选择 ${esc(titles[card.kind])} ${stamp(card.time)}"></label>
      <button class="rlRead"><div><div class="rlMeta"><b>${titles[card.kind]}</b><time>${stamp(card.time)}</time></div>
      <span>${esc(brief(card))}</span></div>${arrow}</button>
      <button class="rlDelete" aria-label="删除报告" title="删除报告">${bin}</button></div>`,
      )
      .join("");
    foot.innerHTML =
      '<span id="rlCount" role="status"></span><button id="rlClear">清空选择</button><button id="rlCompare" class="rlPrimary">对比报告</button>';
    body.querySelectorAll(".rlRow").forEach((row, i) => {
      const item = cards[i];
      const check = row.querySelector("input");
      check.onchange = () => {
        picked = check.checked
          ? [...picked, item]
          : picked.filter((x) => x !== item);
        update();
      };
      row.querySelector(".rlRead").onclick = () => detail(item.id);
      row.querySelector(".rlDelete").onclick = () => {
        const confirm = document.createElement("div");
        confirm.className = "rlConfirm";
        confirm.innerHTML =
          '<span>删除这份报告？删除后无法恢复。</span><button>取消</button><button class="rlDanger">确认删除</button>';
        row.append(confirm);
        const cancel = confirm.querySelector("button");
        cancel.onclick = () => {
          confirm.remove();
          row.querySelector(".rlDelete").focus();
        };
        cancel.focus();
        confirm.lastElementChild.onclick = async () => {
          try {
            await db.remove(item.id);
            items = items.filter((x) => x !== item);
            picked = picked.filter((x) => x !== item);
            list();
            select.focus();
          } catch {
            confirm.firstElementChild.textContent = "删除失败，请重试。";
          }
        };
      };
    });
    find("#rlClear").onclick = () => {
      picked = [];
      update();
    };
    find("#rlCompare").onclick = compare;
    update();
  }
  function compare() {
    const [a, b] = [...picked].sort((x, y) => x.time - y.time);
    const { rows, insight } = comparison(a, b);
    filter.hidden = true;
    const when = (card) => stamp(card.time).replace(" ", "<br>");
    body.innerHTML = `<div class="rlResults"><strong>${titles[a.kind]} · 两次实验对比</strong>
      <div class="rlAnalysis" role="status"><b>本地解读</b><p>${esc(insight)}</p></div>
      <small>${online() ? "点「AI 对比分析」才会发送两份报告的关键读数，不含截图和答辩原文。" : "离线模式提供本地对比。配置在线导师后可用 AI 分析。"}</small>
      <table><thead><tr><th>实验指标</th><th>A <time>${when(a)}</time></th><th>B <time>${when(b)}</time></th><th>变化<br>B − A</th></tr></thead>
      <tbody>${rows.map((row) => "<tr>" + row.map((cell) => "<td>" + esc(cell) + "</td>").join("") + "</tr>").join("")}</tbody></table></div>`;
    body.scrollTop = 0;
    foot.innerHTML =
      '<button id="rlBack">返回列表</button>' +
      (online()
        ? '<button class="rlPrimary" id="rlAI">AI 对比分析</button>'
        : "");
    find("#rlBack").onclick = () => {
      list();
      find("#rlCompare").focus();
    };
    find("#rlBack").focus();
    function compareTrace() {
      const trace = analysis(find(".rlAnalysis"));
      trace.add("对齐指标","两份"+titles[a.kind]+"报告 · 共 "+rows.length+" 项");
      for (const [key,x,y,change] of rows) trace.add(key,x+" → "+y+" · "+change);
      return trace;
    }
    compareTrace().finish();
    const ai = find("#rlAI");
    if (!ai) return;
    ai.onclick = async () => {
      const target = find(".rlAnalysis");
      const trace = compareTrace();
      ai.disabled = true;
      ai.textContent = "正在分析…";
      controller = new AbortController();
      const signal = controller.signal;
      try {
        const latest = await db.read(b.id);
        if (signal.aborted) return;
        const req = comparisonRequest(a, b, latest.snap);
        const res = await requestAI(req.url, {
          method: "POST",
          headers: tutorHeaders(),
          body: JSON.stringify(req.body),
          signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
        },trace);
        const result = res.ok && req.validate(await res.json());
        if (!result) throw Error();
        target.innerHTML = "<b>在线 AI 对比分析</b><p></p>";
        trace.finish("格式校验","已取得两次实验的对比讲解",true);
        target.querySelector("p").textContent = result.answer;
        ai.textContent = "重新分析";
      } catch {
        if (signal.aborted) return;
        target.innerHTML =
          "<b>在线 AI 暂不可用 · 本地解读</b><p>" + esc(insight) + "</p>";
        trace.finish("本机对比","保留原始读数与差值");
        ai.textContent = "重试 AI 分析";
      } finally {
        ai.disabled = false;
        if (!signal.aborted) target.scrollIntoView({ block: "nearest" });
      }
    };
  }
  select.onchange = () => {
    picked = [];
    list();
    body.scrollTop = 0;
  };
  try {
    await pending;
    db = await library();
    items = (await db.all())
      .filter((c) => Object.hasOwn(titles, c.kind))
      .sort((a, b) => b.time - a.time);
    find("#rlScope").textContent =
      (db.guest ? "本机游客" : "当前账号") + " · 仅保存在此浏览器";
    list();
  } catch {
    filter.hidden = true;
    find("#rlScope").textContent = "读取失败";
    message("无法读取实验报告，请检查浏览器存储权限和登录状态后重试。");
  }
}
