import { partPreview } from "./part-preview.js";

const icons = {
  new: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20h11a2.5 2.5 0 0 0 2.5-2.5V12M10 14l.6-3.3 8-8a1.7 1.7 0 0 1 2.5 2.4l-8 8z"/></svg>',
  x: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M6 18 18 6"/></svg>',
  go: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 18 18 6M7 6h11v11"/></svg>',
  play: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d=""/><circle cx="12" cy="12" r="10.25"/><path d="M10 8.4v7.2l5.9-3.6z" stroke-width=".9" fill="currentColor"/></svg>',
  aim: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9V5a2 2 0 0 1 2-2h4M15 3h4a2 2 0 0 1 2 2v4M21 15v4a2 2 0 0 1-2 2h-4M9 21H5a2 2 0 0 1-2-2v-4"/><circle cx="12" cy="12" r="3.7"/></svg>',
  send: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V4m-7 7 7-7 7 7"/></svg>',
  book: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.8q4-1.7 9 .8 5-2.5 9-.8v14q-4-1.7-9 .8-5-2.5-9-.8zM12 5.6v14"/></svg>',
  chat: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 9h8m-8 4h5M6 18a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-7l-5 3z"/></svg>',
  back: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
};
const el = (id) => document.getElementById(id);

function iconButton(b, label, icon) {
  b.innerHTML = icon;
  b.setAttribute("aria-label", label);
  b.title = label;
}

