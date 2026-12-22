# TASK-016 · M01 机芯局部高精度样板

[任务书](../tasks/review/TASK-016.md) · [看板](../tasks/BOARD.md) · [总体计划](../superpowers/plans/2026-12-22-m01-master.md) · [R1 交接](TASK-015.md)

规划基线 `9d5c3a0`，模型基线 `7ca5c90`，实际起点 HEAD `a228055`。实现提交 `d596d00`（几何与材质）、`25c320a`（可复现对照/性能脚本），本文档随 `docs` 提交。状态 REVIEW，待 Codex 独立验收。本轮未调用教学 API、未推送公开库、未提交 dist。执行者不自验收、不开始下一阶段。

## 范围与结果

在 M01 离线整表上新增五块局部样板，均以独立变体接入，默认路径与共享材质不变：

1. **一字螺钉**（`slotScrew`，bridges 下 (−10.9, −10.9, 1.99) r=0.68）：顶面深色凸条改为几何凹槽。槽宽 0.26·r≈0.177，口沿倒角 0.014，挖深约 0.027、含倒角视觉深约 0.06，槽底留 ink 实体（不靠黑贴片）。保留原轴、杆身、旋出锚点与初始角，槽随头同步旋转。
2. **宝石与镶座**（`jewelBearing`，train[4] 擒纵轮轴上方 r=0.74）：金色座圈（外 1.24r / 内 0.86r）、红宝石 `rubyV`（0.86r→0.34r，metalness 0 非金属介质、无自发光）、同心孔壁（0.34r→0.24r）、钢轴尖 `m.turn`（0.19r），ink 衬底。孔轴同心，随 bridges 组运动。
3. **夹板**（`linedBridge`，(−14.5, −8.47) 起始左下桥板）：仅换 `finishPlate`（plateW）材质——顶面低反差平行宽纹、侧壁细磨、沿真实边界约 0.8–0.97 法线带的窄抛光倒角。安装面 z=1.49、厚 0.78 与孔位不变。
4. **黄铜轮辐**（`giltEscapeWheel`，train[4] 15 齿擒纵轮）：沿用同一 `wheel()` escape 路径，齿数/齿形/相位/小齿轴/工作厚度不变；新增轮辐台阶面（z+0.155）、轮毂台 `giltHub`（内径 0.86）与圆周缎面 `giltRim`（outer 带、circumferential grain）。
5. **底板鱼鳞纹**（`finishPerlage`，mainplate 正面局部）：中心 (−7, −8.5)、半径 6.4、cell 0.62；粗糙度 +0.055、漫反射 +0.04 的低反差交叠弧纹，fwidth 远处衰减、仅正面（vON.z）生效。区域外公式逐项复刻 `m.dark`（radial feed 同式、同权重），非样区无回归。

改动文件：`watch/calibre.js`、`watch/parts.js`、`watch/studio.js`，新增 `watch/sample.js`、`watch/sample-check.js`。未改 main.js/motion.js/case.js/构建/导出/既有测试/默认螺钉/共享材质实例。

## 复现命令与对照

```text
node watch/sample-check.js --stage=before --views=whole,front,oblique --bench
node watch/sample-check.js --stage=after  --views=whole,front,oblique --bench
```

before 使用 `git HEAD watch/*` 源码（dist/task-016/before-src），并现场构建真实整表页 `dist/task-016/before/ATOM-M01-before.html`，保证整表截图与性能基线是原机芯而非 after 产物。产物：`dist/task-016/{before,after}/{whole,front,oblique}.png` 与 `report.json`，图片不入 Git。

- 几何先验：before 543 网格 / 434,964 三角面，after 545 / 439,328；train/screw/rotor 坐标逐项一致，probe 仅命中五项样板，`screwExtrude: true` 仅 after。
- 像素对照（同一检查视图、冻结时刻）：bridges 大面亮度 34.9→92.7；缎面轮缘 53.0→75.1；红宝石可见面积 1973→3478；槽口中心 28.2→34.2、缘边 51.2→54.8；鱼鳞纹带 std 47.88→47.49（刻意克制，微距可见、整表不抢读）；宝石中心 109.6→98.7（钢轴尖中灰、非暗洞，红宝环 luma 78→79、金座圈 91→96）。
- 三视图前后差异（>8/255 像素占比）：front 23.7%（mean 48.4）、oblique 21.8%（mean 40.3）、whole 1.64%（mean 2.9；表盘朝前，机芯改动主要显于背面/微距）。

## 测试与离线验证

- `npm test` 148/148 通过；`npm run build` 通过；`npm run watch:check` → `M01 offline film, freeze, reverse, cut, mobile clasp passed`（含走时、暂停、64% 剖视、拆解、中途反向、归位、390px 表扣）；`npm run check` → `offline controls passed`。
- `npm run watch:export` → dist/ATOM-M01.glb（16,071,464 B，28 材质）。Blender 5.3.1（E:\wanwu-tools\blender-5.3.1-windows-x64）headless 回读：1427 对象 / 963 网格 / 464 空节点 / 299,174 三角面 / 28 材质，含 rubyV、gilt、giltRim、giltHub、plateW、plateMain；槽口与轮辐几何在导出网格内。
- 程序纹理差异：perlage 与夹板宽纹属运行时 shader，GLB 静态材质只保留 color/roughness/metalness（与 TASK-015 一致）。

## 成本

同设备同浏览器（Edge + SwiftShader 软渲染，`--enable-unsafe-swiftshader`）：

| 指标 | before | after | 差值 |
| --- | --- | --- | --- |
| 整表 HTML 字节 | 2,841,909 | 2,846,008 | +4,099（+0.14%） |
| 三角面 | 434,964 | 439,328 | +4,364（+1.0%） |
| 帧间隔 P50 / P95 | 9.9 / 10.1 ms | 9.9 / 10.1 ms | 无变化 |

相对增幅远低于 15% 阈值。性能为软渲染下的相对对比，非硬件加速帧率；实际设备帧率与投影观感未测。

## 风险与未验证项

- 宝石中心轴尖读数由上版 86.8 改为本次按同一邻域复测的 109.6→98.7：判定为设计正确（看穿孔内钢轴尖），红宝环与座圈未变暗，保留现状，留 Codex 复核。
- perlage 刻意克制；若验收认为微距不够明显，可调 cell/强度，但需再复核整表不抢读。
- GLB 不含程序纹理（perlage、宽纹），静态回读仅几何/材质统计，未逐项渲染目检导出外观（网页为准）。
- 未测实体设备、投影亮度、硬件加速帧率。

## 停止点

任务书已移至 docs/tasks/review/，BOARD.md、PROGRESS.md、CHANGELOG.md 已同步。等待 Codex 独立审查差异、复现测试并查看对照图，决定返工或通过。
