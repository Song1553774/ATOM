# AI 协议

最后核对：2026-12-20（R1 返工） · 基线 `974a3ba` · 核对方式：逐行阅读 `assistant.js`、`assistant-server.js`、`commands.js`、`tutor.js`、`lesson.js`、`lesson-ui.js`、`app.js`（`begin()` 第 904–967 行），并核对 `engine.test.js`、`lesson.check.js` 的实际断言

本文只写**代码里真实存在**的行为。真实 DeepSeek API 仍处于暂停状态（`DECISIONS.md` D07、D16），仓库无密钥、无联调记录。

## 一、两条独立链路

| | 链路 A · 普通助手 | 链路 B · 实验导师 |
| --- | --- | --- |
| 入口 | 右侧「AI」面板、点选零件后提问 | 实验内「实验导师」、输入「第七缸失火会怎样」 |
| 调用方式 | 浏览器 `fetch('/api/plan')` → 本地 Node 服务 → 上游 API | 进程内函数调用 `decide(ctx, provider, signal)` |
| 模型返回 | `answer` + 可选 `next/tool/topic/lesson/contrast/a/b` | 只有 `move/goal/n` |
| 校验 | `validReply()` + `commands.validate()` | `validPlan()` |
| 生产适配器 | **有**（`assistant-server.js` 调 DeepSeek），真实效果未验收 | **没有**，只有 `useMock()` 注入 |
| 默认行为 | 无密钥/离线时走 `coach()` 本地课程 | 走 `localPlan()` 离线引导 |
| 影响范围 | 可以触发界面动作（剖视、定位、对照、暂停/播放） | 只能选择教学分支，动作由调用方执行 |

两条链路**不共享**返回值格式、不共享校验器、不共享回退函数。不存在「所有 AI 请求统一经过三层校验」这样的设计。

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

上游调用参数（`plan()` 内固定）：模型 `DEEPSEEK_MODEL` 或默认 `deepseek-flash`、`thinking: {type:"disabled"}`、`max_tokens: 1000`、`response_format: {type:"json_object"}`、15 秒超时、`finish_reason` 必须为 `stop`，否则返回 `null`。

`ctx` 上的 `phase` / `stroke` / `intake` / `exhaust` 由服务端用 `engine.state` 补算后写入，模型看到的是本地算好的机械事实。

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
| `DeepSeek`（**初始**） | `assistant.js:28`，页面加载时 `connected` 为真 | **只证明页面具备连接条件**，不能证明发生过任何一次模型请求 |
| `DeepSeek`（**请求后**） | 请求成功且 `validReply` 通过 | 这一次确实收到了通过校验的模型回复 |
| `本地回退` | `connected` 为真，但请求失败/超时/被拒/校验不通过 | 走了 `coach()` |
| `本地课程` | `connected` 为 false，或本次是推荐问题的离线回答 | 走 `coach()` / 本地题库 |
| `离线` | 页面加载时 `connected` 为 false | 与「本地课程」同义，只是初始态 |

初始态显示 `DeepSeek` 是一个**真实存在的展示风险**：页面刚加载、尚未提问时就会显示该标签。评委若截图取证，可能误读为「已在线运行」。这属于界面行为，本轮不修改代码，登记为待办。

`coach()` 的本地能力：先查零件专项回答 → 再匹配本地中文指令 `commands.local()` → 再落到相位读数与四冲程固定讲解 → 无法判断时给澄清句。**没有通用语言理解**。

## 三、链路 B：实验导师

### 3.1 session 结构

`lesson-ui.js` 的 `reset()` 初始化 9 个字段：

| 字段 | 初始值 | 含义 |
| --- | --- | --- |
| `stage` | `predict` | 当前阶段（7 个阶段之一） |
| `goal` | `null` | 探究目标，`null` 表示未选 |
| `prediction` | `null` | 学习者的预测选项 |
| `history` | `[]` | 教学历史，上限 60 条 |
| `rows` | `[]` | 证据行，来自 `lesson.evidence()` |
| `hint` | `0` | 已用提示次数 |
| `attempts` | `[]` | 评分尝试 `{n, num, ok}` |
| `source` | `"离线引导"` | 决策来源 |
| `reason` | `""` | 学习者填写的理由 |

**教学过程中动态出现**的字段（`reset()` 里没有，只在走到对应分支时写入）：

