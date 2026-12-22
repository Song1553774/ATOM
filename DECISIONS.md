# 项目决策记录

用户要求来自本项目对话及用户指定的《检查上下文和环境》。“现有实现”可从代码和 Git 核查，后续允许根据新需求重新评估。

| 编号 | 来源 | 决定与原因 | 核查入口 |
| --- | --- | --- | --- |
| D01 | 现有实现 | 从四缸原型升级到 60° V12，以展示两列气缸、共用曲柄销和多缸点火关系。原型保留在历史中。 | `ddf57aa`、`f7cfee5`、[engine.js](engine.js) |
| D02 | 现有实现 | 浏览器单文件承担离线演示，Blender 用于部分资产和静帧制作。现场运行不依赖 Blender 或云服务。 | [build.js](build.js)、[README.md](README.md) |
| D03 | 现有实现 | 用同一套时间轴驱动拆解、反向回装和紧固件微调，避免局部动作与总装位置脱节。悬浮观察不改变工序。 | `f169c22`、`f1a17e7`、[assembly.js](assembly.js) |
| D04 | 用户决定 | 初学者无需知道零件名称即可提问。支持先解释、按需演示、点选追问和对照实验。 | `18bbd5e`、[assistant.js](assistant.js) |
| D05 | 用户决定与现有实现 | DeepSeek 负责理解问题、组织讲解和提出实验条件。代码只允许受限操作，由本地模型计算读数与搜索角度，避免任意执行代码或生成虚构零件。 | [commands.js](commands.js)、[tutor.js](tutor.js)、[engine.js](engine.js) |
| D06 | 现有实现 | 密钥只在服务端读取。离线规则和在线回答分别标识，避免把回退结果当作真实 API 效果。 | [assistant-server.js](assistant-server.js)、[assistant.js](assistant.js) |
| D07 | 用户决定 | 保留 `18bbd5e` 的导师，等接入 API 再修改测试。解除条件以用户后续安排为准。 | [PROGRESS.md](PROGRESS.md) |
| D08 | 用户决定 | 新对话先读项目记忆，完成开发后同步更新并提交 Git，使跨对话交接可复核。 | [AGENTS.md](AGENTS.md) |
| D09 | 用户确认 | 国赛为第九届传智杯 AI 创新应用挑战赛 B 组个人赛，已报名。合规优先，争取国家一等奖。保留真实开发记录，按模块分次提交。 | [PROJECT.md](PROJECT.md)、[ROADMAP.md](ROADMAP.md) |
| D10 | 旧对话用户要求 | 保留深空黑曜背景、低饱和金属、近景加工细节和变速开场回全景。兼顾实时流畅度。 | `ad9fda8`、`e7eb95f`、`109568f`、`9ab3842` |
| D11 | 用户确认 | 面向学习者，暂不限定学段。下一项做单缸失火对照，仅选缸、对比、标出缺失做功事件与恢复。D07 的导师暂停决定继续有效。 | [ROADMAP.md](ROADMAP.md) |
| D12 | 用户确认 | 选择方案 C，先围绕单缸失火做探究实验。本轮只做第一阶段及受限接口。D07 继续有效，在线导师与诊断挑战分期开发。 | [ROADMAP.md](ROADMAP.md) |
| D13 | 现有实现 | 第一阶段用本地受限接口读写实验。故障只取消燃烧事件，保留机构运动与时序位置。退出实验后清除故障，避免影响其他模式。在线模型尚未接入该接口。 | [experiment.js](experiment.js)、[lab.js](lab.js) |
| D14 | 实现选择，待体验反馈 | 用户反馈失火在动画中难辨、操作难理解。默认并排慢放同缸正常与失火，复用相同机械运动，保留整机观察。箭头仅说明驱动关系。 | [comparison.js](comparison.js)、[lab.js](lab.js) |
| D15 | 用户确认 P0、P1 | 更新 D14 的默认入口。先在原 V12 剖面观察正常燃烧，再注入故障、查看脉冲缺口、进入局部对照并恢复。金线与脉冲作教学示意。保留 D07、D13，暂不加入振动和转速求解。 | [firing.js](firing.js)、[transfer.js](transfer.js)、[lab.js](lab.js) |
| D16 | 用户确认 | 更新 D07、D12 的暂停范围。开展方案 C 第二阶段 P0 和 P1 离线教学与模拟接口测试，继续暂停真实 API。实验内打开导师保留现场，读数与数值正误由本地核验，模拟决策和本地规则分别标注。 | [lesson.js](lesson.js)、[README.md](README.md) |
| D17 | 用户指定重点，Codex 规划分工 | 暂缓公开仓库。TASK-003 由 DeepSeek 实现根据学生回答调整的实验设计、教学引导及可选服务端适配，Codex 审查。先用假上游验证决策是否改变实际三维操作。沿用 D16 的真实调用暂停安排，需单独授权联调。 | [任务看板](docs/tasks/BOARD.md)、[路线图](ROADMAP.md) |
| D18 | TASK-003 实现选择 | 教学决策升级为版本化协议：模型只选七个字段（目标、缸号、学生假设、1–3 个观察、教学动作、追问方向），服务端与浏览器各校验一次，非法整条丢弃。观察由本地执行器映射到既有 `ATOMLab.command()`，读数只来自本地。在线导师默认关闭，需密钥与 `ATOM_LESSON_ONLINE=1` 双开关；只用本机假上游验收。真实联调另列 TASK-004，仍需用户明确授权。 | [lesson-protocol.js](lesson-protocol.js)、[assistant-server.js](assistant-server.js)、[AI_PROTOCOL](docs/architecture/AI_PROTOCOL.md) |
| D19 | TASK-003-R1 返工原则 | 读数必须来自事件时间轴而非等距推算；判分只认选项 ID 与两次真实采样，不对答案文本做包含匹配；运动证据必须是同缸同角度的正常/失火成对读数（`checkPair()`），且两个相位之间留可见停留；「暂停/恢复正常/退出」属于本地即时指令，先取消在途请求再执行。以上由 Node 17 项与浏览器专项共同锁定，避免回归。 | [lesson-protocol.js](lesson-protocol.js)、[lesson-ui.js](lesson-ui.js)、[lesson.check.js](lesson.check.js) |
| D20 | TASK-004 授权与实现（替代 D07/D16/D18 的「真实 API 暂停」） | 用户明确授权把密钥写入项目根 `.env`（Git 忽略，KPI 固定额度、比赛结束删除即关闭）。真实 API 经阿里云百炼 DashScope OpenAI 兼容端点接入，实测模型 `deepseek-v4.1-flash-1214`；`/api/plan` 改用 `upstream()`（`DEEPSEEK_API_URL` 或官方默认），不再硬编码官方地址。新增 `ai-eval.js`（`X-ATOM-*` 观测头 + 逐行评估日志，永不读写密钥）与 `env.js`（`.env` 加载，已有 `process.env` 优先）；`/api/plan` 的 `ctx` 经 `planCtx()` 白名单化；界面新增真实阶段栏与调用观测显示。真实联调 7 次（预算 20 内）通过，A/B/D1/A2 均为 HTTP 200。 | [env.js](env.js)、[ai-eval.js](ai-eval.js)、[assistant-server.js](assistant-server.js)、[AI_EVALUATION.md](docs/architecture/AI_EVALUATION.md) |
| D21 | 用户确认 TASK-005 | 用户在同一 Codex 工作区手动切换模型。策划、执行、审查按当前任务分工。看板定位，短交接保留证据，继续必读五份记忆并分次提交。不改变产品模型或真实调用权限。 | [AGENTS.md](AGENTS.md) |
| D22 | 用户确认 2026-12-21 | 考虑国赛时间，前端美化聚焦外观和布局，3D 模型后置。本轮先验收 006、007，再讨论下一步。 | [路线图](ROADMAP.md) |
| D23 | 用户确认 | 赛前深入现有三堂实验课，保留开放机械问答。前端采用极简沉浸式产品展示，先定效果图，再由下一模型实施。 | [视觉任务](docs/tasks/active/TASK-009.md) |
| D24 | 用户本轮纠正 | 顶部整机、剖视、拆解切换须展示零件拆装，取消 TASK-010 初版以画布淡入遮盖外壳切换的做法。 | [交接](docs/handoff/TASK-010.md) |
| D25 | 用户本轮决定 | 项目完成后再提交公开库。期间保留本地提交，先处理 AI 板块。 | [TASK-011](docs/tasks/review/TASK-011.md) |
| D26 | 用户确认 2026-12-22 | 选择 C，返工后立即进行本次真实 API 联调。机械表作为国赛展示候选，尚在讨论分工与范围。D25 继续有效。 | [联调记录](docs/architecture/AI_EVALUATION.md) |
| D27 | 用户确认 2026-12-22 | TASK-011 后依次安排运动曲线、失火定量对照与导师读图、离线报告导出。沿用教学运动学和单缸失火范围。 | [看板](docs/tasks/BOARD.md) |
| D28 | 用户确认展示方向 | 机械表采用组合运镜，保留侧向分层。先讨论建模方案，强调金属加工质感、复用 V12 和节约额度。表款与尺寸待确认，未启动建模。D27 不变。 | [建模讨论稿](docs/design/WATCH_MODEL.md) |
| D29 | TASK-012 选型 | 曲线库选 uPlot 1.6.32（MIT，离线约 50 KB，构建增量约 57 KB）而非 ECharts（Apache-2.0，离线约 1 MB）：本阶段只需单图多轴 + 游标/拖拽，uPlot 体积与性能占优。曲线默认收起，打开才创建、关闭即销毁，避免绘图开销与重复绑定。 | [图表实现](charts.js)、[交接](docs/handoff/TASK-012.md) |

