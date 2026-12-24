# TASK-037 · 双模型盲测、AI 追问与独立复验

2026-12-24 · 执行者 Codex · REVIEW。基线 `cd7dc4b`，产品 `0d05de7`，同日后续提交补齐工程记录。按用户授权进行本地开发和真实 API 测试，未发布。

## 变更与核对方法

| 范围 | 关键提交 | 复验 |
| --- | --- | --- |
| 参数核对 | `e861267`、`aa19b8f`、`10b21fc` | 输入“在3、8两缸各试一次失火”，预期 slot.3.8。用 dial.m5 复查五分钟。多缸同时失火必须停下。 |
| 自主取证 | `d4b402f` | 首轮只给双方共有的读数。V12 补测缺口或燃烧标记，M01 补测余量或 65 模拟秒后的状态。只猜中结论且引用无区分力的读数，不能记为独立定位。 |
| 同答异因 | `7e85283`、`5998b27`、`bcd3a72`、`dfcd07c`、`4f8bb48`、`99e0c8a` | 在档案中切换 V12 和 M01，核对同一初判的不同追问。发送到服务器的内容不含隐藏工况。退出或切后台会中断当前盲测，迟到回包不能写回。 |
| 教师复核 | `46db2ad`、`0d05de7` | 导入两份相同记录，二次导出同一轮 ID 保持不变。冲突双方隔离。打开“逐轮看依据”，再复制 train.V 或 train.M。v1 等值记录仅纳入首条，余项待确认。 |
| 一键重建 | `618b327`、`10b21fc` | 运行 `node scripts/reproduce.mjs`。报告区分提交可达性、浏览器未测和无历史的源码包。见[演进索引](../../checks/evolution.json)。 |

## 复验命令

- `npm test`，原 214 项加 15 项，229 项通过，无跳过。`npm run build`、`npm run check`、`npm run watch:check`、`npm run gallery:check`、`npm run journey:check`、`npm run challenge:check` 均通过。
- `node challenge/diagnosis.check.js` 在 1366×768、1920×1080、390×844 模拟视口覆盖两模型、独立作答、提示、理由错误、档案、匿名复核和换题。`--mock` 检查伪造与迟到。浏览器与 CLI 在冲突、重复和损坏记录下给出同一统计。
- `node challenge/lab.check.js` 的默认、`--phone`、`--mock`、`--live` 路径通过。检查五分钟实测、旧码、取消、页面可见性、在线分歧和混合样本导出。`node challenge/material.check.js` 两种桌面分辨率各三张图，固定区域近黑像素均为零。
- `node challenge/journey.check.js --mobile`、`node challenge/home.check.js`、`node challenge/retake.check.js`、`node challenge/fallback.check.js` 复查原有入口。额外执行 `node scripts/reproduce.test.mjs`，在临时克隆中验证缺少索引、提交、浏览器、密钥与缸号不符。均按预期返回。
- 在线操作需单独授权。本轮 `node scripts/evaluate-intent.mjs --live` 共 28 次实网调用，有 1 次合理回退，见[逐题评估](../architecture/AI_EVALUATION.md)。`node challenge/diagnosis.check.js --live` 4/4，`node challenge/lab.check.js --live` 5/5，`node challenge/journey.check.js --live` 4/4，`node academy-live.js --live` 7/7。各批输入不同，工程样例不代表用户人数或实际成效。

最终产品在全新临时目录从 Git 重建用时 114.914 秒，已包括依赖安装和浏览器抽查，HTML 与开发构建的 SHA-256 相同。此计时从本地源码开始，未计入外部下载。

## 审查边界

无账号、无网络可做本地实验。档案为历史 API 返回，离线自由输入由规则处理。教学模型不用于实物故障诊断。复练采用新条件和随机隐藏项，不跟踪身份。切换到新会话前应导出记录。原有 PDF 会保留常规实验原话，匿名证据不会。原始开发对话仅覆盖已有编号，M01 黑块沿用工程证据。仓库已有未跟踪的 .taste-skill 目录保持原状。待用户或独立审查者批准，外部下载、评审访问、正式视频文档和真人试用均另列。
