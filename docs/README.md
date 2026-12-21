# ATOM 文档中心

本目录是多智能体协作的入口。目标：**一个新智能体只读仓库，就能在不问任何人的情况下知道该做什么、不该做什么。**

## 一、先读哪个

| 你的情况 | 先读 |
| --- | --- |
| 第一次进这个项目 | 根目录 `AGENTS.md` → 五份项目记忆 → [QUICK_START.md](QUICK_START.md) |
| 只知道任务号 | [tasks/BOARD.md](tasks/BOARD.md) → `tasks/active/TASK-XXX.md` → 上一个 [handoff/](handoff/README.md) |
| 要改代码 | 角色文档 + [architecture/MODULES.md](architecture/MODULES.md) |
| 要改 AI 或教学 | [agents/AI_ENGINEER.md](agents/AI_ENGINEER.md) + [architecture/AI_PROTOCOL.md](architecture/AI_PROTOCOL.md) |
| 要改实验 | [architecture/LAB_PROTOCOL.md](architecture/LAB_PROTOCOL.md) + [agents/THREE_ENGINEER.md](agents/THREE_ENGINEER.md) |
| 要改界面 | [agents/UI_DESIGNER.md](agents/UI_DESIGNER.md) + [architecture/VISUAL_GUIDELINES.md](architecture/VISUAL_GUIDELINES.md) |
| 要验收 | [agents/QA_ENGINEER.md](agents/QA_ENGINEER.md) |
| 要准备比赛材料 | [agents/COMPETITION.md](agents/COMPETITION.md) + [competition/](competition/DELIVERY.md) |
| 要派活给别人 | [agents/ORCHESTRATOR.md](agents/ORCHESTRATOR.md) + [agents/PROMPT_TEMPLATE.md](agents/PROMPT_TEMPLATE.md) |

**阅读成本原则**：根目录五份项目记忆 + 当前任务书 + 最近一份交接报告是**每次必读**；`docs/architecture/` 下的专项文档按任务涉及面读取，不要求每次无差别全读——一次纯文案改动没有必要重读 AI 协议，一次 AI 改动也没有必要重读视觉规范。上表最后一列就是这张映射。

## 二、新智能体接管流程（按顺序，不要跳）

1. `Set-Location -LiteralPath 'E:\wanwu'`，确认 `git rev-parse --show-toplevel` 是同一目录。
2. 读根目录：`AGENTS.md`、`PROJECT.md`、`ROADMAP.md`、`PROGRESS.md`、`DECISIONS.md`、`CHANGELOG.md`。
3. `git status --short --branch` 与 `git log -5 --oneline`，确认基线。
4. 读 [QUICK_START.md](QUICK_START.md)。
5. 读本角色的职责文档（见上表）。
6. 读 [tasks/BOARD.md](tasks/BOARD.md)，找到自己的任务；没有任务就先问，不要自己找活。
7. 读最近一份 [handoff/](handoff/README.md) 报告，了解上一轮改了什么、留了什么坑。
8. 核对自己的「允许修改文件」与 [architecture/MODULES.md](architecture/MODULES.md) 的所有权。
9. 开始执行。全程遵守 [agents/EXECUTOR.md](agents/EXECUTOR.md)。

## 三、角色与文档对照

| 角色 | 职责文档 | 主要产出 |
| --- | --- | --- |
| AI 总指挥（Codex） | [agents/ORCHESTRATOR.md](agents/ORCHESTRATOR.md) | 任务书、验收结论、决策记录 |
| 执行智能体（DeepSeek 等） | [agents/EXECUTOR.md](agents/EXECUTOR.md) | 代码、测试、交接报告 |
| AI / 教学工程 | [agents/AI_ENGINEER.md](agents/AI_ENGINEER.md) | 助手、导师、协议、校验 |
| 三维机械工程 | [agents/THREE_ENGINEER.md](agents/THREE_ENGINEER.md) | 运动学、几何、拆装、渲染 |
| 界面与体验 | [agents/UI_DESIGNER.md](agents/UI_DESIGNER.md) | 布局、状态、动效、截图 |
| 质量验收 | [agents/QA_ENGINEER.md](agents/QA_ENGINEER.md) | 真实测试结果与缺陷记录 |
| 比赛材料 | [agents/COMPETITION.md](agents/COMPETITION.md) | 交付清单、证据、合规检查 |

一个智能体可以兼任多个角色，但同一时间只能以**一个**角色行动，并在交接报告里写明本轮扮演哪个。

## 四、一次开发任务的完整流程

```text
PENDING（总指挥登记到 BOARD）
   ↓ 授权
ACTIVE（任务书移到 tasks/active/，执行者开始）
   ↓ 实现 + 自测
REVIEW（任务书移到 tasks/review/，交付报告写入 handoff/）
   ↓ 总指挥验收
COMPLETED（任务书移到 tasks/completed/）
```

返工：`REVIEW → ACTIVE`，在交接报告末尾追加返工记录。
阻塞：任意状态 → `BLOCKED`，写清原因、已完成部分、恢复条件。

