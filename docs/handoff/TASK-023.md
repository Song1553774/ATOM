# TASK-023 · M01 国赛展示

[任务书](../tasks/review/TASK-023.md) · 开工 0ab1ae4 · 实现 d79588e、97c06ac · 联合交付 730486e

同一几何和材质从两件起合批，停表拆装时跳过冻结时钟的重复齿轮和游丝更新。试验降低 1080p 像素比后，帧间隔改善不足，最终保留原像素比。

## 性能记录

开发机 RTX 4060 Laptop、200 Hz、Edge 无头 D3D11、1920×1080、DPR 1、断网。运行 npm run build 后用 node watch/bench.js 3 m01-final。预热两秒，整表取 120 个连续走时绘制帧。拆装只计进度变化帧，排除全展开停留及起摆收尾。调用和三角面为 WebGL 绘制中位数，含阴影。

| 指标 | 基线 | 最终版 |
| --- | --- | --- |
| HTML 字节 | 2860011 | 2867207 |
| 整表调用 / 三角面 | 287 / 519742 | 269 / 519742 |
| 整表 P95 | 5.1 ms | 5.1 ms |
| 拆装 P95 | 10.1 ms | 三轮均 10.1 ms |
| 拆装进度变化帧数 | 4048 | 4017、3859、3543 |

首次页面就绪分别约 2.10 和 4.03 秒。新建浏览器交替复测各三次，中位数 4.48 和 4.07 秒。测试期间有其他本地进程活动，首次读数差异较大，不能据此认定冷启动改善。三轮均返回整表，拆开时机芯时间冻结。开发机结果不代表竞赛现场。原始数据见 dist/m01-before.json、m01-final.json、023-load.json。

## 交付

dist/ATOM-M01-Showcase.zip 含单文件、静态 GLB、说明、六视图和离线讲解截图，通过 ZIP 完整性检查。在线问答单独依赖本地服务。npm test 150 项通过，npm run build、npm run watch:check、npm run check、npm run watch:export、node watch/shot-check.js、node watch/train-check.js 通过。GLB 回读 24 链节、玻璃透射 1、折射率 1.76、四组齿面和相位。待用户审查及现场设备验证。
