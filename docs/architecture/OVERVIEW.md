# ATOM 技术架构总览

## 统一展厅与实验数据流 · 2026-12-25

双模型基线 `415ab83`。[构建脚本](../../build.js)分别打包 V12 与 M01，把场景、样式和本地资源内联进统一入口。[展厅](../../gallery.js)负责挂载、切换和释放场景。常规实验在三维场景采样，限次测量用相同机械计算的独立副本。两者的观测条件与结果可分别复查。

```mermaid
flowchart TD
  Gallery["展厅 gallery.js"] --> V["V12 · app.js"]
  Gallery --> M["M01 · watch/main.js"]
  Gallery --> L["反证实验室 challenge/lab.js"]
  V --> E["engine.js + experiment.js"]
  M --> C["watch/crown.js + motion.js"]
  L --> D["单次测量 measurement.js"]
  D --> E
  D --> C
  L --> P["实验候选 director.js"]
  P -. 可选 .-> S["本机服务 assistant-server.js"]
  S -. 校验后的建议 .-> P
  L --> A["匿名记录与复算 evidence-batch.js"]
  A --> R["教师复核 / verify.js"]
```

| 场景 | 数据和控制权 | 可核对的实现 |
| --- | --- | --- |
| 运动与燃烧 | 同一曲轴角决定运动。失火撤销燃烧事件，保留机械运动 | [V12](../../engine.js)、[失火](../../experiment.js)、[回归](../../challenge/v12.test.js) |
| 走时和上链 | 调时、储能、消耗各自记账，时刻与余量可分别检查 | [表冠](../../watch/crown.js)、[轮系](../../watch/motion.js) |
| 限次实验 | 双预测和实测锁定后，本地比较两种候选。解释只供复核 | [测量](../../challenge/measurement.js)、[解释](../../challenge/claim.js)、[复练](../../challenge/practice-design.js) |
| 问答和动作 | 追问使用有限上下文。草稿只供阅读，正式结果校验后才能驱动受限操作 | [分析视图](../../analysis-ui.js)、[流式解析](../../ai-stream.js)、[命令](../../commands.js)、[服务](../../assistant-server.js) |
| 记录 | 单机报告在浏览器内保存。匿名导出由网页和命令行共用逻辑重算。可选账号服务独立保存本机学习数据 | [报告](../../report-store.js)、[复核](../../challenge/evidence-batch.js)、[账号](../../account-server.js) |

**排查顺序**　先在[离线重建](../competition/REPRODUCTION.md)中复核本地机械读数，再看提问时刻、候选和校验结果。分辨历史回包、模拟上游和实时服务。单独对比 [AI 教学协议](AI_PROTOCOL.md)时注意它对应 V12 早期协议，不能直接套用到双模型反证实验室。

---

## 历史快照 · V12 单机架构

下文保留当时的实现、体积和未实现项。统一入口和当前支持范围见上文。

最后核对：2026-12-20 · 基线 `bc0b000` · 核对人：DeepSeek 执行智能体（TASK-001）

本文只写仓库里能核对到的实现。带「未实现」标记的内容是规划或外部能力，不属于当前代码。

## 一句话架构

一个纯前端单页应用：`app.js` 在浏览器里组装 Three.js 场景、机械运动学、拆解动画、实验控制和 AI 交互层，`build.js` 用 esbuild 把 `app.js` 与 `style.css` 内联进 `index.html` 模板，产出一个可双击打开的 `dist/ATOM-V12.html`。可选的 `assistant-server.js` 是唯一的服务端进程，只在启用在线模型时使用。

## 分层结构

```mermaid
flowchart TD
  U[用户<br/>鼠标/键盘/触屏/自然语言] --> UI[index.html + style.css<br/>面板、滑块、按钮、助手对话框]
  UI --> APP[app.js<br/>渲染循环 · 相机 · 模式切换 · 接线]

  APP --> MECH[机械与几何层]
  MECH --> ENG[engine.js<br/>相位/冲程/活塞销高度/气门升程]
  MECH --> MODEL[model.js<br/>参数化几何 + InstancedMesh 批次]
  MECH --> ASM[assembly.js<br/>16 步拆装时间轴与紧固件]
  MECH --> FIN[finish.js · precision.js · combustion.js<br/>材质/曲面/燃烧室几何]

  APP --> VIEW[视觉层]
  VIEW --> STUDIO[studio.js → obsidian.js · set.js<br/>场景、地台、环境反射]
  VIEW --> LIGHT[lighting.js · lens.js<br/>反射编码、屏幕空间后处理]
  VIEW --> OPEN[opening.js · guides.js · inspect.js<br/>开场运镜、装配引导线、点选]

  APP --> LAB[实验层]
  LAB --> EXP[experiment.js<br/>单缸失火状态机]
  LAB --> FIR[firing.js · transfer.js<br/>十二缸燃烧与动力路径]
  LAB --> CMP[comparison.js<br/>同缸并排对照]
  LAB --> LABJS[lab.js<br/>实验 UI 与 window.ATOMLab]

  APP --> AIL[AI 交互层]
  AIL --> ASST[assistant.js · tutor.js · part-questions.js<br/>离线问答与受限指令]
  AIL --> CMD[commands.js<br/>动作白名单校验]
  AIL --> LESSON[lesson-ui.js · lesson.js · lesson-protocol.js<br/>实验导师与教学决策校验]

  ASST -.可选.-> SRV[assistant-server.js<br/>本地 127.0.0.1:4173]
  SRV -.HTTPS.-> DS[DeepSeek API<br/>已联调（TASK-004，百炼端点）]

  BUILD[build.js + esbuild] --> DIST[dist/ATOM-V12.html<br/>单文件离线产物]
  TEST[engine/assembly/commands.test.js<br/>check/lab.check/lesson.check/questions.check] -.验证.-> APP
```

