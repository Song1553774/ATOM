# TASK-003 交付报告

## 1. 交付结论

- 状态：R1 返工完成，回到 REVIEW，待总指挥验收（未自行判定通过）
- 一句话结论：实验导师不再走固定分支——模型（或离线规则）产出一份七字段教学设计，本地校验、预览、按顺序执行并读回真实读数；同一机械现场下，不同学生回答会得到不同的观察顺序和追问。
- 是否改变架构：是，但只在导师链路内。新增 `lesson-protocol.js`（纯逻辑 v2 协议）与 `POST /api/lesson`（默认关闭）；旧 `{move, goal, n}` 协议、`window.ATOMTeaching`、`window.ATOMLab`、`commands.js` 白名单、运动学与机械数值均未改。
- 是否新增依赖：否。`package.json` 只改了 `test` 脚本的测试文件列表。
- 真实 API：**未调用**。全部在线证据来自本机假上游（`127.0.0.1:4174`），测试断言外部请求数为 0。
- R1 首轮验收的四组问题（事件读数、跨缸判分、真实对照、教学适配）已逐项修复，前后证据见 §14。

## 2. 任务理解

目标不是「让 AI 多说话」，而是让经过校验的教学决策真正改变三维实验：观察什么、按什么顺序、看完问什么、换哪个缸验证。验收边界有三条硬线：

1. 同一现场、同一问题下，两份不同的**合法**设计必须产生不同的实际动作序列，且合法设计不能被后置关键词分支覆盖；
2. 非法设计整条丢弃并回退，不能部分执行；
3. 模型仍然碰不到读数、命令、密钥、端点。读数只能由 `engine.js`/`experiment.js` 产生。

R1 追加的边界：读数必须来自真实事件而不是等距推算；判分只认精确选项与实测；运动对照必须是同缸同角度的正常/失火成对读数；教学追问必须与目标一致，问句和否定句不算预测。

## 3. 实际完成内容

1. **v2 教学决策协议**：`version/goal/n/hypothesis/observations/move/questionFocus` 七字段，7 种观察、8 种假设、6 种追问方向；20 条拒绝规则，拒绝原因是稳定中文串并逐条断言。
2. **决策入口 `decideDesign()`**：一次交互最多一次上游请求；超时（mock 5 秒 / 在线 12 秒）、取消、异常、非法、旧协议各有明确回退与 `rejected` 原因；离线时不发请求。
3. **在线适配器**：`assistant-server.js` 新增 `POST /api/lesson`、`lessonPrompt`、`validLessonRequest()`、`lessonPlan()`。默认关闭，需密钥 + `ATOM_LESSON_ONLINE=1`；关闭时返回 204 且页面不带 `data-lesson`。服务端白名单化请求、自己拼系统提示词、校验后再回传。
4. **计划执行器**：`lesson-ui.js` 重写为「预览 → 按 `observations` 顺序执行 → 读回 → 只问一个问题」。预测按钮与自由输入走同一入口，删除了原先在 `answer()` 尾部覆盖模型结果的关键词分支。
5. **可辨识状态**：预览卡（理由 + 顺序列表）、执行中逐步打勾、等待时「停止等待」、超时/接管、来源四种标注（离线引导 / 模拟模型 / 在线适配器 / 本地回退）。减少动态效果时把并排动画降级为两个相位的静帧读数，并标注 `substitutedFrom`。
6. **普通助手来源歧义修复**：初始标注由 `DeepSeek` 改为「在线就绪」。
7. **测试**：新增 15 项 Node 测试（协议 9 + 适配器 7，共 39 项）；`lesson.check.js` 重写为 12 组离线浏览器断言；新增 `lesson.online.check.js` 走本机服务 + 假上游全链路。

## 4. 文件修改清单

