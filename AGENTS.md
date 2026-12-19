# ATOM 项目协作规则

## 每个新对话开始时必读

在本仓库开始任何新对话时，先完整阅读本文件和以下五份项目记忆，再开始分析、规划或开发。即使用户只说“继续”，也按此顺序恢复上下文。

1. [PROJECT.md](PROJECT.md) 了解项目目标、代码入口和能力边界。
2. [ROADMAP.md](ROADMAP.md) 区分已安排、暂缓和仅供讨论的方向。
3. [PROGRESS.md](PROGRESS.md) 核对当前基线、暂停点、验收状态和下一步。
4. [DECISIONS.md](DECISIONS.md) 查阅已确认的决策、来源和原因。
5. [CHANGELOG.md](CHANGELOG.md) 了解历史演进和最近交付。

随后运行 `git status --short --branch` 和 `git log -5 --oneline`，按任务查阅 [README.md](README.md) 和相关代码。尊重用户最新明确指令，区分仓库事实、历史验证与建议。遇到不确定内容标“待用户补充”，不推测其他对话的决定。只有缺失信息会影响当前任务时才向用户确认。

## 每次开发完成后同步更新并提交 Git

1. 记录实际改动、验证结果和未完成事项。功能或版本验收按下方要求进行。纯文档改动检查链接、事实和 Git 差异即可。
2. 同步更新 [PROGRESS.md](PROGRESS.md) 和 [CHANGELOG.md](CHANGELOG.md)。目标或范围变化更新 PROJECT，排期或优先级变化更新 ROADMAP，新决定或旧决定被替代更新 DECISIONS。使用、配置或复现方式变化时同步 README。
3. 检查 `git diff` 和 `git status`，只暂存本次任务对应的代码、测试与文档。检查 `git diff --cached --stat` 和 `git diff --cached --check`，不要提交密钥、生成产物或无关改动。
4. 除非用户明确要求暂不提交，每次完成开发都要执行 `git commit`。提交后用 `git log -1 --oneline` 与 `git status --short --branch` 核对，向用户报告提交号、验证结果和遗留事项。提交失败要明确说明。未经要求不推送远端。
5. 当前提交的哈希在提交后才产生，文档可用本次变更说明或上一功能基线定位，避免为了回填哈希反复提交。仅讨论、未发生变更时不创建空提交。

## ATOM 开发辅助工具

按当前任务选择已安装的技能。模型硬表面、PBR、灯光和镜头使用对应 Blender Skills；运行 Blender 脚本前检查 Blender 可执行文件。渲染或交互故障参考 systematic-debugging，交付验收可参考 verification-before-completion。审查界面键盘操作、焦点与可访问性时使用 web-design-guidelines。React 性能和组合模式用于涉及 React 的模块。

浏览器交互排查可使用 Playwright MCP 的隔离 Edge 实例。版本验收继续运行仓库内的 npm test、npm run build 和 npm run check。上述工具均属于开发环境，离线演示可直接打开。
