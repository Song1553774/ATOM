# TASK-004 · DeepSeek 真实 API 接入与智能实验教学

## 基本信息

| 项 | 内容 |
| --- | --- |
| 编号 | TASK-004 |
| 状态 | REVIEW |
| 负责人 | DeepSeek 执行智能体（AI 工程），Codex 总指挥验收 |
| 任务来源 | 用户任务书（2026-12-21 粘贴授权） |
| 登记日期 | 2026-12-21 |
| 基线提交 | `f625eb8`（登记基线）；本轮改动已提交至 HEAD |
| 优先级 | P0 |

## 背景

TASK-003-R1 已完成并回到 REVIEW（47 项 Node 测试 + 四套浏览器检查通过，`external: 0`）。真实 DeepSeek API 仍处于暂停（DECISIONS D07/D16/D18）。用户本轮明确授权接入真实 API：先独立开发与离线测试，密钥未配置时先交付安全配置方法；授权上限 20 次真实调用、不自动重试、不写密钥。

## 用户真实需求

任务书原文核心：让 AI 成为真正理解机械实验现场、能设计实验并根据学生回答调整教学的智能导师；完善普通助手（链路 A）与单缸失火实验导师（链路 B）两条独立链路；真实在线模式与本地规则模式都必须可用；禁止虚构零件/操作/读数；状态来源准确区分。

## 产品目标

- 普通助手结合零件、历史、缸号、角度/冲程、气门/活塞、视角、拆解步骤、实验状态回答，支持模糊描述、连续追问、场景指代。
- 实验导师由真实模型参与设计方案（v2 七字段协议内），根据学生表达调整观察顺序与追问；六类教学场景（A–F）可用真实模型验证。
- 界面提供真实阶段状态（正在理解问题/正在设计实验/正在核对机械状态/准备开始验证），不展示思维链、不伪造进度。
- 每次真实调用可观测（耗时、Token、模型名、是否回退），记录进 `docs/architecture/AI_EVALUATION.md`。

## 技术目标

- 两条链路使用独立系统提示词，复用服务端密钥与网络能力，`/api/plan` 与 `/api/lesson` 职责不变。
- 请求超时、取消、过期丢弃、防重复点击并发，429/5xx/空响应/错误 JSON/截断/网络断开全部回退本地；断网可运行完整离线产品。
- 状态来源六类严格区分：在线就绪 / DeepSeek 真实响应 / 模拟模型 / 本地课程 / 本地回退 / 离线引导。
- 不引入新依赖；不改 `engine.js` 运动学、三维资产、实验机械事实、控制白名单、构建体系。

## 前置阅读

- [x] `AGENTS.md` 与五份项目记忆（PROJECT/PROGRESS/ROADMAP/DECISIONS/AI_PROTOCOL+LAB_PROTOCOL/MODULES）
- [x] 上一条交接：`docs/handoff/TASK-003.md`
- [x] 官方 DeepSeek 文档（2026-12-21 抓取）：模型名 `deepseek-flash`、JSON 模式、thinking disabled、定价

## 当前基线

| 项 | 值 |
| --- | --- |
| 分支 | `main` |
| 最新提交 | `f625eb8` |
| 工作区 | 干净 |
| 版本号 | `0.14.0` |

## 允许修改的文件

```text
assistant-server.js
assistant.js
lesson.js
lesson-ui.js
lesson-protocol.js
tutor.js
commands.js（仅如需）
相关测试文件（*.test.js、*.check.js）
必要的新增 AI 适配与评估模块（ai-eval.js、live-eval.js）
docs/**、README.md、PROJECT/PROGRESS/ROADMAP/DECISIONS/CHANGELOG.md
共享入口（本任务独占）：index.html、style.css、app.js（仅必要接线）
```

## 禁止修改的文件

```text
engine.js（运动学数值）
model.js / assembly.js / precision.js / finish.js / combustion.js（三维资产与几何）
experiment.js 的机械判定边界
commands.js 的控制白名单安全边界
build.js 与无关业务模块
```

默认禁止：新依赖、改写历史、推送远端、提交密钥。

## 文件所有权

| 文件 | 本轮归属 | 说明 |
| --- | --- | --- |
| app.js | 本任务独占（仅 snapshot 扩展） | 只加 lab 上下文字段，不改渲染/交互语义 |
| index.html / style.css | 本任务独占 | 仅必要 UI 接线（如模型名标注） |
| assistant-server.js / assistant.js | 本任务 | 链路 A 上下文与观测 |
| lesson.js / lesson-ui.js | 本任务 | 链路 B 阶段状态与观测接线 |
| ai-eval.js / live-eval.js | 本任务新增 | 评估记录与真实联调脚本 |