| D30 | TASK-013 对照与记录规则 | 记录只配对同缸同角的两种工况（角度 ±1e-6、销高 ±1e-9）；换缸用 isolate 隔离历史，跨缸块不配对；取消/过期采样移出配对且不计证据，cancelSince 配合 mark 清除迟到响应。对比曲线两组数值逐度重合、不伪造偏差，缺失只标事件起点。引导命令的 via 仅作来源标注，先剥离再走原命令白名单，不污染协议校验。

**D31 用户确认**　更新 D28 中的待定部分。用户确认灰模，授权正式建模并加入三排钢带。沿用 V12 的离线构建和摄影棚环境，独立展示 42 mm 半镂空手动腕表。拆装采用连续运镜、侧向分层及逆序归位。本轮仅本地提交。见 [TASK-015](docs/handoff/TASK-015.md)。

**D32 用户确认**　M01 采用 Codex 策划与独立验收、DeepSeek 在同一工作区执行与自测的分工。用户手动切换模型。首次仅授权 TASK-016 五项机芯样板，按[看板](docs/tasks/BOARD.md)交接。仅本地 Git，不推送，不通过产品教学 API 委派开发。

后续新增决策时记录来源、影响和依据。若决定发生变化，注明哪一条被替代，保留原来的背景。

**D33 用户确认**　延续 D32。用户验收通过 TASK-016 R2，确认先建模和运镜，再规划 AI。017–019 由 DeepSeek 依次执行并自测，Codex 策划和逐项验收。020–023 由 Codex 执行机械校验、运镜、视觉统调与展示交付，另行独立复核。024 预留 AI 交互。按[看板](docs/tasks/BOARD.md)切换，当前只启动 017，不改变本地与联网权限。
