# TASK-006 交接

基线 `901c33c`，交付提交见 HEAD（本文件之后的实现提交）。范围：V12 实验操作与整体体验；本任务独占 `index.html`/`style.css`，改动 `lab.js`、`lesson-ui.js` 操作与展示层及回归脚本。未改共享入口之外的教学决策、系统提示词、评分、网络与模型配置，未接真实 API，未动机械表与 TASK-007 范围。

## 结果

- 控制语义拆分：`normal` 只负责「恢复正常」（保留缸号与当前角度，清除故障），不再兼作播放/暂停；无故障时禁用并同步 `aria-pressed`。播放/暂停留在共享时间轴。
- 新增 `#labState` 状态行：目标缸 · 正常/失火 · 整机/局部对照 · 播放/暂停。
- 首进实验只给一个提示与一个主操作（「先观察 N 缸亮起的时刻」+「模拟 N 缸失火」），未弹强制教程；时序选缸保留并新增键盘操作（1–12 直达、左右方向键按点火顺序轮换，输入控件内不拦截）。
- 输入「退出实验/结束实验」与退出按钮一致，走既有 `exit` 清故障/对照/动画/等待回调，不发模型请求；退出与重进无残留（active、failed、comparing、demo、observing、导师 open 全 false）。
- 计划执行后折叠为「已完成计划 · 查看依据」，可展开看步骤与理由；等待/慢放/局部对照中均可接管。

## 验证

`npm test` 50/50、`npm run build` 通过、`node lab.check.js`（新增键盘选缸、`#labState`、`#normal` 禁用断言）输出 `misfire lab passed`、`node lesson.check.js`（新增计划折叠与展开断言）输出 `adaptive teaching branches passed`、`node questions.check.js`、`node lesson.online.check.js`（upstream 8 · external 0）、`npm run check` 全部通过。Edge 1600×900、1366×768、390×844 与减少动态效果实测，截图 `dist/v12-normal.png`、`dist/v12-missing.png`、`dist/misfire.png`、`dist/misfire-mobile.png`、`dist/v12-mobile.png`、`dist/t3-*.png`。未测实体手机。

## 遗留与风险

- 键盘选缸的数字键与方向键在实验面板内生效；与时间轴滑块、输入框不冲突，但未做 12 键以外的自定义键位。
- 截图存 `dist/`，Git 忽略，不随提交入库。
