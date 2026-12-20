import test from "node:test";
import assert from "node:assert/strict";
import { Scene } from "three";
import { engine } from "./model.js";
import { order } from "./engine.js";
import { lastStep } from "./assembly.js";
import { local, validate, parts } from "./commands.js";
import { plan } from "./assistant-server.js";
test("offline instructions", () => {
  assert.deepEqual(local("帮我拆到活塞连杆组，解释连杆的作用。", 1), {
    action: "inspect",
    part: "rod",
    n: 1,
  });
  assert.deepEqual(local("为什么一号气缸和七号气缸的运动状态不同？", 1), {
    action: "compare",
    a: 1,
    b: 7,
  });
  for (const s of ["比较1和13缸", "比较1和1缸", "查看涡轮", "拆到0缸活塞"])
    assert.equal(local(s, 1), null);
});
test("DeepSeek contract and strict action whitelist", async () => {
  const valid = { action: "inspect", part: "rod", n: 12 };
  for (const p of [
    valid,
    { ...valid, code: "x" },
    { ...valid, n: "1" },
    { ...valid, part: "constructor" },
    { action: "eval" },
  ]) {
    const actual = await plan("查看十二缸连杆", 1, async (url, opt) => {
      assert.equal(JSON.parse(opt.body).response_format.type, "json_object");
      return Response.json({
        choices: [
          { finish_reason: "stop", message: { content: JSON.stringify(p) } },
        ],
      });
    });
    assert.deepEqual(actual, p === valid ? p : null);
    assert.deepEqual(validate(p), actual);
  }
});

test("every inspect command maps to exactly one part of this engine", () => {
  const model = engine(new Scene());
  for (const [part, step] of Object.entries(parts)) {
    assert.ok(Number.isInteger(step) && step > 0 && step <= lastStep);
    const shared = ["crank", "fly"].includes(part);
    for (const n of [null, ...order]) {
      const cmd = validate({ action: "inspect", part, n });
      assert.equal(!!cmd, shared === (n === null));
      if (!cmd) continue;
      const matches = model.paths.filter(
        (p) =>
          p.part.userData.part === part &&
          (n === null || p.part.parent.userData.n === n),
      );
      assert.equal(matches.length, 1);
      assert.equal(matches[0].stage, part === "rod" ? 14 : step);
    }
  }
  assert.equal(parts.rod, parts.piston);
  assert.equal(local("帮我拆到活塞连杆组，解释连杆的作用。", 3).n, 3);
});
test("all cylinder pairs require distinct known cylinder IDs", () => {
  for (const a of order)
    for (const b of order) {
      const p = local("比较" + a + "和" + b + "缸", 1);
      assert.deepEqual(p, a === b ? null : { action: "compare", a, b });
    }
  for (const b of [0, -1, 13, 1.5, "7", null])
    assert.equal(validate({ action: "compare", a: 1, b }), null);
});
import { coach, validReply, experiment } from "./tutor.js";
import { state, stages } from "./engine.js";
test("tutor distinguishes explanations, references and unavailable objects", () => {
  const ctx = { angle: 390, n: 1, topic: "spring" };
  const answer = coach("怎么做功的", ctx);
  assert.ok(!answer.tool && answer.answer.includes("活塞"));
  assert.equal(coach("谁把它压下去", ctx).topic, "cam");
  assert.match(coach("它现在在干什么", ctx).answer, /进气/);
  assert.match(coach("查看十三缸活塞", ctx).answer, /无法确认/);
});
test("experiments verify real stroke conditions across every starting cylinder", () => {
  for (const n of order) {
    const { angle, a, b } = experiment(["做功", "进气"], n);
    const x = state(angle, a),
      y = state(angle, b);
    assert.equal(x.stage, 0);
    assert.equal(y.stage, 2);
    assert.ok(Math.abs(x.pin - y.pin) < 1e-8 && y.intake > 0);
  }
  assert.equal(experiment(["进气", "做功"], 1, 7), null);
});
test("model proposes an experiment with context but cannot specify script, camera or angle", async () => {
  const reply = {
    answer: "比较排气和压缩",
    contrast: ["排气", "压缩"],
    next: "气门呢？",
  };
  const ctx = {
    history: [{ question: "上行呢", answer: "两种可能" }],
    angle: 480,
  };
  const result = await plan(
    "给我验证一下",
    7,
    async (url, options) => {
      const messages = JSON.parse(options.body).messages;
      assert.deepEqual(JSON.parse(messages[1].content).ctx, ctx);
      assert.match(messages[0].content, /contrast/);
      return Response.json({
        choices: [
          {
            finish_reason: "stop",
            message: { content: JSON.stringify(reply) },
          },
        ],
      });
    },
    ctx,
  );
  assert.deepEqual(result, reply);
  for (const invalid of [
    { angle: 30 },
    { script: "a" },
    { camera: {} },
    { topic: "涡轮" },
    { tool: { action: "eval" } },
    { lesson: ["假冲程"] },
    { contrast: ["进气", "进气"] },
  ]) {
    assert.equal(validReply({ ...reply, ...invalid }), null);
  }
});

import { prompts } from "./part-questions.js";
import { catalog as partCatalog } from "./catalog.js";
test("every picked component offers three distinct offline answers", () => {
  for (const key of Object.keys(partCatalog)) {
    const questions = prompts(key);
    assert.equal(new Set(questions.map(([q]) => q)).size, 3);
    for (const [text, answer] of questions)
      assert.equal(coach(text, { topic: key, n: 1, angle: 0 }).answer, answer);
  }
});

test("inquiries follow pin, valve and assembly states and only animate assembled parts", () => {
  const at = (key, angle) => prompts(key, { n: 7, angle: angle + 60 });
  assert.match(at("rod", 90)[0][1], /19.5°/);
  assert.match(at("intakeValve", 450)[0][1], /100%/);
  assert.notEqual(at("intakeValve", 400)[0][0], at("intakeValve", 490)[0][0]);
  assert.deepEqual(at("piston", 220)[2][2].list, ["排气", "压缩"]);
  for (const key of Object.keys(partCatalog)) {
    assert.ok(
      prompts(key, { n: 1, angle: 0, mode: "expand", step: 12 }).every(
        (row) => !row[2],
      ),
    );
  }
});
