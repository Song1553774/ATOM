# TASK-013 · 失火定量对照与导师读图

实验数据分析与报告系统第 2 阶段 · P0 · Codex 执行智能体 · [任务看板](../BOARD.md) · 状态：REVIEW（已实施，待独立审查）

用户于 2026-12-22 确认排在 TASK-011 后。规划基线 `10a8897`；实际开发基线 `3c6b3e7`（2026-12-22 激活，接续 TASK-012 交付）。保留规划基线。按[流程](../README.md)同步目录和链接。

## 实施记录（2026-12-22）

- 实施提交：`d46a34b`（结构化实验记录与同缸同角配对）、`c95a6ea`（正常/失火对齐与四曲线逐度对照）、`b49c1ad`（导师读图验收断言）。文档同步提交随本轮。
- 验证：`npm test` 138/138、`npm run build`、`npm run check`（offline controls passed）、`node lab.check.js`（misfire lab passed）、`node lesson.check.js`（adaptive teaching branches passed）、`node charts.check.js`、`node language.check.js`、`node lesson.online.check.js`（仅假上游 8 次、external 0）全部通过。
- 未测项：未调用真实 API；实体触屏设备未测（已用 Playwright 模拟触摸）。

## 用户目标

学生选一缸，在同一曲轴角度比较正常与失火，能指出缺失的做功事件，并用第二个相位验证活塞仍然运动。依赖 TASK-012 的曲线、选缸与角度控制。

## 实验与教学

1. 从 experiment.js 的 read、events、count、gap 读取有效事件，复用现有同缸对照与脉冲图。上下对齐正常和失火两行，每行保留 12 个计划位置。缺失用文字、形状和颜色共同标记，点击缺口联动三维与游标，区分事件起点与慢放停帧。
2. 给出有效次数、缺失缸号及角度、缺口两侧相邻有效事件间隔。位移、归一化速度与气门升程重合时标注「两组一致」。禁止伪造偏差、推算功率损失或添加新故障。
3. 为 TASK-014 留存本次实验的结构化记录。每个样本保留实验编号、缸号、角度、工况、机械读数与事件，区分整周期计算值和学生实际采样。只配对同缸同角的两种工况。换缸隔离历史，取消或过期的采样不计入证据。
4. 接入现有导师预测、采样、反馈、换缸与复盘。先请学生找缺口，再引导比较同角燃烧与不同相位位移。导师只能引用已核验的读数，判分留在本地。离线预设可完成全流程，与模型反馈明确区分。

## 验收

- 7 缸失火在 60° 缺失，1 缸 0° 到 5 缸 120° 间隔为 120°，有效次数由 12 变 11。108° 慢放停帧不能记成缺失角。恢复后间隔 60°，不改变当前角度。
- 逐缸模拟并恢复，核对其他事件不移位。1 缸缺口跨 660° 到下一周期 60°。正常与失火逐度对照四条运动曲线均一致。
- 用「没点火它肯定就停了」走完预测、两相位观察、解释、换缸验证。单个相位不能证明持续运动。测试中途切缸、取消和迟到响应，检查证据与复盘。运行 node lab.check.js、node lesson.check.js、node language.check.js 和 node lesson.online.check.js（仅假上游）。

## 文件范围

允许 telemetry.js、charts.js、experiment.js、lab.js、comparison.js、lesson.js、lesson-ui.js、lesson-protocol.js 及相应测试和检查脚本。保持 ATOMLab.read/command 兼容。禁止调整机械计算、线上接口、服务端与普通助手。

本阶段执行者独占 app.js、index.html、style.css 中本功能必要的接线与布局。其余产品文件、模型资产、密钥与部署配置禁止修改。离线验收，不调用真实 API。

## 交付

按逻辑、界面与回归分次提交。运行 npm test、npm run build、npm run check 及上述专项，在 1366×768、1600×900、390×844 检查模型、面板和时间轴可操作。更新 README、项目记忆、任务与看板，按[交接模板](../../handoff/TEMPLATE.md)记录基线、提交、证据、未测项与下一步，交独立审查。仅本地提交。