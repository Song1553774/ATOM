# TASK-016 · M01 机芯局部高精度样板

[任务书](../tasks/completed/TASK-016.md) · [看板](../tasks/BOARD.md) · [总体计划](../superpowers/plans/2026-12-22-m01-master.md) · [R1 交接](TASK-015.md)

**最新状态**　用户已明确验收通过 TASK-016 R2（实现 `dcfc8a2`，交接 `11502aa`），已归档 COMPLETED。底板纹理在 017 按可见性处理，轴尖间隔留给 020 校验。下文保留原交接和复验历史。

**2026-12-23 Codex 首次独立验收未通过，退回 ACTIVE。** 返工要求见文末。以下保留执行者原交接。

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

## 2026-12-23 · Codex 独立验收与 R1 返工要求

结论为未通过，退回 ACTIVE。审查区间 `a228055..2f3ec80`。原任务书范围与保护项不变。

1. 轴承（§3②）。watch/sample.js 的 jewelBearing 把钢轴尖和金座同挂在 bridges 下。watch/main.js 拆装时夹板向 +Z 抬升 15 mm，轮轴随 train 向 −Z 移动。轴尖会离开轮轴。将轴尖接回 train[4] 并核实与原轴衔接，用合拢、夹板分离、全展开和归位时的世界坐标证明轴尖跟轴、座圈跟板。
2. 轮辐（§3④）。giltEscapeWheel 复用了带全部轮齿的 s。导出 GLB 的网格 196 和 197 均为 16,968 个位置顶点。原层 z 为 ±0.155 mm，附加层为 0.155 ± 0.010 mm，齿区总厚由 0.310 增到 0.320 mm。将精修限制在轮辐和轮毂，复核齿区轮廓和上下界。
3. 鱼鳞纹（§3⑤）。watch/studio.js 的 finishPerlage 只计算最近格点，间距 0.62 mm，半径最多 0.31 mm，圆之间无交叠。正视和斜视图均未能辨出交叠弧纹。修正排布及 disc、region 中反向的 smoothstep 边界，补露出区微距对照并复查整表。
4. 复现与成本（§4）。现存 before-src 的 calibre.js 与 a228055 对应文件哈希一致。sample-check.js 使用浮动 HEAD，现按交接重跑 before 会覆盖原基线并触发无样板断言，故保留原图。锁定基线，修正整表冻结方式（main.js 读取 RAF 时间戳，仅覆盖 performance.now 不足），记录实际模型时刻。补两版绘制调用，预热后仅采活动渲染帧。现有探针从导航开始统计 RAF，仅去除前两帧，无法确认 10.1 ms 代表活动渲染 P95。

复跑 npm.cmd test（148/148）、run build、run watch:check、run check、run watch:export 均通过。回读 GLB 节点、材质与网格边界，16,071,464 字节、28 材质。已查看原三组 PNG，整表读时清楚，螺钉槽和夹板宽纹可见。未独立逐帧确认亮边连续性或导出渲染外观。返工后按原任务书复验，暂不推广。

## 2026-12-23 · R1 返工交付（回 REVIEW）

返工区间 `c4fcde2`（退回 ACTIVE 基线）→ 本次交付。四项验收意见逐项修复，自测与对照全部通过，转 REVIEW 等待 Codex 再次验收。任务书已移入 docs/tasks/review/。

### ① 轴尖归属（验收意见 1）

`watch/sample.js` 的 `jewelBearing(p, axle, x, y, z, r)` 增加 `axle` 参数：金座圈、红宝石、孔壁仍挂 bridges 下的支承组，钢轴尖改挂 train[4]（escape arbor），静止位为 axle 本地 z = 1.545（轴尖世界 z = 2.175，轴 0.63）。`watch/calibre.js` 调用改为 `jewelBearing(bridges, rotors[4], x, y, 1.99, 0.74)`。

证据：sample-check 新增 `worldProof`，按 main.js 同式 `applyPose(t)` 在合拢(0)/夹板分离(0.87)/全展开(1)/归位(0) 四状态采样世界坐标：pivot−axle 恒 1.545、jewel−bridges 恒 1.99，`pivotParentIsArbor: true`，四状态均已写入断言。after report.json 摘要：

