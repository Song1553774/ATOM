// The inline view submits the real tutor form. This keeps the same context,
// validated commands, history and offline fallbacks as the full conversation.
export function homeTutor({ watch = false, online, form, input, suggestions, demo, clear, cancel }) {
  const desktop = matchMedia("(min-width:901px) and (min-height:580px)");
  const root = document.createElement("div");
  root.id = "homeTutor";
  document.body.classList.add(watch ? "watchStudio" : "engineStudio");
  const source = online ? "在线 AI" : "离线讲解";
  const play =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path fill="currentColor" stroke="none" d="M10 7.5v9l7-4.5Z"/></svg>';
  root.innerHTML = `
    <div class="htHeading">
      <div class="htCode"></div><h1></h1><h2></h2><div class="htSpec"></div>
    </div>
    <div class="htBar"><strong><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0C14 9 15 10 24 12C15 14 14 15 12 24C10 15 9 14 0 12C9 10 10 9 12 0Z"/></svg>AI 导师</strong><span></span></div>
    <div class="htSlot"></div>
    <div class="htExchange" hidden>
      <strong class="htQuestion"></strong><div class="htAnswer" role="status"></div>
      <div class="htNext"></div>
    </div>
    <form class="htAsk">
      <input autocomplete="off" aria-label="向 AI 导师提问" placeholder="输入问题或演示指令" required>
      <button type="submit" aria-label="发送问题"><svg viewBox="0 0 24 24"><path d="M12 21V3M4 11l8-8 8 8"/></svg></button>
    </form>
    <div class="htList"></div>
    <button class="htFresh" type="button" hidden>↶　新对话</button>
    <button class="htDemo" type="button"></button>`;
  const $ = (sel) => root.querySelector(sel);
  const question = $("input"),
    answer = $(".htAnswer"),
    list = $(".htList"),
    exchange = $(".htExchange"),
    next = $(".htNext"),
    fresh = $(".htFresh"),
    sample = $(".htDemo"),
    slot = $(".htSlot"),
    caption = $(".htBar span");
  const [code, title, name, spec] = watch
    ? ["CALIBRE　/　01", "M01", "手动机械腕表", "Ø 42 mm　｜　2.5 Hz"]
    : ["POWERTRAIN　/　01", "V12", "十二缸发动机", "60° 夹角　｜　自然吸气　｜　四冲程"];
  $(".htCode").textContent = code;
  $("h1").textContent = title;
  $("h2").textContent = name;
  $(".htSpec").textContent = spec;
  question.maxLength = input.maxLength;
  if (online) question.title = "将发送问题、当前场景和最近问答，请勿填写个人信息";
  sample.innerHTML = play + "播放拆装演示";
  sample.onclick = demo;
  document.body.append(root);
  const card = document.getElementById(watch ? "partCard" : "inspection");
  const origin = document.createComment("part inspector");
  card.before(origin);
  let key = null,
    submitting = false,
    pending = false;
  function row(box, label, action, preview = false) {
    const b = document.createElement("button");
    b.type = "button";
    if (preview) b.innerHTML = play;
    b.append(label);
    b.onclick = () => (action ? action(b) : send(label));
    box.append(b);
  }
  function reset() {
    exchange.querySelector('.aiAnalysis')?.remove();
    pending = false;
    question.readOnly = false;
    $(".htAsk button").disabled = false;
    caption.textContent = source;
    exchange.hidden = fresh.hidden = true;
    sample.hidden = !!key;
    next.replaceChildren();
    question.placeholder = key ? "继续询问这个零件" : "输入问题或演示指令";
    list.hidden = false;
    list.replaceChildren();
    for (const item of suggestions(key)) row(list, ...item);
    root.scrollTop = 0;
  }
  function select(id) {
    const dock = !!id && desktop.matches && !document.body.classList.contains("directing");
    if (dock !== slot.contains(card)) {
      if (dock) slot.append(card);
      else origin.after(card);
    }
    if (id === key) return;
    if (pending) cancel();
    key = id;
    document.body.classList.toggle("tutorPicked", !!id);
    question.value = "";
    reset();
  }
  desktop.addEventListener("change", () => select(key));
  function send(text) {
    if (!text.trim() || pending) return;
    input.value = text.trim();
    submitting = true;
    try {
      form.requestSubmit();
    } finally {
      submitting = false;
    }
    question.value = "";
  }
  $(".htAsk").onsubmit = (e) => {
    e.preventDefault();
    send(question.value);
  };
  fresh.onclick = () => {
    clear();
    reset();
    question.focus();
  };
  question.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !key && !e.isComposing && !exchange.hidden) {
      cancel();
      reset();
      question.blur();
    }
  });
  reset();
  return {
    select,
    reset,
    send,
    get part() {
      return key;
    },
    get inline() {
      return submitting;
    },
    get docked() {
      return slot.contains(card);
    },
    begin(text) {
      pending = true;
      question.readOnly = true;
      $(".htAsk button").disabled = true;
      $(".htQuestion").textContent = text;
      next.replaceChildren();
      answer.textContent = "";
      list.hidden = sample.hidden = true;
      exchange.hidden = fresh.hidden = false;
      exchange.scrollTop = 0;
    },
    reply(text, actions = [], label = source) {
      pending = false;
      question.readOnly = false;
      $(".htAsk button").disabled = false;
      caption.textContent = label;
      question.placeholder = "继续追问…";
      answer.textContent = text;
      next.replaceChildren();
      for (const [name, fn] of actions) row(next, name, fn, true);
      exchange.scrollTop = 0;
    },
  };
}

// A selected part keeps its real projected hit point. Only the small label
// and the leader move over the scene, all controls stay in the left column.
export function partLeader(svg) {
  const label = document.createElementNS(svg.namespaceURI, "text");
  svg.append(label);
  const dot = svg.querySelector("circle"),
    line = svg.querySelector("path");
  let lastX, lastY, lastName, lastWidth;
  return (x, y, name, width) => {
    // Do not invalidate SVG text layout on every animation tick for a stationary part.
    x = Math.round(x * 10) / 10;
    y = Math.round(y * 10) / 10;
    if (x === lastX && y === lastY && name === lastName && width === lastWidth) return;
    lastX = x;
    lastY = y;
    lastName = name;
    lastWidth = width;
    if (label.textContent !== name) label.textContent = name;
    if (!name) return;
    const sign = x < width * 0.46 ? 1 : -1;
    const end = x + sign * Math.min(74, width * 0.053);
    label.setAttribute("x", end + sign * 10);
    label.setAttribute("y", y + 5);
    label.setAttribute("text-anchor", sign > 0 ? "start" : "end");
    dot.setAttribute("cx", x);
    dot.setAttribute("cy", y);
    line.setAttribute("d", "M" + x + " " + y + "H" + end);
  };
}
