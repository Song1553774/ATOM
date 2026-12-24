import {
  showReportDialog,
  downloadCsv,
  printReport,
} from "../report-dialog.js";
import { esc, fileStamp } from "../report-format.js";
import { validGuide } from "./guide.js";
import { watchReportRequest, watchCsv, watchPrint } from "./report.js";

export function showWatchReport(report, image, {history, online}) {
  const {
    time,
    label,
    chart,
    stats,
    summary,
    frame,
    readings,
    details,
    intro,
    topics,
  } = report;
  showReportDialog({
    history,
    model: "m01",
    title: "M01 实验报告",
    label,
    time,
    tutor: {
      online,
      intro,
      evidence: [["读取报告",label], ...stats.map(([name,value,unit])=>[name,String(value)+(unit || "")])],
      topics,
      url: "/api/watch",
      validate: validGuide,
      request: (question, history) =>
        watchReportRequest(report, question, history),
    },
    actions: {
      csv: () =>
        downloadCsv(
          watchCsv(report),
          `ATOM-M01-${label}-${fileStamp(time)}.csv`,
        ),
      print: (notes) => printReport(watchPrint(report, image, notes)),
    },
    overview: `<div class="rStats">${stats
      .map(
        ([name, value, unit]) =>
          `<div>${name}<b>${value}<em>${unit}</em></b></div>`,
      )
      .join("")}</div>
      <div class="rLine"><h3>${chart.title}</h3><span>${chart.unit}</span></div>
      <div class="rPower">${chart.rows
        .map(
          ([key, value, text]) =>
            `<div>${key}<meter aria-label="${key}" min="0" max="${chart.max}" value="${value}"></meter><b>${text}</b></div>`,
        )
        .join("")}</div>
      <p>${esc(summary)}</p>`,
    detail: `<div class="rFrame">
      ${image ? `<img width="280" height="168" alt="打开报告时的腕表" src="${image}">` : "<p>未捕获三维画面</p>"}
      <div><h3>${esc(frame)}</h3><dl>${readings
        .map(([key, value]) => `<dt>${key}</dt><dd>${esc(value)}</dd>`)
        .join("")}</dl></div>
    </div>
    <div class="rFinding"><b>${esc(details[0][0])}</b><span>${esc(details[0][1])}</span></div>
    ${details
      .slice(1)
      .map(
        ([key, value]) => `<details>
      <summary>${esc(key)}</summary><p>${esc(value)}</p></details>`,
      )
      .join("")}`,
  });
}