## 相关接口（保持稳定）

- `window.ATOMLab.read()/command()` 字段集合
- `commands.validate()` 动作白名单
- `lesson-protocol.js` v2 七字段协议与 `validateDesign`
- `window.ATOMTeaching.snapshot()`、`ATOMTeaching.useMock()`
- `/api/plan`、`/api/lesson` 响应结构（观测元数据不进响应体，避免破坏前端校验）

## 推荐技术路线

1. 先完成独立开发与离线测试（不需要密钥）：上下文扩展、四阶段状态、观测模块、回退与防重。
2. 新建 `live-eval.js` 作为真实联调入口（依赖 `DEEPSEEK_API_KEY` + `ATOM_LESSON_ONLINE=1`，默认无密钥跳过，不产生费用），跑六场景自然改写并记录。
3. 密钥配置后跑 ≤20 次真实调用，把结果录入 `docs/architecture/AI_EVALUATION.md`。
4. 全量回归 + 三视口截图；分 5 个逻辑提交；最后置 REVIEW。

## 允许自主决定的内容

- 内部函数命名、局部重构（不改导出契约）
- 新增测试用例、评估模块内部实现
- 提示词措辞与教学表达细节

## 需要确认的内容

- 改变 v2 协议字段集合（本任务保持七字段，不新增）
- 引入依赖、改构建流程（禁止）
- 联网调用真实 API（已获授权，上限 20 次）

## 验收条件

1. 普通助手在拆解/实验/点选不同上下文下给出真实回退或校验通过的回答，不虚构零件。
2. 实验导师六场景 A–F 各自进入预期目标与观察路径（真实模型或本地回退均须有证据）。
3. 界面阶段状态与真实处理阶段一致，来源标注六类可区分。
4. `AI_EVALUATION.md` 记录每次真实调用（编号/输入/上下文/模型/耗时/Token/回退/问题修复）。
5. 全量回归通过；1600×900、1366×768、390×844 截图留存 dist。

## 自动化测试

```powershell
npm test
npm run build
npm run check
node lab.check.js
node lesson.check.js
node questions.check.js
node lesson.online.check.js
node live-eval.js   # 无密钥时打印配置说明并跳过
```

## 视觉验收

| 视口 | 状态 | 结论 |
| --- | --- | --- |
| 1600×900 | 通过 | `dist/live-c-1600.png`（真实联调中实测） |
| 1366×768 | 通过 | `dist/live-c-1366.png`（真实联调中实测） |
| 390×844 | 通过 | `dist/live-c-390.png`（真实联调中实测） |

## 文档更新

- [x] `docs/tasks/BOARD.md`（登记 ACTIVE → 置 REVIEW）
- [x] `docs/architecture/AI_EVALUATION.md`（真实调用记录，7 次调用）
- [x] `docs/architecture/AI_PROTOCOL.md`（观测头、真实阶段、planCtx 白名单、联调记录）
- [x] `docs/architecture/MODULES.md`（ai-eval / env / live-eval 三行）
- [x] `PROGRESS.md` / `DECISIONS.md`（D20）/ `CHANGELOG.md` / `README.md`（PROJECT/ROADMAP 无需改）
- [x] `docs/handoff/TASK-004.md`（交付报告）

## Git 提交要求

分 5 个逻辑提交（积分成、教学优化、交互优化、测试、文档），明确路径暂存，禁止 `git add .`，提交前检查 `git diff --cached --stat` 与 `--check`，不推送远端。

## 已知风险

- 真实模型未联调前不能宣称"理解了学生"；文档必须区分联调证据与离线证据。
- 阶段状态若做成定时假进度会违反任务书，必须绑定真实代码路径。
- 上下文扩充会增加请求体，服务端 12000 字节上限内可控。
- 协议保持 v2；若未来加字段须同步 `AI_PROTOCOL.md` 与两套校验。

## 交付内容

- [x] 代码改动（两条链路 + 观测模块 + live-eval）
- [x] 测试结果（`npm test` 48/48 + 四套浏览器检查 + `lesson.online.check.js`）
- [x] 截图（三视口，`dist/live-c-{1600,1366,390}.png`）
- [x] 文档更新（含 AI_EVALUATION.md）
- [x] `docs/handoff/TASK-004.md`
- [x] 任务移到 `docs/tasks/review/`，`BOARD.md` 同步
