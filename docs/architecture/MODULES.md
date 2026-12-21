# 模块索引

最后核对：2026-12-21（TASK-004） · 基线 `f625eb8`

本表是**抽查清单，不是完整依赖图**：`依赖` 列只列该文件**直接 `import`** 的本地模块，经由其它模块产生的间接依赖不逐条展开；`被调用方` 列同理只列直接引用者。需要完整事实时以代码为准，可用下面的命令自行复现：

```powershell
# 列出每个运行时模块的直接本地依赖
Get-ChildItem -Filter *.js |
  Where-Object { $_.Name -notmatch '\.(test\.js|check\.js)$' -and $_.Name -notin @('build.js','benchmark.js','export-scene.js') } |
  ForEach-Object {
    $f = $_.Name
    $d = (Select-String -Path $f -Pattern 'from "\./([a-zA-Z0-9\-\.]+)"' -AllMatches).Matches |
         ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique
    "$f -> " + ($d -join ', ')
  }
```

未列出的文件（如 `machine.py`、`packshot.py`、`export-scene.js`）属于 Blender 辅助流程，不进入网页运行时。

## 一、必须先协调的共享入口

以下三个文件被多数模块间接影响，**并行开发时最容易互相覆盖**：

| 文件 | 为什么共享 | 并行开发规则 |
| --- | --- | --- |
| `app.js` | 唯一接线层：渲染循环、相机、模式切换、实验与 AI 的装配点 | 必须由任务书授权并指定归属；未授权默认只读；改动前先看 `git diff` |
| `index.html` | 所有 DOM id 的事实来源，`$(id)` 查找遍布全项目 | 必须由任务书授权；新增面板/按钮先在此定义 id，其余情况只读 |
| `style.css` | 全部视觉参数与响应式断点 | 必须由任务书授权；避免顺手改别人的选择器 |

`app.js` 中的关键 id 约定：`labPanel`、`lab`、`replayLab`、`switchLab`、`angle`、`step`、`play`、`ask`、`assistant`、`question`、`answer`、`log`、`choices`、`partQuestions`、`inspection`、`name`、`role`、`source`、`lesson`、`responses`、`student`。改动这些 id 会同时破坏 `lab.js`、`assistant.js`、`lesson-ui.js`。

## 二、机械与运动学

| 文件 | 职责 | 主要导出 | 依赖 | 被调用方 | 关键状态 | 测试 | 维护角色 | 风险 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `engine.js` | 全项目唯一的运动学事实源：点火顺序、冲程名、配色、曲柄半径 `R=0.68`、连杆长 `L=2.04`、α 相位与活塞销高度 | `order`、`stages`、`colors`、`R`、`L`、`rad`、`bankAngle(n)`、`state(angle,n)` | 无 | `app.js`、`model.js`、`experiment.js`、`lesson.js`、`lab.js`、`tutor.js`、`part-questions.js`、`assistant-server.js` | 纯函数，无状态 | `engine.test.js` 逐度校验 | 三维工程 | **高**：任何数值改动都会同时改变 3D 姿态、实验读数与测试期望 |
| `assembly.js` | 16 步拆装时间轴、紧固件螺距与旋出、装配分层布局 | `steps`、`lastStep`、`phase`、`pitch`、`jointPose`、`layout` | `three`（`MathUtils`） | `app.js`、`model.js`、`studio.js`、`part-questions.js` | 纯函数，进度由 `app.js` 的 `e` 持有 | `assembly.test.js` | 三维工程 | **高**：步数变化会同时影响 `commands.js` 的零件步号映射、`part-questions.js` 的推荐逻辑 |
| `model.js` | 参数化几何构建、实例化批次、关节/路径/详情登记 | `engine(scene)` → `move(angle, e, selected, cut, fault, overview)`，附 `.joints`、`.paths`、`.details`、`.flywheel` | `engine.js`、**`assembly.js`**（`jointPose`/`layout`/`lastStep`/`steps`，见 `model.js:18–23`）、`finish.js`、`precision.js`、`combustion.js`、`lighting.js`、`assets/machined.json` | `app.js`、`export-scene.js`、测试 | 缓存 `lastE/lastSelected/lastCut/lastFault` 决定是否整批重传 | `assembly.test.js`（经 `engine()` 实名验证） | 三维工程 | **高**：44 KB，几何与批次耦合，改错会导致性能或视觉回退 |
| `finish.js` | 硬表面加工质感：车纹、磨纹、锻造纹 | `cutMetal(type,color,roughness,anisotropy)` | `three` | `model.js` | 纯函数 | 无独立测试 | 三维工程 | 中：着色器改动需截图验收 |
| `precision.js` | 高精度曲面：活塞裙、避让槽、凸轮型线、曲轴扇板、皮带包络 | `turned`、`skirt`、`piercedSkirt`、`crown`、`lobe`、`web`、`wheelFace`、`journal`、`connectingRod`、`idlerZ`、`beltLoop` | `three`、`BufferGeometryUtils` | `model.js` | 纯函数 | 无独立测试 | 三维工程 | 中 |
| `combustion.js` | 燃烧室内壁几何 | `chamber()` | `three` | `model.js` | 纯函数 | 无独立测试 | 三维工程 | 低 |