// Move the existing controls, keeping the form, click handlers and IDs. Each
// model still owns its query protocol, recommended questions and answer history.
export function tutorAtlas({ watch = false, getPart, zoom, highlight }) {
  const panel = el(watch ? "guidePanel" : "assistant"),
    entry = el(watch ? "guide" : "ask");
  const input = el(watch ? "query" : "question"),
    send = el(watch ? "send" : "sendAI");
  const fresh = el(watch ? "clearChat" : "fresh"),
    close = el(watch ? "dismiss" : "hideAI");
  const title = el(watch ? "guideTitle" : "context"),
    source = el("source");
  const log = el(watch ? "thread" : "log"),
    history = document.createElement("details");
  const shell = document.createElement("div");
  shell.className = "atlasBody";
  shell.innerHTML = `
    <div class="atStrip"><span class="atModel">${watch ? "M01" : "V12"}</span><span class="atSlash">/</span> AI 导师
      <button class="atMore" type="button" aria-label="更多操作" title="更多操作" aria-expanded="false">···</button>
    </div>
    <div class="atMenu" hidden></div>
    <div class="atScroll">
      <div class="atTopic">
        <div class="atTitle"><button type="button" class="atLocate">${icons.aim}定位</button>
        <button type="button" class="atBack">零件概览 ${icons.back}</button></div>
        <div class="atFigure"><div><canvas tabindex="0" role="img" title="拖动旋转，双击复位"></canvas><svg viewBox="0 0 350 186" aria-hidden="true"></svg></div></div>
      </div>
      <div class="atOverview">
        <div class="atCopy"></div>
        <button class="atPlay" type="button">${icons.play}<span></span><span class="atCount"></span></button>
      </div>
      <div class="atAnswer"><div class="atFacts"></div><div class="atAfter"></div></div>
      <button class="atResume" type="button" hidden>返回上次回答 ${icons.back}</button>
    </div>
    <div class="atFoot">
      <div class="atFootRow"><button type="button" class="atSource" aria-expanded="false">${icons.book}<span></span></button><div class="atStudy"></div></div>
      <div class="atInfo" hidden></div>
    </div>`;
  const $ = (s) => shell.querySelector(s),
    menu = $(".atMenu"),
    more = $(".atMore");
  const scroll = $(".atScroll"),
    overview = $(".atOverview"),
    result = $(".atAnswer"),
    footer = $(".atFoot");
  const play = $(".atPlay"),
    back = $(".atBack"),
    locate = $(".atLocate");
  const info = $(".atInfo"),
    origin = $(".atSource");
  const historyTitle = document.createElement("summary");
  historyTitle.textContent = "最近问答";
  history.append(historyTitle);
  panel.classList.add("atlas");
  entry.innerHTML = icons.chat + "AI 导师";
  entry.setAttribute("aria-label", "AI 导师");
  iconButton(fresh, "新对话", icons.new);
  iconButton(close, "关闭导师", icons.x);
  iconButton(send, "发送", icons.send);
  $(".atStrip").append(fresh, close);
  $(".atTitle").prepend(title);
  const form = watch ? el("question") : input.parentElement;
  form.classList.add("atEntry");
  footer.append(form);
  info.append(source, el("acEvidence"));
  if (watch) {
    info.append(el("sceneNote"), el("commandHint"));
    overview.append(el("examples"));
    history.append(log);
    result.prepend(el("asked"), el("answer"));
    result.append(el("observe"));
  } else {
    info.append(el("sourceMeta"));
    menu.append(...panel.querySelectorAll(".aiRow [data-query]"));
    result.after(el("partQuestions"));
    result.prepend(log);
    result.append(el("pair"));
    const defaults = document.createElement("div");
    defaults.className = "atDefaults";
    defaults.append(...el("choices").children);
    overview.append(defaults);
    result.append(el("choices"));
  }
  scroll.append(history);
  if (el("academyOpen")) $(".atStudy").append(el("academyOpen").parentElement);
  panel.replaceChildren(shell);
  const preview = partPreview($(".atFigure"), (on) => {
    document.body.classList.toggle("atInspect", on);
    highlight?.(on);
  });
  const answer = el("answer");
  function expand(control, box, on) {
    box.hidden = !on;
    control.setAttribute("aria-expanded", String(on));
  }
  function collapse() {
    expand(more, menu, false);
    expand(origin, info, false);
  }
  more.onclick = () => expand(more, menu, menu.hidden);
  menu.addEventListener("click", (e) => {
    if (e.target.closest("button")) collapse();
  });
  origin.onclick = () => expand(origin, info, info.hidden);
  shell.addEventListener("pointerdown", (e) => {
    if (!more.contains(e.target) && !menu.contains(e.target))
      expand(more, menu, false);
  });
  panel.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || e.isComposing) return;
    if (!menu.hidden || !info.hidden) {
      e.preventDefault();
      e.stopPropagation();
      (menu.hidden ? origin : more).focus();
      collapse();
    } else if (!watch) {
      e.preventDefault();
      close.click();
    }
  });
  function updateSource() {
    const text = source.textContent;
    origin.querySelector("span").textContent = /不可用|回退/.test(text)
      ? "离线回退"
      : /正在/.test(text)
        ? "查阅中…"
        : /离线|本地课程/.test(text)
          ? "离线讲解"
          : text.split(" · ")[0];
    origin.title = text;
  }
  new MutationObserver(updateSource).observe(source, {
    childList: true,
    characterData: true,
    subtree: true,
  });
  updateSource();
  const resume = $(".atResume");
  let hasReply = false;
  function showReply(on) {
    shell.classList.toggle("atReading", on);
    result.hidden = !on;
    overview.hidden = on;
    $(".atFigure").inert = on;
    back.hidden = !on;
    resume.hidden = on || !hasReply;
    collapse();
    history.open = false;
    scroll.scrollTop = 0;
    input.placeholder = on ? "继续追问…" : shell.dataset.placeholder;
  }
  back.onclick = () => {
    showReply(false);
    locate.hidden ? input.focus() : locate.focus();
  };
  resume.onclick = () => {
    showReply(true);
    back.focus({ preventScroll: true });
  };
  locate.onclick = zoom;
  function configure({
    id,
    name,
    copy,
    demo,
    action,
    count,
    canZoom,
    placeholder,
  }) {
    title.textContent = name;
    title.title = name;
    shell.dataset.part = id;
    shell.dataset.placeholder = placeholder || "询问这个零件，或输入指令";
    $(".atCopy").textContent = copy;
    play.hidden = !demo;
    play.querySelector("span").textContent = demo || "";
    $(".atCount").textContent = count ? count + " 步" : "";
    play.onclick = action || null;
    locate.hidden = !canZoom;
    showReply(false);
    try {
      const model = getPart(id);
      if (model) return preview.show({ ...model, id, name, watch });
    } catch (error) {
      console.warn("无法显示零件预览", error);
    }
    preview.clear();
    $(".atFigure").hidden = true;
  }
  function respond(rows = [], after = "") {
    hasReply = true;
    const facts = $(".atFacts");
    facts.replaceChildren();
    for (const [label, value] of rows) {
      const row = document.createElement("div"),
        data = document.createElement("span");
      data.textContent = value;
      row.append(label, data);
      facts.append(row);
    }
    $(".atAfter").textContent = after;
    showReply(true);
  }
  function archive() {
    if (!watch) {
      const entries = [...log.children].filter((n) => n !== answer && !n.classList.contains('aiAnalysis'));
      history.append(...entries.slice(0, -1));
    }
    history.hidden = watch
      ? !log.childElementCount
      : history.childElementCount < 2;
  }
  function reset() {
    hasReply = false;
    if (!watch) history.replaceChildren(historyTitle);
    archive();
    showReply(false);
  }
  reset();
  function motion(button, count) {
    button.classList.add("motionQuestion");
    button.insertAdjacentHTML("afterbegin", icons.play);
    const length = document.createElement("span");
    length.className = "atCount";
    length.textContent = count + " 步";
    button.append(length);
  }
  return {
    configure,
    respond,
    archive,
    reset,
    menu,
    showReply,
    motion,
    get reading() {
      return !result.hidden;
    },
    clear: () => {
      collapse();
      preview.clear();
    },
  };
}

export function atlasLeader() {
  const pin = document.createElement("div");
  pin.className = "atlasPin";
  pin.hidden = true;
  pin.setAttribute("aria-hidden", "true");
  pin.innerHTML =
    '<svg width="126" height="35"><path d="M0 0 47 32H126"/><circle r="4"/></svg><span></span>';
  document.body.append(pin);
  return (point, rect, name, right = rect?.width) => {
    if (!point) {
      pin.hidden = true;
      return;
    }
    const x = ((1 + point.x) * rect.width) / 2,
      y = ((1 - point.y) * rect.height) / 2;
    const span = name.length * 16 + 145;
    pin.hidden =
      right < 490 ||
      y < 64 ||
      y > rect.height - 130 ||
      x < 8 ||
      x > right - 8 ||
      Math.abs(point.z) > 1;
    if (pin.hidden) return;
    const left = x + span > right;
    pin.classList.toggle("atLeft", left);
    pin.style.transform =
      "translate(" +
      Math.round(x + rect.left) +
      "px," +
      Math.round(y + rect.top) +
      "px)";
    if (pin.lastChild.textContent !== name) pin.lastChild.textContent = name;
  };
}
