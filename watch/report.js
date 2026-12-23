import { watchReading } from "../academy.js";
import { csvCell, esc, fmtTime } from "../report-format.js";
import {
  capacity,
  secondsPerTurn,
  displayTime,
  remaining,
  percent,
  route,
} from "./crown.js";
import { describeEnergy } from "./context.js";

const round = (n) => +n.toFixed(2);

export function crownReport({ start, energy, crown, wound, challenge }) {
  const { reserve, paused } = energy;
  const scene = {
    t: 0,
    band: false,
    reverse: false,
    part: "crown",
    running: !paused && reserve > 0,
    crown: { ...crown, wound: round(wound) },
    energy,
  };
  const status = describeEnergy(scene).状态;
  const mode = crown.setting ? "调时档" : "上链档";
  const added = wound * secondsPerTurn;
  const used = Math.max(0, start.reserve + added - reserve);
  const minute = round(crown.minutes * 6),
    hour = round(crown.minutes / 2);
  const trial = !challenge
    ? "未参加"
    : !challenge.choice
      ? "等待预测"
      : !challenge.verified
        ? `预测 ${challenge.choice}°，尚未完成一圈`
        : `预测 ${challenge.choice}°，实际 30°，${challenge.choice === 30 ? "预测正确" : "需要复习"}`;
  const observation = !reserve
    ? "发条动力已耗尽。调时仍能移动指针，但小秒针会停住。正向上链后观察它能否再次起走。"
    : paused
      ? "现在是手动暂停，发条仍有储能。可以继续调时或上链，点「继续」恢复走时。"
      : energy.accelerating
        ? "正在加速释放储能，表盘也在同步快进。观察储备归零时小秒针的变化。"
        : crown.setting
          ? "表冠已接通拨针轮系。调时只改变指针位置，发条继续按走时节奏释放动力。"
          : "按入表冠后，正转让发条收紧，反转空转。走时也在消耗动力，所以储备净增量可能小于上链补充量。";
  const verification = !reserve
    ? "在调时档转动表冠，观察小秒针是否走动。再按入表冠上链一圈，比较动力和小秒针。"
    : "暂停走时，先在调时档转一圈，再切回上链档转一圈。比较表盘与储备，满链时需先释放部分动力。";
  return {
    time: Date.now(),
    label: "表冠实验",
    scene,
    stats: [
      ["动力储备", percent(reserve), "%"],
      ["本次上链", round(wound), "圈"],
      ["手动调时", crown.minutes, "分"],
    ],
    chart: {
      title: "动力变化",
      unit: "满链 " + capacity / 60 + " 分钟",
      max: capacity,
      rows: [
        ["进入实验", start.reserve, percent(start.reserve) + "%"],
        ["当前", reserve, percent(reserve) + "%"],
      ],
    },
    summary: `本次上链补充 ${round(added)} 秒，走时消耗 ${round(used)} 秒。剩余模拟时间 ${remaining(reserve)}。`,
    frame: mode + " · " + status,
    readings: [
      ["起始表盘", displayTime(start.seconds)],
      ["当前表盘", displayTime(crown.seconds)],
      ["分针手动转角", minute + "°"],
      ["时针手动转角", hour + "°"],
    ],
    details: [
      ["一圈挑战", trial],
      ["当前传动路径", route(crown.setting)],
      [
        "实验条件",
        `每正向上链一圈最多补充 ${secondsPerTurn} 秒。时长采用教学模型设定，不能推算实表续航。`,
      ],
    ],
    values: [
      ["起始储备", round(start.reserve), "秒"],
      ["当前储备", round(reserve), "秒"],
      ["上链补充", round(added), "秒"],
      ["走时消耗", round(used), "秒"],
    ],
    intro: observation,
    topics: [
      [
        "动力储备为什么会变？",
        `进入实验时有 ${round(start.reserve)} 秒动力。加上正向上链补充的 ${round(added)} 秒，再减去走时消耗的 ${round(used)} 秒，剩余约 ${round(reserve)} 秒。调时不额外消耗动力。`,
      ],
      [
        "两根指针转了多少？",
        `本次手动调时 ${crown.minutes} 分钟，分针转过 ${minute}°，时针转过 ${hour}°。跨轮把转速降低到十二分之一。这里不计正常走时带来的转角。`,
      ],
      ["怎么验证上链与调时的区别？", verification],
    ],
    context: `上链增加${round(added)}秒，走时消耗${round(used)}秒。一圈挑战：${trial}。`,
  };
}

