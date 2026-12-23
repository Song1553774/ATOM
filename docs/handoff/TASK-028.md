# TASK-028 · 开场影片首版待审

实现 bd557ff。网页入口、重渲染和依赖见 [README](../../README.md)。本机 dist/ATOM-Twelve-R1.zip 为六张概念图，dist/ATOM-Twelve.mp4 为 1080p / 24 fps 审片，网页内嵌 720p。原始音效和续作文件保存在本机 dist。原声来自 Sound，无对白。

0–3 秒进气口，3–6 秒 V12，6–8.5 秒皮带轮亮起十二道刻度，8.5–11.5 秒 M01 摆轮，11.5–14 秒腕表，14–17 秒双模型与题字。刻度和标语是视觉联想，四冲程 V12 的完整点火周期仍为曲轴两转。采用原模型与 Three.js、画布合成、FFmpeg 调色编码。概念图仅作参考。影片不会随交互模型自动更新。

npm test 150 项通过，构建、npm run check、npm run gallery:check 和 node gallery-check.js --server 通过。Edge 本地服务完整播放一次报告 408 帧、掉帧 9，直接打开 #m01 跳过片头。手机仅用浏览器视口模拟。未在展机实测。未调用 AI 教学接口。另有并行腕表修改，未纳入片头提交。
