# TASK-003 交付报告

## 1. 交付结论

- 状态：待总指挥验收
- 一句话结论：实验导师不再走固定分支——模型（或离线规则）产出一份七字段教学设计，本地校验、预览、按顺序执行并读回真实读数；同一机械现场下，不同学生回答会得到不同的观察顺序和追问。
- 是否改变架构：是，但只在导师链路内。新增 `lesson-protocol.js`（纯逻辑 v2 协议）与 `POST /api/lesson`（默认关闭）；旧 `{move, goal, n}` 协议、`window.ATOMTeaching`、`window.ATOMLab`、`commands.js` 白名单、运动学与机械数值均未改。
- 是否新增依赖：否。`package.json` 只改了 `test` 脚本的测试文件列表。
- 真实 API：**未调用**。全部在线证据来自本机假上游（`127.0.0.1:4174`），测试断言外部请求数为 0。

## 2. 任务理解

目标不是「让 AI 多说话」，而是让经过校验的教学决策真正改变三维实验：观察什么、按什么顺序、看完问什么、换哪个缸验证。验收边界有三条硬线：

1. 同一现场、同一问题下，两份不同的**合法**设计必须产生不同的实际动作序列，且合法设计不能被后置关键词分支覆盖；
2. 非法设计整条丢弃并回退，不能部分执行；
3. 模型仍然碰不到读数、命令、密钥、端点。读数只能由 `engine.js`/`experiment.js` 产生。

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
- 任务书迁移：`docs/tasks/active/TASK-003.md` → `docs/tasks/review/TASK-003.md` 的纯改名发生在 `604f3c4`（与一处规则修正同提交），内容未改。

## 10. 需要总指挥判断的问题

1. 是否接受「v1 与 v2 协议长期并存」？目前 `decide()` 仍被 `engine.test.js` 使用，`decideDesign()` 是新入口。若要统一，需要一次单独的重构任务。
2. 是否把真实联调登记为 TASK-004 并给出验收清单？本轮按任务书要求**没有**发送任何真实请求。
3. 在线导师是否继续默认关闭到比赛提交？关闭时评委只能看到离线引导，这也意味着「AI 真正参与教学」在现场只能靠假上游证据与离线规则演示。

## 11. Git 信息

| 项 | 值 |
| --- | --- |
| 开发基线 | `2aae635`（接手时 HEAD，工作区干净，分支 `main`，无远端） |
| 当前分支 | `main` |
| 本次提交 | `a6ddaeb` 协议 + 测试 → `5632454` 适配器 + 测试 → `0553bd3` UI 执行器 → `de0bdf0` 浏览器验证 → `604f3c4` 规则修正 + 任务书改名 → 文档提交（本文件所在提交） |
| 涉及文件 | `lesson-protocol.js`、`lesson.js`、`lesson-ui.js`、`assistant-server.js`、`assistant.js`、`index.html`、`style.css`、`lesson-protocol.test.js`、`lesson-adapter.test.js`、`lesson.check.js`、`lesson.online.check.js`、`package.json`、`README.md`、`PROGRESS.md`、`CHANGELOG.md`、`DECISIONS.md`、`ROADMAP.md`、`docs/**` |
| 工作区状态 | 干净（提交后核对） |
| 推荐审查范围 | `git diff 2aae635..HEAD -- lesson-protocol.js lesson.js lesson-ui.js assistant-server.js` |

## 12. 建议下一步

1. Codex 重点看 `lesson-protocol.js` 的 20 条拒绝规则与 `lesson-ui.js` 的 `runDesign()`：确认「预览=执行」、确认没有后置覆盖。
2. 抽查 `lesson.online.check.js` 是否真的没有外部请求（`external: 0`）。
3. 用户决定是否恢复真实联调（TASK-004），并给出可接受的一次性费用与调用次数。
4. 若继续比赛材料：把本文件 §8.1 的两条路线写进演示脚本，截图沿用 `dist/` 产物。

## 13. 给总指挥的精简交接摘要

TASK-003 已完成并本地提交，待验收。核心变化：实验导师从「固定七步 + 关键词分支」改为「一份可校验的教学设计驱动实验」。新增 `lesson-protocol.js`（v2 七字段：目标、缸号、学生假设、1–3 个观察、教学动作、追问方向；20 条拒绝规则）、`decideDesign()` 决策入口、`POST /api/lesson` 适配器（默认关闭，需密钥 + `ATOM_LESSON_ONLINE=1`）与 `lesson-ui.js` 计划执行器（预览、按顺序执行、读回真实读数、分级提示、换缸、复盘、取消）。读数仍只由 `engine.js`/`experiment.js` 产生，模型不接触命令与密钥；非法设计整条丢弃。

实测：`npm test` 39 项通过（新增协议 9 + 适配器 7），`npm run build` 成功，`npm run check`、`lab.check.js`、`lesson.check.js`（`adaptive teaching branches passed`）、`lesson.online.check.js`（`upstream calls: 6 · external: 0`，且默认关闭返回 204）、`questions.check.js` 全部通过；视口 1600×900/1366×768/390×844 与减少动态效果已测，未测实体手机。同一现场两条路线证据：说「活塞会停」→ 先看燃烧标记再比两相位销高（7 缸 108° 无燃烧、销高 2.431→1.657），追问「哪条观察能说明仍在燃烧」；说「想看做功间隔」→ 先采缺失事件（11 次/120°、缺口在 60°）再看脉冲缺口，追问「相隔多少度」。截图在 `dist/t3-*.png`。

风险：**真实模型完全未联调**，假上游只能证明链路与校验；教学设计质量无自动评价；390×844 仅为视口模拟。提交：`a6ddaeb`、`5632454`、`0553bd3`、`de0bdf0`、`604f3c4` + 文档提交；分支 `main`，无远端，工作区干净。建议优先审查 `lesson-protocol.js` 的校验边界与 `lesson-ui.js` 的 `runDesign()`。