| 文件 | 修改内容 | 修改原因 | 风险 |
| --- | --- | --- | --- |
| `lesson-protocol.js` | 新增：v2 协议、校验、预览文本、`providerRequest`、`transferFor` | 让「设计」成为可单测的纯数据 | 中：枚举扩张后需同步提示词与文档 |
| `lesson.js` | 新增 `decideDesign()`；`localPlan` 识别预测短句；保留旧 `decide()` | 新旧协议并存，避免破坏 `engine.test.js` | 低 |
| `lesson-ui.js` | 重写为计划执行器（预览、顺序执行、分级提示、换缸、复盘、取消） | 让校验后的决策真正驱动实验 | 中高：本轮改动最大的文件 |
| `assistant-server.js` | 新增 `/api/lesson` 与适配函数；启动日志显示导师状态 | 可选真实上游，与普通助手隔离 | 中：新增对外状态码（204/502） |
| `assistant.js` | 初始来源标注改为「在线就绪」 | 消除「加载即在线成功」的误读 | 低 |
| `index.html` | 导师面板新增计划卡（`#planWhy`、`#planSteps`） | 预览需要可见位置 | 低 |
| `style.css` | 计划卡、步骤状态、主按钮样式 + 移动字号 | 沿用深空黑曜风格 | 低 |
| `lesson-protocol.test.js` | 新增 9 项 | 协议与回退的直接证据 | — |
| `lesson-adapter.test.js` | 新增 7 项 | 适配器与白名单的直接证据 | — |
| `lesson.check.js` | 重写 12 组离线断言 | 计划预览、执行顺序、分级提示、过期、接管、视口 | — |
| `lesson.online.check.js` | 新增 | 「请求 → 服务端 → 校验 → 执行」整链路 | 需空闲端口 4173/4174 |
| `package.json` | 仅 `test` 脚本追加两个测试文件 | 让新测试进入 `npm test` | 无 |
| `app.js` / `lab.js` | **未改** | `lab.js` 已有 `lesson.change()` 接线，`app.js` 无需改动 | 无 |

## 5. 技术决策

| 决策 | 备选方案 | 选择理由 | 影响 |
| --- | --- | --- | --- |
| 新增 v2 协议而不是扩展三字段 | 在 `validPlan` 里加可选字段 | 旧协议「未知字段整条作废」是验收过的行为，扩字段等于削弱它 | 两套校验并存，需在文档里写清 |
| 观察顺序由模型选、由本地执行 | 让模型直接给命令列表 | 命令列表无法约束读数与副作用；观察 id 可枚举、可映射、可校验 | 本地执行器必须保持「预览=执行」 |
| 服务端与浏览器各校验一次 | 只信任服务端 | 服务端不知道页面当前阶段与缸号；浏览器不知道密钥 | 双重校验，错误原因统一 |
| 导师在线默认关闭、双开关 | 与普通助手共用 `DEEPSEEK_API_KEY` 即开启 | 教学链路是新代码，未经真实联调，不应默认暴露给评委 | 需要 `ATOM_LESSON_ONLINE=1` |
| 超时后整条回退，不重试 | 自动重试一次 | 任务书禁止自动循环调用；重试会造成重复故障注入 | 一次交互最多一次请求 |

## 6. 用户可观察的变化

1. 打开 `dist/ATOM-V12.html`（离线）或 `npm run assistant` 后访问 <http://127.0.0.1:4173/>。
2. 点「实验」→「实验导师」→ 选「活塞运动」→ 点「活塞会停」。
3. 应看到：一张计划卡，写明「为什么这样安排」和两步观察顺序；按钮为「开始验证 / 修改预测 / 直接讲原理」。
4. 点「开始验证」后，画面按计划依次切剖面、注入失火、采样、静帧，每步打勾；结束后只问一个问题「橙光消失了，活塞还在动。下面哪一条观察能说明它仍在燃烧？」。
5. 换一个入口回答（例如「想看做功间隔」）应看到**另一条**顺序：先采缺失事件，再定位缺口，问题变成「缺口前后两次有效做功之间隔了多少度？」。
6. 不应看到：固定七步流程、模型原始 JSON、读数由模型给出、切缸后仍拼接过期证据。

