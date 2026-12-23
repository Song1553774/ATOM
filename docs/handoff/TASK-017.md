# TASK-017 · M01 机芯工艺推广

[任务书](../tasks/completed/TASK-017.md) · [看板](../tasks/BOARD.md) · [总体计划](../superpowers/plans/2026-12-22-m01-master.md) · [共用规范](../superpowers/plans/2026-12-23-m01-modeling.md) · [TASK-016 交接](TASK-016.md)

**状态 REVIEW，待 Codex 独立验收。** 规划基线 `11502aa`，实际起点 HEAD `1428d7e`（已登记看板）。实现提交 `e24be1f`，本文档随 docs 提交。本轮未调用教学 API、未推送、未提交 dist。执行者不自验收、不开始 TASK-018。

## 范围与结果

以 TASK-016 R2（用户已验收）的五项样板为基础推广到可见机芯，仅改任务书允许的四个产品文件并新增检查脚本：

1. **固定件**　bridges 下五颗 r=0.68 螺钉全部改用 `slotScrew` 几何凹槽头：(−10.5,12.69)、(14.08,4.47)、(13.16,−6.21)、(0.06,6.36) 为新增，(−10.9,−10.9) 保留 016 样板标记。锚点、Z=1.99、螺杆、七圈螺纹、旋出量（+5.7 mm / +7π rad）与初始角逐项不变。斜侧微距可见槽底与侧壁（dist/task-017/after/screw.png）。
2. **轴承**　train 0、1、2、4 四处夹板座改用 `jewelBearing`（金座圈、非金属红宝 rubyV、同心孔）。镶座挂 bridges、轴尖挂同索引 rotor：发条盒与三轮轴尖按各自轴端定长（底端伸入轴顶 0.06 mm、顶端止于孔内 world 2.17，局部 z = 1.7125 − alt[i]），未复制 016 的悬空间隙；中心轮与指针轴叠置处复用既有指针轴管，不造第二轴尖；y=−10 的四轮跳过；擒纵轮保留 016 样板轴尖（间隔遗留归 TASK-020）。
3. **主夹板**　三块轮廓起点 (−12.65,11.12)、(−2.61,15.98)、(16.97,−3.78) 的桥板经 `linedBridgePair` 推广第四块的 plateW 工艺：保留原双层轮廓（smoke 基座 z=1.49/h=0.78 + 顶层 z=1.881/h=0.105），顶层承载低反差宽纹与窄亮边，基座侧壁维持细磨竖纹。安装面、顶面、孔位、固定面与拆装归属不变，z=1.99 座底不悬空。
4. **轮系**　train 0–3 可见大轮经 `giltWheel` 沿用 R2 黄铜轮面（gilt）、缎面轮缘（giltRim）与实体区轮毂（giltHub，半径 0.86·inner < 1.04，不叠整圆盖片）。发条盒盖与卷簧保留。齿数 80/72/80/90/15、小齿轴叶数 32/12/8/9、齿廓、相位、节圆、轴距与 0.310 mm 轮片厚度不变；四根小齿轴未改。
5. **底板**　`finishPerlage` 修正相邻行圆心：按真实相邻行的 Y 与半格 X 偏移取最近圆心（原实现相邻行只变 X 偏移、Y 仍取当前行，产生重复竖缝），交叠弧清晰；保留 cell 0.42、低反差（粗糙度 +0.055 / 漫反射 +0.04）、fwidth 远衰减与正面限定；新增摆轮开孔 (−10.44,−1.37) r 5.14 的 0.6 mm 过渡避让。区域仍为 016 验收的 (−7,−8.5) r 6.4 局部，未扩散、未堆圆片。宏视图中鱼鳞纹为稳定改善（after/perlage.png）。

保留接口：calibre(root) 返回、tick(t)、screws [组, 初始角]、rotors 顺序、userData.moving 均未变。016 样板标记（sample）原样保留，017 新增件用 `userData.craft` 逐件计数（slot×4、jewel×3、pivot×2、bridge×3、gilt×4、hub×4），`watch/sample-check.js` 固定断言不回退（重定向副本实测通过）。后桥螺钉与摆轮轴承作为非目标对照未改。

## 验证命令与关键输出

```powershell
node watch/movement-check.js --stage=before --baseline=1428d7e --bench
npm.cmd run build; npm.cmd run watch:export   # 改产品后先重建再取 after
node watch/movement-check.js --stage=after --baseline=1428d7e --bench
npm.cmd test; npm.cmd run watch:check; npm.cmd run check
```

