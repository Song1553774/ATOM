const gallery = document.getElementById("gallery");
const viewer = document.getElementById("viewer");
const loading = document.getElementById("loading");
const statusLine = document.getElementById("status");
const full = document.getElementById("full");
const models = {
  v12: {
    label: "V12 动力实验室",
    path: "/",
    name: "十二缸发动机",
    category: "POWERTRAIN LAB",
    specs: "60° 夹角　·　自然吸气　·　四冲程",
    question: ["失火了，", "活塞还会动吗"],
  },
  m01: {
    label: "M01 手动机械腕表",
    path: "/watch",
    name: "手动机械腕表",
    category: "MECHANICAL WATCH",
    specs: "Ø 42 mm　·　2.5 Hz　·　手动上链",
    question: ["没有电池，", "它为什么会走"],
  },
};
let current = null;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let transfer = null;
let practice = null;
function startPractice({ route, model, cylinder }) {
  practice = { route, cylinder };
  location.hash = model.toLowerCase();
}
const byId = (id) => document.getElementById(id);
const detail = gallery.querySelector(".detail");
const collection = gallery.querySelector(".collection");
const swap = byId("switch");
const back = byId("return");
const match = byId("match");
let entry = null;
function openModel(action) {
  const key = gallery.dataset.scene;
  entry = { key, action };
  location.hash = key;
}
byId("begin").onclick = () => openModel("lab");
byId("demo").onclick = () => openModel("demo");
function displayScene(key, delay = 0) {
  const home = key === "home";
  const model = models[key];
  gallery.dataset.scene = key;
  collection.inert = !home || gallery.hasAttribute("data-lab");
  gallery.querySelector(".copy").inert = !home;
  replay.hidden = !home;
  detail.inert = home;
  detail.hidden = false;
  back.hidden = swap.hidden = home;
  document.title = home ? (gallery.hasAttribute("data-lab") ? "ATOM · 双机实验室" : "ATOM · 万物解构") : "ATOM · " + model.label;
  if (home) return;
  const other = key === "v12" ? "m01" : "v12";
  swap.href = "#show-" + other;
  swap.querySelector("b").textContent = other.toUpperCase();
  swap.querySelector("span").textContent = models[other].name;
  byId("explore").href = "#" + key;
  byId("category").textContent = model.category;
  byId("code").textContent = key.toUpperCase();
  byId("name").textContent = model.name;
  byId("specs").textContent = model.specs;
  byId("question")
    .querySelectorAll("span")
    .forEach((line, i) => (line.textContent = model.question[i]));
  if (!reduced.matches) {
    Array.from(detail.children).forEach((item, i) => {
      item.getAnimations().forEach((a) => a.cancel());
      item.animate(
        [
          { opacity: 0, transform: "translateY(18px)" },
          { opacity: 1, transform: "none" },
        ],
        {
          duration: 430,
          delay: delay + i * 48,
          easing: "cubic-bezier(.22,.6,.24,1)",
          fill: "backwards",
        },
      );
    });
  }
}
// Keep the offline master and both matches out of the HTML media loader.
// Only decode the chosen clip. Replays reuse its document-scoped blob URL.
const parsed =
  document.readyState === "loading"
    ? new Promise((resolve) =>
        document.addEventListener("DOMContentLoaded", resolve, { once: true }),
      )
    : Promise.resolve();