## 7. 接口变化

| 接口 | 变化 | 兼容性 |
| --- | --- | --- |
| `POST /api/lesson` | 新增 | 不影响 `/api/plan`；关闭时 204 |
| `decideDesign(ctx, provider, signal, timeout)` | 新增导出 | 旧 `decide()` 保留 |
| `window.ATOMTeaching.useMock(fn)` | 语义扩展：provider 现在收到 v2 请求，可返回 v2 设计或旧三字段 | 旧 provider 仍被接受 |
| `window.ATOMTeaching.snapshot()` | 新增字段 `design`、`runs`、`hypothesis`、`rejected` 等 | 只增不改；旧字段仍在 |
| `window.ATOMLab` | **无变化** | — |

## 8. 验证结果

| 验证项目 | 命令或方法 | 结果 | 证据 |
| --- | --- | --- | --- |
| 单元测试 | `npm test` | 39 项通过，0 失败（≈1.1 s） | `lesson-protocol.test.js` 9 + `lesson-adapter.test.js` 7 + 原 23 |
| 构建 | `npm run build` | 成功 | `dist/ATOM-V12.html` |
| 离线验收 | `npm run check` | `offline controls passed` | 终端输出 |
| 实验专项 | `node lab.check.js` | `misfire lab passed` | 终端输出 |
| 导师专项 | `node lesson.check.js` | `adaptive teaching branches passed` | 12 组断言 |
| 在线链路 | `node lesson.online.check.js` | `online lesson path passed · upstream calls: 6 · external: 0`；`lesson adapter disabled by default passed` | 假上游，无真实请求 |
| 推荐问题 | `node questions.check.js` | `part selection, phase changes, drafts, motion and stop passed` | 终端输出 |
| 视口 | 1600×900 / 1366×768 / 390×844 | 无横向溢出，计划卡与按钮可达 | `dist/t3-1600.png`、`dist/t3-390.png` |
| 减少动态效果 | `reducedMotion: "reduce"` | 并排动画降级为两相位销高，标记 `substitutedFrom` | `lesson.check.js` 断言 |
| 本地事实 | 浏览器内 `ATOMLab` | 正常 12 次/60°，失火 11 次/120°；7 缸在 60° 缺失；1、5 缸仍在 0°、120°；恢复回 12/60 | `lesson.check.js` |
| 真实模型 | — | **未运行** | 无 |

### 8.1 两条教学路线的实测数据（同一现场：7 缸失火，曲轴 60° 起点）

**路线 A · 学生说「活塞会停」** — 来源「离线引导」

- 计划：`goal=motion`、`hypothesis=motion_stops`、`observations=[combustion_marker, piston_height]`、`move=design`、`questionFocus=evidence_of_combustion`
- 理由：你用「活塞会不会停」判断是否燃烧。把两次画面停在同一角度，再对照燃烧标记。
- 实际顺序与读数：
  1. `combustion_marker` → 7 缸 108° 无燃烧，`count=11`、`gap=120`
  2. `piston_height` → 108° 销高 2.431、175° 销高 1.657 → 在动
- 追问：橙光消失了，活塞还在动。下面哪一条观察能说明它仍在燃烧？

**路线 B · 学生说「想看做功间隔」** — 来源「离线引导」

- 计划：`goal=rhythm`、`hypothesis=unknown`、`observations=[event_gap, pulse_timeline]`、`move=rhythm`、`questionFocus=gap_arithmetic`
- 理由：先记录现象，再决定要不要换缸。
- 实际顺序与读数：
  1. `event_gap` → 每周期 11 次，最大间隔 120°，缺口起点 60°
  2. `pulse_timeline` → 缺失缸 7，间隔 120°
- 追问：缺口前后两次有效做功之间隔了多少度？

两条路线在**同一机械现场、同一个入口**下，观察顺序（燃烧标记 vs 缺失事件）、读数对象和追问方向完全不同；这正是任务书要求的「同一现场、不同回答、不同实验路径」。