## 模块边界与真实依赖

| 层 | 文件 | 依赖方向 |
| --- | --- | --- |
| 运动学事实源 | `engine.js` | 无依赖，被几乎所有模块引用 |
| 几何 | `model.js` | 依赖 `engine.js`、`finish.js`、`precision.js`、`combustion.js`、`lighting.js`、`assets/machined.json` |
| 拆装 | `assembly.js` | 只依赖 `three` 的 `MathUtils`，被 `model.js`、`app.js`、`part-questions.js`、`studio.js` 引用 |
| 实验 | `experiment.js` | 依赖 `engine.js`，不依赖 Three.js，可在 Node 里直接测 |
| 教学决策 | `lesson.js` | 依赖 `engine.js`，纯函数 + 一个 5 秒竞速的 `decide()` |
| 接线 | `app.js` | 唯一同时引用渲染、实验、AI 的模块 |

`engine.js`、`experiment.js`、`lesson.js` 不接触 DOM 和 WebGL，因此 `engine.test.js` 可以在 Node 中直接跑运动学和实验逻辑。这是当前架构最有价值的约束，新增功能应继续保持。

## 一次交互的数据流

1. 用户在 `index.html` 的控件或输入框里操作；`app.js` 捕获事件，修改 `a`（曲轴角度）、`e`（拆解进度）、`selected`（选中缸）、`mode`（`home` / `cut` / `expand`）。
2. 渲染循环调用 `move(a, e, selected, cut, fault, overview)`（`model.js` 返回值），更新所有动画批次与关节姿态，再交给 `lens.js` 后处理。
3. 自然语言输入走 `assistant.js`：先判断是否命中实验入口正则 `experimentQuery`，命中则转给实验导师；否则在联网模式下 POST `/api/plan`，失败或离线时落到 `tutor.js` 的 `coach()`。
4. 模型或本地规则返回的建议统一经 `commands.js` 的 `validate()` 白名单校验，才允许 `app.js` 执行。读数、角度、几何都由本地 `engine.js` 计算。
5. 实验面板由 `lab.js` 驱动，它内部持有 `experiment.js` 的状态机，并把 `read()`/`command()` 冻结成 `window.ATOMLab` 供同页控制器和教学模块复用。
6. 教学决策由 `lesson.js` 的 `decideDesign()` 产生：离线走 `localPlan()` + `designFromLegacy()`；在线（需双开关）POST `/api/lesson`。两条路都经 `lesson-protocol.js` 的 `validateDesign()` 校验，再由 `lesson-ui.js` 按 `observations` 顺序调用 `ATOMLab.command()` 并读回真实读数。

## 已实现 / 未实现

| 能力 | 状态 | 证据 |
| --- | --- | --- |
| 60° V12 教学运动学（12 缸、6 组曲柄销、720° 循环） | 已实现 | `engine.js`、`engine.test.js` |
| 16 步可逆拆装、紧固件旋出、引导线、悬浮特写 | 已实现 | `assembly.js`、`app.js`、`assembly.test.js` |
| 深空黑曜场景、实时反射、开场运镜、三种微距 | 已实现 | `studio.js`、`lens.js`、`opening.js` |
| 单缸失火实验与 `window.ATOMLab` | 已实现（离线） | `experiment.js`、`lab.js`、`lab.check.js` |
| 实验导师离线分支与 `window.ATOMTeaching` 模拟接口 | 已实现（离线、模拟） | `lesson.js`、`lesson-ui.js`、`lesson.check.js` |
| v2 教学设计协议与计划执行器 | 已实现，假上游已验证 | `lesson-protocol.js`、`lesson-ui.js`、`lesson-protocol.test.js` |
| 导师在线适配 `/api/lesson` | 已实现 + 真实联调（TASK-004：A/B/D1 实测 200），默认关闭 | `assistant-server.js`、`lesson-adapter.test.js`、`lesson.online.check.js`、`dist/live-eval-host.txt` |
| DeepSeek 服务端适配（普通助手） | 已实现 + 真实联调（A2 实测 200） | `assistant-server.js`、`README.md`、`dist/live-eval-host.txt` |
| 真实在线模型推理、真实教学验收 | 已完成（TASK-004，7 次真实调用），样本小不宣称准确率 | [AI_EVALUATION.md](AI_EVALUATION.md)、`dist/live-eval-host.txt` |
| 真实燃烧、缸压、扭矩、振动、碰撞求解 | 未实现（也不在计划内） | `PROJECT.md` 能力边界 |
| 故障诊断挑战（方案 C 第三阶段） | 未开始，待确认 | `ROADMAP.md` |
| 新增机械模型 | 未开始，未授权 | `ROADMAP.md` |

## 构建与产物体积

`npm run build` 读取 `index.html`，把 `style.css` 替换进 `CSS_HERE`，把 esbuild 打包后的 `app.js` 替换进 `JS_HERE`，并在脚本末尾附上 Three.js 的 MIT 许可证文本。构建产物 `dist/ATOM-V12.html` 约 4.1 MB（含内联 HDR 环境贴图与 Machined 网格数据），`dist/` 与 `*.png` 均在 `.gitignore` 中，不进入版本库。

## 相关文档

- 模块级索引与维护责任：[MODULES.md](MODULES.md)
- AI 请求/返回/校验：[AI_PROTOCOL.md](AI_PROTOCOL.md)
- 实验控制接口：[LAB_PROTOCOL.md](LAB_PROTOCOL.md)
- 视觉参数：[VISUAL_GUIDELINES.md](VISUAL_GUIDELINES.md)
