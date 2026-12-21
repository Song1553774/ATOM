# AI 协议
观察顺序同样按学生假设固定：停转预测（`motion_stops`）验证「同缸同角燃烧标记 → 第二相位活塞销高度」，即使本地计划走 `compare` 分支也不退回 `paired_motion`；继续运动预测（`motion_continues`）先看活塞销高度再看燃烧标记；节奏变短预测（`rhythm_gap_shorter`）看有效做功间隔与两段相邻事件。

学生假设的判定也按目标区分，并且**问题与否定不算断言**：`活塞会停吗`、`不是曲轴带动的吧`、`曲轴真的会带动它吗？`、`不点火会怎样`、`不点火会不会停` 都记为 `unknown`；含糊措辞（`不确定/未必/不知道/说不准/是否/可能`）同样回落 `unknown`，其中 `可能` 仅在前面不是「么」（即非「怎么可能」）时才算不确定。反问式否定优先于不确定：`明明还在动，哪来的失火？`、`还在转，怎么可能失火？` 在带运动或燃烧证据词时按 `motion_proves_burn` 断言处理。`影响相同`/`不一样` 在 `repeat` 目标下分别映射 `fault_local` 与 `fault_cylinder_specific`；`没点火/不点火` 的陈述保留学生方向：`还能动/也能动/照动` → `motion_continues`，`会停/停了/不动` → `motion_stops`。
最后核对：2026-12-21（TASK-004） · 基线 `f625eb8` → HEAD · 核对方式：逐行阅读 `assistant.js`、`assistant-server.js`、`ai-eval.js`、`env.js`、`live-eval.js`、`commands.js`、`tutor.js`、`lesson.js`、`lesson-protocol.js`、`lesson-ui.js`、`lab.js`、`experiment.js`、`app.js`，并核对 `engine.test.js`、`lesson-protocol.test.js`、`lesson-adapter.test.js`、`lesson.check.js`、`lesson.online.check.js` 的实际断言

本文只写**代码里真实存在**的行为。TASK-004 已获用户授权接入真实 API：使用阿里云百炼 DashScope OpenAI 兼容端点实测通过（模型 `deepseek-v4.1-flash-1214`，真实调用记录见 [AI_EVALUATION.md](AI_EVALUATION.md)）。在线能力默认关闭（需密钥 + `ATOM_LESSON_ONLINE=1`），无密钥时离线规则照常可用，真实调用失败一律整条回退本地。

## 零、三种状态必须分开说

| 状态 | 含义 | 证据位置 |
| --- | --- | --- |
| 已实现 | 代码在仓库里，默认关闭或必须显式启用 | `lesson-protocol.js`、`lesson-ui.js`、`assistant-server.js` |
| 假上游已验证 | 用本地 HTTP 假上游跑通请求、校验、执行全链路 | `lesson-adapter.test.js`、`lesson.online.check.js` |
| 真实联调已完成（TASK-004） | 向百炼兼容端点发过真实请求，模型 `deepseek-v4.1-flash-1214`，HTTP 200，见 [AI_EVALUATION.md](AI_EVALUATION.md) 与 `dist/live-eval-host.txt` | `ai-eval.js`、`live-eval.js`、`dist/live-eval-host.txt` |

## 一、两条独立链路

| | 链路 A · 普通助手 | 链路 B · 实验导师 |
| --- | --- | --- |
| 入口 | 右侧「AI」面板、点选零件后提问 | 实验内「实验导师」、输入「第七缸失火会怎样」 |
| 调用方式 | 浏览器 `fetch('/api/plan')` → 本地 Node 服务 → 上游 API | 浏览器 `fetch('/api/lesson')` → 本地 Node 服务 → 上游 API；进程内也可 `decideDesign(ctx, provider, signal)` |
| 模型返回 | `answer` + 可选 `next/tool/topic/lesson/contrast/a/b` | 只有 v2 七字段 `version/goal/n/hypothesis/observations/move/questionFocus` |
| 校验 | `validReply()` + `commands.validate()` | `validateDesign()`（同一函数在服务端与浏览器各跑一次） |
| 生产适配器 | **有**（`assistant-server.js` 调 DeepSeek），真实效果未验收 | **有**（`/api/lesson` + `lessonPlan()`），需密钥与 `ATOM_LESSON_ONLINE=1` 双开关；假上游已验证，真实未联调 |
| 默认行为 | 无密钥/离线时走 `coach()` 本地课程 | 开关关闭或无密钥时前端不发请求，走 `localPlan()` + `designFromLegacy()` 离线引导 |
| 影响范围 | 可以触发界面动作（剖视、定位、对照、暂停/播放） | 只能选择教学分支与观察顺序，动作由本地执行器调用 `ATOMLab.command()` |

两条链路**不共享**返回值格式、不共享校验器、不共享回退函数；服务端只用同一个 `key` 判断「有没有密钥」，但两个接口的开关、提示词、参数、状态码都独立。不存在「所有 AI 请求统一经过三层校验」这样的设计。

