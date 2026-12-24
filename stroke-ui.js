import { explanations, createSteps, lessonPose } from "./stroke.js";
import { createStrokeScene } from "./stroke-scene.js";
import { colors } from "./engine.js";

const $ = (id) => document.getElementById(id);
const text = (node, value) => {
  if (node.textContent !== value) node.textContent = value;
};
const two = (n) => String(n).padStart(2, "0");
const glossary = [
  [
    "进气门",
    "像一扇入口的小门。它打开时，新鲜气体能进来。压缩和做功时必须关好，气体才不会从入口跑掉。",
  ],
  ["排气门", "像房间的出风口。排气时它打开，活塞往上推，把燃烧后的废气送出去。"],
  ["活塞", "就是气缸里上下滑动的银色圆柱，像针筒里的推杆。往下，气体的空间变大。往上，空间变小。"],
  ["连杆", "这根可以摆动的短杆把活塞和曲轴连起来。做功时活塞推它，其余三个冲程由曲轴带着它动。"],
  ["曲轴", "像自行车的脚踏曲柄，连杆的下端绕着轴心转。曲轴每转半圈，活塞就走完一个冲程。"],
];

export function strokeGuide({ renderer, scene, move: engine, enter, leave, redraw, teachCylinder }) {
  const root = document.createElement("div");
  root.id = "strokeGuide";
  root.hidden = true;
  root.setAttribute("role", "region");
  root.setAttribute("aria-label", "V12 分步演示");
  root.innerHTML = `
   <div id="sgCard">
     <div class="sgMeta"><span id="sgCylinder"></span><span id="sgCount"></span></div>
     <div id="sgCopy">
       <div aria-live="polite"><strong id="sgStage"></strong><h2 id="sgTitle"></h2></div>
       <p id="sgTakeaway"></p>
       <ol id="sgBeats">${[1, 2, 3].map((i) => "<li><span>" + i + "</span><div><b></b><p></p></div></li>").join("")}</ol>
     </div>
     <div id="sgPart" hidden>
       <strong>暂停观察</strong><h2></h2><p></p>
       <button id="sgBack">返回本步讲解 →</button>
     </div>
     <div id="sgReview" hidden>
       <strong id="sgSummary"></strong>
       <h2>哪一步靠燃烧出力？</h2>
       <p>两边的活塞都在下行，哪边是燃气在推？</p>
       <div class="sgAnswers"><button>左边 · 进气</button><button>右边 · 做功</button></div>
       <p id="sgFeedback" role="status"></p>
       <button id="sgCompare">对比回放 · 进气与做功</button>
       <button id="sgLab">去做失火实验 →</button>
     </div>
   </div>
   <span id="sgHelp">点击图中名称，暂停看零件作用</span>
   <button id="sgClose" aria-label="停止演示" title="停止演示，返回模型 (Esc)">×　返回模型</button>
   <div id="sgTransport">
     <div id="sgTabs" aria-label="选择冲程"></div>
     <div id="sgRow">
       <button id="sgPrev">上一步</button>
       <button id="sgPlay"></button>
       <button id="sgNext">下一步</button>
       <button id="sgReplay" title="从头播放当前冲程">↻ 重看本步</button>
       <span id="sgMatch">同一气缸 · 两次下行的中点</span>
       <label id="sgScrub"><input type="range" min="0" max="1000" value="0" aria-label="当前冲程进度"><output></output></label>
       <button id="sgSpeed" aria-pressed="false">0.5× 慢放</button>
       <button id="sgHold" aria-pressed="false">每步暂停</button>
     </div>
   </div>`;
  document.body.append(root);
  const marks = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  marks.id = "sgMarks";
  marks.setAttribute("aria-label", "单缸零件，点选暂停并查看作用");
  const cues = glossary.map(([name], i) => {
    const g = document.createElementNS(marks.namespaceURI, "g");
    g.innerHTML =
      '<path/><circle r="3.5"/><rect fill="transparent"/><text dy=".35em">' + name + "</text>";
    const caption = g.lastElementChild;
    caption.setAttribute("tabindex", "0");
    caption.setAttribute("role", "button");
    caption.setAttribute("aria-label", "认识" + name);
    g.onclick = () => inspect(i);
    g.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        inspect(i);
      }
    };
    marks.append(g);
    return g;
  });
  const pair = document.createElement("div");
  pair.id = "sgPair";
  pair.innerHTML = "<span>进气门开 · 活塞 ↓</span><span>气门全关 · 活塞 ↓</span>";
  $("stage").append(marks, pair);
  const buttons = $("sgTabs"),
    slider = $("sgScrub").querySelector("input");
  const beats = [...$("sgBeats").children],
    answers = [...root.querySelectorAll(".sgAnswers button")];
  let steps,
    list,
    cylinder,
    pose,
    draw,
    previous,
    initial,
    focus,
    review = false,
    part = -1,
    resume = false;
  function inspect(i) {
    if (review || !steps) return;
    if (part === i) return back();
    if (part < 0) resume = steps.playing;
    steps.playing = false;
    part = i;
    text($("sgPart").querySelector("h2"), glossary[i][0]);
    text($("sgPart").querySelector("p"), glossary[i][1]);
    refresh();
  }
  function back() {
    part = -1;
    steps.playing = resume;
    refresh();
  }
  $("sgBack").onclick = back;
  const hasQuiz = () => list.includes("进气") && list.includes("做功");
  function showQuiz() {
    review = true;
    part = -1;
    text($("sgFeedback"), "");
    for (const b of answers) b.removeAttribute("aria-pressed");
  }
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function choose(i) {
    if (!steps) return;
    review = false;
    part = -1;
    steps.go(i);
    refresh();
  }
  function start(stages, n, subject) {
    initial = stages;
    focus = subject;
    cylinder = n;
    previous = document.activeElement;
    enter(n);
    root.hidden = false;
    document.body.classList.add("strokeMode");
    build(stages, { speed: 1, hold: reduced.matches });
    $("sgPlay").focus({ preventScroll: true });
  }
  function build(sequence, { speed, hold } = steps) {
    list = sequence;
    steps = createSteps(list.length);
    Object.assign(steps, { speed, hold });
    buttons.replaceChildren();
    list.forEach((name, i) => {
      const b = document.createElement("button");
      const number = document.createElement("span");
      number.textContent = two(i + 1);
      b.append(number, name);
      b.onclick = () => choose(i);
      buttons.append(b);
    });
    const comparing = hasQuiz() && new Set(list).size !== 4;
    text(
      $("sgCylinder"),
      "V12　/　" + two(cylinder) + " 缸 · " + (comparing ? "对比回放" : "单缸剖面"),
    );
    text($("sgSummary"), comparing ? "对比回顾 · 进气与做功" : "四个冲程，曲轴转两圈");
    choose(0);
  }
  function stop(restore = false) {
    if (!steps) return;
    steps = null;
    root.hidden = true;
    document.body.classList.remove("strokeMode");
    leave();
    if (restore) {
      const target = previous?.isConnected && previous.offsetWidth ? previous : $("ask");
      target.focus({ preventScroll: true });
    }
  }
  function refresh() {
    if (!steps) return;
    const { index, fraction, playing, finished, hold, speed } = steps;
    const name = list[index],
      info = explanations[name];
    pose = lessonPose(cylinder, name, fraction);
    const beat = fraction < 0.26 ? 0 : fraction < 0.77 ? 1 : 2;
    const accent = colors[pose.stage];
    if (root.dataset.stage !== name || root.dataset.focus !== (focus || "")) {
      root.dataset.focus = focus || "";
      root.style.setProperty("--sgHue", accent);
      marks.style.setProperty("--sgHue", accent);
      root.dataset.stage = name;
      text($("sgStage"), name + "冲程");
      text($("sgTitle"), info.title);
      const valveLesson = focus === "camDetail" && (name === "进气" || name === "排气");
      text(
        $("sgTakeaway"),
        valveLesson ? "看上方的凸轮。它压开气门，转过后弹簧把气门推回去。" : info.takeaway,
      );
      beats.forEach((li, i) => {
        text(li.querySelector("b"), info.beats[i][0]);
        text(li.querySelector("p"), info.beats[i][1]);
      });
    }
    if ($("sgCopy").hidden !== (review || part >= 0) || $("sgReview").hidden === review) {
      $("sgCopy").hidden = review || part >= 0;
      $("sgPart").hidden = part < 0;
      $("sgReview").hidden = !review;
      $("sgHelp").hidden = review || part >= 0;
      root.classList.toggle("reviewing", review);
      marks.setAttribute("aria-hidden", String(review));
      cues.forEach((g) => g.lastElementChild.setAttribute("tabindex", review ? "-1" : "0"));
      $("sgCard").scrollTop = 0;
    }
    if (marks.dataset.part !== String(part)) {
      marks.dataset.part = String(part);
      cues.forEach((g, i) => g.lastElementChild.setAttribute("aria-pressed", String(i === part)));
    }
    text($("sgCount"), review ? "回顾" : two(index + 1) + " / " + two(list.length));
    beats.forEach((li, i) => {
      const v = i < beat ? "past" : i === beat ? "current" : "next";
      if (li.dataset.state !== v) li.dataset.state = v;
    });
    [...buttons.children].forEach((b, i) => {
      const status = String(!review && i === index);
      if (b.getAttribute("aria-pressed") !== status) b.setAttribute("aria-pressed", status);
    });
    const prev = $("sgPrev"),
      next = $("sgNext");
    if (prev.disabled !== (index === 0)) prev.disabled = index === 0;
    if (next.disabled !== (index === list.length - 1)) next.disabled = index === list.length - 1;
    for (const [id, value] of [
      ["sgSpeed", speed < 1],
      ["sgHold", hold],
    ]) {
      const b = $(id);
      if (b.getAttribute("aria-pressed") !== String(value)) b.setAttribute("aria-pressed", value);
    }
    let control = fraction === 1 ? "▶ 继续" : "▶ 播放";
    if (playing) control = "Ⅱ 暂停";
    else if (review) control = "↻ 重播全程";
    else if (finished) control = hasQuiz() ? "看回顾" : "↻ 重播";
    text($("sgPlay"), control);
    slider.value = Math.round(fraction * 1000);
    slider.style.setProperty("--sgDone", fraction * 100 + "%");
    text($("sgScrub").querySelector("output"), Math.round(fraction * 180) + "° / 180°");
    redraw(pose.angle);
  }
  function play() {
    part = -1;
    if (steps.finished) {
      if (!review && hasQuiz()) {
        showQuiz();
        refresh();
      } else build(initial);
    } else {
      steps.toggle();
      refresh();
    }
  }
  $("sgPlay").onclick = play;
  $("sgPrev").onclick = () => choose(steps.index - 1);
  $("sgNext").onclick = () => choose(steps.index + 1);
  $("sgReplay").onclick = () => choose(steps.index);
  $("sgSpeed").onclick = () => {
    steps.speed = steps.speed === 1 ? 0.5 : 1;
    refresh();
  };
  $("sgHold").onclick = () => {
    steps.hold = !steps.hold;
    refresh();
  };
  $("sgClose").onclick = () => stop(true);
  slider.oninput = () => {
    review = false;
    part = -1;
    steps.seek(+slider.value / 1000);
    refresh();
  };
  $("sgLab").onclick = () => {
    stop();
    teachCylinder(cylinder);
  };
  $("sgCompare").onclick = () => {
    build(["进气", "做功"]);
    $("sgPlay").focus({ preventScroll: true });
  };
  answers.forEach(
    (b, i) =>
      (b.onclick = () => {
        answers.forEach((x) => x.setAttribute("aria-pressed", x === b));
        text(
          $("sgFeedback"),
          i === 0
            ? "左边在吸气，是曲轴带着活塞向下。再看看右边的金色箭头。"
            : "答对了！右边的燃气推着活塞做功。左边靠曲轴的惯性和其他缸接力，活塞也能向下走。",
        );
      }),
  );
  document.addEventListener("keydown", (e) => {
    if (
      !steps ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.isComposing ||
      document.querySelector("dialog[open]")
    )
      return;
    if (e.key === "Escape") {
      e.preventDefault();
      if (part >= 0) back();
      else stop(true);
      return;
    }
    if (e.target === slider || review) return;
    if (e.key === "ArrowRight" && steps.index < list.length - 1) {
      e.preventDefault();
      choose(steps.index + 1);
    }
    if (e.key === "ArrowLeft" && steps.index > 0) {
      e.preventDefault();
      choose(steps.index - 1);
    }
  });
  function paint(aspect) {
    draw ??= createStrokeScene(renderer, scene, engine);
    if (review) return draw.compare(pose, cylinder);
    const height = draw(pose, cylinder, aspect);
    const width = marks.clientWidth,
      h = marks.clientHeight,
      scale = h / height;
    const X = (x) => width / 2 + x * scale,
      Y = (y) => h / 2 + (1.68 - y) * scale;
    const move = (i, label, sign, x, y, end, active = false) => {
      const g = cues[i],
        [path, circle, hit, caption] = g.children;
      const a = X(x),
        b = Y(y),
        d = Y(end),
        margin = Math.min(width * 0.29, Math.max(71, width * 0.15));
      const c = sign < 0 ? margin : width - margin;
      path.setAttribute(
        "d",
        "M" + a + " " + b + " L" + (a + sign * scale * 0.55) + " " + d + " H" + c,
      );
      circle.setAttribute("cx", a);
      circle.setAttribute("cy", b);
      hit.setAttribute("x", sign < 0 ? 0 : c - 4);
      hit.setAttribute("y", d - 20);
      hit.setAttribute("width", margin + 4);
      hit.setAttribute("height", 40);
      caption.setAttribute("x", c + sign * 8);
      caption.setAttribute("y", d);
      caption.setAttribute("text-anchor", sign < 0 ? "end" : "start");
      text(caption, label);
      g.classList.toggle("lit", active && part < 0);
    };
    const { intake, exhaust, pin, z, y, power } = pose;
    const down = pose.stage % 2 === 0;
    const arrow = steps.fraction === 0 || steps.fraction === 1 ? "" : down ? " ↓" : " ↑";
    move(
      0,
      "进气门 " + (intake > 0.00001 ? "开" : "关"),
      -1,
      -0.3,
      3.23 - intake,
      3.46,
      intake > 0.00001,
    );
    move(
      1,
      "排气门 " + (exhaust > 0.00001 ? "开" : "关"),
      1,
      0.3,
      3.23 - exhaust,
      3.46,
      exhaust > 0.00001,
    );
    move(2, "活塞" + arrow, 1, 0.41, pin + 0.08, 2.13, true);
    move(3, "连杆", -1, z * 0.5, (pin + y) * 0.5, 1, power || focus === "rodDetail");
    move(4, "曲轴 ↻", 1, 0.11, 0, -0.12, power);
  }
  return {
    start,
    stop,
    get active() {
      return !!steps;
    },
    tick(dt) {
      if (!steps || !steps.playing || document.hidden) return;
      steps.tick(dt);
      if (steps.finished && !steps.hold && hasQuiz()) showQuiz();
      refresh();
    },
    paint,
  };
}