## 三、视觉与场景

| 文件 | 职责 | 主要导出 | 依赖 | 被调用方 | 维护角色 | 风险 |
| --- | --- | --- | --- | --- | --- | --- |
| `studio.js` | 组装场景：黑曜地台、摄影棚环境、HDR 反射、三套场景切换 | `studio(scene, renderer)` → `floor` 等 | `obsidian.js`、`set.js`、`assembly.js`、`HDRLoader`、`assets/studio-small-03.hdr` | `app.js` | 视觉 + 三维 | 中高：改光照会连带影响所有截图基线 |
| `obsidian.js` | 黑曜地面与平面倒影 | `obsidian(scene)` | `Reflector` | `studio.js` | 视觉 | 中：反射开销敏感 |
| `set.js` | 摄影棚背景墙体与展台 | `buildSet(scene, platform)` | `three` | `studio.js` | 视觉 | 低 |
| `lighting.js` | 反射权重编码、屏幕空间后处理着色器源码 | `encodeReflectance(material)`、`transport`（GLSL 字符串） | 无 | `model.js`、`lens.js` | 视觉 | 中高：GLSL 改动只能靠渲染验证 |
| `lens.js` | 后处理链：接触阴影、屏幕空间反射、景深、AgX 色调映射 | `lens(renderer, scene, camera)` → `expose` | `lighting.js` | `app.js` | 视觉 | **高**：与像素回读基准、性能上限耦合 |
| `opening.js` | 开场运镜轨迹与末段回程 | `returnStart`(11)、`wideArrival`(14.85)、`filmDuration`(15.45)、`dollyBack(start, look, end, wide)` | `three` | `app.js` | 视觉 | 中 |
| `guides.js` | 拆解引导线（蓝虚线 + 橙端点） | `assemblyGuides(scene, paths)` | Line2 系列 addon | `app.js` | 三维 | 低 |
| `inspect.js` | 拾取后的高亮、悬浮与聚焦盒 | `inspector(scene)` → `select/clear` 等 | `three`、`catalog.js` | `app.js` | 三维 | 中 |
| `catalog.js` | 34 类零件的名称/材料/作用文案 | `catalog` | 无 | `inspect.js`、`tutor.js`、`assistant.js`、`part-questions.js`、`assistant-server.js` | AI + 视觉 | **低代码、高语义**：文案即教学内容，改动需与 AI 文档同步 |

## 四、实验室与实验