function attachClip(clip) {
  if (clip.hasAttribute("src")) return;
  const source = byId("film-" + clip.dataset.film);
  let bytes;
  if (Uint8Array.fromBase64) bytes = Uint8Array.fromBase64(source.textContent);
  else {
    const binary = atob(source.textContent);
    bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  }
  clip.src = URL.createObjectURL(new Blob([bytes], { type: "video/mp4" }));
  source.remove();
}
let stopMatch;
const seenMatch = new Set();
// Decode the two directions normally. Hand the stage back only once the
// matching endpoint is in place. A stale media event cannot change routes.
function playMatch(to, commit, done) {
  if (reduced.matches) {
    commit();
    done();
    return;
  }
  const clip = byId("to-" + to);
  for (const v of match.querySelectorAll("video")) v.hidden = v !== clip;
  let committed = false,
    fade,
    timeout;
  function reveal() {
    if (!committed) {
      committed = true;
      commit();
    }
  }
  function stop(cancel = false) {
    if (stopMatch !== stop) return;
    stopMatch = null;
    clearTimeout(timeout);
    clip.onended =
      clip.onerror =
      clip.onloadeddata =
      clip.onseeked =
      clip.ontimeupdate =
        null;
    clip.pause();
    fade?.cancel();
    match.close();
    if (!cancel) {
      reveal();
      done();
    }
  }
  stopMatch = stop;
  match.oncancel = (ev) => {
    ev.preventDefault();
    stop();
  };
  byId("skipSwitch").onclick = () => stop();
  match.classList.remove("closeup");
  clip.playbackRate = seenMatch.has(to) ? 2.25 : 1;
  // Present the decoded endpoint before starting the clock. Creating a
  // full-screen composited layer during playback can drop the first frames.
  // Recover a stalled decoder without truncating a transition that is advancing.
  function guardPlayback() {
    clearTimeout(timeout);
    timeout = setTimeout(() => stop(), 5200);
  }
  function cue() {
    if (stopMatch !== stop || match.open || clip.seeking || clip.readyState < 2)
      return;
    guardPlayback();
    match.showModal();
    fade = match.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 145 });
    fade.onfinish = () => {
      if (stopMatch === stop) clip.play().catch(() => stop());
    };
  }
  clip.ontimeupdate = () => {
    if (clip.currentTime > 0 && !clip.paused) guardPlayback();
    const fraction = clip.currentTime / clip.duration;
    match.classList.toggle("closeup", fraction > 0.025 && fraction < 0.69);
    if (fraction > 0.3) reveal();
  };
  clip.onended = () => {
    seenMatch.add(to);
    reveal();
    fade = match.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 190,
      fill: "forwards",
    });
    fade.onfinish = () => stop();
  };
  clip.onerror = () => stop();
  guardPlayback();
  clip.onloadeddata = clip.onseeked = cue;
  parsed
    .then(() => {
      if (stopMatch !== stop) return;
      clip.preload = "auto";
      attachClip(clip);
      clip.currentTime = 0;
      cue();
    })
    .catch(() => {
      if (stopMatch === stop) stop();
    });
}
reduced.addEventListener("change", () => {
  if (reduced.matches) stopMatch?.();
});
function showGallery(key, live) {
  const from = live || gallery.dataset.scene;
  gallery.hidden = false;
  if (live && !reduced.matches) {
    gallery.dataset.scene = live;
    gallery.getBoundingClientRect();
    gallery.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280 });
  }
  if (key === "home") {
    displayScene(key);
    if (from !== "home") byId(from + "Link").focus({ preventScroll: true });
    return;
  }
  const focus = () => {
    byId("question").focus({ preventScroll: true });
    prime(key, from !== key);
  };
  if (!live && from !== "home" && from !== key) {
    playMatch(key, () => displayScene(key), focus);
  } else {
    displayScene(key, live ? 0 : 385);
    focus();
  }
}
document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape" && location.hash === "#experiments" && !document.querySelector("dialog[open]")) {
    location.hash = "home";
    return;
  }
  if (ev.key === "Escape" && viewer.classList.contains("crossing")) {
    viewer.querySelector("iframe")?.contentWindow.atomSkipTravel?.();
    return;
  }
  if (
    ev.key === "Escape" &&
    !gallery.hidden &&
    !gallery.inert &&
    !document.querySelector("dialog[open]") &&
    !back.hidden
  )
    location.hash = "home";
});

