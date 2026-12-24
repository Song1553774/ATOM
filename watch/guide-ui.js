import { analysis, clearAnalysis } from "../analysis-ui.js";
import { requestAI } from "../ai-fetch.js";
import {homeTutor} from "../home-tutor.js";
import {tutorAtlas} from "../tutor-atlas.js";
import {courses} from "../demo-course.js";
import {
  remember,
  tutorHeaders,
  memoryIntent,
  memoryReply,
} from "../memory-client.js";
import { isCommand, localSteps } from "./directives.js";
import { crownCommand } from "./crown.js";
import { describe, parts } from "./context.js";
import { rate } from "./motion.js";
import { topics, validGuide, localAnswer, suggestions } from "./guide.js";

export function installGuide(snapshot, onObserve, execute, operate, slow, model) {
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
  let request, scene, selectedDemo, activeTrace;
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
  }
  function resetResult() {
    clearAnalysis(el("answer"));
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
    activeTrace?.cancel();
    request?.abort();
    request = null;
  }
  const tutor = homeTutor({
    watch: true, online, form, input, cancel,
    clear: () => el("clearChat").click(),
    demo: () => execute(["film"]),
    suggestions(part) {
      if (!part) return [
        ["动力从哪里来？"], ["摆轮为什么会振动？"],
        ["带我拆解这枚腕表", () => execute(["film"])],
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
  const atlas=tutorAtlas({watch:true,...model});
  panel.addEventListener("close",()=>{if(!panel.open)atlas.clear()});
  function open(part = null) {
    const draft=panel.open&&!request ? input.value : "";
    cancel();
    tutor.reset();
    scene = snapshot(part);
    part=scene.part;
    const ctx = describe(scene);
    const crown=scene.crown || part==="crown";
    const route=crown?"crown":!part||["barrel","centre","third","fourth","escape","fork","bal","spring","mainspring","small"].includes(part)?"power":"watch";
    atlas.configure({
      id:crown?"crown":part||"barrel",
      name:scene.crown?"表冠实验":part?parts[part][0]:"腕表问答",
      copy:crown?"柄轴把表冠的转动传给机芯。\n按入后正转上链，拉出一档调时。":ctx.fact||"发条盒把储存的能量传给轮系。\n跟着齿轮，看看动力怎样传到指针。",
      demo:crown?"演示上链与调时":route==="power"?"演示动力传递":"演示腕表拆装",
      count:courses[route].rows.length,canZoom:!!part&&!scene.crown&&model.canZoom(),
      placeholder:part&&!scene.crown?null:"输入问题或演示指令",
      action:()=>{panel.close();model.start(route);}
    });
    atlas.menu.replaceChildren();
    el("sceneNote").textContent = ctx.summary;
    el("examples").replaceChildren();
    el("commandHint").textContent = scene.crown ? "试试「观察发条」「把动力耗尽」「重新上链」或「调到下午三点半」。" : part
      ? "选择带演示的问题，导师会切换镜头并高亮相关零件。"
      : "直接输入操作指令会执行演示，提问只讲解。";
    for (const [i,item] of (scene.crown ? [] : suggestions(part)).entries()) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.demo = part;
      button.textContent = item.question;
      if(i===0)button.className="atExtra";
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
    const energy=scene.t>0&&scene.energy?.reserve>0?"还有动力，为什么停表了？":energyQuestions[0];
    for (const [i,q] of (scene.crown ? [...energyQuestions,"现在调了多少分钟？","为什么调时不停秒？","展示离合轮","调到下午三点半","开始表冠实验"] : part
      ? [energy,"现在是哪一步？", "高亮它并讲解"]
      : [
          "动力从哪里来？",
          "现在是哪一步？",
          "拆到70%并高亮夹板",
          "切到摆轮微距并高亮摆轮",
          "播放完整拆装演示",
          "开始表冠实验",
          ...energyQuestions,
        ]).entries()) {
      const button = document.createElement("button");
      button.textContent = q;
      button.onclick = () => {
        if (request) return;
        const draft=input.value;
        input.value = q;
        form.requestSubmit();
        if(draft)input.value=draft;
      };
      (i<(part&&!scene.crown?1:2)?el("examples"):atlas.menu).append(button);
    }
    // Keep the original one-part camera demonstration in the actions menu.
    const extra=el("examples").querySelector(".atExtra");
    if(extra){
      const shortcut=document.createElement("button");
      shortcut.textContent=extra.textContent+" · 演示";
      shortcut.onclick=()=>extra.click();
      atlas.menu.prepend(shortcut);
    }
    resetResult();
    input.value=draft;
    atlas.reset();
    if(!panel.open)panel.show();
    renderHistory();
    atlas.archive();
    el("dismiss").focus({preventScroll:true});
  }
  el("clearChat").onclick = () => {
    cancel();
    history.length = 0;
    resetResult();
    renderHistory();
    atlas.reset();
    input.focus();
  };
  el("dismiss").onclick = () => panel.close();
  panel.onclose = ()=>{if(!panel.open)cancel()};
  document.addEventListener("keydown",ev=>{
    if(panel.open&&ev.key==="Escape"&&!ev.defaultPrevented&&!ev.isComposing&&!document.querySelector("dialog:modal")){
      ev.preventDefault();panel.close();el("guide").focus();
    }
  });
  form.onsubmit = async (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text || request) return;
    const inline = tutor.inline;
    scene=snapshot(inline ? tutor.part : scene.part);
    const snapshotInfo = describe(scene);
    el("sceneNote").textContent=snapshotInfo.summary;
    const command=crownCommand(text);
    if(command){
      history.push({text,answer:"已收到表冠操作指令，结果以模型为准。",scene,action:"none"});
      if(history.length>4)history.shift();
      panel.close();
      operate(command);
      if (!el("crownLab").hidden) {
        const trace = analysis(el("labTip"));
        trace.add("指令来源","本机表冠指令 · "+text);
        trace.add("初始状态",snapshotInfo.summary);
        trace.finish("选择操作",({
          quiz:"一圈挑战",pull:"拉出调时",push:"按回上链",drain:"加速耗尽",
          barrel:"发条特写",full:"上满发条",wind:"上链一圈",path:"查看传动路径",
          turn:"调整 "+command.minutes+" 分钟",set:"调至指定时间"
        })[command.op]);
      }
      return;
    }
    const demo = selectedDemo;
    const current = (request = new AbortController());
    if (inline) tutor.begin(text);
    basis.textContent = "";
    el("send").disabled = true;
    input.readOnly = true;
    renderHistory();
    if(!inline){atlas.archive();atlas.respond();}
    el("asked").textContent = text;
    el("answer").textContent = "";
    el("observe").hidden = true;
    el("source").textContent = "正在查阅机芯资料…";
    const trace = activeTrace = analysis(inline ? document.querySelector("#homeTutor .htAnswer") : el("answer"), !inline);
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
      trace.finish("查阅档案", intent.op === "save" ? "学习偏好保存请求" : "学习记录查询请求");
      if (inline) tutor.reply(reply, [], "本机档案");
      return;
    }
    const facts = snapshotInfo.energy;
    trace.add("读取机芯", snapshotInfo.stage+" · "+Math.round(scene.t*100)+"% · "+(facts?.状态 || (scene.running?"走时中":"已暂停")));
    if (facts) trace.add("动力储备",facts.动力储备+" · 模拟剩余 "+facts.模拟剩余);
    if (scene.crown) trace.add("表冠档位",scene.crown.setting?"调时档":"上链档");
    if (scene.part) trace.add("当前零件",snapshotInfo.selected);
    let reply;
    if (online) {
      try {
        const response = await requestAI("/api/watch", {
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
        },trace);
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
    const { answer, action, lead, body, after } =
      reply ||
      (demo
        ? { answer: demo.answer, action: "none" }
        : localAnswer(text, scene, history));
    const steps =
      isCommand(text) && reply?.steps?.length
        ? reply.steps
        : localSteps(text, scene.part);
    if (action !== "none") trace.add("匹配主题",topics[action][0]);
    if (action === "gear" || action === "power")
      trace.add("齿比换算","二轮每圈 "+Math.round(1/Math.abs(rate[1]))+" 秒 · 四轮每圈 "+Math.round(1/Math.abs(rate[3]))+" 秒");
    if (action === "balance") trace.add("节拍换算","2.5 次振荡/秒 × 2 = 5 次释放/秒");
    if (demo || steps.length) {
      trace.add("编排演示",(demo?.steps || steps).length+" 步 · "+(demo?"关联零件":"操作指令"));
    }
    if (reply) trace.finish("格式校验","讲解和动作字段通过检查",true);
    else if (action === "none" && !steps.length && !demo)
      trace.finish("本地匹配",answer.startsWith("我可以介绍")?"未匹配到明确主题":scene.crown?"表冠与机芯状态":"机芯状态与走时规则");
    else trace.finish();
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
      trace.collapse();
      trace.mount(el("directTitle"));
      return;
    }
    input.value = "";
    input.placeholder = "继续追问…";
    if (steps.length) {
      panel.close();
      execute(steps, reply?.steps?.length ? "在线 AI" : "本地指令");
      trace.collapse();
      if (!el("director").hidden) trace.mount(el("directTitle"));
      if (inline) tutor.reset();
      return;
    }
    const energyQuestion=facts&&/动力储备|还能走|停表|耗尽|续航|发条.*(?:收紧|释放|卷|松)|上链|不走|停了|不动/.test(text);
    basis.textContent = energyQuestion
      ? "提问时读数 · "+facts.状态+" · "+facts.动力储备+" · 剩余 "+facts.模拟剩余
      : "原理推演 · 讲解供参考";
    remember({ op: "question", model: "M01", text });
    el("asked").textContent = text;
    el("answer").textContent = answer;
    if(!inline){
      const ctx=describe(scene);
      if(lead){
        const heading=document.createElement("strong");
        heading.textContent=lead;
        el("answer").replaceChildren(heading,body);
      }
      atlas.respond(facts?[["提问时的动力储备",facts.动力储备],
        [scene.t>0?(scene.reverse?"回装步骤":"拆解步骤"):"提问时的状态",scene.t>0?ctx.stage:facts.状态]]:[], after);
      if(lead){
        el("observe").hidden=false;
        el("observe").textContent="怎么给这枚表上链？";
        el("observe").onclick=()=>{input.value="怎么给这枚表上链？";form.requestSubmit()};
      }
    }
    requestAnimationFrame(() => {
      panel.scrollTop = panel.scrollHeight;
    });
    if(energyQuestion && !scene.t && !facts.手动暂停){
      const empty=!scene.energy.reserve;
      el("observe").textContent=empty?"重新上链一圈":"观察发条收放";
      el("observe").hidden=false;
      el("observe").onclick=()=>{
        panel.close();
        operate({op:empty?"wind":"barrel"});
      };
    } else if (action !== "none") {
      el("observe").textContent = "观察" + topics[action][0];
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