## 二、链路 A：普通助手

### 2.1 何时才会联网

`assistant.js:214` 只有一个联网条件：

```js
if (!recommendation && connected && !invalidCylinder(text))  →  POST /api/plan
```

四个条件必须同时成立：

1. `connected` = 页面以 `http:` 协议打开 **且** `<html>` 带 `data-deepseek`（由服务端在有密钥时注入）；
2. 本次输入不匹配 `experimentQuery`（否则转交实验导师，见 `assistant.js:179`）；
3. 不是点击推荐问题触发的本地回答（`recommendation` 为空）；
4. **`invalidCylinder(text)` 为 false**。

`tutor.js:126` 的 `invalidCylinder()` 判断两类文本：`零号缸`、`十几号缸`、`二十几号缸` 这类表述，以及任何 `N号缸` 中 `N` 不在 1–12 内的写法。

它的影响是**直接跳过网络**，不发起请求、不消耗额度，随后由 `coach()` 返回固定澄清句「无法确认目标。这台 V12 的气缸编号为 1 到 12。」。也就是说：即使用户在线提问「13 缸怎么样」，界面也不会出现 `DeepSeek` 标注。

### 2.2 请求体

```http
POST /api/plan
Content-Type: application/json

{
  "text": "为什么一号气缸和七号气缸的运动状态不同？",
  "n": 1,
  "ctx": { "angle": 390, "step": 0, "mode": "cut", "view": "reset",
           "playing": false, "selection": "连杆", "n": 1, "topic": "rod",
           "history": [{ "question": "怎么做功的？", "answer": "……" }] }
}
```

| 字段 | 来源 | 约束 |
| --- | --- | --- |
| `text` | 输入框 | 非空，≤200 字符（服务端强校验） |
| `n` | `app.js` 当前选中缸 | 1–12 |
| `ctx.angle` | 曲轴角度 | 0–720 有限数 |
| `ctx.step` | `e * lastStep` | number |
| `ctx.mode` | `home` / `cut` / `expand` | string |
| `ctx.view` | 当前镜头位 | string |
| `ctx.selection` | 信息卡标题 | string \| null |
| `ctx.topic` | 当前零件 key 或上一轮主题 | string \| null |
| `ctx.history` | 最近 6 轮问答，答复截断 600 字 | array |

### 2.3 服务端校验

`assistant-server.js` 全部为强校验，任一不通过即返回对应状态码：

| 检查 | 不通过 |
| --- | --- |
| `Host` 必须是 `127.0.0.1:4173` | 403 |
| 仅 `POST /api/plan`、同源 `Origin`、`application/json` | 404 |
| 无 `DEEPSEEK_API_KEY` | 204（前端按本地回退处理） |
| 请求体 > 12000 字符 | 413 |
| JSON 解析失败 | 400 |
| `text` 空或 >200、`n` 不在 `order`、`ctx.angle` 越界或非有限数 | 400 |
| 上游异常 | 502 |

上游地址由 `upstream()` 决定：`DEEPSEEK_API_URL` 或默认 `https://api.deepseek.com/chat/completions`（TASK-004 实测配置为百炼兼容端点）。上游参数固定：模型 `DEEPSEEK_MODEL` 或默认 `deepseek-flash`、`thinking: {type:"disabled"}`、`max_tokens: 1000`、`response_format: {type:"json_object"}`、15 秒超时、`finish_reason` 必须为 `stop`，否则返回 `null`。`ctx` 在服务端经 `planCtx()` 白名单化：只保留 `n/topic/stageName/mode/view/playing/step/angle/selection/history(最近6条)/lab` 的有限字段，`session`、`key`、`token`、`events`、`attack` 等一律丢弃（`lesson.online.check.js` 逐键断言）。`request.needMeta=true` 时，观测以 `X-ATOM-Model / X-ATOM-Tokens / X-ATOM-Ms / X-ATOM-Status` 自定义头返回，响应体不变，前端显示在 `#sourceMeta`。

`ctx` 上的 `phase` / `stroke` / `intake` / `exhaust` 由服务端用 `engine.state` 补算后写入（白名单之后的字段），模型看到的是本地算好的机械事实。

### 2.4 返回校验

`tutor.js` 的 `validReply(r)` 是唯一准入闸门。字段：`answer`（必填，≤900 字符）、`next`（≤60）、`tool`、`topic`、`lesson`（≤4，元素属于 `stages`）、`contrast`（恰好 2 个互不相同的冲程）、`a`/`b`（合法缸号）。**出现未知字段整条作废**。

`tool` 必须再过 `commands.validate()`，白名单只有六种：

```json
{ "action": "compare", "a": 1, "b": 7 }
{ "action": "inspect", "part": "rod", "n": 1 }
{ "action": "inspect", "part": "crank", "n": null }
{ "action": "home" }   { "action": "cut" }   { "action": "pause" }   { "action": "play" }
```