full.hidden = !document.fullscreenEnabled;
full.onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
document.onfullscreenchange = () => {
  full.querySelector("span").textContent = document.fullscreenElement
    ? "退出全屏"
    : "全屏";
};
function wireNavigation(doc, key) {
  const header = doc.querySelector("header");
  const other = key === "m01" ? "v12" : "m01";
  const bar = doc.createElement("div");
  bar.id = "modelNav";
  const css = doc.createElement("style");
  css.textContent = `
 #modelNav{display:flex;align-items:center;gap:13px;pointer-events:auto;white-space:nowrap}
 #modelNav button{font:500 14px "Segoe UI","Microsoft YaHei",sans-serif;letter-spacing:.06em;color:#f2f4f6;display:flex;gap:8px;align-items:center;border:0;border-radius:0;background:none;padding:8px 0}
 #modelNav button+button{padding-left:14px;border-left:1px solid #ffffff37;color:#c4cdd4;font-size:13px}
 #modelNav button:hover{color:#f7bd8e}
 #modelNav svg{width:16px;height:16px;stroke:currentColor;stroke-width:1.7;fill:none}
 @media(max-width:1290px){#modelNav strong{display:none!important}}
 @media(max-width:1000px){#modelNav{gap:8px}#modelNav button,#modelNav button+button{font-size:12px;gap:3px;padding-block:3px}#modelNav button+button{padding-left:8px}}
 @media(max-width:355px){#modelNav button:last-child{display:none}}
 `;
  doc.head.append(css);
  function control(target, text, icon, title) {
    const btn = doc.createElement("button");
    btn.type = "button";
    btn.title = title + "，离开后当前演示将重置";
    btn.innerHTML = icon;
    btn.append(text);
    btn.onclick = () => (location.hash = target);
    bar.append(btn);
  }
  control(
    "home",
    "模型库",
    '<svg aria-hidden="true" viewBox="0 0 20 20"><path d="M2 2h6v6H2zM12 2h6v6h-6zM2 12h6v6H2zM12 12h6v6h-6z"/></svg>',
    "返回模型库",
  );
  control("show-" + key, "详情", "", "回到模型详情");
  control("case-"+key[0],"诊断","","带入公开条件做诊断");
  const goCase=bar.lastElementChild;
  goCase.id="modelCase";
  goCase.onclick=()=>{const f=doc.defaultView;
   window.dispatchEvent(new CustomEvent("atomCase",{detail:key==="v12"?{model:"V",cylinder:f.ATOMLab?.read()?.target||1}:{model:"M",...f.atomPublicClock?.()}}));
   location.hash="case-"+key[0];
  };
  control(
    other,
    other.toUpperCase() + " →",
    "",
    "切换至" + models[other].label,
  );
  const brand = doc.createElement("strong");
  brand.innerHTML = gallery.querySelector("h1 svg").outerHTML + "ATOM";
  brand.style.cssText =
    "display:flex;align-items:center;gap:9px;font:700 21px Arial;letter-spacing:3px";
  brand.querySelector("svg").style.cssText =
    "width:29px;height:29px;color:#ff8039;stroke-width:2.2";
  bar.prepend(brand);
  if (key === "m01") header.querySelector(".brand").replaceWith(bar);
  else {
    header
      .querySelectorAll(":scope > svg,:scope > strong,:scope > span")
      .forEach((node) => node.remove());
    header.prepend(bar);
  }
}
const intro = document.getElementById("intro");
const video = intro.querySelector("video");
const sound = document.getElementById("sound");
const replay = document.getElementById("replay");
let playRequest = 0;
function finish() {
  playRequest++;
  video.pause();
  intro.close();
  gallery.classList.remove("opening");
}
function audioMode(muted) {
  video.muted = muted;
  sound.textContent = muted ? "开启声音" : "静音";
}
async function showIntro(manual) {
  const request = ++playRequest;
  intro.showModal();
  if (!reduced.matches) gallery.classList.add("opening");
  audioMode(true);
  try {
    await parsed;
    if (request !== playRequest) return;
    attachClip(video);
    video.currentTime = 0;
    // Allow layout and the first paint to settle before starting the media
    // clock. A replay also starts muted until the sound control is used.
    if (!manual) {
      video.preload = "auto";
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      if (request !== playRequest) return;
    }
    await video.play();
  } catch {
    if (request === playRequest) finish();
  }
}
sound.onclick = () => audioMode(!video.muted);
replay.onclick = () => showIntro(true);
document.getElementById("skip").onclick = finish;
byId("introLab").onclick = () => {
  finish();
  location.hash = "experiments";
};
intro.oncancel = finish;
video.onerror = finish;
video.onended = () => {
  if (reduced.matches) return finish();
  const fade = intro.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: 320,
  });
  fade.onfinish = () => {
    if (video.ended) finish();
  };
};
// Give the detail transition its first paint, then prime the selected model. The child
// suspends its frame loop after the first draw until the user commits.
let warmPaint,
  warmTimer,
  prepared = null,
  leaving = false;