**受控模拟对照（`lesson.check.js`）**：相同快照与相同输入，注入两份合法设计——A `[combustion_marker, valve_state]`、B `[valve_state, piston_height, combustion_marker]`——断言 `runs` 顺序实际不同、追问文本不同；注入非法设计（`observations:["teleport"]`）断言来源变「本地回退」、`rejected="未知观察"`、回退设计仍可执行。

**在线链路（`lesson.online.check.js`，假上游）**：模型返回 `[paired_motion, combustion_marker]` → 浏览器在减少动态效果下依次得到 `piston_height`（标记 `substitutedFrom:"paired_motion"`）与 `combustion_marker`，`failed=true`，追问含「谁带动的」，来源显示「在线适配器」。

截图（`dist/` 已被 Git 忽略，仅本地）：

- 计划预览：`dist/t3-plan.png`
- 按计划执行后的追问：`dist/t3-review.png`
- 复盘：`dist/t3-report.png`
- 第二份合法设计的另一条路径：`dist/t3-mock-b.png`
- 在线计划 / 在线追问：`dist/t3-online-plan.png`、`dist/t3-online-review.png`
- 视口：`dist/t3-1600.png`、`dist/t3-390.png`

## 9. 已知问题与未验证事项

- **真实模型未联调**：没有任何真实 DeepSeek 回复。合取法只说明「合法设计能驱动实验」，**不能**说明模型真的理解学生、或教学设计更好。
- **教学设计质量无自动评价**：校验只保证枚举、阶段、缸号、目标匹配；两份都合法但同样低效的顺序无法被代码识别。
- **自由语言仍受规则约束**：离线路径只识别有限句式；`hypothesisFor` 遇到「想看/为什么/怎么」一律判为「还没有明确判断」，避免把提问伪装成预测，但也会漏判真实预测。
- **减少动态效果的替代**：把并排动画换成两个相位的销高，只能证明位移，不能展示连续运动；已在读数和文档中标注。
- **未测实体手机**：390×844 只是浏览器视口模拟。
- **端口占用**：`lesson.online.check.js` 需要 4173/4174 空闲，测试会自行启动并关闭；若失败先查端口。
- 任务书迁移：`docs/tasks/active/` → `docs/tasks/review/`；首轮纯改名在 `604f3c4`，R1 完成后（文档提交）再次移回 `review/` 并修正正文过时的 ACTIVE 标记。

## 10. 需要总指挥判断的问题

1. 是否接受「v1 与 v2 协议长期并存」？目前 `decide()` 仍被 `engine.test.js` 使用，`decideDesign()` 是新入口。若要统一，需要一次单独的重构任务。
2. 是否把真实联调登记为 TASK-004 并给出验收清单？本轮按任务书要求**没有**发送任何真实请求。
3. 在线导师是否继续默认关闭到比赛提交？关闭时评委只能看到离线引导，这也意味着「AI 真正参与教学」在现场只能靠假上游证据与离线规则演示。

## 11. Git 信息

| 项 | 值 |
| --- | --- |
| 开发基线 | `2aae635`（接手时 HEAD，工作区干净，分支 `main`，无远端） |
| 当前分支 | `main` |
| 本次提交 | `a6ddaeb` 协议 + 测试 → `5632454` 适配器 + 测试 → `0553bd3` UI 执行器 → `de0bdf0` 浏览器验证 → `604f3c4` 规则修正 + 任务书改名 → 文档提交 |
| R1 提交 | `44c2645` 数据与判分 → `9f2556b` 对照与教学 → `12b4730` 任务书移回 `review/` → 文档提交（协议、记忆、本报告） |
| 涉及文件 | `lesson-protocol.js`、`lesson.js`、`lesson-ui.js`、`assistant-server.js`、`assistant.js`、`index.html`、`style.css`、`lesson-protocol.test.js`、`lesson-adapter.test.js`、`lesson.check.js`、`lesson.online.check.js`、`package.json`、`README.md`、`PROGRESS.md`、`CHANGELOG.md`、`DECISIONS.md`、`ROADMAP.md`、`docs/**` |
| 工作区状态 | 干净（提交后核对） |
| 推荐审查范围 | `git diff ad8eb59..HEAD -- lesson-protocol.js lesson-ui.js lesson.check.js` |

