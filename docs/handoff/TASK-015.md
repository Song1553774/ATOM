# TASK-015 · M01 展示验收

[任务书](../tasks/review/TASK-015.md) · [看板](../tasks/BOARD.md) · [原设计](../design/WATCH_MODEL.md)

基线 `1b3b15e`，运动与测试 `0d5e50f`，建模与演示 `eda1843`。状态 REVIEW，待用户看实机效果。本轮未调用教学 API，未推送。构建产物保留在本地 dist，Git 跟踪生成源码。

## 现场查看

1. `npm run build` 后在 Edge 打开 `dist/ATOM-M01.html`。演示机需要 WebGL 2，若系统要求减少动态效果，按钮会直接跳到目标姿态。
2. 选「播放拆装演示」。走时冻结，先舒展钢带并收生耳，再移开表带和表冠。表镜、针盘抬升，螺钉旋出后夹板与轮系沿表轴展开。镜头转到侧面，短暂停留后逆序装回。滑杆和拖动可接管画面。
3. 选「链节微距」比较钢带边缘亮线与大面的拉丝，再看「背面表扣」「摆轮游丝」「机芯背面」。剖视通过移开零件展示内部。可单独隐藏表带。

## 实现与边界

沿用 V12 的本地 HDR、Three.js 和单文件构建，增加条形反光、定向拉丝及倒角。参考 [机械怀表](https://github.com/shxwat/mechanical-watch-threejs) 的传动组织、[镜头拆解](https://github.com/wonjyou/exploded-lens) 的进度控制和 [Grand Seiko](https://www.grand-seiko.com/uk-en/special/dream9stories/vol9/2) 的表面处理。几何由本项目生成。

齿数控制轮系速比，摆轮按 2.5 Hz 演示。未求解储能、擒纵接触或全零件碰撞，不能用作加工依据。未接入 V12 教学或切换菜单。静态 GLB 保留层级及标准材质，网页提供动态摄影棚效果、程序拉丝和运镜。

## 本地复验

- `npm run build` 构建成功，`npm run check` 通过 V12 离线回归。
- `npm test` 148 项通过，含表带节距、拆装顺序和齿比。腕表专项 `npm run watch:check` 在离线 Edge 验证完整往返、停走、中途回转、剖视和 390 px 表扣视图。
- `npm run watch:export` 导出 `dist/ATOM-M01.glb`。Blender 5.3.1 回读 24 节、21 种材质，含表冠总宽约 45.61 mm，表壳标称 42 mm。
- 浏览器实拍在 dist/m01-start.jpg、dist/m01-1000.jpg。评委现场设备帧率、投影高光和用户视觉验收待确认。
