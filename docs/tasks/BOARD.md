# 任务看板

状态：PENDING → ACTIVE → REVIEW → COMPLETED（返工回 ACTIVE，阻塞用 BLOCKED）。
基线提交用于定位改动范围，审查时用 `git diff <基线>..HEAD -- <关联文件>`。

| 编号 | 任务 | 优先级 | 负责人 | 状态 | 基线提交 | 关联文件 | 验收 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TASK-047 | 国赛视频与双文档证据导航，补充变参复算 | P0 | Codex | REVIEW | `ce4a0c5` | docs/competition、scripts/verify-047.mjs、checks | [交接](../handoff/TASK-047.md) |
| TASK-001 | 建立多智能体协作体系与文档基线（含 R1 返工） | P1 | DeepSeek 执行智能体 | REVIEW | `bc0b000` | `docs/**`、`AGENTS.md`、五份根目录记忆 | 见 [review/TASK-001.md](review/TASK-001.md) |
| TASK-002 | 国赛复现与 AI 协作证据准备 | P0 | DeepSeek 执行智能体 | REVIEW | `d9dbfd4` | `README.md`、`docs/competition/**` | 见 [review/TASK-002.md](review/TASK-002.md) |
| TASK-003 | 单缸失火实验设计、动态教学与可选 DeepSeek 适配（含 R1 返工） | P0 | DeepSeek 执行智能体 | REVIEW | `025440d` | 导师协议、服务端适配、局部 UI、测试、记忆文档 | 见 [review/TASK-003.md](review/TASK-003.md)、[交接](../handoff/TASK-003.md) |
| TASK-004 | DeepSeek 真实 API 接入与智能实验教学 | P0 | DeepSeek 执行智能体 | REVIEW | `f625eb8` | 普通助手上下文、导师六场景联调、观测与回退、AI_EVALUATION、局部 UI | 见 [review/TASK-004.md](review/TASK-004.md)、[交接](../handoff/TASK-004.md) |
| TASK-005 | Codex 同工作区切换与短交接 | P1 | 策划 | REVIEW | `522d7b6` | AGENTS、docs、项目记忆 | [任务书](review/TASK-005.md) |
| TASK-006 | 实验操作与整体体验 | P0 | Codex 执行智能体 | REVIEW | `901c33c` | 操作与显示 | R1 已交付待审，见 [review/TASK-006.md](review/TASK-006.md)、[交接](../handoff/TASK-006.md) |
| TASK-007 | 自适应教学与证据反馈 | P1 | Codex 执行智能体 | REVIEW | `901c33c` | 导师与测试 | R1 已交付待审，见 [review/TASK-007.md](review/TASK-007.md)、[交接](../handoff/TASK-007.md) |
| TASK-008 | 三堂实验课与开放问答最终验证 | P0 | Codex 执行智能体 | REVIEW | `769f13b` | 导师、适配器与评估 | [任务书](review/TASK-008.md)；本轮 9 次真实请求及修复已交付，见[交接](../handoff/TASK-008.md) |
| TASK-009 | 沉浸式前端外观与布局 | P0 | Codex 执行智能体 | REVIEW | `769f13b` | 前端展示 | 见[交接](../handoff/TASK-009.md) |
| TASK-010 | 三个视图按钮可逆拆装 R1 | P2 | Codex 执行智能体 | REVIEW | `1883a72` | 视图切换、模型拆装 | 见[交接](../handoff/TASK-010.md) |
| TASK-011 | AI 自然语言理解与机械交互能力强化 | P0 | Codex 执行智能体 | REVIEW | `79bfe0d` | 导师、助手、语言回归 | 见[交接](../handoff/TASK-011.md)、[任务书](review/TASK-011.md) |
| TASK-012 | 三维联动与运动曲线 | P0 | Codex 执行智能体 | REVIEW | `1022dbc` | 运动学采样、曲线与时间轴 | 见[交接](../handoff/TASK-012.md)、[任务书](review/TASK-012.md) |
| TASK-013 | 失火定量对照与导师读图 | P0 | Codex 执行智能体 | REVIEW | `3c6b3e7` | 同角对照、实验记录与导师 | 见[任务书](review/TASK-013.md)、[交接](../handoff/TASK-013.md) |
| TASK-014 | 实验报告与数据导出 | P1 | Codex 执行智能体 | REVIEW | `b49c1ad` | 双模型报告、本机历史、AI 对比、PDF 与 CSV | 见[首版任务书](review/TASK-014.md)、[首版交接](../handoff/TASK-014.md)、[网页报告增量](../../PROGRESS.md) |
| TASK-015 | M01 机械腕表与三排钢带 | P0 | Codex | REVIEW | `1b3b15e` | watch/、构建、测试 | [任务书](review/TASK-015.md) |
| TASK-016 | M01 机芯局部高精度样板 | P0 | DeepSeek 初版与 R1，Codex 修复 R2 | COMPLETED | `9d5c3a0` | watch/ 局部几何、材质与检查 | 用户确认通过，[任务书](completed/TASK-016.md) · [交接](../handoff/TASK-016.md) |
| TASK-017 | M01 机芯工艺推广 | P0 | DeepSeek 初版，Codex 复验与修复 | COMPLETED | `1428d7e` | calibre、sample、parts、studio、机芯检查 | Codex 复核通过，见 [completed/TASK-017.md](completed/TASK-017.md)、[交接](../handoff/TASK-017.md)、[整合复验](../handoff/M01-017-019-recheck.md) |
| TASK-018 | M01 表盘、指针与时标精修 | P0 | DeepSeek 初版，Codex 复验与修复 | COMPLETED | `b3678a1` | calibre 读时件、parts、studio、扫针检查 | Codex 复核通过，见 [completed/TASK-018.md](completed/TASK-018.md)、[交接](../handoff/TASK-018.md)、[整合复验](../handoff/M01-017-019-recheck.md) |
| TASK-019 | M01 表壳、表镜与三排钢带精修 | P0 | DeepSeek 初版，Codex 复验与修复 | COMPLETED | `d17bcf7` | case、parts、studio、外观检查 | Codex 复核通过，见 [completed/TASK-019.md](completed/TASK-019.md)、[交接](../handoff/TASK-019.md)、[整合复验](../handoff/M01-017-019-recheck.md) |
| TASK-020 | M01 机械传动与拆装校验 | P0 | Codex | REVIEW | `44ae8e9` | watch/ 运动学、机芯与齿形 | [任务书](review/TASK-020.md) · [交接](../handoff/TASK-020.md) |
| TASK-021 | M01 电影级运镜与动画 | P0 | Codex | REVIEW | `e2a4384` | watch/ 镜头、交互与检查 | [任务书](review/TASK-021.md) · [交接](../handoff/TASK-021.md) |
| TASK-022 | M01 灯光与整体视觉统调 | P0 | Codex | REVIEW | `db16b81` | watch/ 摄影棚、背景和反射 | [任务书](review/TASK-022.md) · [交接](../handoff/TASK-022.md) |
| TASK-023 | M01 性能优化与国赛展示交付 | P0 | Codex | REVIEW | `0ab1ae4` | watch/、演示包 | [任务书](review/TASK-023.md) · [交接](../handoff/TASK-023.md) |
| TASK-024 | M01 AI 智能交互系统规划与真实 API 联调 | P0 | Codex | REVIEW | `97c06ac` | watch/、assistant-server.js | [任务书](review/TASK-024.md) · [交接](../handoff/TASK-024.md) |
| TASK-025 | M01 点选、状态讲解与追问 | P0 | Codex | REVIEW | `cd46a36` | watch/、assistant-server.js | [任务书](review/TASK-025.md) · [交接](../handoff/TASK-025.md) |
| TASK-026 | M01 自然语言演示与同步讲解 | P0 | Codex | REVIEW | `2ac5fcd` | watch/、assistant-server.js | [任务书](review/TASK-026.md) · [交接](../handoff/TASK-026.md) |
| TASK-027 | V12 与 M01 统一模型库 | P0 | Codex | REVIEW | `84cf5c5` | gallery、构建、本地服务、封面 | [任务书](review/TASK-027.md) · [交接](../handoff/TASK-027.md) |
| TASK-028 | 双模型开场影片与 R4 精修 | P0 | Codex | REVIEW | 105ee03 | film、gallery、构建与入口 | [任务书](review/TASK-028.md) · [交接](../handoff/TASK-028.md) |
| TASK-029 | 双模型 AI 实验与评测 | P0/P1 | Codex | REVIEW | 8384c15 | academy、导师、腕表与实验 | [任务书](review/TASK-029.md) · [交接](../handoff/TASK-029.md) · [R1 联调](../handoff/TASK-029-R1.md) |
| TASK-030 | 登录与导师长期记忆 | P0 | Codex | REVIEW | fd9768e | 账号、SQLite 与问答 | [任务书](review/TASK-030.md) · [交接](../handoff/TASK-030.md) |
| TASK-031 | 错题推荐与 M01 联动问答 | P0 | Codex | REVIEW | 8f02cd7 | 账号、课堂与腕表 | [任务书](review/TASK-031.md) · [交接](../handoff/TASK-031.md) |
| TASK-032 | M01 表冠调时、透视传动与导师实验 | P1 | Codex | REVIEW | 3578f73 | watch/ | [交接与复验](../handoff/TASK-032.md) |
| TASK-033 | M01 发条储能、停表重启及导师联动 | P1 | Codex | REVIEW | 54aebc2 | watch/ | [交接与复验](../handoff/TASK-033.md) |
| TASK-034 | 双模型探究挑战与赛前验证 | P2 | Codex | REVIEW | 59f9be1 | challenge、展厅、实验与导师服务 | [任务书](review/TASK-034.md) · [验收](../handoff/TASK-034.md) |
| TASK-036 | 上传评审与 AI 反证实验室 | P0 | Codex | REVIEW | a9758b3 | 双模型、规划服务、匿名复核 | [任务书](review/TASK-036.md) · [交接](../handoff/TASK-036.md) |
| TASK-037 | 双模型盲测与独立复验 | P0 | Codex | REVIEW | cd7dc4b | AI 实验室、模型服务、教师复核、重建脚本 | [任务书](review/TASK-037.md) · [交接](../handoff/TASK-037.md) |
| TASK-038 | 双机自主实验、反例与教师精准复练 | P0 | Codex | REVIEW | 6b95d65 | challenge、assistant-server、scripts、checks | [任务书](review/TASK-038.md) · [交接](../handoff/TASK-038.md) |
| TASK-039 | 双机自主研究、反例边界与跨机迁移 | P0 + P1 | Codex | REVIEW | c039bba | challenge、模型服务、评测与重建 | [任务书](review/TASK-039.md) · [交接](../handoff/TASK-039.md) |
| TASK-040 | 双机物理诊断、选点、误差与教师复算 | P0 + P1 | Codex | REVIEW | 872d29f | challenge、模型服务、双机三维、评测和重建 | [任务书](review/TASK-040.md) · [交接](../handoff/TASK-040.md) |
| TASK-041 | 双机首访、可质疑的选点与课堂复练 | P0 + P1 | Codex | REVIEW | eb3c84d | 展厅、引导实验、记录、评测与复现 | [任务书](review/TASK-041.md) · [交接](../handoff/TASK-041.md) |
| TASK-042 | 双机、展厅和实验室机械控件 | P0 | Codex | REVIEW | c7eef76 | ui、展厅、双机、报告与离线复现 | [任务书](review/TASK-042.md) · [交接](../handoff/TASK-042.md) |
| TASK-035 | 国赛双模型开发验收 | P0 | Codex | REVIEW | 2f6d728 | 腕表材质、挑战、回归与交件说明 | [任务书](review/TASK-035.md) · [交接](../handoff/TASK-035.md) |
| TASK-043 | 国赛技术文档、Git 与演示视频交付准备 | P0 | Codex | REVIEW | 415ab83 | README、架构、复现、交件与库外附件 | [任务书](review/TASK-043.md) · [交接](../handoff/TASK-043.md) |
| TASK-044 | 国赛双分支整合、复验与再交付 | P0 | Codex | REVIEW | de5f13b、c21aa1d | 双机、界面、构建、文档 | [任务书](review/TASK-044.md) · [交接](../handoff/TASK-044.md) |
| TASK-045 | 双机条件保真、选点和教师复练 | P0 | Codex | REVIEW | 2660b25 | challenge、scripts、checks、交付物 | [验收](review/TASK-045.md) · [交接](../handoff/TASK-045.md) |
| TASK-046 | 双机首案、多条件配对、反例追问及公开复现 | P0 | Codex | REVIEW | `2220d4d` | challenge、scripts、checks、docs | 预锁定 extension46，保留旧题 |