| 文件 | 职责 | 主要导出 | 依赖 | 被调用方 | 测试 | 维护角色 | 风险 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `experiment.js` | 失火状态机（目标缸、故障开关、实验激活），`command()` 白名单与 `read()` 快照 | `createExperiment()` → `command`、`read`、`active`、`fault` | `engine.js` | `lab.js`、`lesson-ui.js`（经 `lab`）、`engine.test.js` | `engine.test.js` 覆盖失火/恢复/回绕 | AI/实验 | **高**：接口是 `window.ATOMLab` 的语义基础，改字段会破坏导师与测试 |
| `lab.js` | 实验 UI：面板、脉冲条、同缸对照标签、慢放推进、`window.ATOMLab` 冻结 | `mountLab({snapshot,enter,update,focus})` → `teach`、`settings`、`inspectCylinder`、`exit`、`tick`、`advance`、`comparing`、`demo`、`fault`、`active` | `lesson-ui.js`、`experiment.js`、`engine.js` | `app.js` | `lab.check.js` | 实验 + UI | **高**：DOM 与状态机耦合，改动必须跑 `node lab.check.js` |
| `firing.js` | 十二缸燃烧可视化、故障红叉、动力路径入口 | `firingDisplay(scene, details, flywheel)` | `transfer.js`、`engine.js` | `app.js` | `lab.check.js` | 三维 | 中高：着色器 + 每帧写矩阵 |
| `transfer.js` | 60° 时段内的动力传递折线 | `transferTrace(parent)` | `three` | `firing.js` | `lab.check.js` | 三维 | 低 |
| `comparison.js` | 同缸正常/失火并排对照场景 | `createComparison(renderer, studio, details)` | `engine.js`、`RoundedBoxGeometry` | `app.js` | `lab.check.js` | 三维 | 中 |

## 五、AI 与教学

