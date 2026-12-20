# TASK-001 · 建立多智能体协作体系与文档基线

## 基本信息

| 项 | 内容 |
| --- | --- |
| 编号 | TASK-001 |
| 状态 | REVIEW |
| 负责人 | DeepSeek 执行智能体 |
| 任务来源 | 用户直接指令（2026-12-20 项目开发任务 001） |
| 登记日期 | 2026-12-20 |
| 基线提交 | `bc0b000`（`docs: record interactive part questions and offline verification`） |
| 优先级 | P1 |

## 背景

项目此前由 Codex 作为总指挥、以单智能体方式推进，积累了 75 条本地提交和五份根目录项目记忆（`PROJECT` / `ROADMAP` / `PROGRESS` / `DECISIONS` / `CHANGELOG`）。随着 DeepSeek 承担执行角色、外部智能体可能介入，缺少一份「不读历史对话也能接手」的协作基线：角色职责、模块索引、接口契约、任务与交接流程都散落在对话里。

## 用户真实需求

建立一套协作体系，让新智能体只读仓库就能了解项目目标、当前进度、技术架构、协作角色、开发规范、暂停事项和交付要求；减少多智能体之间的信息传递成本，避免重复阅读与互相覆盖代码。

## 产品目标

本次**不改产品功能与业务代码**。用户可观察到的变化只有仓库中新增的 `docs/` 文档体系与 `AGENTS.md` 的协作章节。

## 技术目标

- 文档内容必须与真实代码一致（接口、字段、命令都要核实）。
- 交互入口、文件所有权、并行开发规则要能实际执行。
- 任务管理与交接流程可以用 Markdown + Git 落地，不引入新工具。
- 明确区分「已实现 / 未联调 / 暂停 / 待确认」。

## 前置阅读

- [x] `AGENTS.md` 与五份项目记忆
- [x] `docs/QUICK_START.md`（本任务同时创建）
- [x] 角色文档（本任务同时创建）
- [x] `docs/architecture/AI_PROTOCOL.md`、`LAB_PROTOCOL.md`（本任务同时创建）

## 当前基线

| 项 | 值 |
| --- | --- |
| 分支 | `main` |
| 最新提交 | `bc0b000` |
| 工作区 | 干净（`git status --short --branch` 仅显示分支行） |
| 版本号 | `0.14.0` |
| 远端 | 无 |

## 允许修改的文件

```text
AGENTS.md            （只追加协作章节，保留原有规则）
docs/**              （全部新增）
```

## 禁止修改的文件

```text
app.js  index.html  style.css
engine.js  model.js  assembly.js  precision.js  finish.js  combustion.js
assistant.js  tutor.js  commands.js  part-questions.js
lesson.js  lesson-ui.js  assistant-server.js
experiment.js  lab.js  firing.js  transfer.js  comparison.js
studio.js  lighting.js  lens.js  opening.js  guides.js  inspect.js  catalog.js
*.test.js  check.js  lab.check.js  lesson.check.js  questions.check.js  benchmark.js
package.json  package-lock.json  build.js
```

## 文件所有权

本轮不涉及共享入口文件，无并行冲突。

## 相关接口

只做**记录**，不修改：

- `window.ATOMLab.read()` / `command()`
- `window.ATOMTeaching.snapshot()` / `useMock()`
- `commands.validate()` 白名单
- `lesson.js` 的 `moves` / `goals` 枚举

## 推荐技术路线

1. 先读代码与 Git 历史，建立事实基础。
2. 按「架构 → 角色 → 任务 → 交接 → 比赛」顺序写文档，先写被引用最多的。
3. 交叉引用代替重复内容。
4. 分阶段提交，每阶段可独立审查。

## 允许自主决定的内容

- 文档拆分粒度、章节顺序、表格字段
- 是否合并相近文件
- 验证脚本写法

## 需要确认的内容

无。本次任务范围已由用户明确。

## 验收条件

1. `docs/` 下文档齐全，与 `AGENTS.md` 新增章节形成完整接手路径。
2. 所有相对链接有效。
3. 引用的命令真实可执行，测试结果为本机实测。
4. 未修改任何业务代码：`git diff bc0b000..HEAD -- '*.js' '*.html' '*.css' 'package.json'` 只应包含 `AGENTS.md` 之外的零改动。
5. 交接报告 `docs/handoff/TASK-001.md` 存在且无虚构结果。

## 自动化测试

```powershell
npm test
npm run build
npm run check
node lab.check.js
node lesson.check.js
node questions.check.js
```

以上用于确认「未破坏产品」，不是本任务的功能测试。

## 视觉验收

无界面改动，不涉及截图。

## 文档更新

- [x] `docs/architecture/*`（新建）
- [x] `PROGRESS.md`（追加协作体系说明）
- [x] `CHANGELOG.md`（追加本条变更）
- [ ] `DECISIONS.md`（本次未新增产品决策；如需记录协作机制，由总指挥决定）
- [ ] `ROADMAP.md`（未改变排期）

## Git 提交要求

四个逻辑提交：

1. `docs: establish multi-agent roles and collaboration workflow`
2. `docs: map ATOM architecture, mechanical state and teaching protocols`
3. `docs: add task tracking, handoff templates and competition evidence`
4. `docs: synchronize project memory and record TASK-001 handoff`

## 已知风险

- 文档与代码不同步会迅速失效 → 已在 `docs/README.md` 写明各文档的更新责任。
- `AGENTS.md` 被误覆盖 → 本次只追加，不重写。
- 比赛信息可能过期 → 已在 `SCORING.md` 标注抓取日期与证据边界。

## 交付内容

- [x] 文档体系
- [x] 真实测试结果
- [x] `docs/handoff/TASK-001.md`
- [x] 任务状态 REVIEW，`BOARD.md` 已同步