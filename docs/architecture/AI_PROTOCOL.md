# AI 协议

最后核对：2026-12-20 · 基线 `bc0b000` · 核对方式：逐行阅读 `assistant.js`、`assistant-server.js`、`tutor.js`、`commands.js`、`lesson.js`、`lesson-ui.js`

本文档描述**代码里真实存在**的请求与返回格式。当前真实 DeepSeek API 处于暂停状态（`DECISIONS.md` D07、D16），仓库内无密钥、无联调记录。下文凡标「未联调」的能力，都不应写进比赛材料作为已实现成果。

## 一、两条独立的 AI 链路

| 链路 | 入口 | 协议 | 当前状态 |
| --- | --- | --- | --- |
| A · 普通 AI 助手 | 右侧「AI」面板 / 点选零件后提问 | HTTP POST `/api/plan`，OpenAI 兼容 JSON 输出 | 代码完成，真实模型未联调；默认降级为本地课程 |
| B · 实验导师 | 实验内「实验导师」/ 说「第七缸失火会怎样」 | 进程内函数调用，`window.ATOMTeaching.useMock(fn)` 可注入 | 离线分支与模拟接口已验证；生产模型适配器不存在 |

两条链路互不复用返回值格式：A 返回教学回答 + 可选受限动作，B 只返回教学动作选择。

## 二、链路 A：普通助手

### 2.1 前端请求

`assistant.js` 只在同时满足以下条件时发起网络请求：

1. 页面以 `http:` 协议打开；
2. `<html>` 带有 `data-deepseek` 属性（由 `assistant-server.js` 在注入密钥时添加）；
3. 本次输入没有命中实验入口正则，也不是点击推荐问题触发的本地回答。

```http
POST /api/plan
Content-Type: application/json

{
  "text": "为什么一号气缸和七号气缸的运动状态不同？",
  "n": 1,
  "ctx": {
    "angle": 390,
    "step": 0,
    "mode": "cut",
    "view": "reset",
    "playing": false,
    "selection": "连杆",
    "n": 1,
    "topic": "rod",
    "history": [
      { "question": "怎么做功的？", "answer": "……" }
    ]
  }
}
```

字段来源：

| 字段 | 来源 | 类型与范围 |
| --- | --- | --- |
| `text` | 输入框，最长 200 字符（服务端强校验） | string |
| `n` | `app.js` 的当前选中缸 | 1–12 的整数 |
| `ctx.angle` | 曲轴角度 `a` | 0–720 的有限数 |
| `ctx.step` | `e * lastStep`，拆解进度 | number |
| `ctx.mode` | `home` / `cut` / `expand` | string |
| `ctx.view` | 当前镜头位 | string |
| `ctx.selection` | 信息卡标题，未选中为 `null` | string \| null |
| `ctx.topic` | 当前零件 key 或上一轮主题 | string \| null |
| `ctx.history` | 最近 6 轮问答，答复截断 600 字 | array |

前端超时 20 秒（`AbortSignal.timeout(20000)`）。任何异常都被 `catch` 吞掉并走本地回退。

### 2.2 服务端校验与上游请求

`assistant-server.js` 的规则，全部为强校验：

| 检查 | 不通过时 |
| --- | --- |
| `Host` 必须等于 `127.0.0.1:4173` | 403 |
| 只接受 `POST /api/plan`，`Origin` 必须同源，`Content-Type: application/json` | 404 |
| 无 `DEEPSEEK_API_KEY` | 204（前端按本地回退处理） |
| 请求体 ≤ 12000 字符 | 413 |
| JSON 解析失败 | 400 |
| `text` 非空、≤200 字符、`n` 在 `order` 内、`ctx.angle` 为 0–720 有限数 | 400 |
| 上游异常 | 502 |

上游调用（`plan()`）：

```js
fetch("https://api.deepseek.com/chat/completions", {
  method: "POST",
  headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
  signal: AbortSignal.timeout(15000),
  body: JSON.stringify({
    model: process.env.DEEPSEEK_MODEL || "deepseek-flash",
    thinking: { type: "disabled" },
    max_tokens: 1000,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: teaching },
      { role: "user", content: JSON.stringify({ text, n, ctx }) },
    ],
  }),
});
```