| 文件 | 职责 | 主要导出 | 依赖 | 被调用方 | 测试 | 维护角色 | 风险 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `commands.js` | 动作白名单：`compare` / `inspect` / `home` / `cut` / `pause` / `play`，以及中文口语到动作的本地映射 | `parts`、`validate(p)`、`local(text,n)` | `engine.js` | `assistant.js`、`tutor.js`、`assistant-server.js` | `commands.test.js` | AI 工程 | **高**：安全边界，放宽等于放开任意操作 |
| `tutor.js` | 离线讲解：零件主题表、对照实验搜索、回复校验、双缸相位问答、连杆位置指代优先、「比较1和7缸」宽匹配、`coach()` 主入口 | `topics`、`experiment()`、`validReply()`、`invalidCylinder()`、`coach()` | `part-questions.js`、`engine.js`、`catalog.js`、`commands.js`、`cylinders.js` | `assistant.js`、`assistant-server.js` | `commands.test.js`、`language.test.js` | AI 工程 | 中高：正则分支顺序敏感 |
| `cylinders.js` | 双缸自然语言问答的本地相位模型：把「A缸<冲程>时B缸在干什么/也能<冲程>吗」解析为区间查询，按 engine.js 相位算冲程区间、跨 720° 回绕、区间重叠/边界相接与分段冲程，并生成注明角度基准的中文答复 | `phaseStart`、`strokeSpan`、`strokeBoundaries`、`splitByStrokes`、`overlapSegments`、`tangentPoints`、`spanLength`、`cylinderQuery`、`describeCylinder`、`angleBasis` | `engine.js` | `tutor.js` | `language.test.js` | AI 工程 | 中：相位基准以 engine.js 为事实源，改动需同步双缸用例 |
| `part-questions.js` | 按零件/相位/工序生成 3 条推荐问题与离线回答 | `prompts(key, ctx)`、`partReply(text, key, ctx)` | `assembly.js`、`engine.js`、`catalog.js` | `assistant.js`、`tutor.js` | `questions.check.js`、`commands.test.js` | AI 工程 | 中：推荐逻辑变了要同步 `README` 与 `AI_PROTOCOL.md` |
| `assistant.js` | 助手面板：提交、联网请求、来源标注、回退、演示联动、双缸面板 | `assistant({teachLab,current,snapshot,freeze,sample,locate,...})` → `update()` | `part-questions.js`、`lesson.js`、`tutor.js`、`catalog.js`、`commands.js`、`engine.js`、`index.html` 的 id | `app.js` | `questions.check.js`、`check.js` | AI 工程 | **高**：一个模块里有 UI、网络、动画编排三种职责 |
| `assistant-server.js` | 可选本地服务：静态托管 `dist`，代理 `/api/plan` 与默认关闭的 `/api/lesson`；`/api/plan` 的 `ctx` 经 `planCtx()` 白名单化，`needMeta` 时回传 `X-ATOM-*` 观测头 | `plan()`、`lessonPlan()`、`validLessonRequest()`、`lessonPrompt`、`planCtx`；直接运行时监听 `127.0.0.1:4173` | `tutor.js`、`catalog.js`、`engine.js`、`commands.js`、`lesson-protocol.js`、`ai-eval.js`、`env.js` | 浏览器 `fetch`、`commands.test.js`、`lesson-adapter.test.js`、`lesson.online.check.js` | `commands.test.js`、`lesson-adapter.test.js` | AI 工程 | 中高：密钥只在进程内读取，**任何改动不得把密钥带进前端**；两个接口开关独立 |
| `lesson.js` | 教学决策入口：旧三字段协议、本地规则、证据比对、v2 决策编排 | `experimentQuery`、`goals`、`moves`、`parseTarget`（再导出）、`localPlan`、`validPlan`、`decide`、`decideDesign`、`evidence`、`summarize`、`checkPair` | `engine.js`、`lesson-protocol.js` | `lesson-ui.js`、`assistant.js` | `engine.test.js`、`lesson-protocol.test.js`、`lesson.check.js` | AI 工程 | **高**：两条协议的字段都是外部模型契约 |
| `lesson-protocol.js` | v2 教学设计协议：七字段枚举、观察映射、20 条拒绝规则、学生假设判定（问题/否定/反问与含糊不算断言，`motion_continues`/`rhythm_gap_shorter` 保留学生方向）、旧协议转换、相邻事件读取、精确判分、计划预览与追问文本、`providerRequest` | `VERSION`、`goalIds`、`moveIds`、`hypothesisIds`、`observations`、`focusIds`、`parseTarget`、`hypothesisFor`、`designFromLegacy`、`validateDesign`、`adjacentFrom`、`compareCylinders`、`gradeFocus`、`planPreview`、`questionFor`、`transferFor`、`providerRequest` | 无（纯逻辑） | `lesson.js`、`lesson-ui.js`、`assistant-server.js` | `lesson-protocol.test.js`、`lesson-adapter.test.js`、`language.test.js` | AI + UI | 中：枚举改动需同步服务端提示词与 `AI_PROTOCOL.md` |
| `lesson-ui.js` | 导师面板与计划执行器：预览、按观察顺序执行、正常/失火成对证据、分级提示、换缸重试、复盘、本地指令、取消与接管、真实阶段栏（理解/设计/核对/验证）、`window.ATOMTeaching` | `mountLesson({read,command})` → `start`、`toggle`、`change`、`tick` | `lesson.js`、`lesson-protocol.js`、`engine.js` | `lab.js` | `lesson.check.js`、`lesson.online.check.js` | AI + UI | **高**：阶段机、DOM 与动画等待耦合，改动必须跑两条导师专项 |
| `ai-eval.js` | 真实调用可观测：从响应提取模型/Token/耗时/状态，写成 `X-ATOM-*` 响应头（响应体不变），逐行追加评估日志；**永不读写或记录密钥** | `usageOf`、`observe`、`recordLine`、`appendRecord`、`headerSet` | 无（动态 `node:fs/promises`） | `assistant-server.js`、`live-eval.js` | 无状态 | `lesson.online.check.js`（`X-ATOM-*` 头 + 无 Authorization 断言） | AI 工程 | 低 |
| `env.js` | 本地 `.env` 加载器：启动时读取项目根 `.env`，已有 `process.env` 优先（不覆盖终端/测试注入）；绝不打印值 | 副作用加载 | `node:fs`、`node:path`、`node:url` | `assistant-server.js`、`live-eval.js` | 加载一次 | 无独立测试；`lesson-adapter.test.js` 的「env 未设置回落到官方默认」覆盖 | AI 工程 | 低：`.env` 被 `.gitignore` 排除 |
| `live-eval.js` | 真实联调入口（开发用）：构建 → 起本地服务 → 六场景 + 普通助手 A2 → 记录 `dist/live-eval-host.txt` 与三视口截图；内置 20 次真实调用预算，超限中止 | 直接运行 `node live-eval.js`（无密钥时打印配置说明并 exit 0） | `playwright-core`、`ai-eval.js`、`env.js` | 无（不在运行时加载） | 无 | 联调产物：`dist/live-eval-host.txt`、`dist/live-c-*.png` | AI 工程 | 中：真实调用产生费用，必须保留预算闸 |

