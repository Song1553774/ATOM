import test from "node:test";
import assert from "node:assert/strict";
import { plan, watchPlan } from "./assistant-server.js";
import { readCompletion } from "./ai-stream.js";
import { readAI, requestAI } from "./ai-fetch.js";

const event = (content, reason = null) =>
  "data: " +
  JSON.stringify({
    choices: [
      {
        delta: { content, reasoning_content: "private" },
        finish_reason: reason,
      },
    ],
  }) +
  "\r\n\r\n";
const stop =
  event("", "stop") +
  'data: {"usage":{"total_tokens":23},"choices":[]}\n\ndata: [DONE]\n\n';
const bytes = (text) => new TextEncoder().encode(text);
function split(text) {
  return new ReadableStream({
    start(c) {
      for (const byte of bytes(text)) c.enqueue(Uint8Array.of(byte));
      c.close();
    },
  });
}

test("逐字节读取 SSE，只转发讲解，保留转义、用量与完整的待校验对象", async () => {
  const chunks = [];
  const source =
    ": keepalive\n\n" +
    event('{"answer":"曲轴\\') +
    event('"角度\\u00') +
    event('b0","tool":{"action":"pause"}}') +
    stop;
  const result = await readCompletion(split(source), (s) => chunks.push(s));
  assert.equal(chunks[0], "曲轴");
  assert.equal(chunks.at(-1), '曲轴"角度°');
  assert.doesNotMatch(chunks.join(""), /private|tool|pause/);
  assert.equal(result.usage.total_tokens, 23);
  assert.equal(
    JSON.parse(result.choices[0].message.content).tool.action,
    "pause",
  );
});

test("结构化决策不泄露选项，截断、超限与非法帧拒绝提交", async () => {
  const chunks = [];
  await readCompletion(
    split(event('{"focus":"answer","answer":"hidden"}') + stop),
    (s) => chunks.push(s),
  );
  assert.deepEqual(chunks, []);
  for (const raw of [
    event("a"),
    event("a", "length") + "data: [DONE]\n\n",
    "data: bad\n\n" + stop,
    event("a".repeat(40000)) + stop,
  ]) {
    await assert.rejects(readCompletion(new Response(raw).body, () => {}));
  }
});

test("终帧后多发结果或突然断开时拒绝交付", async () => {
  const result = '{"type":"result","data":{"answer":"ok"}}\n';
  for (const data of [result + result, result + "{"]) {
    await assert.rejects(
      readAI(
        new Response(data, {
          headers: { "Content-Type": "application/x-ndjson" },
        }),
      ),
    );
  }
});

test("动作排在讲解前也可以分段预览，忽略嵌套字段", async () => {
  const shown = [];
  const s =
    event('{"tool":{"answer":"隐藏字段"},"answer":"转动') +
    event('曲轴"}') +
    stop;
  await readCompletion(split(s), (part) => shown.push(part));
  assert.deepEqual(shown, ["转动", "转动曲轴"]);
});

test("浏览器在结果到达前显示草稿，最终取校验结果和调用信息", async () => {
  let control, shown;
  const first = new Promise((r) => {
    shown = r;
  });
  const pending = requestAI(
    "/api/plan",
    { headers: { "X-ATOM-Session": "a" } },
    {
      stage() {},
      draft: shown,
    },
    async (_, opts) => {
      assert.equal(new Headers(opts.headers).get("X-ATOM-Session"), "a");
      assert.match(new Headers(opts.headers).get("Accept"), /ndjson/);
      return new Response(
        new ReadableStream({
          start(c) {
            control = c;
            c.enqueue(bytes('{"type":"draft","text":"曲轴"}\n'));
          },
        }),
        { headers: { "Content-Type": "application/x-ndjson" } },
      );
    },
  );
  assert.equal(await Promise.race([first, pending]), "曲轴");
  control.enqueue(
    bytes(
      '{"type":"result","data":{"answer":"曲轴转动"},"headers":{"X-ATOM-Ms":"15"}}\n',
    ),
  );
  control.close();
  const result = await pending;
  assert.equal(result.headers.get("X-ATOM-Ms"), "15");
  assert.deepEqual(await result.json(), { answer: "曲轴转动" });
});
test("保留 JSON 客户端兼容，断流与错误帧不会升级为有效结果", async () => {
  const json = Response.json({ answer: "ok" });
  assert.equal(await requestAI("/", {}, null, () => json), json);
  const send = (body) => () =>
    new Response(split(body), {
      headers: { "Content-Type": "application/x-ndjson" },
    });
  await assert.rejects(
    requestAI("/", {}, null, send('{"type":"draft","text":"x"}\n')),
  );
  const failed = await requestAI(
    "/",
    {},
    null,
    send('{"type":"error","status":502}\n'),
  );
  assert.equal(failed.status, 502);
});
async function contextFor(query) {
  let messages;
  await query(async (_, opts) => {
    messages = JSON.parse(opts.body).messages;
    return Response.json({
      choices: [
        {
          finish_reason: "stop",
          message: { content: '{"answer":"讲解","action":"none"}' },
        },
      ],
    });
  });
  return [messages[0].content, JSON.parse(messages[1].content)];
}

test("V12 教学约束保留配气边界和当前零件，省略无关零件的详细资料", async () => {
  const [system, user] = await contextFor((send) =>
    plan("活塞向下就一定在做功吗", 1, send, { topic: "crank", angle: 46 }),
  );
  assert.match(system, /无气门重叠/);
  assert.match(system, /压缩.*两门/);
  assert.match(system, /曲柄销/);
  assert.doesNotMatch(system, /限制弹簧下端/);
  assert.equal(user.ctx.angle, 46);
});

test("M01 讲原理不附加未点选占位或拆装步骤，询问现状保留现场读数", async () => {
  const scene = { t: 0, part: null, reverse: false, band: true, running: true };
  const [system, user] = await contextFor((send) =>
    watchPlan("摆轮为什么会振动？", send, scene),
  );
  assert.match(system, /回复力/);
  assert.doesNotMatch(system, /折叠扣|生耳/);
  const [drive] = await contextFor((send) =>
    watchPlan("发条怎样带动小秒针？", send, scene),
  );
  assert.match(drive, /四轮.*同轴/);
  assert.match(drive, /擒纵轮/);
  assert.doesNotMatch(JSON.stringify(user.current), /未点选|未开始/);
  const [, current] = await contextFor((send) =>
    watchPlan("现在拆到哪一步？", send, {
      ...scene,
      part: "crown",
      t: 0.3,
      running: false,
    }),
  );
  assert.match(current.current.summary, /30%/);
  assert.match(current.current.selected, /表冠/);
  assert.ok(current.current.state.length);
});
