# TASK-002 · 国赛复现与 AI 协作证据准备

## 基本信息

| 项 | 内容 |
| --- | --- |
| 编号 | TASK-002 |
| 状态 | REVIEW（2026-12-20 交付，等待总指挥验收） |
| 负责人 | DeepSeek 执行智能体（比赛材料工程 + QA 视角） |
| 任务来源 | 用户直接指令（2026-12-20 项目开发任务 002） |
| 登记日期 | 2026-12-20 |
| 基线提交 | `d9dbfd4`（TASK-001-R1 末次提交） |
| 优先级 | P0 |

## 背景

作品提交截止 2026-12-27。四份硬性材料（公开仓库、对话导出、演示视频、技术 PDF）中，README 与复现指南属于**必须由仓库承担**的部分，其余三份依赖用户提供素材或录制。此前 README 是版本记录式写法，评委首屏读不到「这是什么、怎么跑、AI 参与了什么」；也没有实测的复现数据与对话证据骨架。

## 用户真实需求

让一个没参与开发的评委，在较短时间内理解项目、复现离线产品、验证关键功能，并依据真实 Git 与 AI 对话材料理解本项目如何在人工引导下逐步形成。

## 产品目标

无产品功能变化。可观察变化：README 信息层级、新的复现指南与证据文档。

## 允许修改的文件

```text
README.md
docs/competition/REPRODUCTION.md   （新增）
docs/competition/PROMPT_CHAINS.md  （新增）
docs/competition/ARCHIVE_CHECKLIST.md（新增）
docs/competition/DELIVERY.md
docs/competition/SCORING.md
docs/competition/EVIDENCE.md
docs/tasks/BOARD.md  docs/tasks/review/TASK-002.md  docs/handoff/TASK-002.md
PROGRESS.md  CHANGELOG.md
```

## 禁止修改的文件

所有 `.js` / `.html` / `.css` / 测试 / 构建脚本 / `package.json` / `package-lock.json` / `.gitignore` / 三维资产。

## 验收条件

1. README 首屏能让评委回答：是什么、为什么做、怎么跑、怎么体验、AI 参与了什么。
2. 复现指南包含环境、命令、实测耗时、产物信息、常见失败、无 Blender 路径、能力边界。
3. 干净目录复现真实执行并记录耗时、退出码、产物字节数与哈希。
4. 三条证据链按 13 项结构整理，明确标注证据级别与缺口，不编造对话。
5. 对话收集清单可操作，且不要求用户整理全部历史。
6. 交付检查基于真实 `git`/`npm` 查询，敏感信息扫描有结论。
7. 评分映射区分「开发过程中的 AI」与「产品内部的 AI」。
8. 业务代码零改动。

## 实际产出

| 交付物 | 说明 |
| --- | --- |
| `README.md` | 13 节结构，保留全部历史版本记录，明确能力边界与未验收项 |
| `docs/competition/REPRODUCTION.md` | 环境、命令、实测数据、失败处理、在线可选配置 |
| `docs/competition/PROMPT_CHAINS.md` | 三条证据链 + 一条备用，13 项结构，A/B/C/D 证据分级 |
| `docs/competition/ARCHIVE_CHECKLIST.md` | 需要哪几段对话、关键词、提交范围、脱敏与命名 |
| `docs/competition/DELIVERY.md` | 硬性材料状态、复现实测、仓库交付前检查 |
| `docs/competition/SCORING.md` | 五维映射表（关注点/已有/证据/缺口/建议/授权） |
| `docs/competition/EVIDENCE.md` | 增加 TASK-002 复现证据与文档索引 |
| `docs/handoff/TASK-002.md` | 交接报告（含总指挥摘要） |

## 验证

见 [../../handoff/TASK-002.md](../../handoff/TASK-002.md) 第 8 节。本轮实际执行：`npm test`、`git diff --check`、独立克隆的 `npm ci`/`npm test`/`npm run build`/四个浏览器脚本、离线首次打开计时、链接扫描。

## Git

三个逻辑提交（哈希见 `git log -4`）：

1. `docs: improve competition README and reproduction guide`
2. `docs: map core AI development evidence and archive gaps`
3. `docs: record clean reproduction and TASK-002 handoff`

## 明确不做

- 不制作视频、不撰写 PDF、不开发新实验、不接真实模型。
- 不建立远端、不推送、不上传任何平台。
- 不修改产品代码来「让复现更好看」。