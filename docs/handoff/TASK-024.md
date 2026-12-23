# TASK-024 · M01 交互系统

[任务书](../tasks/review/TASK-024.md) · [规划与演示脚本](../superpowers/plans/m01-guide.md) · 基线 97c06ac · 实现 730486e

本轮用户明确授权真实 API 调试。复用项目已配置的 HTTPS 兼容端点。没有验证其背后实际模型身份。只向上游提交固定说明、腕表词条和测试问题。本机地址 http://127.0.0.1:4173/watch ，直接打开文件使用离线讲解。

- 真实请求共五次。六点小表盘问题得到 front，摆轮与游丝、动力路径各跑两次，均返回对应观察建议。末轮从提交到页面显示约 1.66 秒、0.84 秒。不能从这几个样例估计回答准确率。
- 受控模拟 502 后使用离线小秒词条。非法动作、超长问题、跨源请求检查通过。桌面与 390×844 下验证用户点击后才改变镜头。证据见 dist/guide-live.png、guide-phone.png、guide-offline.png。
- node watch/guide-check.js 断网复验通过。node server.guard.check.js 使用假上游，外部请求为零。真实回归用 node watch/guide-check.js --live，需要本地服务和当次联网授权，会产生两次模型调用。
- 本版单轮问答，未实现选中零件上下文、多轮记忆或互动实验。待用户审查。