```json
{ "available": true, "pivotParentIsArbor": true,
  "states": [
    { "t":0,   "pivotZ":2.175,    "axleZ":0.63,    "jewelZ":1.99,  "bridgesZ":0,   "pivotMinusAxle":1.545, "jewelMinusBridges":1.99 },
    { "t":0.87,"pivotZ":2.175,    "axleZ":0.63,    "jewelZ":16.99, "bridgesZ":15,  "pivotMinusAxle":1.545, "jewelMinusBridges":1.99 },
    { "t":1,   "pivotZ":-41.7888, "axleZ":-43.3338,"jewelZ":16.99, "bridgesZ":15,  "pivotMinusAxle":1.545, "jewelMinusBridges":1.99 },
    { "t":0,   "pivotZ":2.175,    "axleZ":0.63,    "jewelZ":1.99,  "bridgesZ":0,   "pivotMinusAxle":1.545, "jewelMinusBridges":1.99 } ] }
```

### ② 轮辐限制在轮辐与轮毂（验收意见 2）

新增 `parts.spokeShape(inner, outer, k = 5)`：与 `wheel()` 相同的 5 辐切口公式（同 0.22/outer 切角、0.23/inner 内弧），但**无齿**。`giltEscapeWheel` 附加层由带齿 `s` 改为 `spokeShape(0.67, 1.72)` 辐盘：厚 0.02、居中于 z+0.155（即 0.145..0.165），齿带区只保留原车轮身 z±0.155（总厚 0.310 不变）。

GLB 对比（`npm run watch:export`，旧 R1 产物备份在 `dist/task-016/before-glb/`）：

| 网格 | before（R1，16,071,464 B） | after（15,990,860 B） |
| --- | --- | --- |
| 车轮身 gilt | mesh196/197 均 16,968 顶点（附加层复用带全齿 `s`，齿带加厚到 0.320） | mesh195 16,968 顶点，z ±0.155（0.310，齿带轮廓与上下界不变） |
| 附加层 | 同上（带齿） | mesh196 14,448 顶点辐盘（无齿，r≤1.72，z 0.145..0.165） |
| 缎面 rim / hub | giltRim / giltHub | giltRim 513、giltHub 225（独立，不变） |

### ③ 鱼鳞纹交叠（验收意见 3）

`finishPerlage` 改为六角交错排布：奇数行偏移 dx/2、dy = 0.866·cell、行内与上下相邻行取最近格点；`cell 0.62 → 0.42`，`dotR = 0.72·cell ≈ 0.302 > 0.21`（半格距，圆相交叠）；修正 `disc`、`region` 中反向的 smoothstep 参数为升序。新增 perlage 微距视图（正交，x∈[−8.7,−5.3]、y∈[−9.5625,−7.4375]）。perlage 视图前后 38.25% 像素变化，整表 whole 仅 0.11%，不抢读、远处 fwidth 衰减仍生效。

### ④ 复现与成本（验收意见 4）

- `sample-check.js` 基线锁定 `a228055`（`git ls-tree a228055:watch` + `git show a228055:watch/<f>`），不再用浮动 HEAD；before-src 重建后 before/ 重写（原 R1 资料备份在 `dist/task-016/before-r1/`）。
- 整表冻结改为 `performance.now = () => 0` **且** `requestAnimationFrame` 时间戳置 0（main.js 直接读 RAF 时间戳），`report.modelTime` 记录 0。
- 新增 `closeup`、`perlage` 正交微距视图，默认五视图；bench 预热 2 s 后**仅采活动渲染帧**（`data-state=still` + `data-t=0` + loading 隐藏），并在页面内包裹 WebGL2 draw 系列 API 计数绘制调用。

同设备同浏览器（Edge + SwiftShader 软渲染）实测：

| 指标 | before | after |
| --- | --- | --- |
| 网格 / 三角面 | 543 / 434,964 | 545 / 438,488 |
| 整表 HTML 字节 | 2,841,909 | 2,846,923（+0.18%） |
| 活动帧基准 | n=211，P50 5.0 / P95 5.2 / max 5.2 | n=225，P50 5.0 / P95 5.1 / max 5.2 |
| 绘制调用 | 263 / 帧 | 271 / 帧（+3.0%） |

五视图像素差（同冻结帧，>8/255 占比 / 平均绝对差）：whole 0.11% / 0.05、front 17.52% / 9.98、oblique 13.8% / 7.01、closeup 28.99% / 16.75、perlage 38.25% / 17.96。

