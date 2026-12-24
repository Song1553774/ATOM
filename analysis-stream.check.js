import { chromium } from "playwright-core";
import { observedAI } from "./ai-observation.js";
import { fixture } from "./account-fixture.js";
import assert from "node:assert/strict";
import { once } from "node:events";

const cleanup = [],
  errors = [];
const chunk = (content, finish_reason = null) =>
  "data: " +
  JSON.stringify({
    model: "mock-stream",
    choices: [
      { delta: { content, reasoning_content: "never-visible" }, finish_reason },
    ],
  }) +
  "\n\n";
let stream;
const { base } = await fixture(
  { after: (fn) => cleanup.push(fn) },
  true,
  (body, res) => {
    if (!body.stream) {
      res.end(
        JSON.stringify({
          choices: [
            {
              finish_reason: "stop",
              message: { content: '{"answer":"兼容旧版"}' },
            },
          ],
        }),
      );
      return;
    }
    stream = res;
    res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8" });
    res.write(chunk('{"answer":"模拟讲解，'));
  },
);
function finish(tail) {
  stream.end(
    chunk(tail) +
      chunk("", "stop") +
      'data: {"choices":[],"usage":{"total_tokens":42}}\n\ndata: [DONE]\n\n',
  );
}
try {
  const browser = await chromium.launch({
    channel: "msedge",
    args: ["--enable-unsafe-swiftshader"],
  });
  cleanup.push(() => browser.close());
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => errors.push(e.message));
  for (const watch of [false, true]) {
    await p.goto(base + (watch ? "/watch" : "/"));
    await p.waitForSelector(
      watch ? "#view[data-time]" : "#stage[data-section]",
    );
    await p.click(watch ? "#guide" : "#ask");
    const input = p.locator(watch ? "#query" : "#question");
    const ask = async () => {
      await input.fill(watch ? "摆轮为什么会振动？" : "曲轴为什么要有配重？");
      await input.press("Enter");
      await p
        .locator(".atAnswer .aiDraft")
        .filter({ hasText: "模拟讲解，" })
        .waitFor();
      assert.equal(await p.textContent("#answer"), "");
    };
    const firstResponse = p.waitForResponse(
      watch ? "**/api/watch" : "**/api/plan",
    );
    await ask();
    const part = watch
      ? "游丝提供回复力，摆轮靠惯性越过平衡位置"
      : "配重随曲轴旋转，能抵消一部分不平衡力";
    stream.write(chunk(part));
    await p.locator(".aiDraft").filter({ hasText: part }).waitFor();
    await p.screenshot({
      path: "dist/analysis-stream-" + (watch ? "M01" : "V12") + ".png",
    });
    stream.write(chunk(" <b>文本</b>"));
    await p.locator(".aiDraft").filter({ hasText: "<b>文本</b>" }).waitFor();
    assert.equal(await p.locator(".aiDraft b").count(), 0);
    assert.doesNotMatch(
      await p.innerText(".atAnswer"),
      /never-visible|[{}]|"answer"/,
    );
    finish(watch ? '。","action":"none"}' : '。"}');
    await p.locator("#answer").filter({ hasText: part }).waitFor();
    const observed = await observedAI(await firstResponse);
    assert.equal(observed.headers["x-atom-tokens"], "42");
    assert.equal(observed.data.answer, await p.textContent("#answer"));
    assert.equal(await p.locator(".aiDraft:visible").count(), 0);
    assert.match(await p.innerText(".atAnswer .aiState"), /在线 AI/);
    if (!watch)
      assert.match(await p.textContent("#sourceMeta"), /mock-stream.*42 tok/);
    await ask();
    finish(watch ? '","action":"invalid"}' : '","tool":{"action":"invalid"}}');
    await p.locator('.atAnswer [data-mode="fallback"]').waitFor();
    assert.doesNotMatch(await p.textContent(".atAnswer"), /模拟讲解|invalid/);
    assert.match(await p.textContent("#answer"), watch ? /游丝/ : /配重/);
    await ask();
    stream.end(chunk("断流"));
    await p.locator('.atAnswer [data-mode="fallback"]').waitFor();
    assert.doesNotMatch(await p.textContent(".atAnswer"), /模拟讲解|断流/);
    await ask();
    const disconnected = once(stream, "close");
    await p.click(watch ? "#dismiss" : "#hideAI");
    await Promise.race([
      disconnected,
      p.waitForTimeout(3000).then(() => {
        throw Error("Request not aborted");
      }),
    ]);
    assert.equal(await p.locator(".aiDraft:visible").count(), 0);
    console.log(
      watch ? "M01" : "V12",
      "draft before completion, validation, fallback and cancellation passed",
    );
  }
  const send = (path, data, streaming = true) =>
    fetch(base + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: base,
        ...(streaming ? { Accept: "application/x-ndjson" } : {}),
      },
      body: JSON.stringify(data),
    });
  const legacy = await send(
    "/api/plan",
    { text: "曲轴", n: 1, ctx: { angle: 90 } },
    false,
  );
  assert.equal((await legacy.json()).answer, "兼容旧版");
  const structured = await send("/api/academy", { kind: "watch", seconds: 4 });
  finish('不得显示"}');
  const events = await structured.text();
  assert.match(events, /receiving.*\n.*validating/);
  assert.doesNotMatch(events, /模拟讲解|不得显示|never-visible/);
  assert.deepEqual(errors, []);
  console.log("legacy API and structured selection without preview passed");
} finally {
  stream?.destroy();
  for (const fn of cleanup.reverse()) await fn();
}
