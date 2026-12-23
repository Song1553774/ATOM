import test from "node:test";
import assert from "node:assert/strict";
import * as api from "./assistant-server.js";
test("coach discards unexpected fields, refuses answer leakage, restricts replies to text", async () => {
  let calls = 0;
  const send = async (url, init) => {
    calls++;
    const prompt = JSON.parse(init.body).messages.at(-1).content;
    assert.doesNotMatch(prompt, /secret/);
    return Response.json({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              answer: "先看发条盒，再找控制节奏的零件。",
              tool: "bad",
            }),
          },
        },
      ],
    });
  };
  assert.equal(await api.academyPlan({ kind: "diagnosis", n: 7 }, send), null);
  assert.equal(
    await api.academyPlan({ kind: "compare", topic: "secret" }, send),
    null,
  );
  assert.equal(calls, 0);
  assert.deepEqual(
    await api.academyPlan({ kind: "compare", topic: "power" }, send),
    { answer: "先看发条盒，再找控制节奏的零件。" },
  );
  assert.equal(calls, 1);
  assert.equal(
    await api.academyPlan({ kind: "compare", topic: "power" }, async () =>
      Response.json({ choices: [] }),
    ),
    null,
  );
});
test("interrupted response never presented as a completed explanation", async () => {
  const bad = async () =>
    Response.json({
      choices: [
        {
          finish_reason: "length",
          message: { content: JSON.stringify({ answer: "不完整" }) },
        },
      ],
    });
  assert.equal(await api.academyPlan({ kind: "watch", seconds: 2 }, bad), null);
});
test("transport failures are classified without recording secrets", async () => {
  const seen = [];
  const bad = async () => {
    throw Object.assign(Error("private"), { cause: { code: "ECONNRESET" } });
  };
  assert.equal(
    await api.academyPlan({ kind: "watch", seconds: 2 }, bad, (m) =>
      seen.push(m),
    ),
    null,
  );
  assert.equal(seen[0].status, 0);
  assert.equal(seen[0].failure, "connection");
  assert.doesNotMatch(JSON.stringify(seen), /private/);
});

