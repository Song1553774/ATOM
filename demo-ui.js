import { courses, sceneAt, makeSequence } from "./demo-course.js";
import { createSteps } from "./stroke.js";

const $ = (id) => document.getElementById(id);
const two = (v) => String(v).padStart(2, "0");
const label = (el, v) => {
  if (el.textContent !== v) el.textContent = v;
};
const reduced = matchMedia("(prefers-reduced-motion:reduce)");
const playIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5 19 12 8 19Z"/></svg>';
const pauseIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>';

export function installDemo({ keys, enter, apply, leave, practice, strokes, cylinder = () => 1 }) {
  const root = document.createElement("div");
  root.setAttribute("role", "region");
  root.id = "dtPanel";
  root.hidden = true;
  root.setAttribute("aria-label", "分步演示");
  root.innerHTML = `
 <div id="dtField">
   <div id="dtPair"><b>正常燃烧</b><b>模拟失火</b></div>
   <button id="dtDot" type="button" hidden></button>
 </div>
 <div id="dtBar">
   <div class="dtChooser"><b></b><i></i><select aria-label="选择分步演示"></select></div>
   <button id="dtExit" aria-label="结束分步演示"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>返回</button>
 </div>
 <div id="dtPane">
   <div id="dtText">
    <div id="dtMeta"><span></span><i></i><b></b></div>
    <div id="dtLead"></div>
    <div id="dtCopy" aria-live="polite"><h2></h2><p></p></div>
    <button id="dtHint"><span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M1 12h4m14 0h4M12 1v4m0 14v4"/></svg><b></b></span><em></em></button>
    <small id="dtDetail"></small>
   </div>
   <div id="dtReview" hidden>
    <div class="dtOverline">回顾　/　试着判断</div><h2></h2>
    <div id="dtAnswers"><button></button><button></button></div>
    <p role="status"></p>
    <div id="dtActions"><button id="dtAgain">回看关键步骤</button><button id="dtPractice"></button></div>
   </div>
 </div>
 <div id="dtDock">
   <div id="dtChapters" aria-label="章节"></div>
   <div id="dtTools">
     <button id="dtPrev" aria-label="上一步"><svg viewBox="0 0 24 24"><path d="M6 5v14M18 5 9 12l9 7Z"/></svg></button>
     <button id="dtPlay"></button>
     <button id="dtNext" aria-label="下一步"><svg viewBox="0 0 24 24"><path d="M18 5v14M6 5l9 7-9 7Z"/></svg></button>
     <button id="dtReplay">重看本步</button>
     <label id="dtSeek"><input type="range" min="0" max="1000" value="0" aria-label="本步进度"><output></output></label>
     <button id="dtSpeed">0.5× 慢放</button>
     <button id="dtHold">每步暂停</button>
     <button id="dtReverse"></button>
   </div>
 </div>`;
  document.body.append(root);
  const choose = root.querySelector("select"),
    slider = root.querySelector("input");
  const copy = $("dtCopy"),
    pane = $("dtPane"),
    chapters = $("dtChapters"),
    answers = [...$("dtAnswers").children];
  const dot = $("dtDot"),
    field = $("dtField");
  const set = (id, v) => {
    const b = $(id);
    if (b.getAttribute("aria-pressed") !== String(v)) b.setAttribute("aria-pressed", v);
  };
  let steps, key, course, rows, row, flip, review, reading, resume, previous, n, compact, position;
  for (const k of keys) choose.add(new Option(courses[k].name, k));
  if (strokes) choose.add(new Option("四冲程", "strokes"));
  function start(k, index = 0) {
    if (!keys.includes(k)) return;
    if (!steps) {
      n = cylinder();
      previous = document.activeElement;
      compact = document.body.matches(".crowning,.inLab");
      enter(k);
      root.hidden = false;
      document.body.classList.add("dtMode");
    }
    key = k;
    course = courses[k];
    root.dataset.route = k;
    choose.value = k;
    choose.disabled = compact;
    label(root.querySelector(".dtChooser b"), course.model);
    document.body.dataset.demo = k;
    $("dtPair").hidden = k !== "fault";
    $("dtReverse").hidden = !course.returning;
    setup(false, index, 0, true);
    $("dtPlay").focus({ preventScroll: true });
  }
  function setup(reverse, index = 0, f = 0, play = true) {
    flip = reverse;
    rows = makeSequence(key, flip);
    const old = steps;
    steps = createSteps(rows.length, key === "power" ? 5 : key === "fault" ? 5.7 : 5.4, 1.1);
    steps.speed = old?.speed ?? 1;
    steps.hold = old?.hold ?? reduced.matches;
    chapters.replaceChildren();
    const names = [...new Set(rows.map((r) => r.chapter))];
    for (const [i, name] of names.entries()) {
      const b = document.createElement("button"),
        no = document.createElement("span");
      label(no, two(i + 1));
      b.append(no, name);
      b.dataset.name = name;
      b.onclick = () => go(rows.findIndex((r) => r.chapter === name));
      chapters.append(b);
    }
    label($("dtLead"), flip ? course.returning : course.question);
    label($("dtReverse"), flip ? "切回拆解" : "逆向回装");
    go(index, f, play);
  }
  function go(i, f = 0, play = true) {
    steps.go(i);
    steps.seek(f);
    steps.playing = play;
    row = null;
    reading = review = false;
    refresh();
  }
  function finish() {
    if (!steps) return;
    steps = null;
    root.hidden = true;
    document.body.classList.remove("dtMode");
    delete document.body.dataset.demo;
    leave(key);
    if (previous?.isConnected && previous.offsetWidth) previous.focus({ preventScroll: true });
  }
  function seeReview() {
    review = true;
    reading = false;
    const q = course.quiz;
    label($("dtReview").querySelector("h2"), q[0]);
    answers.forEach((b, i) => {
      label(b, q[1 + i]);
      b.removeAttribute("aria-pressed");
    });
    label($("dtReview").querySelector("p"), "");
    label($("dtPractice"), (compact ? "返回实验" : course.practice) + "　→");
    refresh();
  }
  function showInfo() {
    if (reading) {
      reading = false;
      steps.playing = resume;
    } else {
      resume = steps.playing;
      reading = true;
      steps.playing = false;
    }
    refresh();
  }
  function refresh() {
    const { index, fraction, playing, finished, hold, speed } = steps;
    if (row !== rows[index] || reading !== root.classList.contains("reading")) {
      row = rows[index];
      pane.scrollTop = 0;
      dot.hidden = true;
      dot.setAttribute("aria-label", "认识" + row.name);
      $("dtHint").setAttribute("aria-label", reading ? "返回本步" : "认识" + row.name);
      label($("dtMeta").firstElementChild, two(index + 1) + " / " + two(rows.length));
      label(
        $("dtMeta").lastElementChild,
        (course.returning ? (flip ? "回装 · " : "拆解 · ") : "") + row.chapter,
      );
      label(copy.querySelector("h2"), reading ? row.name : row.title);
      label(copy.querySelector("p"), reading ? row.fact : row.why);
      label($("dtHint").querySelector("em"), reading ? "返回本步讲解　→" : row.watch);
      if (!reduced.matches)
        copy.animate(
          [
            { opacity: 0, transform: "translateY(7px)" },
            { opacity: 1, transform: "translateY(0)" },
          ],
          { duration: 320, easing: "cubic-bezier(.2,.8,.25,1)" },
        );
    }
    root.classList.toggle("review", review);
    $("dtReview").hidden = !review;
    $("dtText").hidden = review;
    root.classList.toggle("reading", reading);
    if (review) dot.hidden = true;
    label(
      $("dtHint").querySelector("b"),
      reading ? (resume ? "继续观察" : "返回本步") : "观察　" + row.name,
    );
    set("dtHint", reading);
    set("dtSpeed", speed < 1);
    set("dtHold", hold);
    for (const b of chapters.children) {
      const active = !review && b.dataset.name === row.chapter;
      if (b.getAttribute("aria-pressed") !== String(active)) b.setAttribute("aria-pressed", active);
    }
    const play = $("dtPlay");
    const action = review ? "重播" : finished ? "看回顾" : playing ? "暂停" : "继续";
    if (play.textContent !== action) play.innerHTML = (playing ? pauseIcon : playIcon) + action;
    if ($("dtPrev").disabled !== (index === 0)) $("dtPrev").disabled = index === 0;

    $("dtNext").setAttribute("aria-label", index === rows.length - 1 ? "进入回顾" : "下一步");
    const v = Math.round(fraction * 1000);
    slider.value = v;
    slider.style.setProperty("--done", v / 10 + "%");
    label(root.querySelector("output"), Math.round(fraction * 100) + "%");
    position = sceneAt(key, row, fraction, n);
    label($("dtDetail"), position.detail);
    apply(key, row, position, fraction, n);
  }
  function toggle() {
    if (review) return go(0);
    if (steps.finished) return seeReview();
    reading = false;
    steps.toggle();
    refresh();
  }
  function advance() {
    if (steps.index === rows.length - 1) {
      steps.seek(1);
      seeReview();
    } else go(steps.index + 1);
  }
  function reverse() {
    const end = review || steps.finished;
    if (steps.index === 0 && steps.fraction === 0) return setup(!flip);
    setup(!flip, rows.length - 1 - steps.index, end ? 0 : 1 - steps.fraction, end || steps.playing);
  }
  $("dtReverse").onclick = reverse;
  $("dtHint").onclick = dot.onclick = showInfo;
  $("dtExit").onclick = finish;
  $("dtPlay").onclick = toggle;
  $("dtPrev").onclick = () => go(steps.index - 1);
  $("dtNext").onclick = advance;
  $("dtReplay").onclick = () => go(steps.index);
  $("dtSpeed").onclick = () => {
    steps.speed = steps.speed === 1 ? 0.5 : 1;
    refresh();
  };
  $("dtHold").onclick = () => {
    steps.hold = !steps.hold;
    refresh();
  };
  $("dtAgain").onclick = () => {
    setup(false, course.quiz[6]);
    $("dtPlay").focus();
  };
  $("dtPractice").onclick = () => {
    const was = key;
    finish();
    if (!compact) practice(was, n);
  };
  answers.forEach(
    (b, i) =>
      (b.onclick = () => {
        answers.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        const q = course.quiz;
        label($("dtReview").querySelector("p"), i === q[3] ? "答对了！" + q[4] : q[5]);
      }),
  );
  slider.oninput = () => {
    reading = false;
    steps.seek(+slider.value / 1000);
    refresh();
  };
  choose.onchange = () => {
    if (choose.value === "strokes") {
      finish();
      strokes();
    } else start(choose.value);
  };
  document.addEventListener(
    "keydown",
    (e) => {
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
        e.stopImmediatePropagation();
        if (reading) showInfo();
        else finish();
        return;
      }
      if ([choose, slider].includes(e.target) || review) return;
      if (e.key === "ArrowLeft" && steps.index > 0) {
        e.preventDefault();
        go(steps.index - 1);
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        advance();
      }
    },
    true,
  );
  document.addEventListener(
    "click",
    (e) => {
      if (!steps || root.contains(e.target) || e.target.closest("#full,#screen")) return;
      if (e.target.closest("button,a")) finish();
    },
    true,
  );
  return {
    start,
    finish,
    field,
    get active() {
      return !!steps;
    },
    tick(dt) {
      if (!steps?.playing || document.hidden) return;
      steps.tick(dt);
      if (steps.finished && !steps.hold) seeReview();
      else refresh();
    },
    mark(x, y) {
      dot.hidden = review || !Number.isFinite(x + y) || x < 0.035 || x > 0.965 || y < 0.05 || y > 0.95;
      if (!dot.hidden) {
        dot.style.left = x * 100 + "%";
        dot.style.top = y * 100 + "%";
      }
    },
  };
}