`parts` 映射：`rod`=12、`piston`=12、`pin`=13、`crank`=16、`fly`=10；`crank`/`fly` 必须 `n=null`；字段集合完全匹配，多一个即非法。

### 2.5 动作的「接受」与「执行成功」不是一回事

`validate()` 通过只代表**结构合法**。真正执行由 `app.js` 的 `begin(p)` 负责，它可能拒绝：

| 动作 | `begin()` 的实际行为 |
| --- | --- |
| `pause` / `play` | 若 `mode === "expand"` 或 `e !== 0`（正在拆解）：**不执行**，只返回「拆解期间不能运行曲轴，请先回装。」 |
| `inspect` | 在 `move.paths` 里找不到对应零件：**不执行**，返回「当前模型中未找到该零件。」 |
| `home` / `cut` | 切模式并把 `playing = true` |
| `compare` | 切剖视、计算两缸轴距并滑镜，`playing = true` |

前端处理差异（`apply()`）：

- 返回不带 `ok` 时，只把提示写进回答区，不改动模型。
- 拆解进行中（`wasGuiding`）且模型返回 `pause`：**不调用** `begin()`，而是在发请求前 `cancel()` → `stop()` 中止拆解，随后显示「已暂停拆解。」。

所以「白名单接受」与「界面真的做了」必须分开写。

### 2.6 来源标注

`$("source")` 的取值与真实含义：

| 标注 | 出现时机 | 能证明什么 |
| --- | --- | --- |
| `在线就绪`（**初始**） | `assistant.js` 初始化，`connected` 为真 | **只证明页面具备连接条件**，不能证明发生过任何一次模型请求 |
| `DeepSeek`（**请求后**） | 请求成功且 `validReply` 通过 | 这一次确实收到了通过校验的模型回复 |
| `本地回退` | `connected` 为真，但请求失败/超时/被拒/校验不通过 | 走了 `coach()` |
| `本地课程` | `connected` 为 false，或本次是推荐问题的离线回答 | 走 `coach()` / 本地题库 |
| `离线` | 页面加载时 `connected` 为 false | 与「本地课程」同义，只是初始态 |

初始态在 TASK-003 已由 `DeepSeek` 改为 `在线就绪`：页面刚加载时只表示「有密钥、可用服务端」，不再暗示已经发生过模型调用。`lesson.online.check.js` 断言了该初始文案。

`coach()` 的本地能力：先查零件专项回答 → 再匹配本地中文指令 `commands.local()` → 再落到相位读数与四冲程固定讲解 → 无法判断时给澄清句。**没有通用语言理解**。真实联网回复成功时，`#sourceMeta` 显示「模型名 · Token · 耗时」；请求失败/超时/校验不通过则清空，来源仍按 §2.6 标注。

## 三、链路 B：实验导师

### 3.1 session 结构

`lesson-ui.js` 的 `reset()` 初始化 14 个字段：

| 字段 | 初始值 | 含义 |
| --- | --- | --- |
| `stage` | `predict` | 当前阶段（7 个阶段之一） |
| `goal` | `motion` | 探究目标，来自最近一次被采纳的设计 |
| `prediction` | `""` | 最新预测（≤60 字进入请求）；改预测时更新这一项 |
| `predictionOriginal` | `""` | 第一次给出的预测，改预测后仍保留，供复盘对照 |
| `hypothesis` | `"unknown"` | 最近一次被采纳设计里的学生假设 |
| `design` | `null` | 当前生效的 v2 设计（未经校验的模型输出永不写入） |
| `runs` | `[]` | 本轮按计划实际完成的观察记录；换缸时清空 |
| `history` | `[]` | 教学历史，上限 60 条 |
| `rows` | `[]` | 证据行，来自 `lesson.evidence()` |
| `hint` | `0` | 已用提示次数 |
| `attempts` | `[]` | 换缸作答 `{n, id, label, ok, before, extra}` |
| `transferBase` | `null` | 换缸前原缸的真实样本 `{n, start, count, gap}` |
| `rounds` | `[]` | 最近两轮问答摘要（`answer`/`reason`），只用于判断卡点 |
| `verified` | `[]` | 已完成观察 id（含替换来源），决策器据此不重复已完成观察 |
| `missing` | `[]` | 当前计划尚缺观察 id，优先补能区分误解的一项 |
| `clarifyCount` | `0` | 本次会话澄清次数，第二次改用换目标证据的追问 |
| `source` | `"离线引导"` | 决策来源 |
| `reason` | 固定首句 | 面向学生的「为什么这样安排」 |

**教学过程中动态出现**的字段（`reset()` 里没有，只在走到对应分支时写入）：`assisted`（看过讲解）、`rejected`（本次回退原因）。

