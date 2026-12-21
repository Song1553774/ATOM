# TASK-007 交接

基线 `901c33c`，交付提交见 HEAD（本文件之后的实现提交）。前置条件 TASK-006 体验验收与本轮用户授权同时进行。范围：导师按学生回答和观察证据调整教学；改动 `lesson-protocol.js`、`lesson-ui.js`、`assistant-server.js` 导师部分及相关测试。未改共享 UI 入口、评分、机械事实源、网络与模型配置，未接真实 API，保留旧协议、useMock、普通助手与线上开关。

## 结果

- 区分「说了什么、看了什么、会了什么」：`session.rounds`（最近两轮 answer+reason）、`verified`（已完成观察 id）、`missing`（尚缺证据）传入决策器，`providerRequest`/`validLessonRequest` 白名单化并限制长度，不发完整记录。
- 反问式否定（「活塞明明还在动，哪来的失火？」）识别为 `motion_proves_burn` 断言，不是问题；观察顺序先整机脉冲缺口再同缸燃烧标记；motion 停止预测仍为同缸两相位证据。
- 「没看清」优先放慢/定位：「运动看连杆与活塞、节奏看缺口两侧峰、跨缸看两次缺失位置」；第二次澄清不再重复菜单，改为换目标证据的追问；节奏第二次提示不再错误跳到曲轴/连杆。
- 复盘区分：自主答对（与采样吻合）、需复习、已看过讲解（assisted，未独立复述传动关系）、尚未验证。

## 自动化对照

- 同现场不同回答：B 段正确答案/错误选项路径，只认精确选项 ID。
- 同一句话不同历史：`没看清` 第一/二次提示不同；「有点绕」首次出菜单、重复后递进而非重放第一句。
- 同输入不同合法模型方案：`combustion_marker/valve_state` 与 `valve_state/piston_height` 两种计划画面状态（runs、comparing、angle、text、buttons）不同。
- 完整教学路径：A（相邻事件/1 缸回绕）、B（跨缸）、C（运动对照）、D（节奏/多缸）、D1/D2 澄清、E（迟到回退与接管）、F（动画对照）、G（分级提示 + 讲解后复盘）。

## 验证

`npm test` 50/50（新增「反问式否定计为断言」「motion 否定先走整机缺口」）、`npm run build`、`node lesson.check.js`（输出 `adaptive teaching branches passed`，新增讲解后复盘区分与同一句话递进断言）、`node lesson.online.check.js`（upstream 8 · external 0）、`node questions.check.js`、`npm run check` 全部通过。模拟上游结果只证明执行能力，未写成真实模型理解率。未测实体手机。

## 遗留与风险

- 真实 API、计费修复与在线复验另行授权，本任务未触碰。
- 规则系统覆盖范围有限，不能当成真实模型推理；`assisted` 仅由本会话讲解路径设置。