细节见 [tasks/README.md](tasks/README.md)，任务书模板见 [tasks/TEMPLATE.md](tasks/TEMPLATE.md)。

## 五、项目记忆 vs 专项文档

| 类别 | 位置 | 记什么 | 谁维护 | 更新时机 |
| --- | --- | --- | --- | --- |
| 项目记忆 | 根目录 `PROJECT` / `ROADMAP` / `PROGRESS` / `DECISIONS` / `CHANGELOG` | 定位、排期、当前状态、决策、变更 | 单智能体时由执行者；并行时由总指挥或集成人 | 每次任务结束 |
| 专项文档 | `docs/architecture/` | 模块、接口、视觉参数等技术细节 | 对应领域负责人 | 接口或行为变化时 |
| 角色规范 | `docs/agents/` | 谁负责什么、怎么验收 | 总指挥 | 流程变化时 |
| 任务 | `docs/tasks/` | 待办、进行中、待验收 | 状态变更者 | 状态变化时 |
| 交接 | `docs/handoff/` | 一次任务的实测结果与遗留 | 执行者 | 任务结束时 |
| 比赛 | `docs/competition/` | 官方要求、证据索引、交付清单 | 比赛材料负责人 | 材料或要求变化时 |

**不要在两个地方维护同一份信息。** 需要引用时用相对链接。

## 六、暂停事项（任何人不得自行开始）

| 事项 | 依据 | 解除条件 |
| --- | --- | --- |
| 调用真实 DeepSeek API | ~~`DECISIONS.md` D07、D16~~ | 已解除：TASK-004 已授权并实测（D20）；额度限 20 次，`.env` 用完删除即关闭 |
| 配置在线模型服务 / 提交密钥 | ~~同上~~ | 已授权：TASK-004 允许写在项目根 `.env`（Git 忽略）；公开仓库仍不得含密钥 |
| 修改三维模型与实验逻辑（本轮 TASK-001 范围内） | 任务 001 第九节 | 新任务书授权 |
| 故障诊断挑战（方案 C 第三阶段） | `ROADMAP.md` | 用户确认范围 |
| 新增机械设备模型 | `ROADMAP.md` | 用户确认对象 |
| 引入新依赖 / 迁移框架 | `PROJECT.md`；本次任务 | 独立技术评估 + 用户决定 |
| 推送远端 / 部署公开网站 | `AGENTS.md` | 用户明确授权 |
| 大规模重构 | 本次任务 | 独立任务书 |

## 七、常用命令

```powershell
Set-Location -LiteralPath 'E:\wanwu'

npm test                 # 39 项单元测试（2026-12-21 实测）
npm run build            # 生成 dist/ATOM-V12.html
npm run check            # Edge 离线验收
node lab.check.js        # 实验专项
node lesson.check.js     # 导师专项（离线）
node lesson.online.check.js  # 导师在线链路（本机假上游）
node questions.check.js  # 推荐问题专项
npm run bench            # 性能基准（可选 -- --full --sync）

git status --short --branch
git log -5 --oneline
git diff --stat
```

浏览器类脚本都依赖 `dist/ATOM-V12.html`，先 `npm run build`。截图输出到 `dist/`（已被 Git 忽略）。

## 八、交接方式

1. 执行者写 `docs/handoff/TASK-XXX.md`（模板见 [handoff/TEMPLATE.md](handoff/TEMPLATE.md)）。
2. **第 13 节「精简交接摘要」必须控制在 300–600 字**，总指挥大概率只读这一段。
3. 任务书移到 `docs/tasks/review/`，`BOARD.md` 同步状态。
4. 提交本地 Git，报告提交号与工作区状态。
5. 总指挥读摘要 → 看 `git diff --stat` → 只看可疑差异 → 给结论。

## 九、文档更新责任

| 文档 | 谁更新 | 什么时候 |
| --- | --- | --- |
| `MODULES.md` | 改动模块的人 | 新增/删除文件、改变导出 |
| `AI_PROTOCOL.md` | AI 工程 | 请求/返回字段、枚举、校验变化 |
| `LAB_PROTOCOL.md` | 实验负责人 | `window.ATOMLab` 行为或字段变化 |
| `VISUAL_GUIDELINES.md` | 视觉负责人 | 新增设计参数（建议项需标注「建议」） |
| `OVERVIEW.md` | 总指挥或架构负责人 | 分层或依赖关系变化 |
| `BOARD.md` | 状态变更者 | 每次状态变化 |
| `QUICK_START.md` | 总指挥 | 阶段、暂停事项变化时 |

文档与代码不一致时，**以代码为准**，并当场修正文档或登记为待办。

## 十、目录结构

```text
docs/
├── README.md              本文件
├── QUICK_START.md         快速接管索引（1000–2000 字）
├── agents/                7 个角色 + 提示词模板
├── architecture/          总览、模块、AI 协议、实验协议、视觉规范
├── tasks/                 看板、模板、四个状态目录
├── handoff/               交接说明、模板、各任务报告
└── competition/           评分、证据、交付
```