`window.ATOMTeaching.snapshot()` 返回 `{...session, open}` 的深拷贝，`lesson.check.js` 与 `lesson.online.check.js` 依赖 `stage`、`design`、`runs`、`rows`、`attempts`、`source`、`rejected`、`prediction`、`predictionOriginal`、`transferBase`。

### 3.2 版本化教学决策协议（v2）

`lesson-protocol.js` 是纯函数模块：无 DOM、无网络、无模型。模型只能在这些枚举里选，执行由本地映射。

```json
{ "version": 2, "goal": "motion", "n": 7, "hypothesis": "motion_stops",
  "observations": ["combustion_marker", "piston_height"],
  "move": "design", "questionFocus": "evidence_of_combustion" }
```

- `goal`：`motion` / `rhythm` / `repeat`
- `hypothesis`：`motion_stops`、`motion_continues`、`motion_proves_burn`、`crank_drives_piston`、`rhythm_unchanged`、`rhythm_gap_shorter`、`rhythm_gap_doubles`、`fault_local`、`fault_cylinder_specific`、`unknown`
- `observations`：`combustion_marker`、`paired_motion`、`piston_height`、`event_gap`、`pulse_timeline`、`adjacent_events`、`valve_state`，1–3 项且不重复
- `move`：`design/compare/rhythm/repeat/explain/hint/transfer/limits/clarify`
- `questionFocus`：`evidence_of_combustion/motion_source/gap_arithmetic/transfer_difference/limits/clarify`

`validateDesign(plan, ctx)` 全部通过才返回 `{ok:true, plan}`，否则 `{ok:false, reason}`。拒绝原因是稳定的中文字符串，测试逐条断言：

| 检查 | `reason` |
| --- | --- |
| 非对象 | 不是对象 |
| 键集合不等于七字段 | 字段集合不符 |
| `version !== 2` | 协议版本不符 |
| `goal` 不在枚举 | 未知探究目标 |
| `move` 不在枚举 | 未知教学动作 |
| `hypothesis` 不在枚举 | 未知学生假设 |
| `questionFocus` 不在枚举 | 未知追问方向 |
| `n` 非 1–12 整数 | 缸号越界 |
| 文本提到了非法缸号 | 提问中的缸号无效 |
| `n !== parseTarget(text, 当前缸)` | 缸号与提问不一致 |
| 换缸但 `move !== "design"` | 未切换缸号却改变目标缸 |
| `observations` 非数组 | 观察不是数组 |
| 数量不在 1–3 | 观察数量越界 |
| 有重复项 | 观察重复 |
| 有未知 id | 未知观察 |
| 没有一项属于该 goal | 观察与探究目标不匹配 |
| `move:"transfer"` 但阶段不是 `review` | 换缸验证阶段不符 |
| `move:"limits"` 但追问不是 `limits` | 能力边界须配边界追问 |
| `move:"clarify"` 但追问不是 `clarify` | 澄清须配澄清追问 |
| 普通动作配了 `limits`/`clarify` 追问 | 追问方向与动作冲突 |

`goal` 与观察的对应：`motion` 只能选 `combustion_marker/paired_motion/piston_height/valve_state`；`rhythm` 与 `repeat` 只能选 `event_gap/pulse_timeline/adjacent_events`。

旧协议转换（`designFromLegacy()`）的追问方向按目标对齐：`motion` → `evidence_of_combustion`（`compare` 动作为 `motion_source`），`rhythm`/`repeat` → `gap_arithmetic`，换缸验证阶段再由 `transferFor()` 给出 `repeat` 的「哪些量会变」。R1 之前 `rhythm`/`repeat` 的预测会被默认成 `evidence_of_combustion`，出现「节奏目标 + 燃烧提问」的不一致。

观察顺序同样按学生假设固定：停转预测（`motion_stops`）验证「同缸同角燃烧标记 → 第二相位活塞销高度」，即使本地计划走 `compare` 分支也不退回 `paired_motion`；继续运动预测（`motion_continues`）先看活塞销高度再看燃烧标记；节奏变短预测（`rhythm_gap_shorter`）看有效做功间隔与两段相邻事件。
学生假设的判定也按目标区分，并且**问题与否定不算断言**：`活塞会停吗`、`不是曲轴带动的吧`、`曲轴真的会带动它吗？`、`不点火会怎样`、`不点火会不会停` 都记为 `unknown`；含糊措辞（`不确定/未必/不知道/说不准/是否/可能`）同样回落 `unknown`，其中 `可能` 仅在前面不是「么」（即非「怎么可能」）时才算不确定。反问式否定优先于不确定：`明明还在动，哪来的失火？`、`还在转，怎么可能失火？` 在带运动或燃烧证据词时按 `motion_proves_burn` 断言处理。`影响相同`/`不一样` 在 `repeat` 目标下分别映射 `fault_local` 与 `fault_cylinder_specific`；`没点火/不点火` 的陈述保留学生方向：`还能动/也能动/照动` → `motion_continues`，`会停/停了/不动` → `motion_stops`。