`teaching` 的系统提示词要求：用通俗中文直接回答；可纯文字；只能使用运动学与理想气门升程；不得捏造测量、功率、执行结果；返回 JSON，`answer` 必填且建议 150 字内；`next` 为一句追问；`topic` 为零件 ID；`lesson` 为冲程名数组（≤4）；需要验证猜想时用 `contrast` 指定两个不同冲程；只有明确要求操作或比较两缸时才允许 `tool`。冲程名仅限「做功、排气、进气、压缩」。

服务端会在 `ctx` 上补算 `phase`、`stroke`、`intake`、`exhaust`（来自 `engine.state`），因此模型看到的是本地计算后的机械事实，而不是自己推算的。

`finish_reason` 不是 `stop` 时返回 `null`，前端视为无效回复。

### 2.3 返回格式与校验

`tutor.js` 的 `validReply(r)` 是唯一的准入闸门：

| 字段 | 类型 | 约束 |
| --- | --- | --- |
| `answer` | string | 必填、非空、≤900 字符 |
| `next` | string | 可选、≤60 字符 |
| `tool` | object | 可选，必须通过 `commands.validate()` |
| `topic` | string | 可选，必须在 `topics` 表内 |
| `lesson` | string[] | 可选，元素属于 `stages`，长度 1–4 |
| `contrast` | string[] | 可选，恰好 2 个互不相同的冲程名 |
| `a`、`b` | number | 可选，必须是合法缸号 |

出现任何未知字段即整条作废。

`tool` 的白名单（`commands.validate()`）：

```json
{ "action": "compare", "a": 1, "b": 7 }
{ "action": "inspect", "part": "rod", "n": 1 }
{ "action": "inspect", "part": "crank", "n": null }
{ "action": "home" }
{ "action": "cut" }
{ "action": "pause" }
{ "action": "play" }
```

- `parts` 映射：`rod`=第 12 步、`piston`=12、`pin`=13、`crank`=16、`fly`=10。
- `crank` / `fly` 必须 `n=null`；`rod` / `piston` / `pin` 必须给合法缸号。
- 字段集合必须完全匹配（`Object.keys(p).sort().join()`），多一个字段就是非法。

### 2.4 回退与来源标注

`assistant.js` 把 `$("source")` 标成四种值之一，界面必须让用户看见：

| 标注 | 触发条件 |
| --- | --- |
| `DeepSeek` | 页面带 `data-deepseek` 且请求成功且通过校验 |
| `本地回退` | 页面带 `data-deepseek` 但请求失败/超时/校验失败 |
| `本地课程` | 页面不带 `data-deepseek`（直接双击离线文件，或服务端无密钥） |
| `离线` | 初始状态 |

回退实现是 `tutor.coach(text, ctx)`：先查零件专项回答 `partReply()`，再尝试本地中文指令 `local()`，最后落到相位读数、四冲程讲解、下行/上行对照等固定分支；无法判断时返回澄清句。**本地规则不具备通用语言理解能力，不得描述为「已实现大模型推理」。**

### 2.5 前端执行动作的边界

模型返回的 `tool` 通过校验后由 `app.js` 的 `begin()` 执行，且只做三种事：切换模式、定位并高亮零件、进入双缸对照。镜头、拆解步号、字幕、读数全部由本地代码决定。模型**不能**提交代码、几何、任意坐标、任意工序或评分。

## 三、链路 B：实验导师

### 3.1 调用方式

`lesson-ui.js` 的 `answer(text)` 在本地判据（固定选项、纯数字答案）之外，统一调用：

```js
const ctx = { ...session, text, lab: read() };
const p = await decide(ctx, provider, controller.signal);
```

`session` 由 `reset()` 初始化，字段固定：`stage`、`goal`、`prediction`、`history`（≤60 条）、`rows`、`hint`、`attempts`、`source`、`reason`。

`lab` 是 `window.ATOMLab.read()` 的快照，含机械事实（见 [LAB_PROTOCOL.md](LAB_PROTOCOL.md)）。

### 3.2 提供者返回格式

`lesson.js` 的 `moves` 与 `goals` 是协议枚举：

```json
{ "move": "compare", "goal": "motion", "n": 7 }
```

