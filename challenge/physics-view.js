import {
  defaults,
  cycle,
  sample,
  optimize,
  watch,
  calibrate,
  rangeFor,
  valid,
  modes,
} from "./physics-model.js";
import {
  planPhysics,
  invent,
  nextPhysics,
  actionLabel,
} from "./physics-agent.js";
import { makeRecord, transferCheck } from "./physics-review.js";
import {
  choices,
  recipe,
  decision,
  observe,
  earliest,
  probe,
} from "./physics-policy.js";
import { routeIntent } from "./intent-route.js";
import { linkScene } from "./physics-scene.js";
import { num, sign, plot, horizon } from "./physics-plot.js";
const $ = (k) => document.getElementById("px" + k);
const src = {
  cloud: "在线 AI",
  fallback: "在线未采用 · 本机复算",
  local: "本机模型",
};
const title = (k) => k[0].toUpperCase() + k.slice(1);
const label = (l, html) => "<label>" + l + html + "</label>";
const button = (k, l, cls = "") =>
  '<button id="px' + k + '" class="' + cls + '">' + l + "</button>";
const select = (k, opts, x) =>
  '<select id="px' +
  k +
  '">' +
  Object.entries(opts)
    .map(
      ([id, l]) =>
        '<option value="' +
        id +
        '" ' +
        (String(x) === id ? "selected" : "") +
        ">" +
        l +
        "</option>",
    )
    .join("") +
  "</select>";
const metric = (l, n, u) =>
  "<div><span>" + l + "</span><b>" + n + " <small>" + u + "</small></b></div>";
const timeText = (x) =>
  [
    Math.floor(x / 3600) % 12 || 12,
    Math.floor((x % 3600) / 60),
    Math.floor((x % 60) + 1e-8),
  ]
    .map((z) => String(z).padStart(2, "0"))
    .join("∶");
