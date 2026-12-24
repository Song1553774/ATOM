import {homeTutor} from "../home-tutor.js";
import {
  remember,
  tutorHeaders,
  memoryIntent,
  memoryReply,
} from "../memory-client.js";
import { isCommand, localSteps } from "./directives.js";
import { crownCommand } from "./crown.js";
import { describe, parts } from "./context.js";
import { topics, validGuide, localAnswer, suggestions } from "./guide.js";

export function installGuide(snapshot, onObserve, execute, operate, slow) {
  const el = (id) => document.getElementById(id);
  const online = document.documentElement.hasAttribute("data-watch-online");
  const panel = el("guidePanel"),
    form = el("question"),
    input = el("query");
  const notice = online
    ? "在线 AI · 发送问题、场景和最近四轮问答，请勿填写个人信息"
    : "离线讲解 · 根据本机腕表资料回答";
  const basis = document.createElement("small");
  basis.id = "acEvidence";
  el("answer").before(basis);
  let request, scene, selectedDemo;
  const history = [];
  const thread = el("thread");
  function renderHistory() {
    thread.replaceChildren();
    for (const h of history) {
      const entry = document.createElement("p");
      const title = document.createElement("strong");
      title.textContent = h.text;
      const meta = document.createElement("small");
      const ctx = describe(h.scene);
      meta.textContent = ctx.selected + " · " + ctx.summary;
      entry.append(meta, title, document.createTextNode(h.answer));
      thread.append(entry);
    }
    thread.scrollTop = thread.scrollHeight;
    input.placeholder = history.length ? "继续追问…" : "输入问题或演示指令";
  }
  function resetResult() {
    basis.textContent = "";
    el("asked").textContent = "";
    el("answer").textContent = "";
    el("source").textContent = notice;
    el("observe").hidden = true;
    input.value = "";
    input.readOnly = false;
    el("send").disabled = false;
  }
  function cancel() {
    request?.abort();
    request = null;
  }
  const tutor = homeTutor({
    watch: true, online, form, input, cancel,
    clear: () => el("clearChat").click(),
    demo: () => el("film").click(),
    suggestions(part) {
      if (!part) return [
        ["动力从哪里来？"], ["摆轮为什么会振动？"],
        ["带我拆解这枚腕表", () => el("explode").click()],
      ];
      if (part === "bal" || part === "spring")
        return [
          [part==="bal"?"游丝有什么作用？":"摆轮为什么会振动？"],
          [slow()?"恢复正常走时":"慢放观察摆轮", (btn)=>slow(btn), true],
        ];
      return [[suggestions(part)[1]?.question || "它有什么用？"]];
    },
  });
  open.tutor = tutor;
  function open(part = null) {
    cancel();
    tutor.reset();
    scene = snapshot(part);
    const ctx = describe(scene);
    el("guideTitle").textContent = scene.crown ? "表冠实验" : part ? parts[part][0] : "腕表问答";
    el("sceneNote").textContent = ctx.summary;
    el("examples").replaceChildren();
    el("commandHint").textContent = scene.crown ? "试试「观察发条」「把动力耗尽」「重新上链」或「调到下午三点半」。" : part
      ? "选择带演示的问题，导师会切换镜头并高亮相关零件。"
      : "直接输入操作指令会执行演示，提问只讲解。";
    for (const item of scene.crown ? [] : suggestions(part)) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.demo = part;
      button.textContent = item.question;
      button.setAttribute("aria-label", item.question + " 播放模型演示");
      button.onclick = () => {
        if (request) return;
        const draft = input.value;
        selectedDemo = item;
        input.value = item.question;
        form.requestSubmit();
        selectedDemo = null;
        input.value = draft;
      };
      el("examples").append(button);
    }
    const energyQuestions=scene.energy?.reserve===0?["为什么停表了？","重新上链"]:["还能走多久？","观察发条","把动力耗尽"];
    for (const q of scene.crown ? [...energyQuestions,"现在调了多少分钟？","为什么调时不停秒？","展示离合轮","调到下午三点半","开始表冠实验"] : part
      ? ["现在是哪一步？", "高亮它并讲解"]
      : [
          "动力从哪里来？",
          "现在是哪一步？",
          part ? "高亮它并讲解" : "拆到70%并高亮夹板",
          "切到摆轮微距并高亮摆轮",
          "播放完整拆装演示",
          "开始表冠实验",
          ...energyQuestions,
        ]) {
      const button = document.createElement("button");
      button.textContent = q;
      button.onclick = () => {
        if (request) return;
        input.value = q;
        form.requestSubmit();
      };
      el("examples").append(button);
    }
    resetResult();
    panel.showModal();
    renderHistory();
    if (matchMedia("(pointer:fine)").matches) input.focus();
    else el("dismiss").focus();
  }
  el("clearChat").onclick = () => {
    cancel();
    history.length = 0;
    resetResult();
    renderHistory();
    input.focus();
  };
  el("dismiss").onclick = () => panel.close();
  panel.onclose = cancel;
  form.onsubmit = async (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text || request) return;
    const inline = tutor.inline;
    scene=snapshot(inline ? tutor.part : scene.part);
    el("sceneNote").textContent=describe(scene).summary;
    const command=crownCommand(text);
    if(command){
      history.push({text,answer:"已收到表冠操作指令，结果以模型为准。",scene,action:"none"});
      if(history.length>4)history.shift();
      panel.close();
      operate(command);
      return;
    }
    const demo = selectedDemo;
    const current = (request = new AbortController());
    if (inline) tutor.begin(text);
    basis.textContent = "";
    el("send").disabled = true;
    input.readOnly = true;
    renderHistory();
    el("asked").textContent = "";
    el("answer").textContent = "";
    el("observe").hidden = true;
    el("source").textContent = "正在查阅机芯资料…";
    const intent = memoryIntent(text);
    if (intent) {
      const reply = await memoryReply(intent);
      if (current !== request) return;
      request = null;
      el("send").disabled = false;
      input.readOnly = false;
      input.value = "";
      el("source").textContent = "本机档案";
      el("asked").textContent = text;
      el("answer").textContent = reply;
      if (inline) tutor.reply(reply, [], "本机档案");
      return;
    }
    let reply;
    if (online) {
      try {
        const response = await fetch("/api/watch", {
          method: "POST",
          headers: tutorHeaders(),
          body: JSON.stringify({
            text,
            scene,
            history: history.map(({ text, scene, answer }) => ({
              text,
              scene,
              answer,
            })),
          }),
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
    const { answer, action } =
      reply ||
      (demo
        ? { answer: demo.answer, action: "none" }
        : localAnswer(text, scene, history));
    const steps =
      isCommand(text) && reply?.steps?.length
        ? reply.steps
        : localSteps(text, scene.part);
    const record =
      steps.length && !reply?.steps?.length
        ? "已收到本地演示指令，实际进度以当前场景为准。"
        : answer;
    history.push({ text, answer: record, action, scene });
    if (history.length > 4) history.shift();
    if (demo) {
      remember({ op: "question", model: "M01", text });
      panel.close();
      execute(
        demo.steps,
        reply ? "在线 AI" : online ? "本地回退" : "本地讲解",
        answer,
      );
      return;
    }
    input.value = "";
    input.placeholder = "继续追问…";
    if (steps.length) {
      if (inline) tutor.reset();
      panel.close();
      execute(steps, reply?.steps?.length ? "在线 AI" : "本地指令");
      return;
    }
    const facts=describe(scene).energy;
    const energyQuestion=facts&&/动力储备|还能走|停表|耗尽|续航|发条.*(?:收紧|释放|卷|松)|上链|不走|停了|不动/.test(text);
    basis.textContent = energyQuestion
      ? "提问时读数 · "+facts.状态+" · "+facts.动力储备+" · 剩余 "+facts.模拟剩余
      : "原理推演 · 讲解供参考";
    remember({ op: "question", model: "M01", text });
    el("asked").textContent = text;
    el("answer").textContent = answer;
    requestAnimationFrame(() => {
      panel.scrollTop = panel.scrollHeight;
    });
    if(energyQuestion && !scene.t && !facts.手动暂停){
      const empty=!scene.energy.reserve;
      el("observe").textContent=empty?"重新上链一圈　→":"观察发条收放　→";
      el("observe").hidden=false;
      el("observe").onclick=()=>{
        panel.close();
        operate({op:empty?"wind":"barrel"});
      };
    } else if (action !== "none") {
      el("observe").textContent = "观察" + topics[action][0] + "　→";
      el("observe").hidden = false;
      el("observe").onclick = () => {
        panel.close();
        onObserve(action);
      };
    }
    if (inline) {
      const observe=el("observe");
      const label=action==="power"&&!energyQuestion ? "查看动力传递过程" : observe.textContent.replace(/\s*→$/, "");
      tutor.reply(answer,observe.hidden?[]:[[label,()=>observe.click()]],
        reply?"在线 AI":online?"离线回退":"离线讲解");
    }
  };
  return open;
}