export function trainReport(seconds, prediction, band) {
  const { beats, degrees } = watchReading(seconds);
  const [_, centre, third, fourth, escape] = degrees;
  const result = prediction
    ? `首次选择 ${prediction} 次，${prediction === 2 ? "预测正确" : "实际为 2 次"}`
    : "未作答";
  return {
    time: Date.now(),
    label: "传动实验",
    scene: { t: 0, band, running: false, reverse: false, part: "bal" },
    stats: [
      ["观察时长", round(seconds), "秒"],
      ["擒纵释放", beats, "次"],
      ["小秒针", fourth, "°"],
    ],
    chart: {
      title: "观察进度",
      unit: "60 秒窗口",
      max: 60,
      rows: [["模拟时长", seconds, round(seconds) + " 秒"]],
    },
    summary: `摆轮每秒振荡 2.5 次，每个完整往返释放两次。已完成 ${beats} 次释放，四轮与小秒针同步。`,
    frame: "轮系累计转角",
    readings: [
      ["二轮", centre + "°"],
      ["三轮", third + "°"],
      ["四轮", fourth + "°"],
      ["擒纵轮", escape + "°"],
    ],
    details: [
      ["摆轮往返一次，释放几次？", result],
      [
        "实验条件",
        "转角取绝对值，按教学模型的半齿步进计算。观察时间与表冠实验的动力储备分开。",
      ],
    ],
    values: [],
    intro:
      "摆轮控制释放节奏，发条提供动力。沿着二轮、三轮、四轮观察，同一段时间内，越靠近擒纵轮，轮轴转得越快。",
    topics: [
      [
        "一次往返为什么释放两次？",
        "一个完整往返有两个半振。每个半振中，擒纵叉让擒纵轮放行一次，因此每秒有 5 次释放。",
      ],
      [
        "小秒针为什么能走一圈？",
        "四轮带动同轴的小秒针。每次完整释放推进 1.2°，一分钟释放 300 次，正好转过 360°。",
      ],
      [
        "下一步怎么验证？",
        "点「归零」，再点两次「单次释放」。检查观察时长是否为 0.4 秒，小秒针是否转过 2.4°。",
      ],
    ],
    context: `传动实验模拟${round(seconds)}秒，释放${beats}次，小秒针${fourth}°，擒纵轮${escape}°。预测：${result}。`,
  };
}

export function watchReportRequest(report, question, history = []) {
  const { scene, context } = report;
  const prompt = `只解读M01报告，不执行操作。${context}如何理解本次读数？`;
  return {
    text: prompt + question.slice(0, 180 - prompt.length),
    scene,
    history: history
      .slice(-3)
      .map(({ question: text, answer }) => ({
        text,
        answer: answer.slice(0, 240),
        scene,
      })),
  };
}

function rows(report) {
  return [
    ["实验项目", report.label],
    ["生成时间", fmtTime(report.time)],
    ...report.stats,
    ...report.values,
    ["当前状态", report.frame],
    ...report.readings,
    ...report.details,
  ];
}
export function watchCsv(report) {
  return (
    "\uFEFF" +
    [["指标", "读数", "单位"], ...rows(report)]
      .map(([key, value, unit = ""]) =>
        [key, value, unit].map(csvCell).join(","),
      )
      .join("\r\n") +
    "\r\n"
  );
}
export function watchPrint(report, image, notes = []) {
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
    <title>ATOM · M01 ${report.label}报告</title>
    <style>@page{size:A4 portrait;margin:14mm}body{font:11pt/1.5 "Microsoft YaHei",sans-serif;color:#151a20}
    h1{font-size:20pt}h2{font-size:14pt;break-after:avoid}table{width:100%;border-collapse:collapse}
    th,td{padding:4px 9px;text-align:left;border:1px solid #adb7bc}th{width:32%}
    tr,figure{break-inside:avoid}p{overflow-wrap:anywhere}img{max-width:90mm;max-height:50mm}</style>
    <h1>ATOM · M01 ${report.label}报告</h1><p>${esc(report.summary)}</p>
    <table>${rows(report)
      .map(
        ([k, v, u]) =>
          `<tr><th>${esc(k)}</th><td>${esc(v)} ${esc(u)}</td></tr>`,
      )
      .join("")}</table>
    ${image ? `<figure><img alt="当前三维帧" src="${esc(image)}"></figure>` : "<p>未捕获三维画面</p>"}
    <h2>报告解读</h2><p>本地讲解 · ${esc(report.intro)}</p>
    ${notes.map((n) => `<p><b>${esc(n.question)}</b><br>${esc(n.source)} · ${esc(n.answer)}</p>`).join("")}</html>`;
}