## 12. 建议下一步

1. Codex 重点看 `lesson-protocol.js` 的 20 条拒绝规则与 `lesson-ui.js` 的 `runDesign()`：确认「预览=执行」、确认没有后置覆盖。
2. 抽查 `lesson.online.check.js` 是否真的没有外部请求（`external: 0`）。
3. 用户决定是否恢复真实联调（TASK-004），并给出可接受的一次性费用与调用次数。
4. 若继续比赛材料：把本文件 §8.1 的两条路线写进演示脚本，截图沿用 `dist/` 产物。

## 13. 给总指挥的精简交接摘要

TASK-003 已完成并本地提交，待验收。核心变化：实验导师从「固定七步 + 关键词分支」改为「一份可校验的教学设计驱动实验」。新增 `lesson-protocol.js`（v2 七字段：目标、缸号、学生假设、1–3 个观察、教学动作、追问方向；20 条拒绝规则）、`decideDesign()` 决策入口、`POST /api/lesson` 适配器（默认关闭，需密钥 + `ATOM_LESSON_ONLINE=1`）与 `lesson-ui.js` 计划执行器（预览、按顺序执行、读回真实读数、分级提示、换缸、复盘、取消）。读数仍只由 `engine.js`/`experiment.js` 产生，模型不接触命令与密钥；非法设计整条丢弃。

实测：`npm test` 39 项通过（新增协议 9 + 适配器 7），`npm run build` 成功，`npm run check`、`lab.check.js`、`lesson.check.js`（`adaptive teaching branches passed`）、`lesson.online.check.js`（`upstream calls: 6 · external: 0`，且默认关闭返回 204）、`questions.check.js` 全部通过；视口 1600×900/1366×768/390×844 与减少动态效果已测，未测实体手机。同一现场两条路线证据：说「活塞会停」→ 先看燃烧标记再比两相位销高（7 缸 108° 无燃烧、销高 2.431→1.657），追问「哪条观察能说明仍在燃烧」；说「想看做功间隔」→ 先采缺失事件（11 次/120°、缺口在 60°）再看脉冲缺口，追问「相隔多少度」。截图在 `dist/t3-*.png`。

风险：**真实模型完全未联调**，假上游只能证明链路与校验；教学设计质量无自动评价；390×844 仅为视口模拟。提交：`a6ddaeb`、`5632454`、`0553bd3`、`de0bdf0`、`604f3c4` + 文档提交；分支 `main`，无远端，工作区干净。建议优先审查 `lesson-protocol.js` 的校验边界与 `lesson-ui.js` 的 `runDesign()`。

## 14. R1 返工记录（2026-12-21）

基线：首轮验收 `ad8eb59`。修复提交：`44c2645`（数据与判分：`lesson-protocol.js` + 17 项 Node 测试）、`9f2556b`（对照与教学：`lesson-ui.js` + 重写的 `lesson.check.js`）、文档提交（本节所在提交，含任务书移回 `review/`）。未改运动学、机械数值、三维资产、构建与 `commands.js` 白名单。

### 14.1 首轮问题复现（修复前）

用旧协议/旧构建跑同一场景，输出保存在 `dist/r1-before.txt`（Git 忽略）：