**前期开发顺序**　TASK-011 → TASK-012 → TASK-013 → TASK-014。后三项为实验数据分析与报告系统，表中先列规划基线，启动各阶段时登记实际开发基线。

**本轮交付**　TASK-045 双机验收版等待审批。

**历史指针**　017–019 已复核通过。020–030 已交付 REVIEW，详见各自交接。

**R1 返工（2026-12-23）**　TASK-016 轴尖改挂 train[4]、轮辐无齿 spokeShape、鱼鳞纹六角交叠、sample-check 锁定 a228055 + 活动帧基准，已转 REVIEW，见[交接](../handoff/TASK-016.md)。
**历史交付**　TASK-016 五项机芯局部样板已实施完成转 REVIEW（规划基线 `9d5c3a0`，模型基线 `7ca5c90`，起点 `a228055`，实现提交 d596d00、25c320a，见[交接](../handoff/TASK-016.md)）。TASK-015 M01 腕表 R1 材质返工转 REVIEW，见[交接](../handoff/TASK-015.md)。TASK-014 离线实验报告与数据导出已实施完成转 REVIEW（开发基线 `b49c1ad`，规划基线 `10a8897`，提交 2b34345、e818dd1 及本次文档同步，见[交接](../handoff/TASK-014.md)）。TASK-013 失火定量对照与导师读图已实施完成转 REVIEW（基线 `3c6b3e7`，提交 d46a34b、c95a6ea、b49c1ad，见[交接](../handoff/TASK-013.md)）。TASK-012 运动曲线已实施完成转 REVIEW（基线 1022dbc，提交 a2e62a1、2d45a9e，见[交接](../handoff/TASK-012.md)）。TASK-011 R1 与 TASK-008 真实联调已交付独立审查，见[语言修复](../handoff/TASK-011.md)和[真实联调](../handoff/TASK-008.md)。项目完成前仅本地提交。TASK-010 R1 视图按钮可逆拆装转 REVIEW（基线 1883a72）。009 沉浸式前端完成转 REVIEW（0039281、a790daf，基线 8b3aa4c）。006/007 R1 自动回归复验通过（769f13b），待最终独立审查。

## 候选方向（未授权，不得自行开始）

按实际状态标注，不表示排期承诺。

| 方向 | 状态 | 前置条件 | 备注 |
| --- | --- | --- | --- |
| AI 教学语言理解能力优化 | 待确认 | 依赖联调结论 | 当前为规则系统 + 受控设计协议，见 [../agents/AI_ENGINEER.md](../agents/AI_ENGINEER.md) |
| 前端外观与布局 | 范围已明确，排期待确认 | 先确定参赛演示路径 | 3D 模型工作后置 |
| 性能优化 | 待确认 | 需 `npm run bench` 基线数据 | 历史卡顿未测量归因 |
| 更多机械实验 | 待确认 | 用户确认对象 | 目前覆盖 V12 与 M01 |

## 更新规则

- 每次任务状态变化，改这一行，不在别处维护第二份状态表。
- 已完成的任务留在表里一年内不删，便于追溯。
- 新增候选方向用「待确认」，不要用「计划中」——后者暗示已排期。