| 字段 | 写入位置 | 含义 |
| --- | --- | --- |
| `normal` | `lesson-ui.js:184` | 未失火时的基线证据快照 |
| `assisted` / `reasoned` | 156（初始化 false）、347、513（置 true） | 是否用过讲解、是否填写过理由 |
| `rhythm` | 280 | 是否执行过节奏类实验 |
| `repeated` | 308 | 是否做过换缸重复验证 |

`window.ATOMTeaching.snapshot()` 返回的是 `{...session, open}` 的深拷贝。它可能带也可能不带上述 5 个动态字段，`lesson.check.js` 只依赖 `stage`、`rows`、`attempts`、`source` 这些确定字段。

### 3.2 调用与协议

```js
const ctx = { ...session, text, lab: read() };
const p = await decide(ctx, provider, controller.signal);
```

返回只有三个字段：

```json
{ "move": "compare", "goal": "motion", "n": 7 }
```

`move` ∈ `design/compare/rhythm/repeat/explain/hint/transfer/limits/clarify`；`goal` ∈ `motion/rhythm/repeat`；`n` 为合法缸号。

`validPlan(p, ctx)` 七条必须同时满足：

1. 键集合恰好 `goal,move,n`；
2. `goal` 属于 `goals` 且是 string；
3. `move` 属于 `moves`；
4. `n` 属于 `order`；
5. `n === parseTarget(ctx.text, ctx.lab.target)`（用户文本没提别的缸时，模型不能擅自换缸）；
6. `n === 当前缸` 或 `move === "design"`；
7. `move === "transfer"` 只能出现在 `review` 阶段。

`decide()`：先算 `localPlan(ctx)`；存在 provider 且兜底不是 `limits` 时，用 5000 ms 定时器与 `signal` 三方竞速；通过校验返回 `source: "模拟模型"`，否则返回 `source: provider ? "本地回退" : "离线引导"`。

`request` 是 `structuredClone(ctx)` + `schema` 枚举，因此 provider 修改自己的入参不会影响页面状态——`engine.test.js:113–123` 用「provider 把 `lab.target` 改成 5」的用例断言了这一点。

### 3.3 页面接口

```js
window.ATOMTeaching.snapshot();               // 深拷贝快照
window.ATOMTeaching.useMock(async (ctx, signal) => ({ move: "compare", goal: "motion", n: 7 }));
window.ATOMTeaching.useMock(null);            // 恢复本地规则
```

`useMock(fn)` 返回布尔：既不是函数也不是 `null` 时返回 `false` 且不改现状；注入前会 `cancel()` 在途请求。

`stage` 七个阶段：`predict`（提出假设）、`plan`（实验设计）、`normal`（观察正常）、`observe`（对照实验）、`review`（分析现象）、`transfer`（换缸验证）、`report`（实验复盘）。

### 3.4 生产适配器不存在

仓库内没有把 `decide()` 接到真实模型的代码。实验导师的「在线」只存在于接口形状：只要注入一个 provider 就能工作。

因此：

- 可以说「实验导师是离线教学状态机 + 可注入决策接口」；
- **不可以**说「实验导师已实现在线推理」，即使普通助手已经能连上服务端——两者不是同一条链路。

## 四、两条链路的校验对照

| 检查对象 | 普通助手 | 实验导师 |
| --- | --- | --- |
| 字段集合 | `validReply` 未知字段整条作废 | `validPlan` 键集合必须恰好三个 |
| 枚举 | `topic`/`lesson`/`contrast` 查表 | `move`/`goal` 查表 |
| 缸号 | `a`/`b` 必须合法 | `n` 必须合法且与用户文本一致 |
| 动作 | `commands.validate()` 白名单 | 无动作字段，只有 `move` |
| 本地事实 | `tutor.experiment()` 搜索可行角度 | `lab.read()` 快照 + `checkPair()` 比对 |
| 上下文隔离 | `ctx` 由前端构造后序列化 | `structuredClone` + 只读使用 |

注意：导师链路没有 `tool` 字段，也不可能让模型操作实验；实验只能由 `window.ATOMLab.command()` 改变。

## 五、校验能力的真实边界

必须区分三类，不能笼统写成「AI 输出已被验证」：

