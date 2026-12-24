// Exercise the service gallery with intercepted responses. No network access.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { resolve } from "node:path";
const browser = await chromium.launch({ channel: "msedge" });
const base = "http://127.0.0.1:4173";
const errors = [],
  requests = [];
try {
  const p = await browser.newPage({
    viewport: { width: 1366, height: 768 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(45000);
  p.on("pageerror", (e) => errors.push(e.message));
  let release;
  const late = new Promise((r) => (release = r));
  await p.route("**/*", async (r) => {
    const request = r.request(),
      url = new URL(request.url());
    if (url.origin !== base) {
      errors.push("unexpected network");
      return r.abort();
    }
    const page = { "/atom": "online", "/": "V12", "/watch": "M01" }[
      url.pathname
    ];
    if (page)
      return r.fulfill({
        path: resolve("dist/ATOM-" + page + ".html"),
        contentType: "text/html",
      });
    if (url.pathname === "/api/academy") {
      requests.push(request.postDataJSON());
      if (requests.length === 1) return r.fulfill({ status: 204 });
      if (requests.length === 2)
        return r.fulfill({ json: { focus: "execute", answer: "越权内容" } });
      if (requests.length === 3) await new Promise((r) => setTimeout(r, 4300));
      if (requests.length === 4) await late;
      return r.fulfill({ json: { focus: "mark" } }).catch(() => {});
    }
    if (request.method() !== "GET")
      errors.push(request.method() + " " + url.pathname);
    return r.fulfill({ status: 204 });
  });
  await p.goto(base + "/atom#challenge");
  const click = (id) => p.click("#pr-" + id);
  await click("yes");
  for (let i = 0; i < 4; i++) await click("sample");
  for (const reason of ["pin", "pulse", "pin"]) {
    await click(reason);
    await click("coach");
    await p.waitForFunction(() =>
      document.querySelector("#prTip")?.textContent.startsWith("本地回退"),
    );
    assert.doesNotMatch(await p.innerText("#prPanel"), /越权内容/);
    assert.equal(
      await p.locator("#pr-coach:enabled").count(),
      1,
      "manual retry after local fallback",
    );
  }
  await Promise.all([p.waitForRequest("**/api/academy"), click("coach")]);
  await click("burn");
  release();
  await p.waitForSelector("#pr-crossZero");
  await click("crossZero");
  await click("no");
  await click("sample");
  await p.waitForSelector("#pr-sample:enabled");
  assert.match(await p.innerText("#prMeter"), /1 缸/);
  assert.doesNotMatch(await p.innerText("#prPanel"), /在线 AI 选题|越权内容/);
  await p.click("#prExit");
  await p.waitForSelector("#probeRoom", { state: "hidden" });
  assert.equal(await p.locator("iframe").count(), 0);
  assert.deepEqual(
    requests.map((r) => r.mistake),
    ["pin", "pulse", "pin", "pin"],
  );
  assert.ok(
    requests.every(
      (r) => Object.keys(r).sort().join() === "kind,mistake,model",
    ),
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS no key, bad focus, four-second timeout, manual retry, stale hint, optional 1-cylinder transfer, no writes",
  );
} finally {
  await browser.close();
}
