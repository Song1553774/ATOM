# TASK-013 交接

## 范围与结果

基线 `3c6b3e7`（规划基线 `10a8897` 之上登记激活）。失火定量对照与导师读图，实验数据分析与报告系统第 2 阶段。离线验收，未调用真实 API，未改机械计算（engine.js 只读）、教学协议与判分逻辑只读。

- 记录：`records.js` 为每次观察留存结构化实验样本（实验编号、缸号、角度、工况、机械读数与事件），区分整周期计算值与学生实际采样；`pick()` 依赖 `telemetry` 子对象（位移/速度/进排气升程）。只配对同缸同角的两种工况（角度 ±1e-6 且销高一致 ±1e-9）；换缸 `isolate()` 隔离历史、跨缸块不配对；`mark()`/`cancelSince()` 取消或过期采样移出配对、不计证据。
- 对照：`charts.setCompare(failed)` 在同一坐标系渲染两组 8 条曲线（正常实线 + 失火虚线），位移、归一化速度与进排气升程逐度重合，数值完全一致不伪造偏差；`#consistencyNote` 在对照/失火时标注「两组一致 · 位移、归一化速度与气门升程逐度重合，无偏差」，退出对照清空。lab.js `execute()` 先剥离引导命令的 `via` 再走原命令白名单（`experiment.command()` 只接受 `{action}`/`{action,n}`），`via` 仍传入 `records.addOp` 作为来源。
- 导师：`lesson-ui.js` 的 `safe()` 带 `via:"guide"` 接入同一引导链；`pendingMark = records.mark()` 在 `observe()` 开头、成功观察后清空，`takeOver()` 用 `cancelSince(pendingMark)` 清除迟到响应。预测→两相位观察（108° 慢放停帧不记缺失）→复盘→换缸验证可离线完成。
- 布局：390×844 窄屏下对照两行压缩（行高 28→20px、读数 10px、折叠冗余行与 #labResult），`#labPanel` 228px 无溢出，模型与时间轴仍可操作。

## 验证

- `npm test` 138/138（records.test.js 覆盖同缸同角配对、异角/异缸/异销不配对、换缸隔离、取消/过期、cancelSince、操作日志与快照）。
- `npm run build`、`npm run check`（offline controls passed）、`node lab.check.js`（misfire lab passed）、`node lesson.check.js`（adaptive teaching branches passed：7 缸 60° 缺失、间隔 120°、108° 停帧非缺失、恢复后 60° 且角度不变、换缸 11 隔离 `cylinders=[11,7]` 数字排序、pairs 不增、cancelSince 取消 1 条 kept 不变、复盘含「结构化记录 · LAB-01」）。
- `node charts.check.js`（构建增量 56.8 KB；收起 6.9 ms / 展开 5.8 ms）、`node language.check.js`（tutor/assistant 全过）、`node lesson.online.check.js`（假上游 8 次、external 0，适配器默认关闭）通过。
- 1366×768、1600×900、390×844 均已检查模型、面板与时间轴可操作（390×844 由 lab.check / lesson.check 覆盖折叠态）。

## 提交与未提交内容

本地提交（未推送）：`d46a34b`（结构化实验记录与配对）、`c95a6ea`（正常/失火对齐与对比）、`b49c1ad`（导师读图验收断言），随本文的文档同步提交。`docs/media/`（项目截图）与 `dist/`（构建产物）保留但不入 Git。

## 遗留与下一步

- 转 REVIEW，等待切换模型独立审查；验收重点：同缸同角配对边界、108° 停帧与缺失区分、换缸隔离、取消/迟到响应、390×844 可操作性、对比曲线不伪造偏差。
- 未调用真实 API；实体触屏未测（已用 Playwright 模拟触摸）。
- 下一步 TASK-014（离线实验报告与数据导出），依赖 records 快照与本次对照数据。