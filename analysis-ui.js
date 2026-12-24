const stages = {
  connecting: "等待在线响应",
  receiving: "接收模型输出",
  validating: "校验返回结果",
};
const mounted = new WeakMap();

export function clearAnalysis(anchor) {
  mounted.get(anchor)?.remove();
  mounted.delete(anchor);
}

// The trace is scoped to this answer. Only callers that actually read a value
// or complete a check add a row. No timers or simulated reasoning.
export function analysis(anchor, expanded = false) {
  const root = document.createElement("div");
  root.className = "aiAnalysis";
  root.innerHTML =
    '<details class="aiTrace"><summary>' +
    '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round"><path d="M5 7v6m2-8h9m-4 10h4M5 10h10"/><circle cx="5" cy="5" r="2.15"/><circle cx="5" cy="15" r="2.15"/></svg>' +
    '<span>分析过程</span><span class="aiPeek"></span><span class="aiState" role="status"></span><i aria-hidden="true"></i>' +
    '</summary><div class="aiSteps"></div></details><div class="aiDraft" hidden></div>';
  const $ = (s) => root.querySelector(s);
  const details = $("details"),
    state = $(".aiState"),
    list = $(".aiSteps"),
    draft = $(".aiDraft");
  details.open = expanded;
  let online = false,
    finished = false,
    scrollFrame = 0;
  // Keep the first characters visible immediately. Avoid forcing style and
  // layout on every SSE event, especially when several arrive in a burst.
  function followDraft() {
    scrollFrame = 0;
    if (!finished && draft.isConnected) draft.scrollTop = draft.scrollHeight;
  }
  function mount(target) {
    if (root.parentNode && mounted.get(root.nextElementSibling) === root)
      mounted.delete(root.nextElementSibling);
    clearAnalysis(target);
    target.before(root);
    mounted.set(target, root);
  }
  if (anchor) mount(anchor);
  function add(title, detail) {
    if (finished || !detail) return;
    const row = document.createElement("div");
    row.className = "aiStep";
    const key = document.createElement("span"),
      value = document.createElement("span");
    key.textContent = title;
    value.textContent = detail;
    row.append(key, value);
    list.append(row);
    if (list.childElementCount === 1) $(".aiPeek").textContent = detail;
  }
  function finish(label, detail, verified = false) {
    if (finished) return;
    add(label, detail);
    const source = verified ? "在线 AI" : online ? "在线未采用" : "本机分析";
    state.textContent = source + " · " + list.childElementCount + " 项";
    root.dataset.mode = verified ? "online" : online ? "fallback" : "local";
    draft.hidden = true;
    draft.textContent = "";
    finished = true;
  }
  return {
    mount,
    add,
    finish,
    collapse() {
      details.open = false;
    },
    stage(key) {
      if (finished) return;
      online = true;
      root.dataset.mode = "working";
      state.textContent = stages[key];
    },
    draft(text) {
      if (finished) return;
      if (draft.hidden) {
        state.textContent = "讲解生成中";
        draft.hidden = false;
      }
      draft.textContent = text;
      if (!scrollFrame) scrollFrame = requestAnimationFrame(followDraft);
    },
    cancel() {
      if (!finished) {
        finished = true;
        root.remove();
      }
    },
  };
}