旧协议**保持不变**：`validPlan(p, ctx)` 仍只接受 `{goal, move, n}` 三字段、`n` 必须与文本一致、`transfer` 只能在 `review`，由 `engine.test.js` 继续断言。

### 3.3 决策入口 `decideDesign()`

```js
const result = await decideDesign(ctx, transport, controller.signal, timeout);
// → { design, source } 或 { design, source, rejected }
```

1. 先算 `localPlan(ctx)` → `designFromLegacy(plan, ctx)` 作为本地兜底，任何分支都保证有一份合法设计。
2. 无 provider（离线）→ `source:"离线引导"`，不发请求。
3. `legacy.move === "limits"` → 不发请求，`source:"本地回退"`（能力边界只由本地回答）。
4. 否则 `Promise.race([provider(providerRequest(ctx), signal), 定时器/abort])`，**一次交互最多一次上游请求**。
5. 返回 `version === 2` → `validateDesign`：通过则 `source:"模拟模型"`；不通过则回退并带 `rejected` 原因。
6. 返回旧三字段且 `validPlan` 通过 → `designFromLegacy`，`source:"模拟模型"`。
7. 传输层自报拒绝（`{rejected:"…"}`，服务端 400/204/502 时前端这样返回）→ 回退并记录原因。
8. `null`（超时/取消）→ `rejected:"超时或已取消"`；其他杂形 → `rejected:"结构不符"`；抛错 → `rejected:"异常"`。

`providerRequest(ctx)` 只给模型必要且有界的信息：`text`（≤200）、`stage`、`goal`、`n`、`prediction`（≤60）、`hypothesis`、`observed`（最近 4 项）、`rounds`（最近 2 轮，各含 `answer`≤80 与 `reason`≤60）、`verified`（已完成观察 id，最近 6 项）、`missing`（尚缺观察 id，前 3 项）、`hint`、`attempts`（次数）、`lab{target, angle, phase, failed, count, gap}` 和枚举 `schema`。**不含**命令、读数、正确答案、来源、日志、密钥、端点、模型名，`lesson-protocol.test.js` 逐键断言。

### 3.4 服务端适配器 `POST /api/lesson`

与 `/api/plan` 同进程、同监听、同 Host/Origin/Content-Type/体积限制，但独立开关与独立提示词。

| 检查 | 结果 |
| --- | --- |
| `Host` 不是 `127.0.0.1:4173` | 403 |
| 方法/路径/`Origin`/`Content-Type` 不符 | 404 |
| 无 `DEEPSEEK_API_KEY` | 204（前端按回退处理） |
| 有密钥但 `ATOM_LESSON_ONLINE !== "1"` | 204 |
| 请求体 > 12000 字符 | 413 |
| JSON 解析失败 | 400 |
| `validLessonRequest()` 不通过 | 502（`lessonPlan` 返回 `null`） |
| 上游异常、非 2xx、`finish_reason !== "stop"`、content 空或 >2000、JSON 解析失败、`validateDesign` 不通过 | 502 |

`validLessonRequest()` 白名单化上下文：`text` 去空格 ≤200；`stage` 必须是 7 阶段之一；`goal` 合法；`prediction` ≤60；`hypothesis` 不合法则 `unknown`；`hint`/`attempts` 夹在 0–9；`observed` 过滤后保留最近 4 项；`rounds` 过滤后保留最近 2 轮（`answer`/`reason` 各限长）；`verified` 过滤后保留最近 6 项；`missing` 过滤后保留前 3 项；`lab` 只保留 `angle/phase/target/failed/count/gap/start/pin`。未知字段一律丢弃，客户端无法覆盖密钥、端点、模型或系统提示词。

上游参数固定：`model = DEEPSEEK_MODEL || "deepseek-flash"`、`thinking:{type:"disabled"}`、`temperature:0.2`、`max_tokens:400`、`response_format:{type:"json_object"}`、15 秒超时、`Authorization: Bearer <key>`。系统提示词由 `lessonPrompt` 构造，包含全部枚举、目标与观察的对应、`rounds`/`verified`/`missing` 的用法（不重复已完成观察、优先补尚缺证据）、禁止项与一个示例。

上游地址同样由 `upstream()` 决定（`DEEPSEEK_API_URL` 或默认官方地址）。浏览器无法设置端点、模型、密钥或系统提示词。`request.needMeta=true` 时，`lessonPlan()` 通过 `observe()` 记录模型/Token/耗时/状态，并以 `X-ATOM-*` 自定义头回传（`ai-eval.js` 的 `headerSet`），响应体结构与校验不变；前端把观测写入 `session.meta` 供快照查看。`lesson.ui` 阶段栏（`#lessonPhase`）按真实代码路径显示：正在理解问题 → 正在设计实验 → 正在核对机械状态（回退时标注）→ 准备开始验证；不是定时假进度。

