# TASK-027 · 统一模型库

[任务书](../tasks/review/TASK-027.md) · 开工 84cf5c5 · 实现 ad7ba4f · 等待用户审查

开工核查本地 main 的历史，020–022 交接 cec88bc、023–024 交接 cd46a36、025 交接 2ac5fcd、026 交接 84cf5c5 均在当前分支。开工时工作区干净，本地领先 origin/main 跟踪引用 65 个提交。未推送。

## 使用

- 本地服务入口为 http://127.0.0.1:4173/atom 。原 V12 根路径与腕表 /watch 仍可访问。服务停止后运行 npm run assistant。
- 离线只需 dist/ATOM.html，约 8.29 MB，内嵌两个独立文档及模型渲染封面。桌面左右布局，手机上下布局。点选后仅运行当前模型。
- 左上角「模型库」返回首页，旁边型号直接切换。切换时当前文档卸载，未导出的记录、问答和临时进度会清空。全屏可在首页开启。
- 首页没有新增片头。保留进入 V12 后原有的独立运镜，统一开场方案待用户沟通。

## 验证

npm test 150 项、npm run build、npm run check、npm run watch:check 均通过。npm run gallery:check 和 node gallery-check.js --server 在 Edge 的 1366×768 和 390×844 视口通过。验证全屏、剖视、分层、切换、返回模型库、浏览器前进后退、腕表问答及离线指令。修复首次打包脚本闭合标签转义问题，逐一比对内嵌文档与独立 HTML 的内容一致。服务版核实两个 AI 配置标记，未调用真实 API。

截图位于 dist/gallery-home.png、gallery-mobile.png、gallery-v12.png、gallery-m01.png。现场设备未验证。
