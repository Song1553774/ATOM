# TASK-044 · 双机整合版

- 主线 de5f13b 与机械界面 c21aa1d 合并。保留前者的演示、导师、拆装控制和工程文档，保留后者的实验引导、物理诊断、研究、迁移、仪表与动效。旧版开发原始记录保持当时原貌。
- 合并构建样式、报告图标与数据依赖、表针角度与时间线状态。调整移动导航、导师入口、表盘与滑尺，增加按钮高度和表盘对位回归。用 scripts/verify-integrated.mjs 区分旧单分支文件和本版。
- 构建前执行 npm ci，构建使用 node build.js。全量重建用 node scripts/reproduce.mjs。另跑 npm test、node --test scripts/evaluate-physics.test.mjs 和浏览器检查。带 --live 的命令只在有授权、配置好服务端且允许费用时运行。
- 交付物在源码树之外生成。以包内 08-复现说明、10-Git提交日志和 SHA256.txt 定位版本。涉及学生的教学效果仍待自愿匿名试用，未作实证结论。