### 3.5 本地执行器：设计如何真正影响三维实验

`lesson-ui.js` 的 `runDesign(design)` 严格按 `design.observations` 的顺序执行，每一步都通过 `ATOMLab.command()` 调用既有动作，再用 `read()` 读回真实状态：

| 观察 | 实际动作 | 读回的读数 |
| --- | --- | --- |
| `combustion_marker` | 剖面 → 必要时注入失火 → 采样 | 缸号、角度、`failed`、相位、次数、间隔 |
| `paired_motion` | 剖面 → 失火 → `replay` 同步对照，等待动画结束 | 停帧角度、`comparing`、相位、销高 |
| `piston_height` | 先采同缸同角度的**正常**状态 → 注入失火 → 同角度再采 → 另一相位静帧 | `checkPair()` 校验的成对读数 + 两个相位的 `pin` |
| `event_gap` | 采样 | `count`、`gap`、`start` |
| `pulse_timeline` | 剖面 + 失火 | 缺失缸列表、`gap`、缺口起点 |
| `adjacent_events` | 采样 | 从 `read().events` 匹配缺口**前后两个真实有效事件**的缸号与起点，并给出缺失缸、采样角、本缸相位 |
| `valve_state` | 采样 | `intake`、`exhaust` 升程 |

执行前先把计划写成预览卡（`#planWhy` 理由 + `#planSteps` 顺序列表），执行中逐步标记，保证「预览与执行一致」。若 `design.n` 与当前缸不同且 `move === "design"`，先 `select(n)` 再执行。

**R1 修正（2026-12-21）**：

- 相邻事件不再用 `(start ± 120) % 720` 推算。旧写法在 7 缸给出「1 缸 660° → 5 缸 180°」，正确值是从 `events` 匹配到的「1 缸 0° → 5 缸 120°，缺失 7 缸 60°」；1 缸回绕为「10 缸 660° → 7 缸 60°」。`adjacentFrom()` 逐缸有 Node 测试。
- 运动证据必须先正常、再同缸同角度失火，`checkPair()` 通过后才允许展示；旧实现两次采样都在失火状态（7 缸 108° 与 175°），不能叫对照。
- 两相位运动证据之间插入可取消的停留（`frame()`），让学生真的看到两帧，而不是瞬间跳位。
- 减少动态效果时，`paired_motion` 作为第一项也会先注入失火再采样，记录里标记 `substitutedFrom:"paired_motion"`；不把一张静帧解释成运动证据。
- 跨缸换缸前先记录原缸的真实样本（`session.transferBase`），换缸后清空 `runs`，旧证据不会跨缸复用。

动画完成不能靠命令返回值：`replay` 之后 `waitFor(() => !read().demo, 6000)`，超时即交还控制，不拼接过期证据。

### 3.5.1 判分：精确选项 ID + 真实采样

`questionFor()` 与 `transferFor()` 的每个选项都带 `id`，`gradeFocus(focus, id, facts)` 只比较 id 与事实：

| 追问 | 正确 id | 判定依据 |
| --- | --- | --- |
| `evidence_of_combustion` | `cannot` | 当前 `failed === true` |
| `motion_source` | `crank` | 当前 `failed === true` |
| `gap_arithmetic` | 实际 `gap` 的字符串 | `read().gap` |
| `transfer_difference` | `gap_only` | 两次真实采样：`count`、`gap` 相同且缺口位置改变 |
| `limits` | `cannot` | 能力边界 |

**R1 修正**：旧实现用 `/一样/.test(label)` 判「换缸影响」，导致「不一样」通过；也接受「次数与最大间隔」这种把不变量说成变化量的答案。现在不再对文本做包含匹配。换缸验证会先记录原缸样本（7 缸 60°、11 次、120°），换到 11 缸后再采（180°、11 次、120°），用 `compareCylinders()` 逐项比较；答错可用同一组选项重试，`attempts` 记录每次的 id、ok 与前后样本。复盘区分「与采样吻合」（自主答对）、「需复习」、「已看过讲解，未独立复述传动关系」（assisted）、「尚未验证」。

### 3.6 取消、过期与接管

新提问、点预测、切缸、拖动曲轴、手动接管、重新探究、收起导师、退出实验都会 `cancel()`：置 token、`abort()` 在途请求、清等待器。回包时若 `pending !== controller` 或面板已关，直接丢弃，**不补执行离线方案**。

「暂停 / 恢复正常 / 退出」由 `localIntent()` 在进入模型决策前拦截，本地立即执行并 `cancel()`，不发请求；`lesson.check.js` 用计数 provider 断言调用数为 0。

`lesson.check.js` 覆盖：关面板后晚到回复不生效；新问题覆盖旧问题，晚到的旧设计不生效；拖动转角触发接管并清空计划卡。

### 3.7 来源标注（导师）

