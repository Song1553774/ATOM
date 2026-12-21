# 快速接管（QUICK START）

> 目的：让新智能体在 3 分钟内知道项目是什么、现在到哪、什么不能碰。
> 本文件不能替代根目录 `AGENTS.md` 规定的必读流程。

## 一句话定位

ATOM · 万物解构：一个可离线运行的三维机械原理教学实验台。当前可演示对象是 60° V12 四冲程发动机，学习者无需知道零件名称，就能通过自然语言提问、点选、拆解和单缸失火对照实验理解机械原理。参赛定位：第九届传智杯 AI 创新应用挑战赛 B 组个人赛，目标国家一等奖。

## 当前阶段

- 方案 C 第二阶段（AI 实验导师）**离线版已完成；v2 教学设计协议与在线适配器已实现；真实 API 已联调（TASK-004：百炼端点、模型 `deepseek-v4.1-flash-1214`，7 次真实调用通过）**，见 [TASK-003 交接](handoff/TASK-003.md) 与 [TASK-004 交接](handoff/TASK-004.md)。
- 普通助手与实验导师都有可选服务端。实验导师默认关闭，需密钥与 `ATOM_LESSON_ONLINE=1` 双开关；关闭时完全离线。真实 API 已接入（TASK-004），密钥在本机 `.env`（Git 忽略）。
- 方案 C 第三阶段（故障诊断挑战）**未开始**，待用户确认。
- 国赛提交截止 **2026-12-27**，硬性材料（公开仓库、对话导出、演示视频、技术 PDF）尚未完成。

最新状态以 `PROGRESS.md` 与 `docs/tasks/BOARD.md` 为准。

## 代码基线（请自行核对，不要信任本文的静态数字）

本文**不记录**「最新提交」「提交总数」这类每次提交都会过期的信息。需要时直接查：

```powershell
git rev-parse --short HEAD      # 当前提交
git log -5 --oneline            # 最近五条
git rev-list --count HEAD       # 提交总数
git status --short --branch     # 工作区状态
git remote -v                   # 是否配置远端
```

项目状态（阶段、暂停事项、待办）以 `PROGRESS.md` 与 [tasks/BOARD.md](tasks/BOARD.md) 为准；本文件和 `docs/` 其余文档只描述**结构与规则**，不描述随时间变化的值。

历史参考：TASK-001 开工时的基线为 `bc0b000`（2026-12-20，第 75 条提交），仅供理解当时语境，不代表当前状态。

## 技术栈

Node.js 24、原生 ES Module、Three.js 0.180.0、WebGL 2、esbuild 0.25.12、playwright-core 1.56.1、Microsoft Edge。构建产物是单个 `dist/ATOM-V12.html`，双击即可离线演示。

**不要迁移到 React / Vue / Next.js**，不要为了开发方便重写架构，不要引入新依赖。

## 关键模块（先记这几个）

| 模块 | 作用 | 一句话 |
| --- | --- | --- |
| `engine.js` | 运动学事实源 | 点火顺序、相位、活塞销高度、气门升程，全项目唯一来源 |
| `app.js` | 接线层 | 渲染循环、相机、模式切换，唯一同时碰三维/实验/AI 的文件 |
| `model.js` | 几何 | `engine(scene)` 返回 `move(angle, e, selected, cut, fault, overview)` |
| `experiment.js` | 失火状态机 | 纯逻辑，可 Node 直接测 |
| `lab.js` | 实验 UI | 暴露 `window.ATOMLab.read() / command()` |
| `lesson.js` | 教学决策入口 | 旧 `move/goal/n` 协议保留，新增 `decideDesign()` |
| `lesson-protocol.js` | v2 设计协议 | 七字段枚举、20 条拒绝规则、计划预览文本，纯逻辑 |
| `lesson-ui.js` | 导师面板 | 计划预览与执行器，暴露 `window.ATOMTeaching.snapshot() / useMock()` |
| `assistant.js` | 助手面板 | 联网请求、来源标注（初始「在线就绪」）、本地回退 |
| `assistant-server.js` | 可选服务 | 唯一接触密钥的地方，`/api/plan` 与默认关闭的 `/api/lesson` |

完整索引见 [architecture/MODULES.md](architecture/MODULES.md)。

## 三条最重要的约束

1. **AI 只选教学动作，事实由本地算**。模型不能给读数、不能提交代码或几何、不能改故障状态。
2. **离线单文件必须始终可用**。任何新功能都要在 `dist/ATOM-V12.html` 双击打开时成立。
3. **已有验收功能不许悄悄改坏**。改 `engine.js` 数值、`window.ATOMLab` 字段、白名单范围，都属于必须先请示。

## 常用验证命令

```powershell
npm test                 # 39 项单元测试，约 1 秒
npm run build            # 生成单文件产物
npm run check            # Edge 离线验收（需先 build）
node lab.check.js        # 实验专项
node lesson.check.js     # 导师专项（离线）
node lesson.online.check.js  # 导师在线链路（本机假上游，不访问真实端点）
node questions.check.js  # 推荐问题专项
```

2026-12-21 实测：以上七项全部通过（含新增的在线链路专项）。`npm run bench` 本次未运行。在线专项会自行启动本地服务与假上游，测试结束自动关闭。

## Git 要求

- 用明确路径暂存，禁止 `git add .`。
- 按逻辑阶段拆分提交，信息格式 `<type>: <做了什么>`。
- 提交前 `git diff --cached --stat` 与 `git diff --cached --check`。
- 未经授权不推送远端；禁止 `reset --hard`、`clean -fd`、强推、改写历史。
- 不覆盖别人未提交的改动。

## 不要犯的错

1. 不要宣称「已实现大模型教学推理」——当前是规则系统 + 模拟接口。
2. 不要用「功率下降 1/12」「转速降低」这类没有求解的结论。
3. 不要把 390×844 视口模拟说成真机适配。
4. 不要为了跑通测试放宽断言或删用例。
5. 不要在文档里写真实密钥、隐私或编造的比赛通知。
6. 不要在未授权时开始新机械模型、新实验或重构。
7. 不要同时改 `app.js` / `index.html` / `style.css` 而不声明——那是最容易冲突的三个文件。

## 下一步看什么

| 需求 | 入口 |
| --- | --- |
| 找任务 | [tasks/BOARD.md](tasks/BOARD.md) |
| 最新交接 | [handoff/](handoff/README.md) |
| 角色规范 | [agents/](agents/ORCHESTRATOR.md) |
| 接口细节 | [architecture/AI_PROTOCOL.md](architecture/AI_PROTOCOL.md)、[architecture/LAB_PROTOCOL.md](architecture/LAB_PROTOCOL.md) |
| 验收标准 | [agents/QA_ENGINEER.md](agents/QA_ENGINEER.md) |
| 比赛要求 | [competition/DELIVERY.md](competition/DELIVERY.md) |
