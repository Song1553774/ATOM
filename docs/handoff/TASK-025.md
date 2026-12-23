# TASK-025 · M01 场景问答

[任务书](../tasks/review/TASK-025.md) · 基线 cd46a36 · 实现 8270259 · 等待用户审查

## 复验路径

打开 http://127.0.0.1:4173/watch 或在项目根目录运行 npm run assistant 后打开该地址。直接打开 dist/ATOM-M01.html 则使用离线版本。dist/ATOM-M01-Interactive.zip 已校验压缩文件完整性及单文件一致性。

1. 完全展开，点击四轮并询问用途，追问一圈用时。真实模型给出一分钟并说明与小秒针同步。
2. 回拖至 70%，点击夹板。真实回答区分了总进度 70% 和旋紧螺钉进度 43%，且识别夹板已经归位。
3. 关闭面板，从右上角重新打开，询问夹板之前点选的零件。没有再次发送点选 ID 作为当前部件，模型依据历史回答四轮。
4. 新对话清空记录，空白处拖动不打开面板。390×844 验证发条盒点选。截图在 dist/thread-live.png、scene-live.png、thread-mobile.png。

## 范围和限制

以 Three.js 实例化射线拾取示例为参考，使用原始网格及其父组匹配 26 类部件。透明前后窗优先拾取下层。重复链节、夹板螺钉等按类别讲解。测过五个展开轮心、正面、表冠、链节、扣背与夹板，未逐像素验证全部遮挡姿态。点击时无需调用模型，提交才发送，页面保留最近四轮，未写入持久化存储。离线讲解使用规则和固定资料，不能代替开放式追问。

## 验证

首轮线上测试有一次退回本地讲解，未确认具体上游原因。压缩历史场景并明确回装动作方向后，最终四轮均收到在线回答。初次离线测试在回装时遗漏已归位的夹板名称，已修复并复测。真实联调执行 node watch/context-check.js --live，复跑会产生四次模型调用，需对应授权。上游沿用已有配置，未核实实际模型身份。

npm test 150 项通过。npm run build、npm run watch:check、npm run check、npm run watch:export、node watch/train-check.js、node watch/shot-check.js、node watch/guide-check.js、node watch/context-check.js 通过。未推送远端。
