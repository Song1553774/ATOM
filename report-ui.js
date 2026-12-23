import { esc, fmtTime, reportData, reportRequest } from "./report.js";
import { tutorHeaders } from "./memory-client.js";
import { validReply } from "./tutor.js";
import { reportStyle } from "./report-style.js";

const icon = (path) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
const sparkle = icon(
  "M10 3Q10 12 1 12Q10 12 10 21Q10 12 19 12Q10 12 10 3ZM19 1V7M16 4H22",
);
const download = icon("M12 3V15M7 10L12 15L17 10M4 15V20H20V15");

function timing(snap, adj) {
  const timing = snap.events
    .map(({ n, angle, missing }) => {
      const selected = n === snap.target;
      return `<div class="${missing ? "miss" : selected ? "selected" : ""}" role="listitem"
      aria-label="${n} 缸，${angle}°，${missing ? "缺失" : "正常"}">
      <b>${String(n).padStart(2, "0")}</b>
      <svg aria-hidden="true" viewBox="0 0 48 34" preserveAspectRatio="none">
        <path d="${missing ? "M0 30H48M19 9L29 19M19 19L29 9" : "M0 30H9C19 30 16 5 24 5S29 30 39 30H48"}"/>
      </svg>
      <span>${angle}°</span></div>`;
    })
    .join("");
  const wrap = adj.nextStart < adj.previousStart ? "（跨周期）" : "";
  const result = snap.failed
    ? `${snap.target} 缸在 ${snap.start}° 缺少一次做功。从 ${adj.previous} 缸 ${adj.previousStart}° 到 ${adj.next} 缸 ${adj.nextStart}°${wrap}，间隔为 ${snap.gap}°。`
    : `${snap.target} 缸在 ${snap.start}° 开始做功。整机每隔 ${snap.gap}° 做功一次，本周期没有缺失。`;
  return `<div class="rTiming" role="list" aria-label="做功顺序与曲轴角">${timing}</div><p>${result}</p>`;
}

