const gallery = document.getElementById("gallery");
const viewer = document.getElementById("viewer");
const loading = document.getElementById("loading");
const statusLine = document.getElementById("status");
const full = document.getElementById("full");
const models = {
  v12: { label: "V12 动力实验室", path: "/" },
  m01: { label: "M01 手动机械腕表", path: "/watch" },
};
let current = null;
let experimentRequested = false;
let transfer = null;
let practice = null;
function startPractice({route,model,cylinder}){
  practice={route,cylinder};
  location.hash=model.toLowerCase();
}
document.getElementById("begin").onclick = () => {
  experimentRequested = true;
  location.hash = "v12";
};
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
 @media(max-width:1099px){#modelNav strong{display:none!important}}
 @media(max-width:850px){#modelNav{gap:8px}#modelNav button,#modelNav button+button{font-size:12px;gap:3px;padding-block:3px}#modelNav button+button{padding-left:8px}}
 @media(max-width:355px){#modelNav button+button{display:none}}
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
  control(
    other,
    other.toUpperCase() + " →",
    "",
    "切换至" + models[other].label,
  );
  const brand = doc.createElement("strong");
  brand.innerHTML = gallery.querySelector("h1 svg").outerHTML + "ATOM";
  brand.style.cssText = "display:flex;align-items:center;gap:9px;font:700 21px Arial;letter-spacing:3px";
  brand.querySelector("svg").style.cssText = "width:29px;height:29px;color:#ff8039;stroke-width:2.2";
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
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let playRequest = 0;
function finish() {
  playRequest++;
  video.pause();
  intro.close();
}
function audioMode(muted) {
  video.muted = muted;
  sound.textContent = muted ? "开启声音" : "静音";
}
async function showIntro(manual) {
  const request = ++playRequest;
  intro.showModal();
  audioMode(!manual);
  video.currentTime = 0;
  try {
    // Allow layout and the first paint to settle before starting the media
    // clock. Keep manual replay inside the user gesture for audible playback.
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
intro.oncancel = finish;
video.onerror = finish;
video.onended = () => {
  if (reduced.matches) return finish();
  const fade = intro.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: 480,
  });
  fade.onfinish = () => {
    if (video.ended) finish();
  };
};
function route() {
  if (intro.open) finish();
  const key = location.hash.slice(1);
  // One document at a time, so a hidden model cannot keep running a render loop.
  viewer.inert = true;
  viewer.replaceChildren();
  if (!Object.hasOwn(models, key)) {
    viewer.hidden = loading.hidden = true;
    gallery.hidden = false;
    document.title = "ATOM · 万物解构";
    if (current)
      document.getElementById(current + "Link").focus({ preventScroll: true });
    current = null;
    return;
  }
  current = key;
  const exercise = practice;
  practice=null;
  const topic = transfer?.to === key ? transfer.topic : null;
  transfer = null;
  const enterLab = experimentRequested && key === "v12";
  experimentRequested = false;
  const model = models[key];
  document.title = "ATOM · " + model.label;
  gallery.hidden = true;
  viewer.hidden = loading.hidden = false;
  statusLine.textContent = "正在载入 " + model.label;
  const frame = document.createElement("iframe");
  frame.title = model.label;
  frame.allowFullscreen = true;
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
    function ready() {
      if (!frame.isConnected) return;
      if (doc.getElementById(key === "m01" ? "loading" : "error")?.hidden) {
        viewer.inert = false;
        loading.hidden = true;
        frame.focus();
        frame.contentWindow.atomTransfer = (topic) => {
          if (!frame.isConnected || !["power", "rhythm"].includes(topic)) return;
          transfer = {topic, to: key === "m01" ? "v12" : "m01"};
          location.hash = transfer.to;
        };
        if (topic) frame.contentWindow.atomStudy(topic);
        if (enterLab) doc.getElementById("lab").click();
        if(exercise){
          const {route,cylinder}=exercise;
          if(["motion","rhythm","repeat"].includes(route)){
            doc.getElementById("lab").click();
            if (cylinder) frame.contentWindow.ATOMLab.command({action:"select",n:cylinder%12+1});
            doc.getElementById("startLesson").click();
            doc.querySelector('#topics [data-goal="'+route+'"]').click();
          }else frame.contentWindow.atomPractice(route,cylinder);
        }
      } else if (performance.now() - start > 30000) fail();
      else requestAnimationFrame(ready);
    }
    ready();
  };
  if (pages) frame.srcdoc = pages[key];
  else frame.src = model.path;
  viewer.append(frame);
}
window.addEventListener("hashchange", route);
route();
if (!location.hash && !reduced.matches) showIntro(false);
