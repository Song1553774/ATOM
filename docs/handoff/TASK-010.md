# TASK-010 交接

## R1 可逆拆装（基线 `1883a72`，待独立审查）

用户要求顶部按钮展示零件拆装。取消这三个按钮的画布淡入。整机与剖视间用约 1.35 秒分批移动进排气、线束、缸盖、缸体和底壳，中途反向沿当前位置返回。剖视与拆解经装配位置衔接，保留 16 步导览。减少动态效果时跳过新增运动。该动作是原理演示，不模拟真实维修顺序。

`npm test` 51/51，新增实例矩阵位移和回位检查。`npm run build`、`npm run check` 和 `node mode.check.js` 通过。Edge 离线专项覆盖六向切换、中途反向、减少动态效果和画布无转场，已复看 `dist/review-010/cut-during.png`。未测实体手机，未调用真实 API。

## 初版交接（下述画布淡入已由 R1 替代）

基线 `885f906`，交付提交 `ee45b3f`。范围：顶部整机／剖视／拆解三个视图按钮的切换过渡。改动 `studio.js`（剖视灯光/环境渐变）、`app.js`（切模式触发淡入 + 每帧驱动 tween）、`style.css`（剖视相关 DOM 配色过渡），新增 `mode.check.js` 过渡专项。未改教学协议、判分、模型资产与网络配置，未接真实 API。

## 结果

- 根因：整机↔拆解本就有相机 `glide` + 拆解展开/回装动画；唯独剖视是瞬时的——外壳 `shell.visible` 直接翻转、studio 灯光环境一步切换、`.sectioned` 配色一步生效。
- 修复：进入或离开剖视时触发既有 `curtain()` 淡入（580ms 模糊+透明度脉冲，尊重减少动态效果）；`studio.section()` 改为 620ms tween，插值 key/rim 灯光颜色、环境强度与旋转，环境贴图在过渡中点切换；`.sectioned` 相关按钮/标记配色加 0.45s CSS 过渡（减少动态效果下关闭）。整机/拆解既有动画保持不变。
- `setMode` 内部调用语义不变（曾尝试的 `next===mode` 早退会破坏 `playFilm`/`lab.enter` 的初始化，已撤销，改为不拦截任何调用）。

## 验证

`npm test` 50/50、`npm run build` 通过；`node mode.check.js` 输出 `mode transitions passed`（进入/离开剖视画布过渡起止、sectioned 与活动按钮切换、拆解面板开合、减动态效果下无画布动画且 CSS 过渡为 0s、无页面错误）；`node lab.check.js`、`node lesson.check.js`、`node questions.check.js`、`npm run check`、`node lesson.online.check.js`（upstream 8 · external 0）、`node server.guard.check.js` 全部通过。截图 `dist/review-010/{cut-during,cut-after,expand}.png`（Git 忽略，不入库）。

## 遗留与风险

- 本环境无法直接预览截图，视觉确认依靠 DOM/动画断言 + 截图留档；未测实体手机；入场/离场的具体节奏（580ms 淡入 + 620ms 灯光渐变）可按观感微调。
- 剖视仍瞬时翻转外壳（共享材质不适合单独淡出），由淡入掩蔽，未改 `model.js`。

## 审查结论（待独立审查补充）