function records(data) {
  const {
    samples,
    pairs,
    goal,
    predict,
    hypothesis,
    conclusion,
    feedback,
    viva,
  } = data;
  const table = (
    cols,
    rows,
  ) => `<div class="rTable" tabindex="0" role="region" aria-label="${cols.join("、")}">
    <table><thead><tr>${cols.map((c) => `<th>${c}</th>`).join("")}</tr></thead>
    <tbody>${rows.map((row) => `<tr>${row.map((v) => `<td>${esc(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  return `<details><summary>采样与对照　<span>${samples.length} 条采样 · ${pairs.length} 组对照</span></summary>
    ${
      samples.length
        ? table(
            [
              "样本",
              "缸号",
              "工况",
              "曲轴角与相位",
              "冲程",
              "位移 %",
              "归一化速度",
              "升程（排/进）",
            ],
            samples.map((row) => [row[0], ...row.slice(2, 9)]),
          )
        : "<p>尚未采样。可以在实验答辩中采集同缸同角的两种工况。</p>"
    }
    ${
      pairs.length
        ? table(
            ["缸号", "曲轴角", "正常样本", "失火样本"],
            pairs.map((p) => [p.n, p.angle + "°", p.normal, p.failed]),
          )
        : samples.length
          ? "<p>暂无同缸同角对照。</p>"
          : ""
    }
  </details>
  ${viva ? `<details open><summary>实验答辩</summary><p>${esc(viva.question)}</p><p>我的回答　${esc(viva.answer)}</p><p>${esc(viva.source)} · ${esc(viva.feedback)}</p></details>` : ""}
  <details><summary>实验目的与复盘</summary>
    <p>${esc(goal)}</p><p>原始预测　${esc(predict)}<br>学习假设　${esc(hypothesis)}</p>
    <p>学生结论　${esc(conclusion)}</p><p>导师反馈来源　${esc(feedback)}</p>
    <p>位移与速度来自理想曲柄连杆模型，气门升程按理想峰值归一化。做功次数不能直接换算成实车功率。</p>
  </details>`;
}

function localTopics(snap, data) {
  const { target, start, failed, gap } = snap;
  const { pair } = data;
  return [
    [
      failed ? "为什么间隔变长？" : "怎么看做功节奏？",
      failed
        ? `正常每隔 60° 就有一次做功。${target} 缸在 ${start}° 失火，整机跳过了这次做功。相邻两段 60° 合起来就是 ${gap}°，其余缸的时序没有改变。`
        : `沿着时序图，每个峰代表一次做功起点。曲轴转过 720° 有 12 个峰，相邻两峰相隔 ${gap}°。模拟 ${target} 缸失火时，可观察 ${start}° 的峰是否还在。`,
    ],
    [
      "失火后活塞会停吗？",
      `不会。在这个模型里，曲轴通过连杆带动活塞往复运动，失火只取消一次燃烧做功。${pair ? `你在 ${pair.angle}° 采集的两种工况下，${target} 缸活塞销高度相同。再比较另一个角度，就能看出位置变化。` : "可以在同一角度比较两种工况的活塞位置，再转动曲轴观察位移。"}`,
    ],
    [
      "下一步怎么验证？",
      pair
        ? `已在 ${target} 缸 ${pair.angle}° 取得对照。换一个缸模拟失火，再比较缺口的位置、有效做功次数和最大间隔。哪些读数会变？`
        : `回到实验，点「答辩」→「记录同角度对照」，采集 ${target} 缸正常和失火两种工况的样本。先比较活塞销高度，再看 ${start}° 的做功标记是否变化。`,
    ],
  ];
}

function mountTutor(box, snap, data, notes) {
  const online =
    document.documentElement.hasAttribute("data-deepseek") &&
    location.protocol !== "file:";
  const topics = localTopics(snap, data);
  const panel = box.querySelector(".rTutor");
  const evidence = data.pair
    ? `${snap.target} 缸在 ${data.pair.angle}° 的两次采样中，正常与失火时的活塞销高度相同。对照时还要看燃烧标记。`
    : "当前缸尚未形成同角度对照。可以通过实验答辩采集正常与失火两组读数。";
  panel.innerHTML = `<div class="rLine"><h3>${sparkle} 报告解读</h3><span class="rSource">本地讲解</span></div>
    <p>${snap.failed ? "这次失火改变了做功节奏，活塞仍由曲轴带动。" : "本周期做功节奏均匀，可作为失火对照的基准。"}${evidence}</p>
    <div class="rThread" role="log" aria-label="报告问答"></div>
    <div class="rActions">${online ? '<button class="rPrimary" id="rExplain">AI 解读本次实验</button>' : ""}
      ${topics.map(([q], i) => `<button data-topic="${i}">${q}</button>`).join("")}</div>
    ${
      online
        ? `<form><input name="question" maxlength="90" autocomplete="off" aria-label="向 AI 提问" placeholder="针对这份报告提问…">
      <button type="submit" aria-label="发送问题">${icon("M12 20V4M5 11L12 4L19 11")}</button></form>
      <div class="rHint">提问会发送报告摘要、问题及最近 3 轮问答。</div>`
        : '<div class="rHint">当前为离线讲解。使用已配置 AI 的服务版可自由提问。</div>'
    }`;
  const thread = panel.querySelector(".rThread");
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
    let source = "本地讲解",
      answer = fallback;
    if (online) {
      busy = true;
      buttons.forEach((b) => (b.disabled = true));
      reply.textContent = "AI 正在分析报告…";
      item.scrollIntoView({ block: "nearest" });
      try {
        const res = await fetch("/api/plan", {
          method: "POST",
          headers: tutorHeaders(),
          body: JSON.stringify(reportRequest(snap, data, question, notes)),
          signal: AbortSignal.any([
            lifetime.signal,
            AbortSignal.timeout(20000),
          ]),
        });
        const result = res.ok && validReply(await res.json());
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

export function showReport(snap, image, actions) {
  const data = reportData(snap);
  const notes = [];
  const frame = snap.currentFrame;
  const box = document.createElement("dialog");
  box.id = "labReport";
  box.setAttribute("aria-labelledby", "rTitle");
  box.innerHTML = `<style>${reportStyle}</style>
    <div class="rBar"><div><h2 id="rTitle">V12 实验报告</h2>
      <div class="rMeta">${esc(snap.exp)}<span>　·　</span><time>${fmtTime(snap.time)}</time></div></div>
      <button id="rCsv">${download} 导出 CSV</button>
      <button id="rPrint" title="在打印窗口选择另存为 PDF">${icon("M6 9V3H18V9M6 17H3V9H21V17H18M6 14H18V21H6Z")} 保存 PDF</button>
      <button id="rClose" autofocus aria-label="关闭报告">${icon("M5 5L19 19M19 5L5 19")}</button>
    </div>
    <div class="rScroll">
      <div class="rOverview">
        <div class="rStats">
          <div>目标缸<b>${snap.target} <span class="${snap.failed ? "warn" : ""}">${snap.failed ? "失火" : "正常"}</span></b></div>
          <div>有效做功<b>${snap.count} <em>/ 12</em></b></div>
          <div>最大有效间隔<b>${snap.gap}°</b></div>
        </div>
        <div class="rLine"><h3>做功时序</h3><span>整机 · 720° 周期</span></div>
        ${timing(snap, data.adjacent)}
      </div>
      <div class="rTutor"></div>
      <div class="rDetail">
        <div class="rFrame">
          ${image ? `<img width="280" height="168" alt="打开报告时的三维画面" src="${image}">` : "<p>未捕获三维画面</p>"}
          <div><h3>当前帧 · ${esc(frame.stroke)}冲程</h3>
            <dl><dt>曲轴角</dt><dd>${frame.angle.toFixed(0)}°</dd><dt>本缸相位</dt><dd>${frame.phase.toFixed(0)}°</dd>
            <dt>活塞位移</dt><dd>${(frame.displacement * 100).toFixed(1)}%</dd><dt>归一化速度</dt><dd>${frame.velocity.toFixed(3)}</dd></dl>
          </div>
        </div>
        ${records(data)}
      </div>
    </div>`;
  mountTutor(box, snap, data, notes);
  box.querySelector("#rClose").onclick = () => box.close();
  box.querySelector("#rPrint").onclick = () => actions.print(notes);
  box.querySelector("#rCsv").onclick = actions.csv;
  box.onclose = () => box.remove();
  document.body.append(box);
  box.showModal();
}
