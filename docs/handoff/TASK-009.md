# TASK-009 交接

基线 `8b3aa4c`，交付提交 `0039281`（feat: add immersive home entry and hero wiring）、`a790daf`（style: hero/lab layout, desktop scroll and mobile card）。范围：V12 沉浸式展示与实验布局。按任务书允许，独占修改 `index.html`、`style.css`，`app.js` 仅末尾追加 9 行委托点击代理（hero 主操作 → 既有 `#lab` 入学按钮、次操作 → `#ask`）。未改教学协议、课程判分、模型资产与服务端，未接真实 API，未开发机械表。

## 结果

- 桌面入口：顶栏保留品牌、整机／剖视／拆解、指南；hero 左侧一个实验问题（排气门关不严时 V12 先失火的气缸）与主/次操作，中央和右侧留给可旋转模型；底部控制带并入脉冲、播放、转角与速度，突出选中缸；正常与失火同时用文字和标记。
- 实验与导师：进入实验后才展开当前缸、假设、观察与下一步，保留自由探索、局部对照、恢复、退出、开放提问与三堂课；计划依据、历史与详细读数按需展开；导师显示实际来源与阶段。
- 窄屏与动作：390×844 上模型、当前问题与主操作优先，长依据独立滚动，输入与发送可聚焦，面板不遮时间轴；桌面 1366×768 与 1600×900 同时核对；尊重减少动态效果；支持键盘进入、操作、退出与恢复焦点；主操作中心点真实可命中。

## 验证

`npm test` 50/50、`npm run build` 通过；`node lab.check.js` → `misfire lab passed`；`node lesson.check.js` → `adaptive teaching branches passed`；`node questions.check.js` → `part selection, phase changes, drafts, motion and stop passed`；`node lesson.online.check.js` → `online lesson path passed · upstream calls: 8 · external: 0` 与 `lesson adapter disabled by default passed`；`npm run check` → `offline controls passed`。三视口 1600×900、1366×768、390×844 几何与交互断言：hero 主操作中心真实命中、实验态 hero 隐藏、退出恢复、移动端提问按钮隐藏、无横向溢出、桌面实验态脉冲面板并入底部且不遮时间轴；390 重叠矩阵确认 hero 卡片不再压导航（与 `#stage` 重叠可接受：卡片 `pointer-events:none`，窄屏优先模型与主操作）。截图 `dist/review-009-after/{home,lab}-{1600,1366,390}.png`（Git 忽略，不入库）。

## 遗留与风险

- 未测实体手机；设计稿 `design/v12-concept.png` 未逐像素比对，按任务书文字实施。
- 已知小瑕疵：1366×768 主页选中气缸后 `article` 说明文字底部约 74px 与透明 footer 控制带垂直重叠，不阻断任何点击（home 态 section `pointer-events:none`、footer 透明），无横向溢出。
- 截图存 `dist/`，Git 忽略，不随提交入库。

## 审查结论（待独立审查补充）

