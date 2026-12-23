# TASK-019 · M01 表壳、表镜与三排钢带精修

[任务书](../tasks/completed/TASK-019.md) · [看板](../tasks/BOARD.md) · [共用规范](../superpowers/plans/2026-12-23-m01-modeling.md) · [TASK-018 交接](TASK-018.md)

**状态 REVIEW，待 Codex 独立验收。** 用户指令在 017、018 待审期间直接启动本项，实际基线 `d17bcf7`（已登记看板）。按任务书先列检查表逐处复核 R1 外观，**未发现实测缺陷，全部沿用**；按要求只提交检查脚本与交接，不提交产品改动。实现提交见看板，本文档随 docs 提交。未调用教学 API、未推送、未提交 dist。

## 范围与结果

未改任何产品文件（watch/case.js、watch/parts.js、watch/studio.js 保持基线内容），新增 `watch/exterior-check.js` 可复现检查与截图（含扣背取景修正：改用上侧扣 `sides[0]`，case.js 中仅 `sign===1` 的上侧扣带 ATOM 字标）。

1. **壳体与表耳**　闭合外径实测 42.000 mm；四只表耳、环向拉丝与窄亮边沿用。lug 孔 x=±14.69，生耳咬合实测 0.91 mm。whole/front/shoulder 机位未见可见接缝或异常折线（斜侧近景见 shoulder.png）。
2. **表冠**　48 道滚花与端面 A 标记沿用（GLB 表冠 56 网格、1 子组）；柄轴同心、退出路径与相对尺寸不变；pose 序列与四方位旋转中未见闪烁、贴面悬浮或不可读。
3. **前后玻璃**　前镜外面 0.36 mm 微凸、平底与边缘折面沿用；实测前镜内侧平底 4.95 mm、轴帽最高点 4.74 mm、余量 0.21 mm（与 018 交付一致）。网页视角反射照常，GLB 读回玻璃 transmission=1、ior=1.76；backopen 背透不挡机芯。
4. **钢带**　上下各 12 节、三排渐窄、6.3 mm 节距沿用：两列 11 段相邻节距全为 6.3 mm（pitchMin=pitchMax=6.3），两侧逐链节世界坐标对称（sideSymmetryXZ 全 0），端节与表耳间距 0（贴合无隙）；中排微拱、侧排拉丝与销孔沿用。
5. **折叠扣与生耳**　双侧扣翼、内折片、扣背字标与销端沿用。扣翼世界位置对称（Y=±14.767）；上侧扣背 ATOM 字标实测存在（claspback 图中按 #343940 精确色像素簇定位出 A-T-O-M 四字形，before/after 同位同形）；内折片随铰点转动（leafRotX=−1.1·ease），t=0.08 半开不穿插可见链节（pose-080/bandopen-160）。

## 复现与验收（dist/task-019/{before,after}/）

```powershell
node watch/exterior-check.js --stage=before --baseline=d17bcf7 --bench
npm.cmd run build; npm.cmd run watch:export   # 无产品改动，照常重建取 after
node watch/exterior-check.js --stage=after --baseline=d17bcf7 --bench
npm.cmd test; npm.cmd run watch:check; npm.cmd run check
```

- before 从 `d17bcf7` 现场提取产品源码构建，after 读取重建产物 dist/ATOM-M01.html/.glb；两阶段 exit 0、errors=[]、anomalies=[]。
- **运动**：用真实 pose(t) 驱动 bracelet 更新函数，采样 t=0/0.08/0.16/0.205/0.24/0.29/0.5/0.7 与反向。销端 x 由闭合 ±12.37 → t=0.205 收回至 ±7.68（收回量 4.69 与 12.37−4.69·pin 公式贴合）→ t=0.24 带身平移（claspY 变化 >1 mm）→ t=0.29 隐藏；t=0.16/0.205/0.29 两侧相邻样本销端、末节、扣翼均无跳变（tip<1、link<2.5、leaf<0.2；0.29 仅允许可见性翻转），并记录隐藏前 0.285 可见末态（lastLinkY 198.2→199.3，不把空画面当脱离前证据）；反向归位回到闭合（visible=true、|pin|=12.37）。
- **表冠/前镜/背盖**：t=0.29 前保持原位（crownX=0、glassZ=0、backZ=0），t=0.5 表冠退出至 x=16，t=0.7 前镜 z=88、背盖 z=−91 分离。
- **GLB 回读**：24 链节 / 2 侧 / 2 扣、玻璃 transmission=1+ior=1.76、表冠 1 子组+56 网格、表体 9 子组、材质 28、字节 15,731,572。
- **跨阶段 parity**：改前改后 `info.measure` 与 `info.poses` 逐值全等（allowDiff 为空），印证无产品改动。
- **性能**（活动帧口径，Edge+SwiftShader 软渲染）：before P50/P95 5.0/9.9 ms（n=206），after 5.0/10.0 ms（n=201），绘制调用 286/帧，同口径无实质变化。
- **回归**：`npm test` 148/148；`npm run build`、`npm run watch:check`（M01 offline film, freeze, reverse, cut, mobile clasp passed）、`npm run check`（offline controls passed）、`npm run watch:export`（GLB 15,731,572 B、28 材质）全过。

## 证据索引与未验证项

- 对照图与报告：dist/task-019/{before,after}/ —— whole、front、oblique、back、backopen、shoulder、links、claspback、bandopen-160、pose-{000,080,160,205,240,290,500,700}、rot-{000,090,180,270}、mobile-clasp、mobile-reset + report.json（Git 忽略）；before 基线提交存 commit.txt。
- 四方位旋转（rot-000/090/180/270）用于高光连续性复核：before/after 各方位中心窗亮度完全一致（72.7/137/49/132.6），无黑帧；主观观感交 Codex 依图判读。
- 未验证：硬件 GPU 帧率与投影观感未测（软渲染不外推）；表冠 48 道滚花未逐道单列断言（GLB 56 网格覆盖，R1 已验收）；高光连续性为图片证据，需 Codex 目视复核。

## 停止点

任务书已移入 docs/tasks/review/，看板 REVIEW、基线登记 `d17bcf7`。等待 Codex 独立验收 017/018/019，不自行开始 TASK-020。