| 标注 | 含义 |
| --- | --- |
| `离线引导` | 页面无 `data-lesson`，全部由本地规则生成 |
| `在线适配器` | 经 `/api/lesson` 收到并通过校验的回复，且未注入 mock |
| `模拟模型` | `ATOMTeaching.useMock()` 注入的 provider 返回并通过校验 |
| `本地回退` | 有传输通道但调用失败/超时/被服务端拒绝/校验不通过 |

回退原因写入 `session.rejected` 并显示在历史日志里，不显示模型原始 JSON。

### 3.8 页面接口

```js
window.ATOMTeaching.snapshot();               // 深拷贝快照
window.ATOMTeaching.useMock(fn);              // 注入受控 provider，返回布尔
window.ATOMTeaching.useMock(null);            // 恢复离线规则
window.ATOMLab.read();                        // 只读机械状态
window.ATOMLab.command({ action, n });        // 唯一能改变实验的入口
```

`useMock(fn)` 既不是函数也不是 `null` 时返回 `false` 且不改现状；注入前 `cancel()` 在途请求。mock 永远不会进入真实上游：`provider` 优先于在线传输，且 `lesson-adapter.test.js` 断言请求体里不出现密钥、session 或日志。

`stage` 七个阶段：`predict`（提出假设）、`plan`（实验设计）、`normal`（观察正常）、`observe`（对照实验）、`review`（分析现象）、`transfer`（换缸验证）、`report`（实验复盘）。

## 四、两条链路的校验对照

| 检查对象 | 普通助手 | 实验导师 |
| --- | --- | --- |
| 字段集合 | `validReply` 未知字段整条作废 | v2 `validateDesign` 键集合必须恰好七个；v1 `validPlan` 恰好三个 |
| 枚举 | `topic`/`lesson`/`contrast` 查表 | `goal`/`move`/`hypothesis`/`observations`/`questionFocus` 查表 |
| 缸号 | `a`/`b` 必须合法 | `n` 必须合法且与用户文本一致；换缸只允许 `move:"design"` |
| 动作 | `commands.validate()` 白名单 | 无动作字段：观察 id 由本地映射到 `ATOMLab.command()` |
| 本地事实 | `tutor.experiment()` 搜索可行角度 | 执行前后 `lab.read()` 读数比对；动画要等 `demo` 结束 |
| 上下文隔离 | `ctx` 由前端构造后序列化 | `providerRequest()` 只读有界摘要；服务端再白名单化一次 |

注意：导师链路没有 `tool` 字段，也不可能让模型操作实验；实验只能由 `window.ATOMLab.command()` 改变。模型给的观察顺序**确实会改变**实际动作序列，这是本轮的核心变化。

## 五、校验能力的真实边界

必须区分三类，不能笼统写成「AI 输出已被验证」：

| 类别 | 覆盖内容 | 例子 |
| --- | --- | --- |
| **结构校验**（代码强制） | 字段集合、类型、枚举、缸号、长度、阶段约束、观察与目标匹配 | `validReply`、`validPlan`、`validateDesign`、`commands.validate` |
| **本地事实校验**（代码强制） | 事件的缸号/角度/缺失、相位、冲程、间隔、证据比对 | `experiment.read()`、`engine.state()`、`checkPair()` |
| **仅提示词约束**（无强制） | 教学设计是否真的适合这个学生、追问措辞是否恰当 | `lessonPrompt` 里的教学目标与禁止项 |

换句话说：模型说「这一缸的活塞在上行」不会被任何代码核对；能保证的只是它拿到的是本地算好的 `phase`/`stroke`，它不能说出一台 13 缸发动机，也不能指定任意命令或读数。TASK-004 的 A、B 同假设同计划，日志只记到计划。不同方案驱动画面有模拟验证，**真实模型能否按误解改变实验仍待验证**。见 [007 复验](../handoff/TASK-007.md)。

## 六、超时、取消、过期、回退

| 环节 | 实现 | 有直接测试证据吗 |
| --- | --- | --- |
| 助手前端 20 秒超时 | `AbortSignal.timeout(20000)`（`assistant.js:220`） | **无**（浏览器测试不联网） |
| 服务端上游 15 秒超时 | `AbortSignal.timeout(15000)` | **无** |
| 助手请求过期丢弃 | `ticket` 自增，返回后 `id !== ticket` 即丢弃 | **无**直接用例；逻辑在 `assistant.js:188、224` |
| 助手切面板取消 | 关闭面板调 `cancel()`，在途请求结果被丢弃 | **无** |
| 导师 5 秒竞速（mock）/ 12 秒（在线） | `decideDesign()` 内 `Promise.race`，超时返回 `rejected:"超时或已取消"` | **有**：`lesson-protocol.test.js` 用永不 resolve 的 provider 断言超时、abort、抛错、离线四种回退 |
| 导师过期丢弃 | `pending !== controller` 或面板关闭即丢弃 | **有**：`lesson.check.js` 关面板后 resolve、新问题覆盖旧问题两个用例 |
| 导师本地即时指令 | 「暂停 / 恢复正常 / 退出」在 `localIntent()` 抢先执行并取消在途请求 | **有**：`lesson.check.js` 用计数 provider 断言 0 次调用 |
| 导师本地回退 | `source` 为 `本地回退`/`离线引导` | **有**：`lesson-protocol.test.js` 20 组非法设计 + `engine.test.js` 旧协议用例 |
| 导师在线失败回退 | 429/500/空 content/截断/非 JSON → 502 → 前端回退 | **有**：`lesson-adapter.test.js` 8 组、`lesson.online.check.js` 错误/空/截断三态 |
| 助手本地回退 | `coach()` | 部分：`commands.test.js` 覆盖 `coach()` 的分支，未覆盖浏览器来源标注 |

