# 任务看板

状态：PENDING → ACTIVE → REVIEW → COMPLETED（返工回 ACTIVE，阻塞用 BLOCKED）。
基线提交用于定位改动范围，审查时用 `git diff <基线>..HEAD -- <关联文件>`。

| 编号 | 任务 | 优先级 | 负责人 | 状态 | 基线提交 | 关联文件 | 验收 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TASK-001 | 建立多智能体协作体系与文档基线（含 R1 返工） | P1 | DeepSeek 执行智能体 | REVIEW | `bc0b000` | `docs/**`、`AGENTS.md`、五份根目录记忆 | 见 [review/TASK-001.md](review/TASK-001.md) |
| TASK-002 | 国赛复现与 AI 协作证据准备 | P0 | DeepSeek 执行智能体 | REVIEW | `d9dbfd4` | `README.md`、`docs/competition/**` | 见 [review/TASK-002.md](review/TASK-002.md) |
| TASK-003 | 单缸失火实验设计、动态教学与可选 DeepSeek 适配（含 R1 返工） | P0 | DeepSeek 执行智能体 | REVIEW | `025440d` | 导师协议、服务端适配、局部 UI、测试、记忆文档 | 见 [review/TASK-003.md](review/TASK-003.md)、[交接](../handoff/TASK-003.md) |
| TASK-004 | DeepSeek 真实 API 接入与智能实验教学 | P0 | DeepSeek 执行智能体 | REVIEW | `f625eb8` | 普通助手上下文、导师六场景联调、观测与回退、AI_EVALUATION、局部 UI | 见 [review/TASK-004.md](review/TASK-004.md)、[交接](../handoff/TASK-004.md) |
| TASK-005 | Codex 同工作区切换与短交接 | P1 | 策划 | REVIEW | `522d7b6` | AGENTS、docs、项目记忆 | [任务书](review/TASK-005.md) |

**当前指针**　等待用户指定任务。没有 ACTIVE 时不自动接续其他任务。

## 候选方向（未授权，不得自行开始）

按实际状态标注，不表示排期承诺。

| 方向 | 状态 | 前置条件 | 备注 |
| --- | --- | --- | --- |
| 真实 DeepSeek API 联调 | 已完成（TASK-004） | 密钥已授权、已实测 | 百炼兼容端点 + `deepseek-v4.1-flash-1214`，7 次真实调用；`DECISIONS.md` D07/D16/D18 的暂停安排被 D20 替代；`.env` 用完删除即关闭 |
| AI 教学语言理解能力优化 | 待确认 | 依赖联调结论 | 当前为规则系统 + 受控设计协议，见 [../agents/AI_ENGINEER.md](../agents/AI_ENGINEER.md) |
| 实验导师真实模型验收 | 已完成（TASK-004） | 已授权、已联调 | 六场景 A–F + 普通助手 A2 已实测；C/D2/E/F 真实模型下按设计回退本地，证据见 AI_EVALUATION.md |
| 方案 C 第三阶段故障诊断挑战 | 待确认 | 用户确认范围 | `ROADMAP.md` 有设计意图，未实现 |
| 项目整体体验优化 | 待确认 | 需明确优化目标 | 避免无验收标准的「优化」 |
| 性能优化 | 待确认 | 需 `npm run bench` 基线数据 | 历史卡顿未测量归因 |
| 国赛材料准备（视频/PDF/对话导出） | 持续，时间紧 | 用户决定录制与授权方式 | 截止 2026-12-27，见 [../agents/COMPETITION.md](../agents/COMPETITION.md) |
| 演示视频与技术文档 | 待确认 | 同上 | 硬性材料，非加分项 |
| 更多机械实验 | 待确认 | 用户确认对象 | 当前只做 V12 |

## 更新规则

- 每次任务状态变化，改这一行，不在别处维护第二份状态表。
- 已完成的任务留在表里一年内不删，便于追溯。
- 新增候选方向用「待确认」，不要用「计划中」——后者暗示已排期。
