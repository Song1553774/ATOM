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

## 多智能体协作

本项目采用「人类产品负责人 + AI 总指挥（Codex）+ 执行智能体（DeepSeek 等）」协作。完整体系见 [docs/README.md](docs/README.md)，快速接管见 [docs/QUICK_START.md](docs/QUICK_START.md)。

### 新会话启动

每个新智能体进入项目后按顺序执行，不因「看起来简单」跳过：

1. 读取根目录 [AGENTS.md](AGENTS.md)。
2. 按上方「每个新对话开始时必读」读取五份项目记忆（PROJECT、ROADMAP、PROGRESS、DECISIONS、CHANGELOG）。这五份是每次都必须读的。
3. 运行 `git status --short --branch` 与 `git log -5 --oneline`，核对分支、最新提交和未提交改动。
4. 阅读 [docs/README.md](docs/README.md)。
5. 按角色阅读 [docs/agents/](docs/agents/ORCHESTRATOR.md) 中对应职责文档。
6. 阅读 [docs/tasks/BOARD.md](docs/tasks/BOARD.md)。
7. 阅读当前任务书与最近一份 [docs/handoff/](docs/handoff/README.md) 交接报告。
8. 按**任务涉及面**阅读专项文档，不做无差别全读：
   - 改 AI、教学、指令 → [docs/architecture/AI_PROTOCOL.md](docs/architecture/AI_PROTOCOL.md)
   - 改实验、`ATOMLab` → [docs/architecture/LAB_PROTOCOL.md](docs/architecture/LAB_PROTOCOL.md)
   - 改界面、样式、布局 → [docs/architecture/VISUAL_GUIDELINES.md](docs/architecture/VISUAL_GUIDELINES.md)
   - 新增/删除文件、改导出 → [docs/architecture/MODULES.md](docs/architecture/MODULES.md)
   - 需要整体结构时 → [docs/architecture/OVERVIEW.md](docs/architecture/OVERVIEW.md)
   - 比赛材料 → [docs/competition/](docs/competition/DELIVERY.md)
9. 核对本次允许修改的文件范围与基线提交；与 [docs/architecture/MODULES.md](docs/architecture/MODULES.md) 的文件所有权冲突时先提出。
10. 开始执行用户明确授权的任务。没有任务就先问，不自行找活。

### 跨智能体协作

1. 不假设能看到其他 AI 的完整聊天记录；仓库文档、代码和 Git 历史才是共享事实。
2. 项目事实以代码、Git 历史和项目文档为依据；文档与代码不一致时以代码为准并当场指出。
3. 用户最新明确指令优先于任何文档。
4. 区分「已确认事实」「历史记录」「建议」「计划」，并分别标注。
5. 不虚构其他智能体的工作成果、验证结果或决策。
6. 并行开发时在任务书里写明文件修改范围；`app.js`、`index.html`、`style.css` 是共享入口，必须由任务书明确授权并指定归属，任务书未写明时**默认只读**。
7. 共享文件的改动需要事先协调，不得各自修改后互相覆盖。
8. 引用历史时必须区分提交信息、`git show <hash>:<path>` 的文件快照与 `git diff` 的区间变化；只读提交信息容易误判某个提交代表的版本。
9. 不覆盖其他智能体未提交的修改；发现工作区有陌生改动时先弄清归属。
10. 不擅自执行破坏性 Git 操作（`reset --hard`、`clean -fd`、强推、改写历史、删远端配置）。
11. 未经授权不推送远端、不部署、不调用真实模型 API。

### 开发完成

1. 自测并记录真实结果，未运行的检查如实写「未运行」。
2. 检查 `git diff` 与 `git status`，确认改动范围与任务书一致。
3. 按实际改动更新 [docs/architecture/](docs/architecture/OVERVIEW.md) 中受影响的文档。
4. 同步更新必要的根目录项目记忆（PROGRESS、CHANGELOG，必要时 DECISIONS、ROADMAP、PROJECT）。
5. 更新任务状态并把任务书移到 `docs/tasks/` 对应目录。
6. 按 [docs/handoff/TEMPLATE.md](docs/handoff/TEMPLATE.md) 编写任务交接文件。
7. 按要求分阶段提交本地 Git，使用明确路径暂存。
8. 向用户报告提交号与工作区状态。
9. 提供给总指挥的精简交接摘要（300–600 字）。

仅讨论、未发生文件修改时不创建空提交。尚未进入任务管理体系的小型用户需求，允许简化任务登记与交接流程，但不得因此省略「改完检查 + 提交 + 报告」。

### 项目记忆维护

单智能体独立完成任务时，由执行者同步更新必要的项目记忆。多个智能体并行工作时，由总指挥或指定集成人统一维护共享项目记忆；其他执行智能体先把必要更新写进自己的交接报告，避免同时修改同一文件产生冲突。