| 字段 | 允许值 |
| --- | --- |
| `move` | `design`、`compare`、`rhythm`、`repeat`、`explain`、`hint`、`transfer`、`limits`、`clarify` |
| `goal` | `motion`、`rhythm`、`repeat` |
| `n` | 1–12 的合法缸号 |

`validPlan(p, ctx)` 的校验条件（全部满足才算通过）：

1. 键集合恰好是 `goal,move,n`；
2. `goal` 属于 `goals` 且为 string；
3. `move` 属于 `moves`；
4. `n` 属于 `order`；
5. `n` 等于 `parseTarget(ctx.text, ctx.lab.target)`（即模型不能擅自换缸，除非用户文本里明确指定）；
6. `n` 等于当前缸，或 `move === "design"`（只有设计实验才允许选新缸）；
7. `move === "transfer"` 只能在 `review` 阶段出现。

`decide()` 的行为：

- 先算本地兜底 `localPlan(ctx)`；
- 若存在 provider 且兜底不是 `limits`，发起 `provider(request, signal)`，与 5000 ms 定时器、`signal` 中止三方竞速；
- 通过校验则返回 `{...answer, source: "模拟模型"}`；
- 否则返回 `{...fallback, source: provider ? "本地回退" : "离线引导"}`。

`request` = `structuredClone(ctx)` + `schema: { move: moves, goal: Object.keys(goals), n: order }`。也就是说，模型拿到的是全部上下文和允许取值的枚举，返回值不能携带读数、脚本或评分。

### 3.3 页面接口

```js
// 读取会话快照（深拷贝，改它不会影响页面）
const s = window.ATOMTeaching.snapshot();
// { stage, goal, prediction, history, rows, hint, attempts, source, reason, open }

// 注入受信任的本地测试函数；传 null 恢复本地规则
window.ATOMTeaching.useMock(async (context, signal) => ({ move: "compare", goal: "motion", n: 7 }));
```

`useMock(fn)` 返回布尔：非函数且非 `null` 时返回 `false`，不改变现状。注入前会调用 `cancel()` 清掉在途请求。

`stage` 的取值与中文名：`predict`（提出假设）、`plan`（实验设计）、`normal`（观察正常）、`observe`（对照实验）、`review`（分析现象）、`transfer`（换缸验证）、`report`（实验复盘）。

### 3.4 过期与取消

- 每次提交新建 `AbortController`，旧的立即 `abort`；
- 返回时若 `pending !== controller` 或面板已关闭，直接丢弃；
- 退出实验、手动接管、新问题都会作废旧结果；
- 5 秒未返回按回退处理。

## 四、安全与合规约束

1. 密钥只在 `assistant-server.js` 进程内读取（`process.env.DEEPSEEK_API_KEY`），不写文件、不进前端、不进提交。
2. 服务端只监听 `127.0.0.1`，并校验 `Host` 与 `Origin`，防止被当作开放代理。
3. 模型输出必须过白名单；本地不执行模型提供的任何代码。
4. 教学读数（相位、冲程、活塞销高度、气门升程、事件数、间隔）一律由 `engine.js` / `experiment.js` 计算。
5. 不得把「模拟模型」「本地回退」「离线引导」「真实在线推理」混为一谈，界面与文档都必须分开标注。

## 五、未来恢复在线联调时的验收步骤

以下为建议清单，尚未执行：

1. 在服务端设置 `DEEPSEEK_API_KEY` 后启动 `npm run assistant`，确认页面出现 `DeepSeek` 标注。
2. 用「怎么做功的？」验证无零件名也能回答，且不触发长拆解。
3. 点选零件后连续追问，再切件，检查 `topic` 指代是否更新。
4. 换起始缸，验证模型提出的冲程条件能被 `tutor.experiment()` 搜索实现；无法成立的缸对必须给出说明。
5. 构造非法返回（未知字段、越界缸号、`contrast` 只有一个元素）确认被拒绝并回退。
6. 断网验证 20 秒超时与「本地回退」标注。
7. 全量回归：`npm test`、`npm run build`、`npm run check`、`node lab.check.js`、`node lesson.check.js`、`node questions.check.js`。
8. 记录真实对话、失败与修复过程，作为比赛证据（见 [../competition/EVIDENCE.md](../competition/EVIDENCE.md)）。