| 类别 | 覆盖内容 | 例子 |
| --- | --- | --- |
| **结构校验**（代码强制） | 字段集合、类型、枚举、缸号、长度、阶段约束 | `validReply`、`validPlan`、`commands.validate` |
| **本地事实校验**（代码强制） | 事件的缸号/角度/缺失、相位、冲程、间隔、证据比对 | `experiment.read()`、`engine.state()`、`checkPair()` |
| **仅提示词约束**（无强制） | 回答的自然语言内容是否准确、是否真的「不捏造功率」 | `teaching` 系统提示词里的「不得捏造测量、功率、执行结果」 |

换句话说：模型说「这一缸的活塞在上行」不会被任何代码核对；能保证的只是它拿到的是本地算好的 `phase`/`stroke`，以及它不能说出一台 13 缸发动机。

## 六、超时、取消、过期、回退

| 环节 | 实现 | 有直接测试证据吗 |
| --- | --- | --- |
| 助手前端 20 秒超时 | `AbortSignal.timeout(20000)`（`assistant.js:220`） | **无**（浏览器测试不联网） |
| 服务端上游 15 秒超时 | `AbortSignal.timeout(15000)` | **无** |
| 助手请求过期丢弃 | `ticket` 自增，返回后 `id !== ticket` 即丢弃 | **无**直接用例；逻辑在 `assistant.js:188、224` |
| 助手切面板取消 | 关闭面板调 `cancel()`，在途请求结果被丢弃 | **无** |
| 导师 5 秒竞速 | `decide()` 内 `Promise.race` | **无**（`engine.test.js` 用的是立即返回/立即抛错的 provider） |
| 导师过期丢弃 | `pending !== controller` 或面板关闭即丢弃 | **有**：`lesson.check.js:87–90` 注入挂起 promise，关闭面板后再 resolve，断言未生效 |
| 导师本地回退 | `source` 为 `本地回退`/`离线引导` | **有**：`engine.test.js` 五组非法返回全部断言为 `本地回退` |
| 助手本地回退 | `coach()` | 部分：`commands.test.js` 覆盖 `coach()` 的分支，未覆盖浏览器来源标注 |

「有实现、无测试」的项已在 [../agents/QA_ENGINEER.md](../agents/QA_ENGINEER.md) 的覆盖表中标注，任何材料引用前应先补测试或明确标注。

## 七、安全与合规

1. 密钥只在 `assistant-server.js` 进程内读取（`process.env.DEEPSEEK_API_KEY`），不写文件、不进前端。
2. 服务端只监听 `127.0.0.1` 并校验 `Host`/`Origin`，不是开放代理。
3. 模型输出必须过白名单；本地不执行模型提供的任何代码。
4. 读数一律来自 `engine.js` / `experiment.js`。
5. 五种来源（初始连接标志、真实请求成功、本地回退、本地课程、推荐问题离线回答）在界面与文档中都必须分开表述。

## 八、未来恢复联调时的验收步骤（未执行）

1. 设置密钥后 `npm run assistant`，确认页面出现 `DeepSeek` 标注——注意这只是连接条件，需真正提交一次提问后再截图。
2. 「怎么做功的？」应无零件名也能回答，且不触发长拆解。
3. 点选零件后连续追问、再切件，检查 `topic` 指代是否更新。
4. 换起始缸，验证模型提出的冲程条件能被 `tutor.experiment()` 搜索实现；无法成立的缸对必须给出说明。
5. 构造非法返回（未知字段、越界缸号、`contrast` 只有一个元素）确认被拒绝并回退。
6. 断网验证 20 秒超时与「本地回退」标注。
7. 全量回归：`npm test`、`npm run build`、`npm run check`、`node lab.check.js`、`node lesson.check.js`、`node questions.check.js`。
8. 记录真实对话与失败修复过程作为证据（见 [../competition/EVIDENCE.md](../competition/EVIDENCE.md)）。

## 九、已登记、未修改的实现风险

| 风险 | 表现 | 影响 |
| --- | --- | --- |
| 初始来源标注 | 页面刚加载就显示 `DeepSeek` | 截图可能被误读为已在线运行 |
| 超时无测试 | 20 秒 / 15 秒 / 5 秒竞速均无直接用例 | 改动超时逻辑时没有回归保护 |
| 导师动态字段 | `snapshot()` 字段随进度变化 | 外部脚本若断言字段集合会误判 |
| 拆解期间动作 | `pause`/`play` 被 `begin()` 拒绝，但 `ATOMLab.command({action:"play"})` 不受限 | 两条通路的限制不一致 |