# TASK-014 交接

## 范围与结果

基线 `b49c1ad`（规划基线 `10a8897` 之上激活）。离线实验报告与数据导出，实验数据分析与报告系统第 3 阶段。离线验收，未调用真实 API，未改机械计算、教学协议、判分与在线接口（相对基线仅追加只读快照与导出接线）。

- 报告：`report.js` 在导出时冻结同一份快照（`freezeSnapshot`），含实验目的、模型假设、目标缸、角度、工况、原始预测、操作与采样、对照、三维关键帧、曲线与时序、学生结论与已有导师反馈来源。无历史截图只标注当前帧并标明「缺图」；未完成对照/未作答/未采集分别注明「未采集」或「未作答」，不补造观察与 AI 评价。本地 A4 打印样式（`buildReportHtml`，中文/图例/单位/分页/黑白缺口标记可读）；取消打印后角度、播放状态与导师进度不变。导出不发网络请求。
- CSV：UTF-8 BOM；表头 11 列（样本类型、实验编号、缸号、工况、曲轴角与相位（度）、冲程、位移百分比、归一化速度、双升程、事件、缺失标记）。每工况 0°–719° 共 720 周期行 + 实际采样行单独标记；仅事件起点记录事件；文件名含缸号与时间；用户文本转义引号/逗号/换行并防公式注入（`guardCell` 只对减号后非数字及 `=+@\t\r`、行首空白加撇号，负数如 `-0.964` 保持数值）。
- 接线：实验面板新增「留存成果 → 导出报告（PDF）/ 导出 CSV」；教学复盘追加同样两个导出按钮。`app.js` 的 `exportApi` 在 `mountLab` 前定义并传入（修复发现：原声明在 `mountLab` 调用之后导致教学导出拿到空对象）。

## 验证

- `npm test` 145/145（report.test.js 覆盖 CSV 表头/BOM/720 行周期、失火仅 60° 缺失、0–719 不重复、事件单次计数、CSV 转义与公式注入、中文报告标题、缺图回退、快照冻结、文件名）。
- `npm run build`、`npm run check`（offline controls passed）、`node lab.check.js`（misfire lab passed）、`node lesson.check.js`（adaptive teaching branches passed）、`node charts.check.js`、`node language.check.js`、`node lesson.online.check.js`（假上游 8 次、external 0）、`node mode.check.js`、`node questions.check.js`、`node server.guard.check.js` 全部通过。
- 新增 `node report.check.js`（离线打开 `dist/ATOM-V12.html`，报告 export passed）：桌面 1366 自由探索 7 缸失火采样 → 下载 CSV 解析（BOM/表头/1440 周期行/0–719 不重复/仅 60° 缺失/正常 12 事件/失火 11 事件/数值列无注入）；打印钩子拦截输出 A4 报告（标题、帧图、未作答/未采集）；实验读数、CSV 采样行与报告「当前帧」三处一致（采样记录 60°，导出后当前帧为 108° 属设计行为）；导出后角度/播放状态不变；教学复盘导出只追加一条「操作：导出报告（PDF）」日志，导师进度不变；窄屏 390×844 面板无溢出、导出按钮可点、CSV 下载、`#play` 时间轴可操作。
- 1366×768、1600×900、390×844 均已检查模型、面板与时间轴可操作。
- 自动检查与人工打印验证的区分：自动检查只拦截打印钩子校验 HTML 布局与内容，**不**触发真实打印对话框；人工打印（PDF 分页、字体、截图）需评审在 Edge 打开产物点「导出报告（PDF）」→ 系统打印 → 另存为 PDF 核验。CSV 已由自动检查下载解析（样例位于检查临时目录，未随仓库保留）。

## 提交与未提交内容

本地提交（未推送），按逻辑/界面/回归分三次：`2b34345`（report.js/报告与 CSV 逻辑 + report.test.js + package.json 测试入口）、`e818dd1`（app.js/lab.js/lesson-ui.js/index.html/style.css 界面接线与窄屏压缩）、第三次（report.check.js + 本文档与 README/记忆/看板同步，即本交接所在提交）。`docs/media/`（截图）与 `dist/`（构建产物）保留但不入 Git；基线 `b49c1ad` 之上的待提交改动仅上述文件。

## 遗留与下一步

- 转 REVIEW，等待切换模型独立审查；验收重点：Excel/WPS 打开 CSV 的 BOM 与数字列、中文长文本转义、真实打印分页与截图、缺图回退、取消导出后现场不变、390×844 可操作性。
- 未调用真实 API；实体触屏未测（已用 Playwright 模拟触摸）。
- 下一步为国赛材料准备（演示视频/PDF/对话导出，见 [../agents/COMPETITION.md](../agents/COMPETITION.md)）。
