import { validReply, topics } from "./tutor.js";
import { catalog } from "./catalog.js";
import { state, stages } from "./engine.js";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { validate } from "./commands.js";
import { order } from "./engine.js";
import { pathToFileURL } from "node:url";
const key = process.env.DEEPSEEK_API_KEY;
const prompt =
  '只将用户的单个 V12 教学意图转换成 JSON。仅允许以下形式。比较两个不同气缸 {"action":"compare","a":1,"b":7}。观察拆解 {"action":"inspect","part":"rod","n":1}，rod 连杆或活塞连杆组，piston 活塞，pin 活塞销，三者 n 为 1 至 12 的缸号，未指定时用当前缸。crank 曲轴和 fly 飞轮的 n 必须为 null。整机复位、剖视、暂停、播放分别为 {"action":"home"}、{"action":"cut"}、{"action":"pause"}、{"action":"play"}。未知零件、越界、无关或冲突请求返回 {}。';
export async function plan(text, n, send = fetch, ctx = null) {
  const r = await send("https://api.deepseek.com/chat/completions", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({
      model: process.env.DEEPSEEK_MODEL || "deepseek-flash",
      thinking: { type: "disabled" },
      max_tokens: 1000,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: ctx ? teaching : prompt },
        { role: "user", content: JSON.stringify({ text, n, ctx }) },
      ],
    }),
  });
  if (!r.ok) throw Error("DeepSeek unavailable");
  const out = (await r.json()).choices[0];
  if (out.finish_reason !== "stop") return null;
  return (ctx ? validReply : validate)(JSON.parse(out.message.content));
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const host = "127.0.0.1:4173";
  createServer(async (req, res) => {
    const fail = (status) => {
      res.writeHead(status);
      res.end();
    };
    try {
      if (req.headers.host !== host) return fail(403);
      if (req.method === "GET" && req.url === "/") {
        const page = await readFile(
          new URL("./dist/ATOM-V12.html", import.meta.url),
        );
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        return res.end(
          key
            ? page
                .toString("utf8")
                .replace(
                  '<html lang="zh-CN">',
                  '<html lang="zh-CN" data-deepseek>',
                )
            : page,
        );
      }
      if (
        req.method !== "POST" ||
        req.url !== "/api/plan" ||
        req.headers.origin !== "http://" + host ||
        req.headers["content-type"] !== "application/json"
      )
        return fail(404);
      if (!key) return fail(204);
      let body = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 12000) return fail(413);
      }
      let request;
      try {
        request = JSON.parse(body);
      } catch {
        return fail(400);
      }
      const { text, n } = request ?? {};
      if (
        typeof text !== "string" ||
        !text.trim() ||
        text.length > 200 ||
        !order.includes(n)
      )
        return fail(400);
      res.setHeader("Content-Type", "application/json");

      const ctx = request.ctx;
      if (
        !ctx ||
        !Number.isFinite(ctx.angle) ||
        ctx.angle < 0 ||
        ctx.angle > 720
      )
        return fail(400);
      const q = state(ctx.angle, n);
      res.end(
        JSON.stringify(
          await plan(text, n, fetch, {
            ...ctx,
            phase: q.phase,
            stroke: stages[q.stage],
            intake: q.intake,
            exhaust: q.exhaust,
          }),
        ),
      );
    } catch {
      fail(502);
    }
  }).listen(4173, "127.0.0.1", () =>
    console.log("http://" + host, key ? "DeepSeek" : "本地模式"),
  );
}

const teaching =
  '你是 ATOM V12 机械教师。先用通俗中文直接回答，结合最近问答、当前点选对象、曲轴相位与视角，解释原因。对模糊指代给出候选并请用户点选。可以纯文字回答，不要求知道术语。只有运动学和理想气门升程，不能捏造测量、功率、执行结果。返回 JSON，必填 answer 为纯文本，建议 150 字以内。可选 next 为一句引导追问，topic 为定位对象 ID，lesson 为按教学顺序展示的冲程名数组，最多4项。需要验证猜想时设计对照实验，用 contrast 指定希望同时观察的两个不同冲程，可选 a、b 锁定气缸，优先留空让本地模型搜索，如 {"answer":"下行也可能在进气。","contrast":["做功","进气"],"next":"上行呢？"}。冲程名仅限做功、排气、进气、压缩。只有明确要求操作或比较指定两缸时附加 tool 字段，以下规则仅适用于 tool，无法操作请省略。' +
  prompt +
  " 可定位 topic 与运动关系 " +
  JSON.stringify(topics) +
  " 零件表 " +
  JSON.stringify(catalog);