## 六、测试与工具

| 文件 | 类型 | 覆盖 | 运行方式 |
| --- | --- | --- | --- |
| `engine.test.js` | Node 单元测试 | 运动学、失火事件、脉冲时序、教学决策 | `npm test` |
| `assembly.test.js` | Node 单元测试 | 关节轨迹、皮带避让、销孔对齐、开场回程、批次上传 | `npm test` |
| `commands.test.js` | Node 单元测试 | 离线指令、DeepSeek 契约、零件映射、缸号、导师分支、实验搜索、推荐问题 | `npm test` |
| `lesson-protocol.test.js` | Node 单元测试 | v2 七字段合法/拒绝、20 条规则、旧协议转换、超时/取消/异常、请求体无密钥 | `npm test` |
| `lesson-adapter.test.js` | Node 单元测试 | `/api/lesson` 适配：无密钥静默、请求有界、响应校验、429/5xx/截断、白名单 | `npm test` |
| `language.test.js` | Node 单元测试 | TASK-011 语言回归六组：预测与否定、疑问与不确定、外观与位置、上下文指代、双缸条件、歧义与越界，70+ 断言 | `npm test` |
| `check.js` | Edge + Playwright | 离线页面加载、十二缸切换、单步、视角、分层、控制台错误、截图 | `npm run check` |
| `lab.check.js` | Edge + Playwright | 实验入口、失火/恢复、慢放回绕、缺失定位、对照、移动视口 | `node lab.check.js` |
| `lesson.check.js` | Edge + Playwright | 计划预览、相邻事件逐缸与 1 缸回绕、正常/失火成对、精确判分与重试、预测保留、本地指令、两方案可见差异、分级提示、过期丢弃、接管、视口 | `node lesson.check.js` |
| `lesson.online.check.js` | Edge + Playwright + 本机服务 | 假上游全链路、失败回退、默认关闭返回 204、无外部请求 | `node lesson.online.check.js` |
| `questions.check.js` | Edge + Playwright | 推荐题随相位/零件变化、草稿保留、移动布局、演示中止 | `node questions.check.js` |
| `benchmark.js` | Edge + Playwright | 开场/整机/剖视/微距帧率与像素回读 | `npm run bench` |
| `build.js` | esbuild | 单文件打包 | `npm run build` |

## 七、文件所有权与共享入口

**共享入口**：`app.js`、`index.html`、`style.css` 三个文件被几乎所有功能触碰，是最容易互相覆盖的地方。规则只有一条：

> 这三个文件必须由**任务书明确授权并指定归属**才能修改；任务书未写明时，默认**只读**。

执行者发现必须改共享入口而任务书没写，应先停下来说明理由，由总指挥改授权，而不是「顺手改一下」。

| 领域 | 主责 | 可改 | 不可自行改 |
| --- | --- | --- | --- |
| 三维模型与运动学 | 三维工程 | `engine.js`、`model.js`、`assembly.js`、`precision.js`、`finish.js`、`combustion.js`、`firing.js`、`comparison.js` | `style.css`、`lesson.js` |
| 视觉与交互 | 视觉设计 | `style.css`（需授权）、`studio.js`、`lighting.js`、`lens.js`、`opening.js`、`index.html` 的结构（需授权） | `engine.js` 的数值 |
| AI 与教学 | AI 工程 | `assistant.js`、`tutor.js`、`commands.js`、`part-questions.js`、`lesson.js`、`lesson-protocol.js`、`lesson-ui.js`、`assistant-server.js` | `experiment.js` 的机械判定 |
| 实验协议 | AI/实验 | `experiment.js`、`lab.js`、`transfer.js` | `engine.js` 的相位定义 |
| 接线 | 任务书指定者 | `app.js`（需授权） | 未获授权时任何人不得修改 |

跨领域改动（例如给新实验加面板）必须在任务书里写明「本轮谁改 `app.js` 与 `index.html`」，并在交接报告里声明改了什么、为什么必须改。