```
MOTION rows: [[7,108,true],[7,175,true]]          # 两次采样都在失火，不是对照
REPEAT review text: · 缺口前后有效事件：5 缸 60° → 3 缸 300°   # 目标 11 缸，读数错
REPEAT attempt after 不一样: [{"n":9,"num":120,"ok":true,"label":"不一样"}]  # 子串误判
OLD rhythm design: {...,"goal":"rhythm","observations":["event_gap"],"questionFocus":"evidence_of_combustion"}
OLD repeat predict: {...,"goal":"repeat","hypothesis":"unknown","questionFocus":"evidence_of_combustion"}
OLD hypothesis(会停吗): motion_stops                 # 问句被当成断言
OLD hypothesis(不是曲轴带动的吧): crank_drives_piston # 否定句被当成断言
```

### 14.2 修复 1：事件读数来自真实时间轴

- `lesson-protocol.js` 新增 `adjacentFrom(read)`：用 `events.findIndex(e => e.n === read.target)` 定位故障事件，按环形取前后两个**有效**事件，返回 `{previous, previousStart, next, nextStart, missing, missingStart, sampleAngle, start, phase}`。
- 旧实现用 `(start±120)%720` 推算，7 缸给出 660°/180°，而真实值是 1 缸 0° → 5 缸 120°（缺失 7 缸 60°）；1 缸回绕为 10 缸 660° → 7 缸 60°。
- 界面把「采样角 / 本缸相位 / 事件起点」分开写：`1 缸 0° → 5 缸 120°（缺失 7 缸 60°；采样角 108°，本缸相位 48°）`。Node 测试逐缸断言 12 个缸的前后事件与角度，含 1 缸回绕；浏览器断言 UI 文本与 `runs[0]` 读数一致，且不再出现 660°/180°。

### 14.3 修复 2：跨缸判分只认精确选项与实测

- 选项改为 `{id,label}`；新增 `gradeFocus(focus, id, facts)`，`transfer_difference` 只有 `gap_only` 正确，且必须 `count`、`gap` 相同、缺口缸号与角度都改变（`compareCylinders()`）。
- 删除 `/一样/.test(label)`、`/次数与最大间隔/` 等包含匹配。旧实现会接受「次数和最大间隔也变了」，也会因「不一样」含「一样」而误判通过。
- 换缸前记录原缸真实样本 `session.transferBase`，换缸后清空 `runs` 再取新样本；`attempts` 记录 `{n, id, label, ok, before, extra}`，复盘分开显示「需复习」与「与采样吻合」。
- 证据：7 缸缺口 60°、11 次/120°，换到 11 缸缺口 180°、仍是 11 次/120°，界面明确写「变的只有缺失缸号和角度」；答错可在同一组选项重试。

### 14.4 修复 3：运动对照先正常、再同缸同角度失火

- `observe("piston_height")` 与减少动态效果下的 `paired_motion`：剖面 → 若已失火先恢复 → **正常采样**（角度 A）→ 停留 → 注入失火 → 同角度再采（A）→ 另一相位静帧（B），用 `checkPair()` 校验成对读数，记录 `normalPin`、`pinA`、`pinB`、`moving`、`samples`。
- 两相位之间插入可取消的 `frame(650)`，学生能看到两次停留；减少动态效果时 `paired_motion` 作为第一项也先注入失火，`failed` 为 `true`，并标 `substitutedFrom`。
- 旧实现两次采样都在失火状态（7 缸 108° 与 175°），两行都 `failed`，无法说明「没有燃烧活塞仍在动」。
- 换缸时清空 `runs`，旧缸证据不会跨缸复用；`lesson.check.js` 断言换缸后 `runs` 为空、文本不含「7 缸」。

### 14.5 修复 4：教学追问与目标、证据、理由一致