**方法变更说明**：R1 的 9.9/10.1 ms 从导航起统计全部 RAF（含非渲染帧），本次只采活动渲染帧并排除 2 s 预热，与 R1 数值不可直接比较、不标为“性能提升”；同方法下 before/after 无实质差异。

### 自测与停止点

`npm test` 148/148、`npm run build`、`npm run watch:check`（M01 offline film, freeze, reverse, cut, mobile clasp passed）、`npm run check`（offline controls passed）、`npm run watch:export` 全部通过；GLB 解析确认槽口（ExtrudeGeometry）与轮辐（spokeShape）几何在导出网格内。对照图 `dist/task-016/{before,after}/`（Git 忽略），另保留 `before-r1/` 与 `before-glb/` 备份。任务书移入 docs/tasks/review/。未推送、未提交 dist、未自验收、未开始下一阶段。等待 Codex 再次验收。

## 2026-12-23 · Codex 独立复验 R1

审查 c4fcde2..6928161。退回 ACTIVE，R2 只修第 2 项的开口遮挡。原保护范围不变。

1. 轴尖随动通过。合拢、87%、全展开、归位四个姿态，轴尖相对 train[4] 的 Z 偏移均为 1.545 mm，镶座相对夹板均为 1.990 mm。随动检查不代表实体连续，原轴顶面 Z 1.315 与轴尖底面 2.150 mm 仍有间隔，留待机械关系校验。
2. 齿区厚度恢复 0.310 mm。回读新导出 GLB，附加层最大半径 1.727 mm，未延伸到齿部。但 watch/parts.js 的 spokeShape 开孔外弧与外圆共边，watch/sample.js 加上的薄层实际封住轮辐间隙。对两个 gilt 网格分别沿局部 Z 检测，半径 1.2 mm、每 2° 取样一次（起始 0.026°），原轮面覆盖 55/180，附加层覆盖 180/180，五个孔中心方向均被挡住。请改为独立轮辐面或移除封孔薄层。复验正面、斜侧及导出网格应保留原五个开口和齿厚。
3. 鱼鳞纹部分达成。微距仍有竖向重复边界。watch/studio.js 中相邻行只变 X 偏移，Y 仍取当前行，交叠弧纹不清晰。整表读时正常，按本轮优先级记非阻塞。
4. 复现与成本通过。用仅重定向输出目录的 sample-check.js 副本执行两版五视图与 --bench，a228055 和 6928161 的 modelTime 均为 0。绘制调用 263 → 271。与其他检查并跑时 P95 为 5.1 → 10.0 ms，单独重测各 400 帧均为 5.1 ms。仅代表本地浏览器测试。

npm.cmd test 148/148、build、watch:check、check、watch:export 均通过。GLB 15,990,860 字节，28 材质。对照索引 dist/review-6928161/compare.png，异常见 after/closeup.png，单独复测记录在 dist/rebench-6928161/。本次只改文档，未启动 AI 开发。

## 2026-12-23 · Codex 执行 R2，待独立验收

起点 `2384414`，修复与回归检查 `dcfc8a2`。仅处理 R1 遗留的开口遮挡。移除共边开孔的附加圆盘及其构造函数，沿用原轮片、黄铜材质、轮毂和缎面轮缘。未调整齿形、轴位、运动或灯光。轴尖间隔及底板纹理仍按 R1 记录保留。未启动 AI 功能。

- 在批处理前沿半径 1.2 mm 每隔 36° 向轮面投射一条射线。修复前十条全部命中，修复后五次命中与五次穿过交替，原版和新版均通过。导出 GLB 15,527,564 字节，28 材质。回读仅余一个 gilt 轮面，按 R1 的 180 点检查覆盖 55 点，五个开口均畅通，工作厚度 0.310 mm。
- npm.cmd test（148/148）、npm.cmd run build、npm.cmd run watch:export、npm.cmd run watch:check、npm.cmd run check 全部通过。
- 构建后分别运行 `node watch/sample-check.js --stage=before --bench` 与 `node watch/sample-check.js --stage=after --bench`。五组同机位视图与 report.json 见 dist/task-016/{before,after}/。R1 与 R2 正面、斜侧局部对照见 dist/task-016/R1-R2.png（左旧右新）。截图不入库。
- a228055 → dcfc8a2，HTML 2,841,909 → 2,846,653 字节，检查场景三角面 434,964 → 433,672，每帧绘制调用 263 → 270。Edge 软渲染与离线检查并行，351 / 301 帧，P95 均为 10.1 ms。未测硬件帧率。
