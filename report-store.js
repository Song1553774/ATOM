import {
  createStore,
  delMany,
  get,
  promisifyRequest,
  setMany,
} from "idb-keyval";
import { summary } from "./report-compare.js";

const store = createStore("atom-reports-v1", "reports");
const session = document.documentElement.dataset.atomSession;
const host = window.frameElement?.closest("#viewer") ? parent : window;
const anonymousChallenge = window.frameElement?.hasAttribute("data-challenge");
let personal;

async function owner() {
  const current = host.atomReportAccount?.();
  if (current && (host === window || current.session === session))
    return current.user ? "account/" + current.user.email : "guest";
  if (!session && !document.getElementById("accountButton")) return "guest";
  if (session && personal) return personal;
  const res = await fetch("/api/memory", {
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw Error();
  const data = await res.json();
  if (session && (data.session !== session || !data.user)) throw Error();
  const name = data.user ? "account/" + data.user.email : "guest";
  if (session) personal = name;
  return name;
}

export async function library() {
  const key = await owner();
  const card = (id) => [key, "card", id],
    full = (id) => [key, "full", id];
  return {
    guest: key === "guest",
    all: () =>
      store("readonly", (s) =>
        promisifyRequest(s.getAll(IDBKeyRange.bound(card(""), card("\uffff")))),
      ),
    read: (id) => get(full(id), store),
    remove: (id) => delMany([card(id), full(id)], store),
    write: (entry, info) =>
      setMany(
        [
          [card(entry.id), info],
          [full(entry.id), entry],
        ],
        store,
      ),
  };
}

// Keep the transaction in the gallery document when a model frame is replaced.
export async function persist(entry, sourceSession) {
  try {
    if (
      window.atomReportAccount &&
      window.atomReportAccount()?.session !== sourceSession
    )
      throw Error();
    const db = await library();
    if (entry.kind === "engine") {
      const { current, sessions } = entry.snap.records;
      const records = {
        current,
        sessions: sessions.filter((item) => item.id === current),
      };
      entry = { ...entry, snap: { ...entry.snap, records } };
    }
    const info = summary(entry);
    try {
      await db.write(entry, info);
      return "已保存到本机";
    } catch (error) {
      if (!entry.image || error.name !== "QuotaExceededError") throw error;
      await db.write({ ...entry, image: null }, info);
      return "已保存读数，空间不足未存画面";
    }
  } catch {
    return "保存失败，请检查浏览器存储或登录状态";
  }
}

// One working copy per run. A viewed or completed report is sealed. The next
// deliberate experiment change starts a new record; the animation clock does not.
export function recorder(kind, capture) {
  let id,
    timer,
    dirty = false,
    sealed = false;
  const writer = host.atomPersistReport || persist;
  function save(explicit = false) {
    clearTimeout(timer);
    id ??= crypto.getRandomValues(new Uint32Array(4)).join("-");
    const entry = { ...capture(explicit), kind, id };
    dirty = false;
    const saved = anonymousChallenge
      ? Promise.resolve("挑战模式不留存")
      : writer(entry, session);
    if (!explicit)
      saved.then((status) => {
        if (status === "已保存到本机" || document.hidden) return;
        const toast = document.createElement("div");
        toast.setAttribute("role", "status");
        toast.textContent = status;
        toast.style.cssText =
          "position:fixed;z-index:1000;bottom:12px;left:50%;transform:translateX(-50%);padding:12px;color:#ffcca0;background:#18212c;border-radius:8px;font-size:14px;pointer-events:none";
        (document.querySelector("dialog[open]") || document.body).append(toast);
        setTimeout(() => toast.remove(), 4500);
      });
    return { entry, saved };
  }
  function flush() {
    if (dirty) save();
  }
  function change() {
    if (anonymousChallenge) return;
    if (sealed) id = null;
    sealed = false;
    dirty = true;
    clearTimeout(timer);
    timer = setTimeout(flush, 900);
  }
  function complete() {
    if (anonymousChallenge) return;
    clearTimeout(timer);
    if (!sealed) save();
    sealed = true;
  }
  function end() {
    flush();
    id = null;
    sealed = false;
  }
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) flush();
  });
  return {
    change,
    complete,
    end,
    view() {
      const result = save(true);
      sealed = true;
      return result;
    },
  };
}
