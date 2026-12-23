# TASK-022 · 灯光与整体视觉统调

[任务书](../tasks/review/TASK-022.md) · [看板](../tasks/BOARD.md) · 基线 `db16b81` · 实现 a168866

保留本地 HDR 和 AgX，收窄表镜反光，增加正面柔光，调整机芯展开时环境亮度和背景明度。

复验命令为 node watch/shot-check.js。同机位比较后将正面补光从试调值 0.58 降为 0.125。整表、正面、螺钉、起摆、壳肩、扣背六张 720p JPEG 全帧灰度 ≥250 占比均低于 0.05%。截图见 dist/shots，汇总见 dist/M01-review.jpg。现场投影与设备帧率未测。

已本地提交，生成物留在 dist。待用户审查。