- 新增 `watch/movement-check.js`：before 从 `1428d7e` 提取产品源码现场构建真实整表页；正交 1280×800、DPR 1、正面 +Z、斜侧约 35°；输出 whole（真实页面冻结 modelTime=0）、front、oblique、cut64、exploded 与 screw/jewel/wheel/perlage 局部图至 dist/task-017/{before,after}/（Git 忽略）。
- **基准先行**：before 报告记录各目标父组、中心、局部 Z 与材质；确认原版擒纵轮 r=1.2 十点检查 5 开口交替通过，并识别出四颗仍用凸条的螺钉（slot=[F,F,F,T,F]），after 全部为 true。
- **旋出过程**：t = 0、0.64、0.665、0.7、0.735、0.75、0.8、0.87、0.935、1 及反向 0.5、0 共 12 态，螺钉相对夹板 dz 与转角逐态贴合 1.99+5.7·ease / 7π·ease（含 t=0.7 中间态），归位回 1.99；镶座−夹板恒 1.99，轴尖−轮轴恒 2.9625（rotor0）/ 2.0225（rotor2）/ 1.545（rotor4 样板）；前后两版 12 态相对变换逐值一致（运动未改）。
- **轮辐与开口**：普通轮六辐、擒纵轮五辐，轮毂与轮缘之间沿局部 Z 交替探测全部交替命中（仅对轮面网格投射，避开发条盒盖与非目标层）。GLB 回读：五个轮面齿区 Z 均 ±0.155 mm、覆盖逐轮与 before 完全一致（0.1167/0.15/0.15/0.15/0.3194）、擒纵轮 r=1.2 十点和六/五辐交替通过；轮毂 5 件半径 ≤0.894 < 内缘 1.04。Blender 5.3.1 回读 dist/ATOM-M01.glb：1432 对象 / 968 网格 / 523,066 三角面 / 28 材质，gilt×5、giltHub×5、giltRim×5、plateW×4、rubyV×4。
- **非目标对照**：base / dial / hands / bal / fork 子树网格与三角面签名前后逐项相等；后桥螺钉与摆轮轴承未变。
- **回归**：`npm test` 148/148；`npm run build` 通过；`npm run watch:check` → `M01 offline film, freeze, reverse, cut, mobile clasp passed`；`npm run check` → `offline controls passed`；`npm run watch:export` → GLB 15,734,536 B、28 材质。016 检查脚本以重定向副本（dist/task-017/sample016-check.js，不写 016 证据目录）运行 after 阶段通过。

## 前后差值（同设备 Edge + SwiftShader 软渲染，活动帧口径）

| 指标 | before `1428d7e` | after | 变化 |
| --- | --- | --- | --- |
| 检查场景网格 / 三角面 | 544 / 433,672 | 553 / 439,144 | +9 / +1.26% |
| 整表 HTML 字节 | 2,846,653 | 2,847,376 | +0.03% |
| GLB 字节 / 材质 | 15,527,564 / 28 | 15,734,536 / 28 | +1.33% / 不变 |
| 每帧绘制调用 | 270 | 274 | +1.5% |
| 帧间隔 P50 / P95（活动帧） | 9.9 / 10.1 ms（n=278） | 5.1 / 10.1 ms（n=293） | P95 不变 |

相对增加均远低于 15% 阈值。软渲染数据不外推到投影设备；P50 差值受并行负载影响，以 P95 与同口径绘制调用为准。

## 证据索引与未验证项

- 对照图与报告：dist/task-017/{before,after}/（whole、front、oblique、cut64、exploded、screw、jewel、wheel、perlage 同名 PNG + report.json，Git 忽略）；before 基线提交存 dist/task-017/before/commit.txt。
- 程序纹理（perlage、plateW 宽纹、缎面）为运行时 shader，GLB 静态材质只保留 color/roughness/metalness，与 TASK-015/016 一致。
- 未验证：硬件 GPU 帧率与投影观感未测；016 样板轴尖与轴端的 0.835 mm 间隔按任务书保留，归 TASK-020；底板纹理不以极限微距强度阻塞交付（任务书原文）。

## 停止点

任务书已移入 docs/tasks/review/，看板状态 REVIEW、基线登记 `1428d7e`。等待 Codex 独立验收，不自行开始 TASK-018。
