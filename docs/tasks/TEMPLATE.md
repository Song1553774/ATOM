# TASK-XXX · <任务标题>

## 基本信息

| 项 | 内容 |
| --- | --- |
| 编号 | TASK-XXX |
| 状态 | PENDING / ACTIVE / REVIEW / COMPLETED / BLOCKED / CANCELLED |
| 负责人 | <角色或智能体名> |
| 任务来源 | 用户指令 / 总指挥规划 / 缺陷修复 |
| 登记日期 | YYYY-MM-DD |
| 基线提交 | `<hash>`（审查 diff 的起点） |
| 优先级 | P0 / P1 / P2 |

## 背景

<为什么现在做这件事。引用相关决策编号（DECISIONS.md）、路线图阶段或缺陷编号。>

## 用户真实需求

<用户原话或可核实的诉求。不要替用户扩写需求。>

## 产品目标

<用户能观察到什么变化；验收时用什么场景演示。>

## 技术目标

<要实现的能力、要保留的约束。>

## 前置阅读

- [ ] `AGENTS.md` 与五份项目记忆
- [ ] `docs/QUICK_START.md`
- [ ] 相关角色文档：`docs/agents/<角色>.md`
- [ ] 相关协议：`docs/architecture/AI_PROTOCOL.md` / `LAB_PROTOCOL.md`
- [ ] 上一条交接报告：`docs/handoff/TASK-YYY.md`

## 当前基线

| 项 | 值 |
| --- | --- |
| 分支 | `main` |
| 最新提交 | `<hash>` |
| 工作区 | 干净 / 有未提交改动（说明归属） |
| 版本号 | `package.json` 中的 version |

## 允许修改的文件

```text
<file1>
<file2>
<dir/**>
```

## 禁止修改的文件

```text
<file1>
<file2>
```

默认禁止：`engine.js` 的运动学数值、已验收功能的行为、未获授权的任何新依赖。

## 文件所有权

| 文件 | 本轮归属 | 说明 |
| --- | --- | --- |
| `app.js` | 本任务独占 | 并行任务不得同时改 |
| ... | ... | ... |

## 相关接口

<列出必须保持不变的接口，例如 window.ATOMLab.read() 的字段、commands.validate 的白名单。>

## 推荐技术路线

<给方向，不给逐行代码。若有多方案，写清利弊与推荐项。>

## 允许自主决定的内容

- 内部函数命名、局部重构（不改导出）
- 新增测试用例
- 实现细节选择

## 需要确认的内容

- 改变导出签名或返回字段
- 引入依赖、改构建流程
- 改视觉基调、产品定位
- 联网、调用真实 API、推送远端

## 验收条件

1. <可测判据>
2. <可测判据>
3. <视觉或交互判据>

## 自动化测试

```powershell
npm test
npm run build
# 按影响范围追加：
# npm run check / node lab.check.js / node lesson.check.js / node questions.check.js
```

必须记录真实输出，不得写「已通过」而无证据。

## 视觉验收

| 视口 | 状态 | 结论 |
| --- | --- | --- |
| 1600×900 | ... | ... |
| 1366×768 | ... | ... |
| 390×844 | ... | ... |

## 文档更新

- [ ] `docs/architecture/*`（接口或行为变化）
- [ ] `PROGRESS.md`（状态变化）
- [ ] `CHANGELOG.md`（用户可见变化）
- [ ] `DECISIONS.md`（新增或推翻决策）
- [ ] `ROADMAP.md`（优先级变化）

## Git 提交要求

- 分 <N> 个逻辑提交
- 提交信息格式：`<type>: <做了什么>`（type 用 `feat` / `fix` / `docs` / `test` / `perf` / `refactor`）
- 使用明确路径暂存，禁止 `git add .`
- 提交前 `git diff --cached --stat` 与 `git diff --cached --check`
- 未经授权不推送远端

## 已知风险

<例如：会影响 app.js 的接线、会改变 window.ATOMLab 字段、会触发性能回归。>

## 交付内容

- [ ] 代码改动
- [ ] 测试结果
- [ ] 截图（如涉及视觉）
- [ ] 文档更新
- [ ] `docs/handoff/TASK-XXX.md`
- [ ] 任务移到 `docs/tasks/review/`，`BOARD.md` 同步