- `designFromLegacy()` 的追问方向按目标：`rhythm`/`repeat` → `gap_arithmetic`，`motion` → `evidence_of_combustion`（`compare` → `motion_source`）；`whyText()` 同步按目标给理由。
- `hypothesisFor()`：`想看/看看` 不算；带 `吗/吧` 且没有 `肯定/一定/就是` 的句子不算；`不是/未必/不靠/没有/不会/不能/难说` + `曲轴/连杆/带动/驱动` 不算。因此「活塞会停吗」「不是曲轴带动的吧」都记为 `unknown`，界面只追问一个澄清问题。
- 预测保留两条：`predictionOriginal`（第一次）与 `prediction`（最新），复盘中改过预测会同时显示「最初判断 · 活塞会停」「最新预测 · 活塞还会动」。
- 「暂停 / 恢复正常 / 退出」由 `localIntent()` 在模型决策前拦截，本地执行并 `cancel()` 在途请求与动画；`lesson.check.js` 用计数 provider 断言 0 次模型调用。
- 两套合法计划的可见差异：`[combustion_marker, valve_state]` → 单视图 108°、追问燃烧证据；`[valve_state, piston_height]` → 对照视图 175°、追问传动来源。断言 `comparing`、`angle`、追问文本与按钮均不同，不只是 `runs` 的 id 不同。

### 14.6 回归结果

在 `9f2556b` 上重跑原六项加在线专项：

| 命令 | 结果 |
| --- | --- |
| `npm test` | 47 项通过（`lesson-protocol.test.js` 17 项） |
| `npm run build` | 通过，产物 `dist/ATOM-V12.html` |
| `npm run check` | `offline controls passed` |
| `node lab.check.js` | `misfire lab passed` |
| `node lesson.check.js` | `adaptive teaching branches passed` |
| `node questions.check.js` | `part selection, phase changes, drafts, motion and stop passed` |
| `node lesson.online.check.js` | `online lesson path passed · upstream calls: 6 · external: 0`；`lesson adapter disabled by default passed` |

在线证据仍只指向本机假上游 `127.0.0.1:4174`，未访问真实端点、未读取密钥。视口 1600×900、1366×768、390×844 与减少动态效果均实测；未测实体手机。

截图（`dist/` 已忽略）：`t3-adjacent.png`（7 缸缺口前后）、`t3-cross.png`（换缸复盘）、`t3-motion-pair.png`（正常/失火成对）、`t3-plan.png`、`t3-mock-b.png`、`t3-1600.png`、`t3-390.png`；修复前文本证据 `r1-before.txt`。

### 14.7 未解决与仍需判断

- 真实 DeepSeek 仍未联调；R1 只证明本地读数、判分、对照与教学分支正确，不证明真实模型的教学质量。
- 离线规则仍覆盖有限句式；R1 把问句/否定句显式归为 `unknown`，可能漏判真实预测，属于有意取舍。
- `paired_motion` 动画路径的 `pair` 只记录相对起点，不作为成对校验依据（成对校验在 `piston_height` 的两次同角度采样上）；这是设计选择，已在协议文档写明。
- 需要总指挥决定：是否接受「v1/v2 并存」、是否授权 TASK-004 真实联调、在线导师是否保持默认关闭。
## 15. 2026-12-21 独立复验 · R1 部分通过

检查 ad8eb59 至 f625eb8 的返工，在包含后续集成的 522d7b6 独立源码副本验收。首轮未安装副本内依赖，构建找不到 Three.js LICENSE。补跑 npm ci --offline 后构建成功。48 项单测通过，check.js、lab.check.js、lesson.check.js、questions.check.js、lesson.online.check.js 全部 exit 0。假上游 8 次，浏览器外部请求 0。本轮未联调。

- 已通过：7 缸前后 0° / 120°、1 缸回绕 660° / 60°、换缸精确判分与重试、同角正常与失火成对采样、另一相位运动证据、修订预测、不同模拟决策产生不同画面及追问。
- 阻断完整验收：离线 Edge 减少动态效果，选择 7 缸并注入失火，打开导师输入“退出实验”。实测导师 open=false，但实验 active=true、failed=true。lesson-ui.js 的 localAction 只走 close()，原测试只断言导师关闭。
- 恢复开发后应区分“关闭导师”和“退出实验”。前者保留现场，后者走现有 exit，验证故障、对照、动画、面板、在途回复均清理。当前仅登记，不修改实现。
