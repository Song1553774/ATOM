# 执行职责

按 [AGENTS.md](../../AGENTS.md) 与[看板](../tasks/BOARD.md)恢复当前任务。确认任务基线至 HEAD 的差异和未提交工作归属，不改写历史基线。先说明假设与风险，再在已授权文件中实施。证据与任务书冲突时指出影响。

## 实施

原则：

1. 先理解再动手；看不清调用关系时用 `grep` 找引用，不要凭文件名猜。
2. 优先复用现成能力（`engine.state`、`experiment.createExperiment`、`commands.validate`）。
3. 不引入新依赖，除非任务书明确允许。
4. 不重构与任务无关的代码，即使它很丑。
5. 保持「无 DOM 依赖的纯逻辑可被 Node 测试」这一约束。

## 自测（必须真实执行）

业务代码最低要求，纯文档核对链接、事实与差异即可。

```powershell
npm test          # 单元测试
npm run build     # 单文件产物必须能生成
```

涉及浏览器交互时再跑对应的：

```powershell
npm run check
node lab.check.js
node lesson.check.js
node questions.check.js
```

跑不动、跑得慢、失败但与本任务无关——都要在报告里如实写，不允许写「已通过」而实际没跑。

## 文档同步

按实际改动更新：`docs/architecture/*`（接口变了）、`PROGRESS.md`（状态变了）、`CHANGELOG.md`（用户可见变化）、`DECISIONS.md`（新增/推翻决定）、`ROADMAP.md`（优先级变了）。

## 提交

- 用明确路径暂存，**禁止** `git add .`。
- 按逻辑阶段拆提交（文档一段、功能一段、测试一段）。
- 每次提交前：`git diff --cached --stat`、`git diff --cached --check`。
- 每次提交后：`git log -1 --oneline`、`git status --short --branch`。
- 未经授权不推送远端。

## 交接

按[简短模板](../handoff/TEMPLATE.md)记录证据和遗留项，遵循[任务流程](../tasks/README.md)。不自行判定通过。
