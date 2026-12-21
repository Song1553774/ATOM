# TASK-011 交接

## 范围与结果

基线 `79bfe0d`（接手计划 `61b9718` 之上实施）。AI 自然语言理解与机械交互强化，未调用真实 API、未读取密钥、未改前端布局/三维模型/动画（`app.js`/`index.html`/`style.css` 只读）。

导师（`lesson-protocol.js`、`lesson-ui.js`）：
- 保留学生自己的方向：`没点火它肯定就停了` → `motion_stops`，「不点火活塞也能动」→ `motion_continues`，「间隔变短了」→ `rhythm_gap_shorter`，不再映射成相反含义；
- 问题与含糊不算断言：`不点火会怎样/会不会`、`不确定/可能/是否` 等回落 `unknown`；反问式否定（「明明还在动，哪来的失火？」）优先按 `motion_proves_burn` 断言处理；
- 停转预测按任务书验证「同缸同角燃烧标记 → 第二相位活塞销高度」，修掉浏览器真实路径 `localPlan` 走 `compare` 分支退回 `paired_motion` 的缺陷；
- 预测复盘保留学生原话（`predictionOriginal`）。

助手（`tutor.js`、`cylinders.js`）：
- 双缸冲程/区间问答用本地相位模型（`cylinders.js`，0°/720° 回绕、边界相接、区间重叠），回答注明角度基准；
- 修复「活塞下面那根斜着的杆子有什么用」误答活塞 → 识别为连杆并回答连接关系；点选飞轮后问「它有什么用」回答飞轮，不让旧话题覆盖新选择；
- 「比较1和7缸」等宽匹配到 compare 演示，非法缸号（零号/十几号）仍拒绝。

## 验证

- `npm test` 114/114（新增 `language.test.js` 六组 70+ 断言：预测与否定、疑问与不确定、外观与位置、上下文指代、双缸条件、歧义与越界）；
- `node language.check.js`：`tutor language cases passed`、`assistant language cases passed`、`language check passed`（导师 5 用例 + 助手 5 用例，Edge 离线）；
- `npm run build` 通过；`npm run check`、`node questions.check.js`、`node lab.check.js`、`node lesson.check.js`、`node lesson.online.check.js`（upstream 8 · external 0）、`node server.guard.check.js` 全部 exit 0；
- 关键行为已浏览器复验：导师五用例（含减动效双模式）设计输出与任务书一致；助手连杆定位、`#cut` 视图下点飞轮、双缸 what/can 区间重叠、比较 1 和 7 缸后 `#pair` 可见两缸。
- 未调用真实 API；未读取/写入密钥；未推送公开仓库。

## 提交与未提交内容

本地提交（未推送）：`5e9bbf2`（实现）、`95c0169`（语言回归纳入 npm test）、随本文的文档同步提交。`docs/media/`（项目截图）与 `dist/`（构建产物）保留但不入 Git；临时探针文件已删除。

## 遗留与下一步

- 转 REVIEW，等待切换模型独立验收；验收重点：导师预测/复盘原话、助手双缸区间与连杆指代、停转验证的观察顺序。
- TASK-008 真实端点仍因额度挂起，独立等待授权；本轮未涉及计费与部署。
- 未测实体手机；双缸答复依赖本地相位模型，不代表真实模型对本轮新增措辞的准确率。

## 审查结论（待独立审查补充）
