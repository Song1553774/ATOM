import { topics, validGuide, localAnswer } from "./guide.js";

export function installGuide(onObserve) {
  const el = (id) => document.getElementById(id);
  const online = document.documentElement.hasAttribute("data-watch-online");
  const panel = el("guidePanel"),
    form = el("question"),
    input = el("query");
  const notice = online
    ? "在线 AI · 提问会发送到配置的模型服务，请勿填写个人信息"
    : "离线讲解 · 根据本机腕表资料回答";
  let request;
  el("source").textContent = notice;
  el("guide").onclick = () => {
    panel.showModal();
    input.focus();
  };
  el("dismiss").onclick = () => panel.close();
  panel.onclose = () => {
    if (request) {
      request.abort();
      input.readOnly = false;
      request = null;
      el("source").textContent = notice;
      el("send").disabled = false;
    }
  };
  for (const button of el("examples").children) {
    button.onclick = () => {
      if (request) return;
      input.value = button.textContent;
      form.requestSubmit();
    };
  }
  form.onsubmit = async (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text || request) return;
    const current = (request = new AbortController());
    el("send").disabled = true;
    input.readOnly = true;
    el("answer").textContent = "";
    el("observe").hidden = true;
    el("source").textContent = "正在查阅机芯资料…";
    let reply;
    if (online) {
      try {
        const response = await fetch("/api/watch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
          signal: AbortSignal.any([current.signal, AbortSignal.timeout(20000)]),
        });
        if (response.ok) reply = validGuide(await response.json());
      } catch {
        /* Continue with the local watch facts. */
      }
    }
    if (current !== request) return;
    request = null;
    el("send").disabled = false;
    input.readOnly = false;
    el("source").textContent = reply
      ? "在线 AI · 回答仅供参考"
      : online
        ? "在线服务不可用 · 已切换到离线讲解"
        : notice;
    const { answer, action } = reply || localAnswer(text);
    el("answer").textContent = answer;
    if (action !== "none") {
      el("observe").textContent = "观察" + topics[action][0] + "　→";
      el("observe").hidden = false;
      el("observe").onclick = () => {
        panel.close();
        onObserve(action);
      };
    }
  };
}