// Keep the large JS payload out of srcdoc's attribute and HTML parsers.
let portableV12;
function v12Document(html) {
  if (portableV12) return portableV12;
  const start = html.lastIndexOf("<script>");
  const end = html.lastIndexOf("</" + "script>");
  if (start < 0 || end <= start) return html;
  if (typeof URL.createObjectURL !== "function") return html;
  const script = new Blob([html.slice(start + 8, end)], {
    type: "text/javascript",
  });
  const url = URL.createObjectURL(script);
  portableV12 =
    html.slice(0, start) + '<script src="' + url + '">' + html.slice(end);
  return portableV12;
}
function makeFrame(key) {
  const frame = document.createElement("iframe");
  frame.title = models[key].label;
  frame.allowFullscreen = true;
  if (pages)
    frame.srcdoc = key === "v12" ? v12Document(pages[key]) : pages[key];
  else frame.src = models[key].path;
  return frame;
}
function prime(key, entering) {
  cancelAnimationFrame(warmPaint);
  clearTimeout(warmTimer);
  if (reduced.matches || navigator.connection?.saveData) return;
  function start() {
    if (
      location.hash !== "#show-" + key ||
      document.hidden ||
      current ||
      prepared ||
      match.open ||
      document.querySelector("dialog[open]")
    )
      return;
    const frame = makeFrame(key);
    prepared = { frame, key };
    frame.dataset.warm = "";
    frame.onload = () => (frame.dataset.loaded = "");
    viewer.inert = true;
    viewer.hidden = false;
    viewer.append(frame);
  }
  // On the way back, allow the old context to retire and the user to
  // return to the hall without starting a second engine immediately.
  if (entering && key === "v12") {
    warmPaint = requestAnimationFrame(() => {
      warmTimer = setTimeout(start, 160);
    });
  } else warmTimer = setTimeout(start, 850);
}
function plateBounds(key) {
  return gallery
    .querySelector(key === "v12" ? ".engine img" : ".watch img")
    .getBoundingClientRect();
}
function returnDetail(key, frame) {
  leaving = true;
  viewer.inert = true;
  viewer.classList.add("crossing");
  gallery.hidden = false;
  gallery.inert = true;
  gallery.classList.add("preparing");
  gallery.dataset.scene = key;
  const doc = frame.contentDocument;
  const lab = doc.body.matches(".inLab,.crowning");
  const finish = () => {
    if (!frame.isConnected || !leaving) return;
    leaving = false;
    current = null;
    mount("show-" + key);
  };
  const dissolve = () => {
    if (!frame.isConnected || !leaving) return;
    const fade = frame.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 285,
      fill: "forwards",
    });
    fade.onfinish = finish;
  };
  // An arbitrary exploded or isolated pose cannot safely retrace a full
  // assembly. Dissolve those views to the exhibit instead of snapping parts.
  if (
    (doc.querySelector("#view[data-links='false']") && !lab) ||
    doc.querySelector(
      "#procedure:not([hidden]),#view:not([data-t='0']),#inspection:not([hidden]),dialog[open]",
    ) ||
    doc.body.matches(".comparing") ||
    (doc.body.matches(".sectioned") && !lab)
  ) {
    dissolve();
  } else {
    frame.contentWindow.atomTravel(plateBounds(key), true, lab, (state) => {
      if (state === "done") dissolve();
    });
  }
  setTimeout(finish, 4600);
}
function route() {
  stopMatch?.(true);
  if (intro.open) finish();
  cancelAnimationFrame(warmPaint);
  clearTimeout(warmTimer);
  const key = location.hash.slice(1);
  const frame = viewer.querySelector("iframe");
  if (
    current &&
    key === "show-" + current &&
    !reduced.matches &&
    !viewer.inert &&
    frame?.contentWindow.atomTravel
  ) {
    returnDetail(current, frame);
    return;
  }
  leaving = false;
  if (current && current !== key && Object.hasOwn(models, key) && !transfer) {
    // Replace the outgoing WebGL document under the macro shot so its last
    // frame cannot flash back into view as the movie fades.
    playMatch(
      key,
      () => mount(key),
      () => {
        if (loading.hidden) viewer.querySelector("iframe")?.focus();
      },
    );
    return;
  }
  mount(key);
}
function mount(key) {
  // One document at a time, so a hidden model cannot keep running a render loop.
  viewer.inert = true;
  const cached = prepared?.key === key ? prepared.frame : null;
  prepared = null;
  viewer.classList.remove("crossing", "preroll");
  if (!cached) viewer.replaceChildren();
  if (!Object.hasOwn(models, key)) {
    viewer.hidden = loading.hidden = true;
    gallery.inert = false;
    gallery.classList.remove("preparing");
    const scene =
      key === "show-v12" || key === "show-m01" ? key.slice(5) : "home";
    const lab = key === "experiments" || key.startsWith("case-");
    const switched = gallery.hasAttribute("data-lab") !== lab;
    gallery.toggleAttribute("data-lab", lab);
    showGallery(scene, current);
    if (switched && scene === "home" && (key === "experiments" || key === "home" || !key)) {
      if (!reduced.matches) {
        const lever = byId(lab ? "leaveLab" : "enterLab").querySelector(".lever i");
        lever.animate((lab ? [0, 104, 100] : [100, -4, 0]).map(x => ({transform: "translateX("+x+"%)"})), {
          duration: 248, easing: "cubic-bezier(.26,.7,.3,1)",
        });
        const panel = gallery.querySelector(lab ? ".gdHome" : ".collection");
        panel.animate([{ opacity: 0, translate: "0 7px" }, { opacity: 1, translate: "none" }], {
          duration: 260, easing: "ease-out",
        });
      }
      byId(lab ? "leaveLab" : "enterLab").focus({preventScroll:true});
    }
    current = null;
    return;
  }
  const fromDetail =
    !current && gallery.dataset.scene === key && !gallery.hidden;
  current = key;
  const exercise = practice;
  practice = null;
  const topic = transfer?.to === key ? transfer.topic : null;
  transfer = null;
  const action = entry?.key === key ? entry.action : null;
  entry = null;
  const model = models[key];
  document.title = "ATOM · " + model.label;
  gallery.dataset.scene = key;
  gallery.classList.add("preparing");
  gallery.inert = true;
  gallery.hidden = false;
  viewer.hidden = loading.hidden = false;
  statusLine.textContent = "正在载入 " + model.label;
  const frame = cached || makeFrame(key);
  delete frame.dataset.warm;
  const transition =
    fromDetail && !reduced.matches && action !== "demo" && !exercise && !topic;
  if (transition && key === "v12" && action === "lab")
    viewer.classList.add("preroll");
  const fail = () => {
    if (frame.isConnected)
      statusLine.textContent = "模型未能载入，请检查 WebGL 2 支持后重试";
  };
  frame.onerror = fail;
  frame.onload = () => {
    if (!frame.isConnected) return;
    const doc = frame.contentDocument;
    if (!doc?.querySelector("header")) return fail();
    wireNavigation(doc, key);
    const start = performance.now();
    // Start the V12 layout as soon as its handlers exist. Compilation and
    // painting of the lab controls can overlap. atomTravel still gates the
    // actual handoff on completed WebGL draws.
    const directLab =
      transition &&
      action === "lab" &&
      key === "v12" &&
      typeof frame.contentWindow.atomTravel === "function" &&
      !!frame.contentWindow.ATOMLab;
    const watchdog = directLab ? setTimeout(fail, 30000) : undefined;
    function ready() {
      if (!frame.isConnected) return;
      if (
        directLab ||
        doc.getElementById(key === "m01" ? "loading" : "error")?.hidden
      ) {
        const reveal = () => {
          if (!frame.isConnected || !viewer.inert) return;
          viewer.inert = false;
          viewer.classList.remove("crossing");
          gallery.hidden = true;
          gallery.inert = false;
          gallery.classList.remove("preparing");
          loading.hidden = true;
          frame.focus();
        };
        frame.contentWindow.atomTransfer = (topic) => {
          if (!frame.isConnected || !["power", "rhythm"].includes(topic))
            return;
          transfer = { topic, to: key === "m01" ? "v12" : "m01" };
          location.hash = transfer.to;
        };
        if (transition && frame.contentWindow.atomTravel) {
          viewer.classList.add("preroll");
          frame.contentWindow.atomTravel(
            plateBounds(key),
            false,
            action === "lab",
            (state) => {
              if (!frame.isConnected) return;
              if (state === "ready") {
                clearTimeout(watchdog);
                loading.hidden = true;
                viewer.classList.replace("preroll", "crossing");
                frame.animate([{ opacity: 0 }, { opacity: 1 }], {
                  duration: 295,
                  easing: "ease-in-out",
                });
              } else reveal();
            },
          );
        } else {
          reveal();
          if (!reduced.matches)
            viewer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
        }
        if (topic) frame.contentWindow.atomStudy(topic);
        if (action === "lab")
          doc.getElementById(key === "v12" ? "lab" : "enterCrown").click();
        if (action === "demo") doc.querySelector("#homeTutor .htDemo").click();
        if (exercise) {
          const { route, cylinder } = exercise;
          if (["motion", "rhythm", "repeat"].includes(route)) {
            doc.getElementById("lab").click();
            if (cylinder)
              frame.contentWindow.ATOMLab.command({
                action: "select",
                n: (cylinder % 12) + 1,
              });
            doc.getElementById("startLesson").click();
            doc.querySelector('#topics [data-goal="' + route + '"]').click();
          } else frame.contentWindow.atomPractice(route, cylinder);
        }
      } else if (performance.now() - start > 30000) fail();
      else requestAnimationFrame(ready);
    }
    ready();
  };
  if (!cached) viewer.append(frame);
  else if (frame.hasAttribute("data-loaded")) frame.onload();
}
window.addEventListener("hashchange", route);
route();
for (const [id, name] of [["caseV", "engine"], ["caseM", "watch"]]) {
  byId(id).querySelector(".gdArt").append(gallery.querySelector("." + name + " img").cloneNode());
}
if (!location.hash && !reduced.matches) showIntro(false);