「有实现、无测试」的项已在 [../agents/QA_ENGINEER.md](../agents/QA_ENGINEER.md) 的覆盖表中标注，任何材料引用前应先补测试或明确标注。

## 七、安全与合规

1. 密钥只在服务端进程内读取（`assistant-server.js` 的 `process.env.DEEPSEEK_API_KEY`）。`env.js` 可在启动时从项目根 `.env` 载入（`DEEPSEEK_API_KEY / DEEPSEEK_API_URL / DEEPSEEK_MODEL / ATOM_LESSON_ONLINE`，已有 `process.env` 优先，不覆盖终端注入）；`.env` 已被 `.gitignore` 排除，不会进 Git。密钥不写日志、不进前端、不进 dist、不进响应头，`ai-eval.js` 只记录响应自带的 usage。
2. 服务端只监听 `127.0.0.1` 并校验 `Host`/`Origin`，不是开放代理；客户端无法覆盖密钥、上游地址、模型或系统提示词。
3. 模型输出必须过白名单；本地不执行模型提供的任何代码。导师的 `/api/lesson` 只在服务端口回传通过 `validateDesign` 的设计。
4. 读数一律来自 `engine.js` / `experiment.js`。
5. 六种来源（初始连接标志、真实请求成功、导师在线适配器、模拟模型、本地回退、本地课程）在界面与文档中都必须分开表述。
6. 导师在线默认关闭，需要服务端同时具备密钥与 `ATOM_LESSON_ONLINE=1`；关闭状态下前端不发任何请求。

## 八、真实联调记录（TASK-004，已执行）

TASK-004 已按下列步骤完成真实联调（密钥配置在项目 `.env`，已 Git 忽略；用完即删可关闭在线能力）：

1. ✅ 设置密钥与 `ATOM_LESSON_ONLINE=1` 后 `node live-eval.js`，页面带 `data-lesson` / `data-deepseek`，导师来源显示「在线适配器」；联调期间截图已存 `dist/live-c-{1600,1366,390}.png`。
2. ✅ 六场景 A–F + 普通助手 A2 各提问一次；A/B/D1 返回合法 v2 设计，A 与 B 的 `observations` 相同（见 [AI_EVALUATION.md](AI_EVALUATION.md)）。
3. ✅ 非法/不合意返回整条回退：C/D2/E/F 在真实模型下回退本地设计，`rejected` 有原因，无半执行。
4. ✅ 超时与回退：`decideDesign()` 12 秒竞速与回退路径由 `lesson-protocol.test.js` 覆盖；真实运行未触发超时。
5. ✅ 检查真实回复合规率与延迟：A/B/D1 有 HTTP 200 记录，A2 有普通助手回复，样本见 `dist/live-eval-host.txt`。
6. ✅ 全量回归：`npm test` 48/48、`node lab.check.js / lesson.check.js / questions.check.js / lesson.online.check.js` 全部 exit 0、`lesson.online.check.js` 报告 `upstream calls: 8 · external: 0`。
7. ✅ 记录真实调用与回退过程作为证据（[AI_EVALUATION.md](AI_EVALUATION.md)、[../competition/EVIDENCE.md](../competition/EVIDENCE.md)）.未执行的是「断网实体验证」，离线断网能力由离线构建与 `lesson.online.check.js` 的假上游覆盖。

## 九、已登记的实现风险

| 风险 | 表现 | 影响 |
| --- | --- | --- |
| 真实样本量小 | 有接入记录，跨轮调用总数未核实 | 不能声称「真实模型理解准确」或给准确率；文档与界面只标注「真实调用已联调」 |
| 导师设计质量 | 枚举合法不等于教学设计合理 | 合法但重复的观察顺序仍可能低效 |
| 动态字段 | `snapshot()` 字段随进度变化 | 外部脚本若断言字段集合会误判 |
| 拆解期间动作 | `pause`/`play` 被 `begin()` 拒绝，但 `ATOMLab.command({action:"play"})` 不受限 | 两条通路的限制不一致 |
| 减少动态效果替代 | `paired_motion` 降级为两个静帧 | 只能证明位移，不能展示连续运动 |