const api = async (body, signal) => {
  const r = await fetch("/api/academy", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.any([signal, AbortSignal.timeout(9200)]),
  });
  if (r.status === 502 && !r.headers.has("X-ATOM-Failure")) return null;
  if (!r.ok) throw Error("服务暂不可用");
  return r.json();
};
function fields(q) {
  const v = q.model === "V";
  const numeric = (k, l) => {
    const [a, b, c] = rangeFor(q.model, k);
    return label(
      l,
      '<input id="px' +
        title(k) +
        '" type="number" step="' +
        c +
        '" min="' +
        a +
        '" max="' +
        b +
        '" value="' +
        q[k] +
        '">',
    );
  };
  return (
    '<div class="pxFields">' +
    (v
      ? numeric("cylinder", "气缸编号") +
        label("工况", select("Mode", modes, q.mode)) +
        numeric("ratio", "压缩比") +
        numeric("phase", "相对角 / °") +
        numeric("pressure", "进气压 / bar") +
        numeric("temp", "进气温 / K") +
        numeric("rise", "温升 / K") +
        numeric("cap", "峰压上限 / bar")
      : numeric("rate", "日差 / 秒每天") +
        numeric("offset", "初始偏差 / 秒") +
        numeric("seconds", "观察时长 / 秒") +
        numeric("minutes", "手动拨针 / 分") +
        label(
          "供能",
          select(
            "Supply",
            { "-1": "连续供能", 600: "有限储备" },
            q.power < 0 ? -1 : 600,
          ),
        ) +
        label(
          "可用储备 / 秒",
          '<input id="pxPower" type="number" min="0" max="600" step="1" value="' +
            (q.power < 0 ? 600 : q.power) +
            '" ' +
            (q.power < 0 ? "disabled" : "") +
            ">",
        )) +
    "</div>"
  );
}
function readings(q) {
  if (q.model === "V") {
    const c = cycle(q),
      s = sample(q);
    return (
      metric("绝对缸压", num(s.p), "bar") +
      metric("气体温度", num(s.t, 0), "K") +
      metric("相对容积", num(s.volume, 3), "× Vc") +
      metric("循环峰压", num(c.peak), "bar") +
      metric("理论比功", num(c.work, 1), "kJ/kg") +
      metric(
        "热效率",
        c.eta ? num(c.eta * 100, 1) : "无热输入",
        c.eta ? "%" : "",
      )
    );
  }
  const r = watch(q);
  return (
    metric("累计偏差", sign(r.error, 3), "s") +
    metric("速率累积误差", sign(r.drift, 4), "s") +
    metric("设定振频", num(r.hz, 6), "Hz") +
    metric("标准时间", timeText(r.nominal), "") +
    metric("机械表时间", timeText(r.stepped), "") +
    metric("有效运行", num(r.spent), "s")
  );
}
function explain(q) {
  if (q.model === "V") {
    const s = sample(q),
      c = cycle(q);
    return (
      "<b>" +
      modes[q.mode] +
      " · " +
      s.stage +
      "</b>　压缩终压 " +
      num(c.p2) +
      " bar，前 1° 压力变化率 " +
      (s.slope == null ? "在跳变点不定义" : sign(s.slope, 3) + " bar/°") +
      "。" +
      (q.mode === "charge"
        ? "以 70% 进气压力模拟低充量，比功按单位气体质量计算。"
        : q.mode === "weak"
          ? "实际定容温升取设定的 50%。"
          : q.mode === "miss"
            ? "无放热，压缩功与膨胀功抵消。"
            : "同一容积处可切换工况，比较燃烧前后的压力。")
    );
  }
  const r = watch(q);
  return (
    "<b>" +
    (r.running ? "持续运行" : "动力耗尽") +
    "</b>　每小时 " +
    num(r.hz * 7200, 3) +
    " 次半振。" +
    (r.spent < q.seconds
      ? "停走 " + num(q.seconds - r.spent) + " 秒，不能据此推算日差。"
      : "初始对时与拨针共偏移 " +
        sign(q.offset + q.minutes * 60) +
        " 秒。表面按半振推进，偏差按连续时基计算。")
  );
}
function adjustment(q) {
  if (q.model === "V") {
    const r = optimize(q);
    return r
      ? "<b>推荐压缩比 " +
          r.ratio +
          " ∶ 1</b>　峰压 " +
          num(r.peak, 3) +
          " bar，理论效率 " +
          num(r.eta * 100, 2) +
          "%。在 6–15、步长 0.1 的网格中取满足上限的最高效率。" +
          button("Apply", "应用参数")
      : "压缩比范围内没有符合上限的放热循环。请调整峰压上限或恢复放热。";
  }
  const r = calibrate(q);
  return (
    "<b>建议调速 " +
    sign(r.trim) +
    " 秒/天</b>　两次读数推得日差 " +
    sign(r.detected) +
    "。保留调校前的累计偏差 " +
    sign(r.offset, 4) +
    " 秒。<br>独立复测 " +
    num(r.end - r.start) +
    " 秒，新增误差 " +
    sign(r.residual, 6) +
    " 秒。" +
    button("Apply", "应用调速并对时")
  );
}
const example = (m) =>
  m === "V"
    ? "V12 第7缸，压缩比11，失火，曲轴相位30度，计算缸压"
    : "M01 日差-8秒，初始偏差+5秒，连续供能，观察24小时";