function upstreamReply(payload) {
  return async () =>
    Response.json({
      choices: [
        {
          finish_reason: "stop",
          message: { content: JSON.stringify(payload) },
        },
      ],
    });
}
test("a missing combustion never deletes a planned slot, including across 720 degrees", async () => {
  for (const [n, angle, prev, next] of [
    [8, 540, 480, 600],
    [1, 0, 660, 60],
    [10, 660, 600, 0],
  ]) {
    const data = { kind: "diagnosis", n, gap: 120, score: 2 };
    const answer = await api.academyPlan(
      data,
      upstreamReply({ focus: "transfer" }),
    );
    assert.equal(answer.basis, "model");
    assert.ok(answer.answer.includes(n + " 缸在 " + angle + "° 有计划做功"));
    assert.ok(answer.answer.includes(prev + "° 到 " + next + "°"));
    assert.ok(answer.answer.includes("120°"));
    assert.equal(
      await api.academyPlan(
        data,
        upstreamReply({ answer: angle + "°处无计划做功" }),
      ),
      null,
    );
  }
});
test("watch feedback distinguishes full oscillation from half-beat without inventing readings", async () => {
  for (const [seconds, count, angle] of [
    [0, 0, 0],
    [0.2, 1, 1.2],
    [2, 10, 12],
    [60, 300, 360],
  ]) {
    const data = { kind: "watch", seconds };
    const result = await api.academyPlan(
      data,
      upstreamReply({ focus: "beat" }),
    );
    assert.equal(result.basis, "calculation");
    assert.ok(result.answer.includes("完整振荡释放两次"));
    assert.ok(result.answer.includes("已释放 " + count + " 次"));
    assert.ok(result.answer.includes("累计 " + angle + "°"));
    assert.equal(
      await api.academyPlan(
        data,
        upstreamReply({ answer: "每次完整振荡释放一次" }),
      ),
      null,
    );
    assert.equal(
      await api.academyPlan(data, upstreamReply({ focus: "constructor" })),
      null,
    );
  }
});
test("watch action reports actual model and token counts to the evaluator", async () => {
  let meta;
  const answer = await api.watchPlan(
    "拆到70%并高亮夹板",
    async () =>
      Response.json({
        model: "test",
        usage: { total_tokens: 77 },
        choices: [
          {
            finish_reason: "stop",
            message: {
              content: JSON.stringify({
                answer: "拆解",
                steps: ["seek:70", "mark:bridges"],
                action: "none",
              }),
            },
          },
        ],
      }),
    null,
    [],
    undefined,
    (m) => {
      meta = m;
    },
  );
  assert.ok(answer);
  assert.equal(meta.totalTokens, 77);
});
test("assembly feedback follows the six actual steps and cannot reverse the direction", async () => {
  for (const reverse of [false, true]) {
    for (const step of ["固定螺钉", "夹板", "轮系"]) {
      const task = { kind: "train", step, reverse, mistakes: 1 };
      const reply = await api.academyPlan(
        task,
        upstreamReply({ focus: "dependency" }),
      );
      assert.equal(reply?.basis, "model");
      assert.ok(
        reply.answer.startsWith(
          (reverse ? "回装" : "拆解") +
            "阶段，当前应" +
            (reverse ? "装回" : "拆下") +
            step,
        ),
      );
      assert.doesNotMatch(reply.answer, reverse ? /拆下|拆解/ : /回装|装回/);
      assert.equal(
        await api.academyPlan(
          task,
          upstreamReply({ answer: "先回装固定螺钉" }),
        ),
        null,
      );
    }
  }
});
test("viva rejects claims about two cylinders and comparison rejects reversed transmission", async () => {
  const viva = {
    kind: "defense",
    n: 3,
    angle: 288,
    gap: 120,
    score: 2,
    reason: "活塞还动，所以不会失火。",
  };
  const compare = { kind: "compare", topic: "power" };
  const reply = await api.academyPlan(viva, upstreamReply({ focus: "motion" }));
  assert.match(reply?.answer ?? "", /3 缸.*288°.*整机.*120°.*曲轴/);
  assert.equal(reply?.basis, "model");
  for (const [request, answer] of [
    [viva, "曲轴 288° 两缸活塞销等高时，失火缸的计划做功角落在哪一段？"],
    [viva, "第 3 缸和第 4 缸的高度相同。"],
    [viva, "同一缸最大间隔120°与正常间隔相比说明什么？"],
    [compare, "V12 靠燃烧，M01 来自发条储能，摆轮振荡经四轮传递。"],
    [compare, "摆轮驱动轮系，再带动小秒针。"],
  ])
    assert.equal(
      await api.academyPlan(request, upstreamReply({ answer })),
      null,
    );
  for (const [request, answer] of [
    [compare, "发条释放能量，轮系传递动力，摆轮和擒纵机构控制节奏。"],
  ])
    assert.deepEqual(
      await api.academyPlan(request, upstreamReply({ answer })),
      { answer },
    );
});
test("rhythm compares timing units without inverting the modeled crank drive", async () => {
  const task = { kind: "compare", topic: "rhythm" };
  assert.equal(
    await api.academyPlan(
      task,
      upstreamReply({ answer: "曲轴受活塞强制带动" }),
    ),
    null,
  );
  const result = await api.academyPlan(task, upstreamReply({ focus: "units" }));
  assert.equal(result.basis, "calculation");
  assert.match(result.answer, /60°.*每秒释放 5 次.*转速/);
});
test("explicit gap questions stay on engine spacing even when the reason mentions motion", async () => {
  const data = {
    kind: "defense",
    n: 8,
    angle: 588,
    gap: 120,
    score: 1,
    reason: "曲轴带动活塞，整机失火后为什么间隔变长？",
  };
  const result = await api.academyPlan(
    data,
    upstreamReply({ focus: "motion" }),
  );
  assert.equal(result, null);
  const next = await api.academyPlan(data, upstreamReply({ focus: "spacing" }));
  assert.match(next.answer, /60°.*间隔加倍/);
});
