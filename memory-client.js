// Only server-rendered, signed-in model pages receive a session marker.
const session = document.documentElement.dataset.atomSession;
export function tutorHeaders() {
  const marker = session || window.atomReportAccount?.()?.session;
  return {
    "Content-Type": "application/json",
    ...(marker ? { "X-Atom-Session": marker } : {}),
  };
}
if (
  session &&
  window === window.top &&
  typeof BroadcastChannel === "function"
) {
  const channel = new BroadcastChannel("atom-login");
  channel.onmessage = () => location.reload();
}
export function remember(event) {
  if (!session) return;
  fetch("/api/memory", {
    method: "POST",
    headers: tutorHeaders(),
    body: JSON.stringify(event),
    keepalive: true,
  })
    .then((response) => {
      if ([401, 409].includes(response.status)) location.reload();
      else if (!response.ok) console.warn("未能保存本次学习记忆");
    })
    .catch(() => console.warn("本机服务不可用，未保存本次学习记忆"));
}

// Keep these exchanges out of short-term model history, too. A later turn
// must not re-send an old archive after a learner has disabled recall.
export function memoryIntent(text) {
  const note = text.match(/^(?:请|帮我)?记住[，,:：\s]*(.+)$/u);
  if (note) return { op: "save", text: note[1].trim() };
  if (
    /^(?:你还?记得)?(?:我上次学了什么|上次学了什么|我之前学了什么|我学过什么|我的学习记录|我的学习偏好|我的偏好是什么|我喜欢什么|我的学习进度|我的记忆)[吗呢？?。]*$|^你还?记得我什么[吗呢？?。]*$/u.test(
      text,
    )
  )
    return { op: "read" };
  return null;
}

export async function memoryReply(intent) {
  if (!session)
    return "当前使用游客模式。请从本机服务的模型库登录后使用长期记忆。";
  const save = intent.op === "save";
  if (save && (!intent.text || intent.text.length > 120))
    return "请把学习偏好写在 120 字以内。";
  try {
    const response = await fetch("/api/memory", {
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
      ...(save
        ? {
            method: "POST",
            headers: tutorHeaders(),
            body: JSON.stringify(intent),
          }
        : {}),
    });
    const paused = "长期记忆已暂停。可以在模型库的个人档案中重新开启。";
    if (response.status === 204) return paused;
    if (response.status === 409)
      return "请在模型库检查登录状态与偏好数量，最多可保存 12 条偏好。";
    if (!response.ok) throw Error();
    const data = await response.json();
    if (data.session !== session) return "登录状态已变化，请重新打开模型。";
    if (!data.enabled) return paused;
    if (save) return "已记住这条偏好。可以在模型库的个人档案中修改或删除。";
    const notes = data.items
      .filter((i) => i.kind === "save")
      .slice(0, 3)
      .map((i) => i.text);
    const activity = data.items
      .filter((i) => i.kind !== "save")
      .slice(0, 3)
      .map((i) => i.model + " · " + i.text);
    return (
      [
        activity.length ? "最近学习记录：" + activity.join("，") : "",
        notes.length ? "教学偏好：" + notes.join("，") : "",
      ]
        .filter(Boolean)
        .join("。") || "还没有学习记忆。可以说“请记住，我喜欢先演示再讲解”。"
    );
  } catch {
    return "暂时无法访问个人档案，请检查本机服务和登录状态。";
  }
}