export function startPhysics(ui, text = "") {
  const { main, signal, back, escape } = ui;
  let q = defaults(/M01|日差|走时|校表/i.test(text) ? "M" : "V"),
    spec = recipe(q.model, q),
    session,
    job,
    rendered = 0,
    dispose = () => {},
    use = ui.online;
  const begin = () => {
    job?.abort();
    job = new AbortController();
    return AbortSignal.any([signal, job.signal]);
  };
  function download() {
    const url = URL.createObjectURL(
        new Blob(
          [JSON.stringify({ schema: "ATOM.physics.1", rounds: ui.records })],
          { type: "application/json" },
        ),
      ),
      a = document.createElement("a");
    a.href = url;
    a.download = "ATOM-physics.atom.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4500);
  }
  function stop() {
    job?.abort();
    dispose();
    dispose = () => {};
    rendered++;
  }
  signal.addEventListener("abort", stop, { once: true });
  main.innerHTML =
    '<section id="pxRoot"><div class="pxTop">' +
    button("Back", "‹ 实验室") +
    "<div><span>ATOM　 /　04</span><h2>物理诊断室</h2></div><nav>" +
    button("V", "V12　发动机") +
    button("M", "M01　机械表") +
    '</nav></div><div id="pxBody"></div><div class="pxAsk"><div><label for="pxText">提出实验条件</label>' +
    (ui.online
      ? '<label class="pxOnline"><input type="checkbox" id="pxCloud" checked>在线 AI</label>'
      : "<span>离线推演</span>") +
    '</div><input id="pxText" autocomplete="off" maxlength="240" aria-label="提出实验条件" value="' +
    escape(text || example(q.model)) +
    '">' +
    button("Go", "设计实验 ↗") +
    '</div><div id="pxMsg" role="status"></div></section>';
  const msg = (s) => {
    $("Msg").textContent = s;
  };
  const send = () => (use ? api : null);
  const sync = () => {
    for (const m of ["M", "V"])
      $(m).setAttribute("aria-pressed", String(m === q.model));
    $("Go").disabled = false;
    main.scrollTop = 0;
    msg(
      use
        ? "仅发送实验问题、公开条件和获准的观测。请勿填写个人信息。"
        : "本机规则与物理计算 · 可编辑实验条件",
    );
  };
  function explore() {
    stop();
    sync();
    session = null;
    const v = q.model === "V",
      axis = v ? "phase" : "seconds",
      vis = rendered;
    $("Body").innerHTML =
      '<div class="pxLayout"><div class="pxStage"><div class="pxFigure"><div class="pxFrame"><div id="pxHost"></div><div class="pxStamp"><i></i><span id="pxTag"></span></div><button id="pxZoom" aria-pressed="false">局部特写</button><div id="pxSync">载入三维副本…</div></div><div class="pxScope"><div class="pxBar"><b>' +
      (v ? "循环示功" : "走时校验") +
      "</b>" +
      select(
        "Graph",
        v
          ? { p: "缸压 / 角度", pv: "压力 / 容积", t: "温度 / 角度" }
          : { error: "偏差 / 时间", tick: "擒纵 / 1 秒" },
        v ? "p" : "error",
      ) +
      '</div><div id="pxPlot"></div></div></div><div class="pxSlider"><button id="pxPlay">▶ 扫描</button><span>' +
      (v ? "−180°" : "0 s") +
      '</span><input type="range" id="pxCursor" aria-label="' +
      (v ? "曲轴相位" : "参考时长") +
      '" min="' +
      (v ? -180 : 0) +
      '" max="' +
      (v ? 539 : 604800) +
      '" step="1"><output id="pxPos"></output></div><div id="pxValues"></div><div id="pxResult" role="status"></div></div><aside class="pxAside"><div class="pxBar"><b>实验条件</b><span>' +
      (v ? "空气标准循环" : "恒定日差") +
      "</span></div>" +
      fields(q) +
      button(
        v ? "Optimize" : "Calibrate",
        v ? "搜索最优压缩比" : "推算调校量并复测",
        "pxWide",
      ) +
      button("Blind", use ? "开始 AI 盲测诊断　→":"开始本机盲测诊断　→", "pxPrimary pxWide") +
      "<details><summary>假设与读数来源</summary>" +
      (v
        ? "相对做功上止点，0° 取放热后，180° 取排气后。γ = 1.4，R = 0.287 kJ/(kg·K)。压缩与膨胀按等熵处理。失火无热输入。青到橙表示温升，箭头表示相对压力。三维核对运动学，容积比按设定余隙计算，缸盖几何不随压缩比改变。"
        : "基准 2.5 Hz。连续供能仅用于长期校表。有限储备上限为 600 教学秒。走时、初始偏差与手动拨针分开。调校需两个测点，复测与原采样时段分开。") +
      " 均为教学计算，不能推断实机性能。</details></aside></div>";
    const drive = linkScene($("Host"), $("Sync"), q, signal);
    function chart() {
      if (rendered === vis)
        $("Plot").innerHTML = plot(
          q,
          $("Graph").value,
          $("Plot").clientWidth,
          timeRange,
        );
    }
    let timeRange = v ? null : horizon(q),
      detail = false,
      loop;
    function pause() {
      clearInterval(loop);
      loop = null;
      if ($("Play")) $("Play").textContent = "▶ 扫描";
    }
    $("Zoom").onclick = () => {
      detail = !detail;
      $("Zoom").setAttribute("aria-pressed", String(detail));
      $("Zoom").textContent = detail ? "全景" : "局部特写";
      drive(q, detail);
    };
    $("Play").onclick = () => {
      if (loop) return pause();
      const end = v ? 539 : timeRange,
        start = v ? -180 : 0,
        delta = v ? 8 : Math.ceil(end / 85);
      $("Play").textContent = "Ⅱ 暂停";
      if (q[axis] >= end) $(title(axis)).value = start;
      loop = setInterval(() => {
        if (signal.aborted || document.hidden || vis !== rendered)
          return pause();
        const n = Math.min(end, $(title(axis)).valueAsNumber + delta);
        $(title(axis)).value = n;
        paint();
        if (n >= end) pause();
      }, 135);
    };
    const ro = new ResizeObserver(chart);
    ro.observe($("Plot"));
    dispose = () => {
      ro.disconnect();
      pause();
    };
    function paint(adjust = false, resize = false) {
      try {
        const next = { ...q };
        for (const k of Object.keys(q))
          if (!["model", "mode"].includes(k))
            next[k] = $(title(k)).valueAsNumber;
        if (v) next.mode = $("Mode").value;
        else if ($("Supply").value === "-1") next.power = -1;
        valid(next);
        q = next;
        if (!v) {
          if (resize || q.seconds > timeRange) timeRange = horizon(q);
          $("Cursor").max = timeRange;
        }
        $("Blind").disabled = false;
        $("Cursor").value = q[axis];
        $("Pos").textContent = v
          ? sign(q.phase, 0) + "°"
          : num(q.seconds) + " s";
        $("Tag").textContent = v
          ? "V12　/　" + q.cylinder + " 缸　·　" + sample(q).stage
          : "M01　/　" + (watch(q).running ? "走时" : "停走");
        $("Values").innerHTML = readings(q);
        chart();
        drive(q);
        $("Result").innerHTML = adjust ? adjustment(q) : explain(q);
        if ($("Apply"))
          $("Apply").onclick = () => {
            if (v) {
              $("Ratio").value = optimize(q).ratio;
              paint();
            } else {
              const r = calibrate(q);
              q = {
                ...q,
                minutes: 0,
                offset: 0,
                rate: Number((q.rate + r.trim).toFixed(2)),
                seconds: r.end - r.start,
                power: q.power < 0 ? -1 : q.power - r.start,
              };
              explore();
              msg("已从调校和对时后开始新的复测。");
            }
          };
      } catch (e) {
        pause();
        $("Blind").disabled = !Object.keys(q)
          .filter((k) => !["model", "mode"].includes(k))
          .every(
            (k) =>
              $(title(k)).valueAsNumber === q[k] ||
              (k === "power" && $("Supply").value === "-1"),
          );
        $("Result").textContent = e.message + " 保留最后有效读数。";
      }
    }
    $("Cursor").oninput = () => {
      pause();
      $(title(axis)).value = $("Cursor").value;
      paint();
    };
    $("Graph").onchange = chart;
    for (const f of main.querySelectorAll(".pxFields input,.pxFields select"))
      f.onchange = () => {
        pause();
        if (!v) $("Power").disabled = $("Supply").value === "-1";
        paint(false, f === $("Seconds") || f === $("Supply"));
      };
    $(v ? "Optimize" : "Calibrate").onclick = () => {
      pause();
      paint(true);
    };
    $("Blind").onclick = () => blind(recipe(q.model, q));
    $("Plot").onclick = (e) => {
      pause();
      if ($("Graph").value === "tick") return;
      const box = $("Plot").querySelector("svg").getBoundingClientRect();
      if (e.clientY > box.bottom) return;
      const u = Math.min(
        1,
        Math.max(0, (e.clientX - box.left - 41) / (box.width - 62)),
      );
      let x = v
        ? Math.min(539, Math.round(u * 720 - 180))
        : Math.round(u * timeRange);
      if (v && $("Graph").value === "pv") {
        const a =
          (Math.acos(
            Math.max(
              -1,
              Math.min(1, ((4 - 2 * u) ** 2 - 8) / (2 * (4 - 2 * u))),
            ),
          ) *
            180) /
          Math.PI;
        x = Math.round(q.phase < 0 ? -a : a);
      }
      $(title(axis)).value = x;
      paint();
    };
    paint();
  }
  function blind(qs) {
    stop();
    sync();
    spec = qs;
    const m = q.model,
      v = m === "V",
      units = v ? "°" : " h",
      measure = v ? " bar" : " 秒",
      ids = Object.keys(choices[m]);
    session = {
      hidden: ids[crypto.getRandomValues(new Uint32Array(1))[0] % ids.length],
      history: [],
      notes: [],
      sources: [],
    };
    const s = session;
    $("Body").innerHTML =
      '<div class="pxBench"><div class="pxPanel"><span class="pxOver">' +
      (v ? "V12　 /　气缸压力" : "M01　 /　走时偏差") +
      '</span><h3>哪种解释符合读数？</h3><div id="pxOptions"></div><div id="pxSteps"></div><div id="pxOutcome" role="status"></div><div id="pxBridge"></div></div><aside class="pxAside"><div class="pxBar"><b>测量权限</b>' +
      button("Explore", "返回推演") +
      "</div>" +
      label(
        "最多测量次数",
        select(
          "Budget",
          { 1: "1 次", 2: "2 次", 3: "3 次", 4: "4 次" },
          qs.budget,
        ),
      ) +
      label(
        v ? "相对曲轴角 / °" : "记录时刻 / 小时",
        select(
          "Point",
          Object.fromEntries(qs.points.map((x) => [x, x + units])),
          qs.points[0],
        ),
      ) +
      label(
        "传感器误差 ± " + measure,
        '<input type="number" id="pxError" min="0" max="20" step="0.01" value="' +
          qs.epsilon +
          '">',
      ) +
      '<p id="pxPrecision"></p>' +
      (v
        ? ""
        : `<details><summary id="pxWait">两种日差要观察多久？</summary><div class="pxFields">${["A", "B"].map((k, i) => label("日差 " + k + " / 秒每天", '<input id="pxDrift' + k + '" type="number" step="0.01" min="-60" max="60" value="' + (i ? 8 : 5) + '">')).join("")}</div><div id="pxWindow" role="status"></div></details>`) +
      button("Measure", "读取这个测点", "pxWide") +
      button(
        "Auto",
        use ? "AI 设计并诊断　→" : "自动规划并诊断　→",
        "pxPrimary pxWide",
      ) +
      button("Again", "重抽隐藏工况", "pxWide") +
      "<p>" +
      (v
        ? "每次只读绝对缸压。压缩比 " +
          q.ratio +
          "，进气 " +
          q.pressure +
          " bar，" +
          q.temp +
          " K，温升 " +
          q.rise +
          " K。"
        : "从同一份连续供能的校表记录选时刻，仅读取对时偏差。") +
      " 证据不足时保留候选。</p></aside></div>";
    function bridge() {
      const box = $("Bridge");
      if (!s.record) {
        s.record = makeRecord(spec, s.history, s.sources);
        if (ui.records.length < 100) ui.records.push(s.record);
        else {
          box.textContent = "本组已达 100 轮，请先导出并重新进入。";
          return;
        }
      }
      const r = s.record,
        t = transferCheck(spec),
        target = t.target,
        w = target.model === "M",
        x = target.points[0],
        u = w ? " 秒" : " bar";
      const names = Object.entries(choices[target.model]);
      box.innerHTML =
        '<div class="pxOver">跨机迁移　/　' +
        (w ? "M01" : "V12") +
        "</div><b>只测 " +
        x +
        (w ? " 小时的走时偏差" : "° 的缸压") +
        "，能保证区分四种工况吗？</b><div>误差 ±" +
        target.epsilon +
        u +
        " · " +
        (w ? "连续供能" : "压缩比 10 · 1 bar · 300 K · 温升 1200 K") +
        "</div><div>" +
        names.map(([, name]) => name).join("　/　") +
        "</div>";
      if (r.guess === null) {
        box.innerHTML += button("Yes", "能保证") + button("No", "证据不足");
        $("Yes").onclick = () => {
          r.guess = true;
          bridge();
        };
        $("No").onclick = () => {
          r.guess = false;
          bridge();
        };
      } else {
        box.innerHTML +=
          "<strong>" +
          (r.guess === t.solvable ? "预测吻合" : "这次需复练") +
          "　·　复算后最坏剩 " +
          t.worst +
          " 项</strong><div>" +
          names
            .map(([k, n]) => n + "　" + num(probe(target, k, x), 6) + u)
            .join("　/　") +
          "</div>";
      }
      box.insertAdjacentHTML(
        "beforeend",
        button("Export", "导出 " + ui.records.length + " 轮匿名记录"),
      );
      $("Export").onclick = () => download();
    }
    function takeReading(point, source) {
      const read = observe(spec, s.hidden, point);
      const direction = [-1, 0, 1][
        crypto.getRandomValues(new Uint32Array(1))[0] % 3
      ];
      read.value = Number((read.value + spec.epsilon * direction).toFixed(6));
      s.history.push(read);
      s.sources.push(source);
    }
    function precision() {
      const e = spec.epsilon;
      $("Precision").textContent =
        "读数带宽 " + num(2 * e) + " " + measure + "。区间接触也保留候选。";
      if (v) return;
      try {
        const n = earliest(
          $("DriftA").valueAsNumber,
          $("DriftB").valueAsNumber,
          e,
        );
        $("Window").textContent =
          "已知同刻对时、连续供能。" +
          (n === null
            ? "两种日差相同，无法区分。"
            : "可靠区分至少需 " +
              n +
              " 秒" +
              (n > 604800 ? "，超出 7 天模型范围。" : "。"));
      } catch {
        $("Window").textContent = "请输入 −60 至 60 的日差，最多两位小数。";
      }
    }
    const paint = () => {
      const d = decision(spec, s.history);
      const finished = !s.record && d.probe===null;
      precision();
      if (d.probe === null) bridge();
      else $("Bridge").replaceChildren();
      $("Options").innerHTML = ids
        .map(
          (k, i) =>
            '<div class="pxOption" data-in="' +
            d.remaining.includes(k) +
            '"><i>' +
            String.fromCharCode(65 + i) +
            "</i><b>" +
            choices[m][k] +
            "</b><span>" +
            (d.remaining.includes(k) ? "待核对" : "排除") +
            "</span></div>",
        )
        .join("");
      $("Steps").innerHTML = s.history
        .map(
          (r, i) =>
            '<div class="pxStep"><strong>' +
            r.point +
            units +
            "　" +
            num(r.value, 6) +
            measure +
            "</strong><div>" +
            escape(s.notes[i]) +
            "</div></div>",
        )
        .join("");
      $("Outcome").innerHTML = d.result
        ? '<b id="pxSolved">唯一符合　' +
          choices[m][d.result] +
          "</b>　已核对 " +
          s.history.length +
          " 次读数。"
        : d.probe == null
          ? "可用证据不足，保留 " + d.remaining.length + " 种解释。"
          : "剩余 " +
            d.remaining.length +
            " 种解释 · 可用 " +
            (spec.budget - s.history.length) +
            " 次测量";
      $("Point").innerHTML = spec.points
        .filter((x) => !s.history.some((z) => z.point === x))
        .map((x) => '<option value="' + x + '">' + x + units + "</option>")
        .join("");
      $("Budget").disabled = $("Error").disabled =
        !!s.history.length || !!s.record;
      $("Auto").disabled =
        $("Measure").disabled =
        $("Point").disabled =
          d.probe == null;
      if(finished)requestAnimationFrame(()=>{if(session!==s||signal.aborted||!$("Outcome"))return;const el=$("Outcome");el.tabIndex=-1;el.focus({preventScroll:true});el.scrollIntoView({block:"center",behavior:"instant"});});
      return d;
    };
    if (!v) $("DriftA").oninput = $("DriftB").oninput = precision;
    $("Error").onchange = () => {
      if (
        !$("Error").checkValidity() ||
        !Number.isFinite($("Error").valueAsNumber)
      ) {
        $("Error").value = spec.epsilon;
        msg("误差需在 0 至 20 内，最多两位小数。");
        return;
      }
      spec = { ...spec, epsilon: $("Error").valueAsNumber };
      paint();
    };
    $("Budget").onchange = () => {
      spec = { ...spec, budget: +$("Budget").value };
      paint();
    };
    $("Measure").onclick = () => {
      takeReading(+$("Point").value, "manual");
      s.notes.push("自主测量");
      paint();
    };
    $("Again").onclick = () => blind(recipe(m, q));
    $("Explore").onclick = explore;
    $("Auto").onclick = async () => {
      const token = begin();
      function lock() {
        for (const k of ["Auto", "Error", "Budget", "Measure", "Point", "Go"])
          $(k).disabled = true;
      }
      try {
        lock();
        msg("正在设计可区分假设的测量方案…");
        if (!s.history.length) {
          const design = await invent(spec, send(), token);
          if (token.aborted) return;
          spec = design.spec;
          msg(
            src[design.source] +
              (design.revised ? " · 已请求一次修订" : "") +
              " · 候选测点 " +
              spec.points.join("、") +
              units,
          );
        }
        while (!token.aborted) {
          const d = await nextPhysics(spec, s.history, send(), token);
          if (token.aborted) return;
          if (d.probe === null) break;
          const x = d.probe,
            vals = Object.fromEntries(d.options[0].predictions),
            keys =
              d.pair ||
              Object.keys(vals)
                .slice(0, 1)
                .concat(
                  Object.keys(vals).find(
                    (k) => vals[k] !== Object.values(vals)[0],
                  ),
                );
          const reason = keys
            .map((k) => choices[m][k] + " 预测 " + num(vals[k], 5) + measure)
            .join("，");
          s.notes.push(src[d.source] + " · " + reason);
          takeReading(x, d.source);
          if (paint().probe === null) break;
          lock();
        }
      } catch (e) {
        if (!token.aborted) msg(e.message);
      } finally {
        if (!token.aborted) {
          $("Go").disabled = false;
          paint();
        }
      }
    };
    paint();
  }
  for (const m of ["V", "M"])
    $(m).onclick = () => {
      q = defaults(m);
      $("Text").value = example(m);
      explore();
    };
  $("Back").onclick = back;
  if ($("Cloud"))
    $("Cloud").onchange = () => {
      use = $("Cloud").checked;
      job?.abort();
      explore();
    };
  $("Text").onkeydown = (e) => {
    if (e.key === "Enter") $("Go").click();
  };
  $("Go").onclick = async () => {
    const token = begin();
    $("Go").disabled = true;
    msg("核对条件与物理单位…");
    try {
      const r = await planPhysics($("Text").value, send(), token);
      if (token.aborted) return;
      if (!r.q) {
        msg(
          "未启动。下方若有数据仍属上次实验。请明确机型和实验条件。实车数据、实表日差、未知量及超出范围的参数无法推断。",
        );
        return;
      }
      q = r.q;
      if (r.action === "diagnose") blind(r.spec);
      else {
        explore();
        if (["optimize", "calibrate"].includes(r.action))
          $(r.action === "optimize" ? "Optimize" : "Calibrate").click();
      }
      msg(
        src[r.source] +
          " · " +
          actionLabel[r.action] +
          "。请核对参数，未指定项采用教学默认值。",
      );
    } catch (e) {
      if (!token.aborted) msg(e.message);
    } finally {
      if (!token.aborted) $("Go").disabled = false;
    }
  };
  if (ui.practice) {
    q = defaults(ui.practice.model);
    $("Text").value = example(q.model);
    blind(ui.practice);
    msg("教师变式 · 已换测点和测量误差，请重新选择。");
  } else if(text){
    const route=routeIntent(text,"physics");
    if(route.kind==="physics"){
       q=route.plan.q;
       sync();
       $("Go").click();
    }else{explore();msg("未应用条件，请确认机型、单位和数值。下方为教学默认值。")}
  }else explore();
}
