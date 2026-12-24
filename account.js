import { analysis } from "./analysis-ui.js";
import { requestAI } from "./ai-fetch.js";
(() => {
  const byId = (id) => document.getElementById(id);
  const dialog = byId("accountDialog"),
    trigger = byId("accountButton"),
    form = byId("accountForm"),
    panel = byId("memoryPanel");
  const preference = byId("preference"),
    message = byId("accountMessage");
  let current = null,
    signup = false,
    editing,
    busy = false;
  window.atomReportAccount = () => current && {
    session: current.session, user: current.user, canPlan: current.canPlan,
  };
  const channel =
    typeof BroadcastChannel === "function"
      ? new BroadcastChannel("atom-login")
      : null;
  if (channel) channel.onmessage = () => location.reload();
  function mode(register) {
    signup = register;
    byId("nameField").hidden = !register;
    byId("displayName").required = register;
    byId("accountPassword").autocomplete = register
      ? "new-password"
      : "current-password";
    byId("accountTitle").textContent = register ? "创建本机账号" : "登录 ATOM";
    byId("accountSubmit").textContent = register ? "注册并登录" : "登录";
    byId("modeSwitch").textContent = register
      ? "已有账号，去登录"
      : "注册新账号";
    message.textContent = "";
  }
  const card = byId("practiceCard");
  document.querySelector(".copy").append(card);
  let plannedFor = "",
    cachedPlan = null;
  function showPractice(next) {
    card.hidden = !next;
    if (!next) return;
    byId("practiceReason").textContent =
      (next.online ? "AI 推荐" : "建议练习") + "　/　" + next.reason;
    byId("practiceTitle").textContent = next.model + "　" + next.title;
    byId("practiceHint").textContent = next.hint;
    byId("startPractice").onclick = () => startPractice(next);
    const trace = analysis(byId("practiceHint"));
    trace.add("复习依据",next.reason);
    trace.finish("选择练习",next.model+" · "+next.title,!!next.online);
  }
  function showSkills(data) {
    const list = byId("skillList"),
      skills = data.skills || [];
    list.replaceChildren();
    byId("mastery").hidden = !skills.length;
    byId("skillCount").textContent =
      skills.filter((x) => x.level === "已掌握").length +
      " / " +
      skills.length +
      " 项已掌握";
    for (const x of skills) {
      const row = document.createElement("div");
      const label = document.createElement("strong"),
        level = document.createElement("span"),
        stats = document.createElement("small");
      label.textContent = x.label;
      level.textContent = x.level;
      level.dataset.state = x.outcome;
      stats.textContent =
        "共 " +
        x.total +
        " 次　独立答对 " +
        x.independent +
        " 次　答错 " +
        x.errors +
        " 次";
      row.append(label, level, stats);
      list.append(row);
    }
    if (!data.next) {
      plannedFor = "";
      cachedPlan = null;
      return showPractice(null);
    }
    const key = JSON.stringify([data.session, skills]);
    if (key === plannedFor) return showPractice(cachedPlan || data.next);
    showPractice(data.next);
    if (
      !data.canPlan ||
      (location.hash && location.hash !== "#home") ||
      !skills.some((x) => x.outcome !== "solo")
    )
      return;
    plannedFor = key;
    cachedPlan = null;
    const trace = analysis(byId("practiceHint"));
    trace.add("学习记录",skills.length+" 项 · "+skills.filter(x=>x.outcome !== "solo").length+" 项需复习");
    requestAI("/api/memory", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Atom-Session": data.session,
      },
      body: JSON.stringify({ op: "plan" }),
      signal: AbortSignal.timeout(15000),
    },trace)
      .then((r) => (r.status === 200 ? r.json() : null))
      .then((result) => {
        if (result?.next && key === plannedFor) {
          cachedPlan = result.next;
          showPractice(cachedPlan);
        }
      })
      .catch(() => {})
      .finally(()=>trace.finish("保留练习","沿用本机推荐"));
  }
  window.addEventListener("hashchange", () => {
    if ((!location.hash || location.hash === "#home") && current?.user)
      run(async () => render(await request("memory")));
  });
  function render(data) {
    showSkills(data);
    current = data;
    const user = data.user;
    form.hidden = !!user;
    panel.hidden = !user;
    byId("memoryList").replaceChildren();
    byId("userEmail").textContent = user?.email || "";
    trigger.querySelector("span").textContent = user?.name || "登录";
    trigger.title = user ? "管理 AI 记忆和账号" : "登录或注册";
    byId("clearPrompt").hidden = true;
    editing = undefined;
    preference.value = "";
    if (!user) return mode(false);
    byId("accountTitle").textContent = user.name;
    byId("memoryToggle").setAttribute("aria-checked", String(data.enabled));
    byId("memoryHint").textContent = data.enabled
      ? "向导师问“我上次学了什么？”即可回顾记录。在线导师会收到相关记忆，请勿填写敏感信息。"
      : "记忆已暂停。现有内容保留在本机，导师不再读取或新增记忆。";
    preference.disabled = byId("savePreference").disabled = !data.enabled;
    byId("memoryCount").textContent = "已记住 " + data.items.length + " 条";
    byId("emptyMemory").hidden = !!data.items.length;
    byId("clearMemory").disabled = !data.items.length;
    for (const item of data.items) {
      const row = document.createElement("li"),
        label = document.createElement("span"),
        meta = document.createElement("small");
      row.className = "accountRow";
      meta.textContent =
        item.model +
        "　/　" +
        { save: "偏好", question: "提问", review: "复盘" }[item.kind] +
        "　" +
        new Date(item.updated).toLocaleDateString("zh-CN");
      const value = document.createElement("div");
      value.textContent = item.text;
      label.append(meta, value);
      row.append(label);
      function action(text, fn) {
        const button = document.createElement("button");
        button.textContent = text;
        button.onclick = fn;
        row.append(button);
      }
      if (item.kind === "save" && data.enabled)
        action("修改", () => {
          editing = item.id;
          preference.value = item.text;
          preference.focus();
        });
      action("删除", () => change({ op: "remove", id: item.id }));
      byId("memoryList").append(row);
    }
  }
  async function request(path, body) {
    const r = await fetch("/api/" + path, {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
      ...(body
        ? {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(current?.session
                ? { "X-Atom-Session": current.session }
                : {}),
            },
            body: JSON.stringify(body),
          }
        : {}),
    });
    if (!r.ok) {
      if (body && path === "memory" && [401, 409].includes(r.status)) {
        const latest = await request("memory");
        if (latest.session !== current?.session) return location.reload();
        throw Error("最多可保存 12 条教学偏好，请先删除一条。");
      }
      throw Error(
        r.status === 429
          ? "操作频繁，请稍后再试。"
          : path.includes("sign-in")
            ? "邮箱或密码不正确。"
            : path.includes("sign-up")
              ? "注册失败，请检查邮箱、昵称和密码，或尝试登录。"
              : "操作失败，请重试。",
      );
    }
    return r.status === 204 ? request("memory") : r.json();
  }
  async function run(fn) {
    if (busy) return;
    busy = true;
    message.textContent = "";
    dialog.setAttribute("aria-busy", "true");
    try {
      await fn();
    } catch (e) {
      message.textContent =
        e.name === "Error" ? e.message : "无法连接本机服务，请稍后重试。";
    } finally {
      busy = false;
      dialog.removeAttribute("aria-busy");
    }
  }
  function change(body) {
    return run(async () => render(await request("memory", body)));
  }
  async function authenticate(path, body) {
    await request("auth/" + path, body);
    channel?.postMessage("changed");
    form.reset();
    render(await request("memory"));
    dialog.close();
    trigger.focus();
  }
  trigger.onclick = () =>
    run(async () => {
      dialog.showModal();
      render(await request("memory"));
      if (!current.user) byId("accountEmail").focus();
    });
  byId("accountClose").onclick = byId("guestMode").onclick = () =>
    dialog.close();
  dialog.onclose = () => {
    form.reset();
    if (!current?.user) mode(false);
  };
  byId("modeSwitch").onclick = () => mode(!signup);
  form.onsubmit = (e) => {
    e.preventDefault();
    const body = {
      email: byId("accountEmail").value.trim(),
      password: byId("accountPassword").value,
    };
    if (signup) {
      body.name = byId("displayName").value.trim();
      if (!body.name) {
        message.textContent = "请输入昵称。";
        return;
      }
    }
    run(() => authenticate(signup ? "sign-up/email" : "sign-in/email", body));
  };
  byId("signOut").onclick = () => run(() => authenticate("sign-out", {}));
  byId("preferenceForm").onsubmit = (e) => {
    e.preventDefault();
    if (preference.value.trim())
      change({ op: "save", text: preference.value.trim(), id: editing });
  };
  byId("memoryToggle").onclick = () =>
    change({ op: "toggle", enabled: !current.enabled });
  byId("clearMemory").onclick = () => {
    byId("clearPrompt").hidden = false;
    byId("cancelClear").focus();
  };
  byId("cancelClear").onclick = () => {
    byId("clearPrompt").hidden = true;
  };
  byId("confirmClear").onclick = () => change({ op: "clear" });
  run(async () => render(await request("memory")));
})();
