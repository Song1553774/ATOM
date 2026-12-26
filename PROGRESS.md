# 当前进度与交接

2026-12-26 · [TASK-047](docs/handoff/TASK-047.md) · REVIEW。本机 410 项单测、离线控件、三轮复算和 48 条补充复算通过。作品 SHA-256 仍为 3fdfdee3c58d5f32b7f42833ef48897355c31af1e44f892fa9f78f55628f94bc。 [核查指南](docs/competition/REVIEW-047.md)。

2026-12-26 · [TASK-046](docs/handoff/TASK-046.md) · REVIEW。双机首案、单条件对照、公开复现。先读 [E 组记录](docs/competition/TRACE-046.md)。原研究 M01 持平，新增配对结果单列。旧版本数据仅用于追溯。

725507c 为程序实测提交，410 项单元测试、双机浏览器首案复演、对照载入、离线控件与旅程通过。52225c3 接入无密钥三轮复算。云端数据保留中断轮和修复后连续三轮，真人试用与正式比赛提交未执行。

## 2026-12-26 · 展厅双机详情入口 · REVIEW

按用户确认的顺序，V12 和 M01 共用的详情页将「自由探索」设为左侧主按钮，「开始实验」设为右侧次按钮。沿用原有跳转和拆装入口。打开 `dist/ATOM.html`，选择任一模型即可查看。

离线 Edge 验证通过。运行 `npm run journey:check` 检查两机探索、实验与返回详情，`npm run check` 检查离线控件。在并行实验改动 `9374fe8` 合入后，重新运行 `npm run build`、`node controls.check.js`（两机各 5 种视口，检查顺序、切角、箭头、间距和触控区域）和 `npm test`（406 项通过）。窄屏采用模拟视口，未测实体手机。

2026-12-26 双机复查。研究首轮第20题没有取得可用方案。补全 M01 末态目标识别，保留缺失回包的单次处理边界。原 60 题的 M01 本地对照达到 24/24，逐机严格增益与达到上限后的保持结果分开报告。详见 [D7](docs/competition/TRACE-045.md)。

2026-12-26 · [TASK-045](docs/handoff/TASK-045.md) · REVIEW。以 2660b25 为起点，先锁定题面，再核验轨迹、测点预算和教师复练。保留原片头与机械界面。下文较早版本、截图、数量和公开仓库测试仅作历史记录。当前交付提交、复建时间和在线结果以包根清单为准。

2026-12-26 · [TASK-044](docs/handoff/TASK-044.md) · REVIEW。以 de5f13b 与 c21aa1d 为双亲整合双机功能和机械界面。离线作品、演示、介绍、技术文档和复现实测以同批整合包为准。下方带日期的记录仅说明阶段状态。

## 2026-12-26 · 评委自备 API Key 的配置说明

在参赛提交 `ac3cbfe` 基础上补充 [README 在线 AI 配置](README.md#9-可选在线配置)。评委可按密钥来源选择 DeepSeek 官方或阿里云百炼，启动本机服务后在 V12 导师的「分析过程」确认本次回答来源。参赛包仍对应原提交，产品代码和配置模板未变。

已检查 Markdown 渲染与新增链接，对照交付说明、空模板和源码核对两组配置、实验规划开关、启动命令、示例问题及回答标记。PowerShell 片段通过语法检查。本次仅更新文档，未调用真实模型。

## 2026-12-25 · TASK-043 本地交付候选

[交接与验收证据](docs/handoff/TASK-043.md) · [上传前检查](docs/competition/DELIVERY.md)。技术文档 12 页，演示视频 06:05 含 160 秒历史协作复现，已核对三组导出、139 条消息与 25 项提交。成片为无音轨字幕版，录音稿单列。正式评审链接、授权推送、实际上传与回执待办。

## 2026-12-25 · 国赛交付准备，源码与复现

以主线 `415ab83` 为产品基线，保留其他候选分支。已更新 README、双机架构和[独立复验](docs/competition/REPRODUCTION.md)。本机独立重建 76.461 秒，九项历史可追溯，49 项专项、263 项全量单测、构建、基础交互、分析流与挑战通过。固定题集本地匹配 24/28。匿名查询公开 main 仍是 `79bfe0d`。未推送、未进行本轮真实 API 测试。

## 2026-12-25 · V12、M01 真实流式 API 联调

从 `f5c417f` 继续。用户本次明确授权两款导师调用真实 API。以隔离的 Edge 游客会话在 1366 × 768 下提交 4 道机械原理题，共三轮，模型为 `deepseek-v4.1-flash-1214`。12 次均为在线路径，状态均为 200，合计 11,204 tokens。各轮每题一次，首段按页面首次采到可见草稿的时间统计，完成包含结果校验和画面更新。

| 导师 | 首段均值，首轮 → 最终 | 完成均值，首轮 → 最终 | 平均总 tokens，首轮 → 最终 | 最终两题可见更新 |
| --- | --- | --- | --- | --- |
| V12 | 844.5 → 853 ms | 1421 → 1277.5 ms | 1782 → 753 | 8、10 次 |
| M01 | 712.5 → 617 ms | 1233 → 962 ms | 960 → 560.5 | 11、11 次 |

V12 的首段耗时基本持平。首次抽样出现一题只有 3 次画面更新，最终同题为 10 次。优化资料筛选、理想配气与走时约束，合并滚动布局操作。M01 两次原理提问均不再附带未点选或零进度。结果受设备负载、网络和生成长度影响，不能当作性能保证。真实调用范围限两款导师原理问答，其他功能沿用本机与模拟服务验收。未来调用真实模型仍需当次授权。

本地 `dist/ATOM-Stream-Replay.html` 可按记录的时间与文本长度回放首轮和最终回答。三轮数据文件前缀为 `dist/analysis-live-2026-12-24T`，UTC 时间分别为 `19-19-30-311Z`、`19-23-01-619Z`、`19-24-48-497Z`。主单文件与 Fast、Analysis、Tours 入口哈希一致，旧版备份为 `dist/ATOM-before-Live.html`。未发布。

通过 263 项单元测试、`npm run build`、`npm run check`、`npm run analysis:check`、`node server.guard.check.js`，另验证离线回放切题、播放、拖动与 390 像素视口。

## 2026-12-25 · V12 与 M01 分析过程及在线流式讲解

从 `d517f3d` 继续。离线单文件已更新至 `dist/ATOM.html`、`dist/ATOM-Fast.html`、`dist/ATOM-Tours.html` 和 `dist/ATOM-Analysis.html`，四个文件的 SHA-256 相同。原版本保留在 `dist/ATOM-Atlas.html`。生成文件只留本地。旧标签页需要刷新。

顶栏「AI 导师」提问后默认展开分析，紧凑入口点「分析过程」。V12 可问「十缸做功时一缸也能做功吗」，查看区间交集。首页问「第三缸失火后活塞还动吗」会用独立副本做同角度对照。M01 可问「摆轮为什么会振动」查看机芯状态与节拍换算。课堂、实验规划、盲测、追问、解释核验、报告及对比、复练推荐共用分析控件。截图见 `dist/analysis-cylinder.png`、`dist/analysis-lab.png`、`dist/analysis-M01-phone.png`、`dist/analysis-stream-V12.png`。

通过 `npm test` 261 项、`npm run build`、`npm run check`。Edge 离线与本机模拟上游检查覆盖快捷提问、两款导师与历史、桌面和 390 像素视口、实验引导、课堂、反证实验室、双模型挑战、报告及对比、表冠、演示和复练。流式检查覆盖中文分片、字段顺序、半句预览、取消、断流、无效动作、终帧用量、结构化选题及旧 JSON 调用。未调用真实模型，当前配置的在线端点实际首字延迟与兼容性待授权验证。窄屏使用模拟视口，未测实体手机。

## 2026-12-25 · M01 与 V12 完整导师侧栏待体验确认

从 `ad6255d` 继续，保留 V12 拆装倍速。两款模型共享 `tutor-atlas.js`、`tutor-atlas.css` 与 `part-preview.js`。可先在 M01 回装到 5% 时点表冠，再打开「AI 导师」，或在 V12 剖视下点活塞。右侧可旋转零件、定位、演示、追问。右上角「···」保留原快捷操作。底部讲解来源可查看读数依据及原场景说明。

通过 `npm test` 255 项、`npm run build`、`npm run check`。Edge 离线验证 `atlas.check.js`、`layout.check.js`、`questions.check.js`、`inspection.check.js`、`stroke.check.js`、`demo.check.js`、`academy.check.js` 和腕表 guide、context、energy、director 检查。首页导师、表冠和复练另测模拟上游。响应式检查原来始终寻找 M01 旧介绍栏，已改为按实际断点检查桌面首页导师和窄屏介绍栏。未调用真实模型，移动端使用模拟视口，未测实体设备。

本地 `dist/ATOM-Atlas.html`、`dist/ATOM-Fast.html`、`dist/ATOM-Tours.html` 与 `dist/ATOM.html` 文件校验一致，旧入口已备份至 `dist/ATOM-before-Atlas.html`。打开 `dist/ATOM-Atlas-Shots/index.html` 可在 M01 两个状态下拖动对照效果图与实测截图，另有 V12 和手机截图。生成物仅留在本地。

## 2026-12-25 · V12 普通拆装倍速待体验确认

从 `1b7300f` 继续。进入 V12 自由探索，点顶栏「拆解」。底栏可在 0.5×、1×、1.5× 和 2× 间切换，默认 1.5×。拆装与工序镜头按同一段时间推进，切速保留进度，暂停时可先选速度再继续。分步讲解、螺栓微调和曲轴转速独立。

离线 Edge 从展厅进入，默认速度 16 步实测约 42.8 秒，各步均有相机移动。另测 0.5× 慢放、1×、2×、暂停切速和 2× 逆向组装。修复 360×667 和 820×415 下速度菜单超出首屏的问题，复核 640×360 横屏工具栏未遮挡导航。均使用模拟视口，未测实体手机。

本次变更独立构建通过 `npm test`（255 项）、`npm run build`、`node mode.check.js` 和 `npm run check`。共享工作区另有导师相关改动，补齐其样式后复跑构建、255 项测试和模式检查通过。演示入口 `dist/ATOM-Fast.html` 与 `dist/ATOM-Tours.html` 使用同一份独立构建，旧版留在 `dist/ATOM-before-V12-speed.html`。录屏和取样在 `dist/ATOM-V12-Speed/`。构建快照 `dist/V12-rate-verification/` 保留在本地，生成物不提交。

## 2026-12-25 · V12 普通拆解跟拍待体验确认

从 `b5b2f00` 复现。进入 V12「自由探索」并点击顶部「拆解」后，工序面板改变画布尺寸，`ResizeObserver` 调用 `fit()` 清除了自动跟拍。现在保留原有 16 步相机轨迹，尺寸变化时按宽高比调整镜头距离。保留拖动接管、暂停、继续和逆向组装。

原版未通过首步推近断言。修复后 `npm test`（255 项）、`npm run build`、`npm run check`、`node mode.check.js` 和 `node demo.check.js dist/ATOM.html v12` 均通过。离线 Edge 从展厅经自由探索走完 16 步，367 次相机取样确认每步都有移动。另测拖动接管跨步、暂停后继续、逆向跟拍和 1366×768 与 390×844 间切换。窄屏使用模拟视口，未测实体手机。

`dist/ATOM-Fast.html` 和 `dist/ATOM-Tours.html` 与 `dist/ATOM.html` 哈希一致。旧版保留在 `dist/ATOM-Tours-before-V12-camera.html`。前三步录屏为 `dist/ATOM-V12-Camera/V12-camera.mp4`，采样保存在同目录 `motion.json`，生成物不提交。

## 2026-12-25 · 五条演示待初学者试讲

从 `3dabf3f` 继续，按[分步演示方案](docs/guided-demos.md)完成发动机 16 步拆装、3 步失火对照、腕表 9 步拆装、7 步动力传递、4 步表冠操作，保留原四冲程与手动操作。两款模型的「播放拆装演示」从详情和自由探索均可进入。原实验内的分步入口返回原实验。表冠示例与储备和调时记录分开，失火示例不生成实验采样。

已通过 `npm test`（255 项）、`npm run build`、`npm run check`、`npm run demo:check`、`npm run stroke:check`、`node home-tutor.check.js`、`node watch/crown-check.js` 和 `node watch/director-check.js`。五条新增路线覆盖 1440×810、1024×690、820×415、390×844、360×667。验证了反向时的进度连续性、答题、回看、跨路线与实验返回。表冠专项旧坐标未命中，分别在旧版与新版测得 1280×720 表冠中心均为 (977, 343)，更新测试并加悬停断言后通过。浏览器测试使用离线或模拟响应，未调用真实在线模型。窄屏使用 Edge 模拟视口，真实手机和评委试讲待验收。

`dist/ATOM-Fast.html`、`dist/ATOM-Tours.html` 与新构建 `dist/ATOM.html` 的 SHA-256 一致。上版保留 `dist/ATOM-Steps.html`。演示截图和约 58 秒的实机选段 `ATOM-Demos.mp4` 保存在 `dist/ATOM-Tours/`，生成物不提交。

## 2026-12-25 · V12 分步演示待教学体验验收

- 从 `024b962` 继续，处理用户所说的“分布演示”对应的 V12「四冲程分步演示」。修复首页演示文字写到隐藏对话、局部镜头看不清传动链、移动标注难点中和误触模型退出。M01 未变更。
- 建议按此顺序验收。V12 自由探索 → 四冲程分步演示 → 开启每步暂停 → 点连杆并返回 → 观察两次下行 → 答题 → 同缸失火实验。确认初次观看者能解释进气、做功都往下时，谁在推动活塞。尚未组织真实初学者或评委试讲。
- 已通过 `npm test`（251 项）、`npm run build`、`npm run check`、`npm run stroke:check` 和 questions、home-tutor、inspection、lesson 四组离线浏览器回归。分步用例覆盖 7 种浏览器视口、单步暂停、回放、答题、点零件名称暂停与恢复、7 缸讲解和 5 缸失火预测。未使用真实在线模型，窄屏使用 Edge 模拟视口。
- 本地入口 `dist/ATOM-Fast.html`、`dist/ATOM-Steps.html` 与本次 `dist/ATOM.html` 的 SHA-256 一致。上一版保存在 `dist/ATOM-Studio.html`，实测截图及 40 秒录屏 `ATOM-V12-Steps.mp4` 位于 `dist/ATOM-Strokes/`。录屏使用更新后的常用入口，连续播放检查了 12 段讲解及答题结果。离线生成物不提交。

## 2026-12-25 · M01 / V12 首页联动待视觉确认

本次按四张确认图更新两个「自由探索」首页。左栏固定型号和 AI 导师，零件高亮与追问使用真实命中结果。M01 点摆轮自动进入微距，可切换 0.2 倍慢放。V12 可从导师进入失火对照，也可以在底栏打开气缸监测。保留展厅、完整对话、实验及报告。离线版使用本地讲解。常用入口 `dist/ATOM-Fast.html` 与 `dist/ATOM-Studio.html`、本轮 `dist/ATOM.html` 文件校验一致，旧入口备份为 `dist/ATOM-Fast-pre-studio.html`。本地实机截图在 `dist/ATOM-Studio-Shots/`。这些生成文件未提交，重建使用 `npm run build`。

本机 248 项单测、构建、V12 操作、展厅、双向转场、腕表拆装、完整导师、两种模型的零件上下文和点选检查通过。新增 `node home-tutor.check.js`，验证首页问答、切换视口、导师动作、模拟接口上下文与迟到回答。没有发起真实模型请求。窄屏为 Edge 模拟，手机和低端显卡仍待实测。

离线 Edge 1366×768 的 V12 实验两轮抽测，直接点击到实时画面 2.82–3.27 秒，预热后 0.64–0.89 秒。最终复测可见运镜约 1.73–1.77 秒，回调间隔 P95 为 12 和 20 毫秒，首尾均为高画质。快速从展厅点进 V12 后立即选实验另有一次等待 3.79 秒。冷启动仍无法稳定达到 2 秒目标。M01 在 1672×941 首次点摆轮时，去掉全屏引线滤镜并复用拾取列表，抽测最长回调间隔由 110 毫秒降至约 50 毫秒。计时受驱动和负载影响，回调间隔不等同显示器实际出帧。预览图的反射与实时画面有差异。

2026-12-25 · [TASK-042](docs/handoff/TASK-042.md) REVIEW。7066a5a 统一展厅拨杆和双机控件，2a8c9a7 补详情页留白、触控和第 25 项演进索引。301 项测试、两项评测器、104 组布局、10 组详情入口与 17 步独立复现通过。重建哈希与待审文件一致。片头首次并发 29 帧掉帧，独占复测 0 帧。离线题集保持原表现，未复测实网 API。保留原包，等待审批。

2026-12-25 · 用户要求保留原动画并可切换第五轮页面。基线 fc0bdc7，当前 REVIEW。恢复自动片头和动态展厅，提供双向入口。修复原案与学习记录点击拦截、移动端底部链接重叠。新增 node gallery-switch.check.js，覆盖首访、跳过、重播、片头直达、切换、保留选点、历史导航、键盘与减少动态效果。node challenge/home.check.js 对两个页面分别检查 11 种窗口和练习卡两种状态。

2026-12-25 · [TASK-041](docs/handoff/TASK-041.md)　REVIEW。核心通过后接入两项扩展。新增第 5 轮 48 项，基线 286 个测试与 6 个套件名称全部保留，扩至 301 项，另有两项评测器。重建覆盖 24 个演进检查。

2026-12-25 · [TASK-040](docs/handoff/TASK-040.md) · REVIEW。基线 872d29f，产品至 703f97c，分支 atom-physics-1225。核心 277 项通过后开始 P1。集成主测试 286 项及原题 60 题通过，专项 408525 的 72 道正常题与 8 道边界题通过。最终追加检查见交付包。

2026-12-25 · 第三轮进入 REVIEW。双机研究模式支持双轨对照、边界复算、读数驱动的动态规划、AI 约束修订、证据 v4 与跨机迁移。[复查步骤与局限](docs/handoff/TASK-039.md)。

产品快照 `486d465`。268 个单测通过。60 题首次 56/60，最终换参 60/60。后续批次沿用同组结构。

2026-12-24 · 第二轮 95 分冲刺已进入 REVIEW。V12 与 M01 新增单次测量、双预测、交卷后解释检验、按依据复练和第三版匿名证据。上一轮审批包保留。见[执行交接](docs/handoff/TASK-038.md)。

产品与重建索引 `2094e64`。245 项测试通过。新题组 23 次实网、原题组 28 次实网均成功。

## 2026-12-24 · TASK-037 · 等待独立审批

从 `cd7dc4b` 推进至产品 `0d05de7`。五项 P0 已交付本地审查。单测 229 项全过，双机无网盲测、原引导路径、拒绝无效数据、旧码与实网回归通过。最终对照 28 个请求全部返回 200，其中 1 次未识别后回退，需停止的 7 项均未误放行。Git 工作区重建 114.914 秒。旧版清单 39 项校验相符。未推送、未上传。待用户审批、外部评审访问与真人试用。详见[交接](docs/handoff/TASK-037.md)和[测试记录](docs/architecture/AI_EVALUATION.md)。

## 2026-12-24 · TASK-036 上传评审版

产品 `ef2db6c`。按用户最新要求以独立打开和上传材料为主，原冻结版保留。AI 反证实验室、两模型采样、五条历史规划、教师复核及独立 Node 复核已交付开发自测，214 项单测通过。详见[交接](docs/handoff/TASK-036.md)。状态 REVIEW，待用户审批，未推送。

## 2026-12-24 · TASK-035 开发交付

产品冻结在 `811637e`，含同日的报告历史和 V12 启动优化。M01 上链固定区域 6 张检查图近黑像素均为零。双模型可先检验独立判断再复盘，受限在线选题支持主动重试。198/198 单测通过，本机缓存克隆到双模型主线结束 62.82 秒。详见[交付与异常复测](docs/handoff/TASK-035.md)。

状态 REVIEW。用户指定真人试用待实测。先查最终评审链接的提交及权限，随后按[交件清单](docs/competition/DELIVERY.md)准备材料。未推送远端、未提交赛事。

## 下一位接手者先看这里

**V12 首次进入实验已优化，2 秒目标尚未稳定达到。** 首次选中 V12 后先显示详情，再提前准备模型。返回详情保留 850 毫秒缓冲，避免马上重建场景。材质、阴影和后处理编译与装配并行，直接点击实验时同步准备实验布局。保留几何、采样、阴影、反射和原运镜时长。

- 在 c8134ae 上分别构建基准和本轮改动，1366×768 离线 Edge 各三次交替启动新进程，点击时均未挂载模型。点击到实时画面开始淡入的中位数由 6.97 秒降至 3.46 秒，新版三次分别为 3.11、3.46、7.44 秒。新版点击到可操作中位数 5.23 秒，从导航到可操作为 5.89 秒。同期另有浏览器任务，负载变化明显，不能将两组的差异全部归因于代码。
- 主工作区 196 项单测及构建通过，离线交互、双模型往返、展厅、启动检查通过。回归中发现返回详情过早预热，已修复并重新跑通双模型往返。进入转场首尾均为 fine，原有持续负载自适应机制保留。固定 78° 曲轴角对比整机、实验截图，每个 RGB 通道的平均绝对差约为 0.24、0.16（满量程 255）。仍需在目标演示机复测首次启动、快速点击与帧间隔。

**TASK-014 历史报告与对比 · REVIEW**　接续 `53cb4ed`。在模型库顶栏点「实验报告」，或在单份报告里点「历史报告」。V12 失火、M01 表冠和传动实验自动写入本机浏览器。选两份同类报告查看 B − A，按需调用原有导师接口。列表与快照一起写入，按账号和游客分开。仅保存本次实验作答与读数，不归档追加问答。浏览器数据被清理、换设备或此前未保存的报告无法补回。

**验收**　工作区 `npm test` 196 项通过，构建与 `npm run check` 通过。`node report-library.check.js` 覆盖刷新、重复查看、跨模型回看、CSV、筛选、删除、游客与账号分离、模拟 AI 对比和故障回退。另通过 `node report.check.js`、`node watch/report-check.js`、`node academy.check.js` 和 `node layout.check.js`。离线文件与服务版在 Edge 隔离环境验证，未使用真实模型、实体手机或用户账号。

**国赛评审准备 · 仅审查与建议**　[评分审查和开发计划](docs/superpowers/plans/2026-12-24-atom-final-review.md)基于 `6d11a1a`。本地独立归档安装、构建、离线双模型脚本累计约 49.7 秒，不含公开克隆。189 项单测、基础交互、挑战、异常与双报告专项通过。发现 M01 上链后透视画面黑块，保留克隆材质着色回调的隔离对照已恢复，未合入。审查时远端 main 为 `79bfe0d`。仍需对齐 README、验证首答与复盘记录、真人试用及最终评审入口。本轮未调用真实模型，未发布。

**M01 表盘与 V12 建模精修 · 待视觉确认**　打开 `dist/ATOM.html#m01` 或 `dist/ATOM.html#v12`，转动查看暖光下的表盘纹路、指针切面、红宝石内孔、进气网和皮带轮开孔。切换剖视查看活塞环与曲轴。保留表冠调时、动力储备、发动机运动与拆装时序。展厅详情、双向转场和片头已同步。红宝石内反光和金属微纹用实时着色器近似，静态 GLB 保留几何和基础材质。V12 GLB 使用项目坐标，未标定物理尺寸。

用 `node watch/crystal-check.js dial-final` 复现 14 个暖光视角，用 `node finish-check.js new --motion` 复现 V12 的 10 个固定视角和 300 帧镜头。对比图为 `dist/M01-Dial-comparison.jpg` 和 `dist/V12-Detail-comparison.jpg`，动态预览为 `dist/V12-Macro.mp4`。本机 Edge 已通过 189 项单测、构建、离线交互、零件点选、展厅和片头回放检查，1080p 片头 510 帧未掉帧。M01 表盘、机芯、外观、表冠、动力和拆装检查通过。未用实体手机实测，未调用在线 AI。

**TASK-014 双模型报告增量 · REVIEW**　接续 V12 网页报告 `3e42993`。在 M01 表冠实验或 V12 失火实验顶栏点「实验报告」。M01 的「探究课堂 → 传动实验」也可单独查看报告。打开时固定读数与三维帧，表冠本次变化独立于一圈挑战，传动实验暂停观察。两者支持本地讲解、按需通过 `/api/watch` 提问、保存 PDF 与下载 CSV。关闭后不保存问答。

**验收**　188 项单测、构建、`npm run check` 通过。浏览器专项 `node watch/report-check.js`、`node report.check.js`、`node layout.check.js`、`node watch/crown-check.js`、`node watch/energy-check.js` 和 `node academy.check.js` 通过。Edge 验证了重新计数、累计调时 61 分钟与单圈预测、停走和起走、60 秒 300 次释放、模拟问答、打印文档及 CSV。两款模型在 320–1440 像素的 14 种视口中检查了顶栏，入口高度 44 像素。未调用真实 AI，未用实体手机和系统打印窗口实测。

**M01 金属表面 · 待视觉确认**　打开 `dist/ATOM.html#m01`，在自由探索里转动表壳，观察表带两侧与中节的明暗变化，再放大齿轮。用 `node watch/crystal-check.js metal --metal --motion` 复现 14 个暖光机位与四段共 240 帧的镜头。本机预览为 `dist/M01-Metal.mp4` 和 `dist/M01-Metal-comparison.png`。三维页面与影片共用 [Three.js 金属着色器](watch/metal.js)。GLB 保留基础金属度、粗糙度和各向异性参数，程序化细纹与灯箱反光只在项目渲染中生效。

与 `ae08515` 比对，五组传动轮的工作齿面顶点坐标逐项一致。机芯旧检查沿用早期底板和表盘计数，已按该提交实测值更新。表带中节独立后 GLB 材质从 28 种变为 29 种，增加逐节核对两侧与中节的检查。186 项单测、构建、离线操作、机芯、外观、表镜、GLB、拆装、表冠、储能停走与重启、展厅和影片检查通过。本机 Edge 离线播放新版片头共 510 帧，掉帧 0。未实测实体手机。

**M01 暖光表镜 · 待视觉确认**　打开 `dist/ATOM.html#m01` 查看详情，再进入自由探索旋转腕表。将拆解进度拖到 47% 可透过悬起的表镜看到表圈。实时与影片共享反射着色器，按镜头调整强度。保留字标和刻度的直透合成，镀膜与内表面反光为近似效果。GLB 保留透射率 1、折射率 1.76，轴帽间隙实测 0.21 毫米。用 `node watch/crystal-check.js after --motion` 复现 9 个暖光机位与 150 帧转动，自动核对正面中心与裸盘的差异、外缘高光及悬起后的透明度。离线 Edge 通过表镜、外观、拆装、表冠、储能停走与重启检查，186 项单测、构建和基础操作检查通过。未实测实体手机。

**影片复核**　保留原片头前 255 帧和音轨，重渲染后 255 帧。4K 编码期间，展厅检查在窄屏重播收尾时曾超过 5 秒。重新打包后沿用原时限，`npm run gallery:check` 通过。`npm run film:check` 本机离线播放 1080p 片头共 510 帧，掉帧 0。暖光对照与转动预览见本机 `dist/M01-crystal-comparison.png`、`dist/M01-crystal.mp4`。

**网页报告补测**　同工作区新增挑战模块后，186 项单测全部通过。失火实验专项在点击三维缸号标记时两次超过 8 秒，临时计时测得局部对照首帧约 6.8 秒，转角从 108° 到 175°，原版 `node lab.check.js` 复跑通过。未修改该检查的时限，首帧耗时仍需关注。

**V12 网页实验报告 · 待审查**　从实验、做功时序、教学复盘或答辩打开「查看报告」。[报告界面](report-ui.js)与 PDF、CSV 使用同一份[快照](report.js)。服务版支持 AI 解读与追问，离线版提供本地讲解，关窗清空问答。构建、181 项单测、`npm run check`、`node report.check.js`、`node academy.check.js`、`node lesson.check.js` 和 `node academy-live.js`（本机模拟上游）通过。覆盖 320、390 和 1366 像素宽度、播放中冻结数据、答辩对照、跨周期缺口、离线导出、回复迟到与失败。另用 Edge 无头打印生成含样本和讲解的三页 PDF。实机截图见本机 `dist/report-online.png`。未调用真实模型，未测实体手机与系统打印窗口。

**首次加载与 V12 入场优化**　对照 `269bb9e` 的离线单文件。视频按需挂载，详情页停留约 0.85 秒开始预热。实时材质和后处理并行预编译，复用燃烧光源，面板提前绘制。运行 `npm run startup:check` 复测。1366×768 离线 Edge 单轮对照，直接进入从点击到可见 8.86 → 4.90 秒，预加载完成后 4.20 → 0.95 秒。两条路径的可见运镜最长回调间隔分别为 515 → 68 毫秒和 470 → 24 毫秒。新版首尾均为高画质，保留原采样与几何。片头开始 4.45 → 3.13 秒，完整播放 510 帧无掉帧。179 项单测、双向入场、展厅回归通过。测量受机器负载和驱动缓存影响，立即点击仍需等待。未实测手机或低端显卡。

**国赛 P2 双模型挑战待独立审查**　[验收记录](docs/handoff/TASK-034.md) · [展示说明](docs/competition/P2_REHEARSAL.md)。展厅新增 #challenge，含双角度 V12、M01 调时与走时、匿名复盘及按需在线追问。ae08515 构建，186 项单测、三条挑战路径和 22 组入口布局均通过。两个本机服务已更新，四类真实追问逐条核对。未测实体手机、投影和真实学生。

**详情与实时三维衔接待视觉确认**　基于 `5aa2712`。从 `dist/ATOM.html` 选任一模型，分别走「自由探索」「开始实验」并点「详情」或浏览器后退。V12 从外观转到 7 缸正常做功，M01 移开表带后提示表冠。整机和实验可反向运镜，拆解、已选零件和局部对照等状态平滑淡出。实时场景复用片头灯箱，按持续绘制耗时调节三档画质。详情页只预热当前模型并暂停。构建、178 项单测、V12 操作、展厅、双向转场、零件点选、腕表拆装、表冠和动力储备回归通过。用 `npm run journey:check` 复核预加载、正反向镜头和窄屏操作，截图在 `dist/travel-*.jpg`。Edge 视口为 1366×768、810×765、390×844。本机 RTX 4060 Laptop 在 1366×768 的离线 Edge 自动化窗口中，自由探索各采样约 4.4 秒，按最终渲染通道同步读回计数，V12 约 87 帧/秒，M01 约 102 帧/秒，均保持高档。单独复测 V12 实验，画面接管后约 2.04 秒开放操作，期间最长一次帧间隔约 203 毫秒。该时间不含首次加载。手机与低端显卡未实测，未调用真实模型。冷启动等待取决于图形驱动，片头与实时画面的采样精度有差异。

**双模型展厅待视觉确认**　基于 `761c7ce`。打开 `dist/ATOM.html` 查看完整片头，或加 `#home` 直接点选。详情可双向切换和返回展厅。V12 接失火实验，M01 接表冠实验。通过构建、176 项单测、V12 操作、展厅回归、双向镜头、两端拆装入口、账号与练习模拟测试。片头在本机离线 Edge 一轮 510 帧无掉帧。解决首次显示视频层丢帧后，离线正反向各两轮及本地服务正反向各一轮均测得 0 掉帧。浏览器截图在 `dist/exhibit-*.jpg`。窄屏使用视口模拟，未调用真实模型。

**M01 发条储能待审查**　功能 `cd2c87d`。正向上链收紧发条，「加速耗尽」观察停表，重新上链起走。导师可解释储备和停表原因。构建、176 项单测、动力与表冠浏览器测试、模拟导师、点选、拆装、统一入口重启和 V12 回归通过。未联调真实模型或实测手机。见[交接](docs/handoff/TASK-033.md)。

**M01 表冠实验待审查**　功能 `3d82714`。点击表冠或「表冠调时」，切换上链与调时，观察透视传动、微距和导师一圈挑战。173 项单测、构建、三维转角、表冠浏览器流程、模拟导师、零件点选、离线拆装、导师演示、模型库及 V12 回归通过。手机为视口模拟，未联调真实模型。见[交接](docs/handoff/TASK-032.md)。

**V12 零件标注待视觉审查**　点选显示材质与功能，整机和剖视标注跟随命中点。微距、窄屏与余量不足时使用紧凑条。两模型共用 selection-finish.js。构建、171 项单测、node inspection.check.js、V12 操作、失火、M01 点选与拆装均通过。截图 dist/vnote-{home,cut,zoom,phone,bolt}.jpg。手机为模拟尺寸，未接真实 AI。

**小屏布局修复**　`8eebe0d`、`6308c0b`。V12 的实验按钮和读数分开排布，局部对照留出说明区，双缸对比与零件问题展开时为输入栏留出空间。M01 调整短窗口与竖屏导航。构建后运行 `node layout.check.js`，覆盖 320 像素宽至 1366 像素宽的窗口、真实点击和横向溢出。隔离副本使用项目依赖，168 项单测及布局检查通过。另测离线操作、腕表、课堂及失火实验，失火实验并发加载时超时，单独重跑通过。首页、注册和学习档案用模拟数据检查。手机尺寸为 Edge 模拟，未测实体手机。

**TASK-031 待审查**　功能 3275f7e。登录交卷后可查看七项知识点中已练习项目的掌握度，回模型库按错题继续实验。M01 点选零件后的推荐问题可联动三维演示。构建、167 项单测、账号、离线操作、模型库和模拟推荐流程通过。真实 DeepSeek 复测确认暂停时无记录，启用后召回 7 缸失火题错选 60°，四轮问答联动小秒针。见[交接和已知边界](docs/handoff/TASK-031.md)。

**M01 自适应零件卡待视觉审查**　点选显示青绿色轮廓和 22% 填充，整表、分层按留白放置标注，微距与手机使用底栏。点「观察特写」保留进度，「询问 AI」再打开导师。构建、167 项单测、点选切换、离线问答、导师指令、腕表与 V12 操作通过。另测动画下拖动跟随、链节特写和表镜。截图 dist/inspect-{home,layers,cut,zoom,phone,ai}.jpg。手机为 Edge 模拟，未验证实体设备或真实 AI。

**V12 探究课堂标题重叠已修复**　窄屏时页面的全局 h2 绝对定位把题目移到了弹窗顶部。已在课堂内恢复正常排版。新增的 `node academy.check.js` 布局断言在修复前于 390 像素宽复现，修复后 390、900、1366 像素均通过。独立页另测 336、820、901 像素，截图见 `dist/ac-layout-after-820.png`。本轮构建、163 项单测、课堂流程及 `npm run check` 通过。使用 Edge 模拟视口，未测实体手机。

**M01 零件点选高亮待视觉审查**　点击模型时按实际命中部件显示青绿色高亮，关闭问答恢复导师标记或清除。构建、158 项单测、腕表离线、点选问答、导师演示及四轮→发条盒→四轮恢复检查通过。截图 dist/link-highlight.png、dist/watch-highlight.png。手机尺寸为浏览器模拟，未测实体手机。

**TASK-029 探究课堂待审查**　[交接](docs/handoff/TASK-029.md)与[计划](docs/superpowers/plans/2026-12-23-atom-ai.md)。[R1 实测](docs/handoff/TASK-029-R1.md) 已定位本机默认网络的 TLS 重置，配置百炼按 WLAN 直连。最终 171 项单测通过，双模型离线、真实浏览器七场景、拆装方向、答辩分支、节奏比较和超时回退已核对。功能提交至 967ceaa。

**登录与长期记忆待审查**　[TASK-030](docs/handoff/TASK-030.md) 实现 4c4e9f7。服务版模型库可注册、退出、管理记忆，支持在 V12 和 M01 间回顾提问主题、教学偏好和复盘结果。156 项单测、构建、两条账号浏览器流程、离线 V12、腕表和模型库通过。使用本机模拟上游，未测真实模型采用记忆的教学效果。

**V12 与 M01 实时光影待视觉审查**　调整深空黑曜灯板、排气铜色和地面反射，以及 M01 钢带、轮系和夹板纹理。七组同机位截图见本地 dist/lighting.html，运动相位未锁定。构建、150 项单测、V12 与 M01 离线操作、模型库及失火实验通过。Edge 1366×768 同会话按旧新新旧各采 100 个 RAF 间隔，中位数依次为 V12 14.3、15、20、24.9 ms，M01 10.1、10、14.8、10 ms。后台负载变化，不能据此推断 GPU 耗时或保证帧率。实体手机和投影待验。

**暗场前端改版待视觉审查**　从 dist/ATOM.html 或 http://127.0.0.1:4173/atom 进入。首页可直达失火实验，V12 工序和读数放在右侧，M01 新增分层标注、动力路径入口与导师侧栏。参见 D40。150 项单测、构建、V12 与 M01 离线操作、离线及本地服务模型库、教学、曲线、点选问答、模式切换、腕表问答通过。失火检查初次加载超时，单独复跑及最终回归均通过。截图 dist/gallery-{home,disassembly,m01,tutor,lab}.png。未调用真实 API，390×844 为浏览器模拟，现场投影和实体手机待验。

**M01 复验**　[017–019 复验与修复](docs/handoff/M01-017-019-recheck.md) 由 Codex 完成。四个轴位、针盘间隙、表冠字标与钢带已复查。三个专项、GLB 传动回读、150 项单测、构建、腕表离线、模型库切换与 V12 离线回归通过。未调用真实 API。

**最新交付**　[TASK-028 R4](docs/handoff/TASK-028.md) 实现 06d1b84。进气口内壁反光已收敛，十二刻度追光向轴心聚拢。网页和审片升至 1080p，本机 Edge 四种工况各 510 帧，均零掉帧。入口 http://127.0.0.1:4173/atom 或 dist/ATOM-Twelve-R4.html，母版 dist/ATOM-Twelve-4K.mp4，逐帧对比 dist/ATOM-Review.html。待用户审查和展机复测。

**上一交付**　[TASK-026](docs/handoff/TASK-026.md) 实现 9651345。三条组合指令已通过真实 API 和浏览器复测，转 REVIEW。在线 http://127.0.0.1:4173/watch ，离线包 dist/ATOM-M01-Director.zip。

**上一交付**　[TASK-025](docs/handoff/TASK-025.md) 实现 8270259，已完成真实 API 四轮复测，等待用户审查。在线入口 http://127.0.0.1:4173/watch ，当时的离线包 dist/ATOM-M01-Interactive.zip。之前的 Showcase 包保留为 023–024 快照。

**当前任务 · M01**　017–019 已复核通过。[020 机械](docs/handoff/TASK-020.md)、[021 运镜](docs/handoff/TASK-021.md)、[022 灯光](docs/handoff/TASK-022.md) 已本地实施自测，待用户审查。150 项单测、构建、离线腕表、V12、GLB 导出和专项检查通过。未验证现场投影、性能和连续碰撞。[023 国赛展示](docs/handoff/TASK-023.md) 和 [024 腕表问答](docs/handoff/TASK-024.md) 已交付 REVIEW。本机断网三轮及真实 API 联调通过。离线包位于 dist/ATOM-M01-Showcase.zip，在线入口为 http://127.0.0.1:4173/watch 。现场设备尚未测试。

**机械表 R1 · REVIEW**　`7ca5c90` 调整壳侧、表扣和表镜。打开 dist/compare-r1.html 看五组对照。单测 148 项、腕表和 V12 离线检查、GLB 导出及 Blender 回读通过。见[下一阶段计划书](docs/superpowers/plans/2026-12-22-m01-demo.md)，方案待确认，现场投影未实测。

**机械表首版**　用户确认灰模并授权加入三排金属表带。[TASK-015](docs/handoff/TASK-015.md) 以 1b3b15e 为基线，0d5e50f 建立运动模型，eda1843 交付独立离线整表、侧向拆装与静态 GLB。先看 dist/ATOM-M01.html 的拆装演示及链节、表扣、摆轮微距。等待用户视觉验收，未推送。

**后续排期（2026-12-22）**　TASK-011 后按 012 → 013 → 014 推进实验数据分析与报告系统。见[任务书入口及状态](docs/tasks/BOARD.md)。本轮仅登记计划，已核对文档链接和 Git 差异，未进行功能验收。

同一 Codex 工作区切换模型后，按 [AGENTS.md](AGENTS.md) 从[看板](docs/tasks/BOARD.md)接续任务。无需转贴长提示词。

- **最新交付（2026-12-23）**　[TASK-018](docs/handoff/TASK-018.md) 表盘指针与时标精修转 REVIEW：`7ce92c2` 剑形针（暗边 + 中脊琢面 + 浅色中线，针顶 0.27→0.20 mm）、时标刻面侧壁（基底占位不变）、小秒盘下沉 0.15 mm 并提亮外缘、字标沿用印字（浮雕试验件仅存在于检查场景）。新增 watch/dial-check.js：镜底 4.95/帽顶 4.74/余量 0.21 mm 实测，12 小时扫针 + 六点加密窗口 + 小秒整圈，分层姿态逐值核对，GLB 中脊与时标回读。148/148 单测与全部离线检查通过；绘制调用 274→286、P95 5.1 ms 不变、HTML +0.35%。对照图 dist/task-018/{before,after}/（Git 忽略）。待 Codex 独立验收。

- **最新交付（2026-12-23）**　[TASK-017](docs/handoff/TASK-017.md) 机芯工艺推广已转 REVIEW：`e24be1f` 五颗桥板螺钉全部一字槽头、train 0/1/2/4 宝石镶座与按轴端定长的轴尖（中心轮复用指针轴管）、三块桥板 plateW 宽纹亮边（保留双层轮廓不悬空）、train 0–3 黄铜轮面缎面轮缘与实体区轮毂、finishPerlage 修正六角相邻行并避让摆轮开孔；新增 watch/movement-check.js（前后锁定 1428d7e、旋出时间线 12 态相对变换、轮辐开口交替探测、GLB 回读逐轮覆盖一致）。148/148 单测与 build、watch:check、check、watch:export 全过；016 检查脚本重定向副本通过；三角面 +1.26%、绘制调用 270→274、帧 P95 10.1 ms 不变。对照图 dist/task-017/{before,after}/（Git 忽略）。待 Codex 独立验收。

- **最新交付（2026-12-22）**　[TASK-014](docs/handoff/TASK-014.md) 离线实验报告与数据导出已转 REVIEW：`2b34345` report.js 离线报告与 CSV（UTF-8 BOM、11 列表头、每工况 720 行周期 + 实际采样、事件单次计数、公式注入防护），`e818dd1` 实验/复盘面板接线导出（修复教学导出拿到空 exportApi）。145/145 单测全通过，lab/lesson/charts/language/online/mode/questions/server.guard/report 专项全绿（离线打开 dist，CSV 1442 行解析、打印钩子 A4、三处读数一致、取消导出状态不变、390×844 无溢出）。待独立审查。
- **最新交付（2026-12-22）**　[TASK-016](docs/handoff/TASK-016.md) 机芯五项局部样板已转 REVIEW：`d596d00` 接入 slotScrew 几何凹槽、jewelBearing 金座圈/红宝/钢轴尖、linedBridge 宽纹亮边、giltEscapeWheel 轮辐缎面、finishPerlage 局部鱼鳞纹；`25c320a` 可复现 before/after 整表+检查视图与性能脚本（before 用 git HEAD 源码重建真实整表页）。148/148 单测、build、watch:check、check、GLB 导出与 Blender 回读全过；整表 HTML +0.14%、帧 P95 10.1ms 前后不变。对照图 dist/task-016/{before,after}/（Git 忽略）。待独立审查。
- **最新交付（2026-12-23）**　[TASK-016 R1](docs/handoff/TASK-016.md) 返工完成转 REVIEW：轴尖改挂 train[4]（worldProof 四状态 world z 差值恒 1.545/1.99）、轮辐改为无齿 spokeShape（GLB 16,968×2 → 16,968+14,448 顶点，齿带 z ±0.155 不变）、鱼鳞纹六角交叠（cell 0.42、dotR≈0.302）并修正 smoothstep、sample-check 锁定 a228055 + RAF 时间戳冻结 + closeup/perlage 微距 + 预热后仅采活动帧（263→271 draw/帧，P50/P95 5.0/5.1ms）。148/148 单测与全部离线检查通过；五视图对照 dist/task-016/{before,after}/（Git 忽略）。待 Codex 再次验收。
- **最新交付（2026-12-22）**　[TASK-013](docs/handoff/TASK-013.md) 失火定量对照与导师读图已转 REVIEW：d46a34b 结构化实验记录（同缸同角配对、换缸隔离、取消/过期不计证据），c95a6ea 正常/失火对齐与 8 条曲线逐度重合对照（不伪造偏差）、390×844 无溢出，49c1ad 导师读图验收断言。138/138 单测全通过，lab/lesson/charts/language/online（仅假上游 8 次）专项全绿。规则见 [DECISIONS.md](DECISIONS.md) D30。待独立审查。
- **最新交付（2026-12-22）**　[TASK-012](docs/handoff/TASK-012.md) 运动曲线已实施转 REVIEW：`a2e62a1` 挂载 uPlot 曲线（默认收起、拖图/键盘微调、720°/0° 一致），`2d45a9e` 浏览器专项 charts.check.js。121→131 项单测全通过，构建增量 57.3 KB，收起/展开帧耗时 17.9/16.6 ms。uPlot 1.6.32（MIT）选型见 [DECISIONS.md](DECISIONS.md) D29。待独立审查。
- **最新交付（2026-12-22）**　[TASK-011 R1](docs/handoff/TASK-011.md) `5d86fbf` 修复语言与跨周期解释。[TASK-008](docs/handoff/TASK-008.md) `752242e` 增加在线教学顺序校验，双缸条件问答联网时也由本地计算。9 次真实请求 10,180 Token，详见[评估](docs/architecture/AI_EVALUATION.md)。两项均待独立审查。本次授权联调结束，不自动继续付费测试。机械表展示仅讨论。暂不推送。

- **此前独立验收（2026-12-22）**　[TASK-011](docs/handoff/TASK-011.md) 在 `326a3d2` 需返工，已回 ACTIVE。问句、否定和反问仍有误判，跨周期答复多报冲程切换。仅记录验收，未改功能，后续安排待沟通。

- **上次交付**　[TASK-011](docs/tasks/review/TASK-011.md) 已实施完成并转 REVIEW，见[交接](docs/handoff/TASK-011.md)：导师保留继续运动/节奏变短观点、问句与含糊措辞不算断言、停转验证同缸燃烧 + 两相位销高；助手新增双缸相位问答（`cylinders.js`）并修复连杆指代误判。`npm test` 114/114 + 六套浏览器专项通过，未调用真实 API。README 与 GIF 暂停，保留本地截图和 85 帧素材。项目完成前不推送。

- **验收前状态**　TASK-011 已实施完成并转 REVIEW（基线 `79bfe0d`，见[交接](docs/handoff/TASK-011.md)），等待独立验收。TASK-010 R1 已按用户反馈将剖视淡入改为可逆的三维拆装，待独立审查，见[交接](docs/handoff/TASK-010.md)。[ATOM 公开仓库](https://github.com/Song1553774/ATOM) 已通过匿名访问与克隆验证，基线 `982bf91` 的 121 条提交通过完整性检查。006/007 的 R1（9c9dbe8、769f13b）自动回归独立复验通过，仍待最终独立审查。009 沉浸式前端已完成并转 REVIEW（0039281、a790daf，见[交接](docs/handoff/TASK-009.md)）。008 阶段 2 模拟守卫验证完成（aa78eac，见[交接](docs/handoff/TASK-008.md)），真实端点仍因额度挂起，交付待测清单。
- **008/009 执行计划（2026-12-21，无额度）**　阶段 0 独立复验 R1（已完成，见验证记录）；阶段 1 实施 009 沉浸式前端（已完成并验证：桌面入口 → 实验与导师 → 窄屏与动作 → 七项回归 + 三视口截图）；阶段 2 008 模拟上游 + 普通助手检查 + 待测清单（模拟部分已完成；真实端点等用户授权额度后按交接待测清单复验）。
- **上次审查**：[006](docs/handoff/TASK-006.md) 与 [007](docs/handoff/TASK-007.md) 在 `e591e27` 独立验收均需返工。隔离克隆 50/50 单测、构建和五项 Edge 检查通过，假上游 8 次，未用真实 API。补测发现延迟回调重启失火、状态不同步、普通动画错误配对仍计入证据、换缸复盘矛盾。未测实体手机。
- **前次复验**：522d7b6 独立副本 48 项单测、构建和五个浏览器脚本通过。另测发现“退出实验”只关导师，故障仍激活。[TASK-003-R1](docs/handoff/TASK-003.md) 部分通过。
- **在线证据**：[TASK-004](docs/handoff/TASK-004.md) 有接入记录，但 A/B 误解归类相同，D1/D2 提示重复，真实执行路径和调用计数证据不足。以下历史交付数据保留原口径，审查以本段为准。

- **待执行方案**：见[看板](docs/tasks/BOARD.md)。三堂课聚焦运动、节奏与换缸，保留开放问答。前端采用极简沉浸式布局，3D 模型后置。真实 API、计费修复与在线复验另行授权。

## 可运行内容

| 模块 | 已有能力 | 边界或注意事项 |
| --- | --- | --- |
| V12 | 整机、剖视、按缸跟踪、角度拖动、单步和慢放 | 720° 循环，按点火顺序每 60° 开始一次做功 |
| 装配 | 16 步可逆拆装、76 枚紧固件、装配引导、悬浮特写 | 第 0 步是整机。第 12 步推出活塞连杆组，第 13 步抽销，第 14 步分离连杆 |
| 实验 | 整机十二缸燃烧、缺失慢放、脉冲、动力路径、同缸对照与恢复、`#labState` 状态行、键盘选缸（1–12 直达、方向键按点火顺序） | 浏览器接口 window.ATOMLab，见 README。实验中用时序/键盘选缸，关闭后恢复普通点选；“恢复正常”只清故障、保留缸号与角度，播放/暂停在共享时间轴 |
| 外观 | 多场景、可跳过开场、三种剖视微距、实时光照与局部反射 | 实时显示和 Blender 静帧存在差异 |
| 实验引导 | 三类探究、计划预览（执行后折叠为“查看依据”）、按设计执行、分级提示、讲解后复盘区分、按回答与证据调教学 | [lesson-ui.js](lesson-ui.js)、[lesson.js](lesson.js)、[lesson-protocol.js](lesson-protocol.js)，规则系统非真实模型 |
| 离线导师 | 预设课程、部分外观描述和指代、点选提问、分步演示、双缸实验 | 本地规则有覆盖范围，不能当成真实模型推理 |
| 在线导师 | 普通助手：服务端适配、最近六轮问答、结构化教学回答 | 真实 API 已联调（A2 实测 200）；无密钥时本地规则照常 |
| 导师设计决策 | v2 七字段设计协议、服务端 `/api/lesson`、本地执行器 | 假上游已验证，历史真实接入有记录，新版在线教学效果待验；默认关闭（密钥 + `ATOM_LESSON_ONLINE=1`) |

## 验证记录
TASK-011（基线 `79bfe0d`）通过 114 项单测（新增 `language.test.js` 六组 70+ 断言）、构建与 `node language.check.js`（导师 5 + 助手 5 用例），六套浏览器专项（`npm run check`、`lab/lesson/questions/lesson.online/server.guard.check.js`）全部 exit 0，假上游 external 0。未调用真实 API，详见[交接](docs/handoff/TASK-011.md)。
TASK-010 R1（基线 1883a72）通过 51 项单测、构建、完整离线检查和 Edge 离线按钮专项。实测六个方向、中途反向与减少动态效果，已查看剖视拆开过程截图。

历史记录，已由 R1 替代。TASK-010（2026-12-21）在提交 ee45b3f（基线 885f906）上实测：`npm test` 50/50、`npm run build` 通过；`node mode.check.js` 输出 `mode transitions passed`——进入/离开剖视时画布淡入过渡启动并在约 0.95s 后透明度回到 1，`sectioned` 类与活动按钮即时切换，整机→拆解面板开、拆解→整机面板收，减少动态效果下无画布动画且标记 CSS 过渡为 0s，全程无页面错误；`node lab.check.js`（misfire lab passed）、`node lesson.check.js`（adaptive teaching branches passed）、`node questions.check.js`、`npm run check`（offline controls passed）、`node lesson.online.check.js`（upstream calls: 8 · external: 0）、`node server.guard.check.js` 全部通过。截图 `dist/review-010/{cut-during,cut-after,expand}.png`（Git 忽略）。**未测实体手机**；本环境无法直接预览截图，视觉确认靠断言 + 截图留档。

TASK-009（2026-12-21）在实现提交 0039281、a790daf（基线 8b3aa4c）上实测：`npm test` 50/50、`npm run build` 通过，`node lab.check.js` 输出 `misfire lab passed`，`node lesson.check.js` 输出 `adaptive teaching branches passed`，`node questions.check.js` 输出 `part selection, phase changes, drafts, motion and stop passed`，`node lesson.online.check.js` 输出 `online lesson path passed · upstream calls: 8 · external: 0` 与 `lesson adapter disabled by default passed`，`npm run check` 输出 `offline controls passed`。交互断言覆盖 1600×900、1366×768、390×844：hero 主操作中心真实命中、实验态 hero 隐藏、退出恢复、移动端提问隐藏、无横向溢出、桌面实验态脉冲面板并入底部且不遮时间轴；390 重叠矩阵确认 hero 卡片不再压导航（与 `#stage` 重叠可接受：卡片 `pointer-events:none`，窄屏优先模型与主操作）。截图 `dist/review-009-after/{home,lab}-{1600,1366,390}.png`（Git 忽略）。**未测实体手机**；设计稿未直接比对，按任务书文字实施。已知小瑕疵：1366×768 主页选缸后说明文字落入透明 footer 控制带（不阻断任何点击），见交接。

TASK-008 阶段 2（2026-12-21，无额度）新增 `server.guard.check.js`（提交 aa78eac）：对运行中的服务端做假上游守卫矩阵，`node server.guard.check.js` 输出 `server guard checks passed · upstream calls: 8 · external: 0`。覆盖：拒绝不触网（403/404/400/413/502/204）、发送前预算裁剪（历史最近 6 轮、单字段限长、lesson 400 / plan 1000 tokens、ctx 白名单剔除 session/key/token/events）、错误计量保留上游状态（429/500/空/坏 JSON 均整条回退）、超时取消记录 status 0、普通助手假上游回复被采纳、无密钥/禁用时服务端不触网。单测与既有浏览器回归不受影响。真实端点待用户授权额度后按交接待测清单复验。

TASK-006/007（2026-12-21）在基线 `901c33c` 之后的 82eb0cb、a0bfcaa 上实测：`npm test` 50/50 通过，`npm run build` 通过，`node lab.check.js` 输出 `misfire lab passed`（新增键盘选缸、`#labState` 文案、`#normal` 无故障禁用断言），`node lesson.check.js` 输出 `adaptive teaching branches passed`（新增计划折叠/展开、讲解后复盘区分、“有点绕”第三次递进断言），`node questions.check.js` 输出 `part selection, phase changes, drafts, motion and stop passed`，`node lesson.online.check.js` 输出 `online lesson path passed · upstream calls: 8 · external: 0` 与 `lesson adapter disabled by default passed`，`npm run check` 输出 `offline controls passed`。视口 1600×900、1366×768、390×844 与减少动态效果均实测；**未测实体手机**。截图 `dist/v12-normal.png`、`dist/v12-missing.png`、`dist/misfire.png`、`dist/misfire-mobile.png`、`dist/v12-mobile.png`、`dist/t3-*.png`（Git 忽略）。在线链路全为假上游，未访问真实端点。

TASK-004（2026-12-21）真实联调在 `f625eb8` 之后的改动上实测：`npm test` 48 项通过；`node lab.check.js` 输出 `misfire lab passed`，`node lesson.check.js` 输出 `adaptive teaching branches passed`，`node questions.check.js` 输出 `part selection, phase changes, drafts, motion and stop passed`，`node lesson.online.check.js` 输出 `online lesson path passed · upstream calls: 8 · external: 0` 与 `lesson adapter disabled by default passed`。真实联调用 `node live-eval.js` 跑两轮，共 7 次真实调用（预算 20 次内，external=0）：场景 A/B/D1 经 `/api/lesson` 在线适配器返回合法 v2 设计，普通助手 A2 经 `/api/plan` 返回正向回答，均为 HTTP 200、模型 `deepseek-v4.1-flash-1214`；场景 C/D2/E/F 按设计回退本地（整条丢弃，无半执行）。逐条记录在 `dist/live-eval-host.txt`，三视口截图 `dist/live-c-{1600,1366,390}.png`（Git 忽略）。视图 1600×900、1366×768、390×844 均实测；**未测实体手机**。


TASK-003-R1（2026-12-21）在 `9f2556b` 上实测：`npm test` 47 项通过（`lesson-protocol.test.js` 增至 17 项，新增相邻事件逐缸、1 缸回绕、两缸持续失火差异、精确选项 ID、目标一致的追问与否定句），`npm run build` 通过，`npm run check` 输出 `offline controls passed`，`node lab.check.js` 输出 `misfire lab passed`，`node lesson.check.js` 输出 `adaptive teaching branches passed`（新增 1 缸/7 缸相邻事件、正常/失火成对 `checkPair`、两次换缸作答重试、预测保留、本地指令 0 次模型调用、两套合法计划的可见画面差异），`node questions.check.js` 输出 `part selection, phase changes, drafts, motion and stop passed`，`node lesson.online.check.js` 输出 `online lesson path passed · upstream calls: 6 · external: 0` 与 `lesson adapter disabled by default passed`。在线链路全部指向本机假上游，未访问真实端点。视口 1600×900、1366×768、390×844 与减少动态效果均实测；**未测实体手机**。修复前缺陷复现见 `dist/r1-before.txt`（Git 忽略），截图 `dist/t3-adjacent.png`、`dist/t3-cross.png`、`dist/t3-motion-pair.png`、`dist/t3-plan.png`、`dist/t3-mock-b.png`、`dist/t3-1600.png`、`dist/t3-390.png`。

TASK-003（2026-12-21）在 `0553bd3`/`de0bdf0` 上实测：`npm test` 39 项通过（新增 `lesson-protocol.test.js` 9 项、`lesson-adapter.test.js` 7 项），`npm run build` 通过，`npm run check` 输出 `offline controls passed`，`node lab.check.js` 输出 `misfire lab passed`，`node lesson.check.js` 输出 `adaptive teaching branches passed`，`node questions.check.js` 输出 `part selection, phase changes, drafts, motion and stop passed`，`node lesson.online.check.js` 输出 `online lesson path passed · upstream calls: 6 · external: 0` 与 `lesson adapter disabled by default passed`。在线链路全部指向本机假上游，未访问真实端点。视口 1600×900、1366×768、390×844 与减少动态效果均实测；**未测实体手机**。

状态联动版通过 23 项单元测试、离线构建、npm run check、node questions.check.js、node lesson.check.js 和 node lab.check.js。零件专项验证相位变化、切换零件、草稿、手机视口、启动动画和停止。使用本地运动学与预设教学内容，未调用真实 API。

此前零件提问版 22 项单元测试、离线构建、npm run check、node lesson.check.js 和 node lab.check.js 通过。node questions.check.js 在 Edge 验证选中气门室盖、保留草稿、自主提问、换到点火线束及 390 × 844 视口保持选中。未联调真实模型，未测实体手机。

第二阶段 21 项单元测试、npm run build、npm run check、node lab.check.js、node lesson.check.js 通过。离线 Edge 验证不同回答触发局部对照与换缸、错误间隔重试、多缸取样、模拟决策与过期丢弃、普通动画结束和接管、390 × 844 视口。未测实体手机。入口与模拟接口见 README。当前语言理解限于规则，不能声称已完成真实模型推理。

整机失火版 20 项单元测试、离线构建、完整 Edge 回归及 `node lab.check.js` 通过。覆盖正常入口、独立图层、慢放回绕、定位缺口、局部对照、恢复与 390 × 844 面板。另在 1600 × 900 的离线 Edge 中实测 7 缸普通播放自动停帧，并以减少动态效果逐个切换 12 缸，核对时段、目标、缺口和相位 48°。未实测实体手机。

此前同缸对照版 19 项测试、离线构建、完整 Edge 回归及 `node lab.check.js` 通过。专项覆盖失火、恢复、重播、跨周期回绕、非法缸号、390 × 844 导航避让、控制接口和退出清理。另在 Edge 1366 × 768 离线验证普通播放进入 7 缸，自动停在曲轴 185°、本缸 125°。未实测实体手机。

此前导师验收对应 `18bbd5e`。当时 18 项自动测试、离线构建和 Edge 回归通过。手机检查使用 390 × 844 浏览器视口，未确认实体手机表现。此处记录历史结果，新改动需要单独验收。

复现时按 [README.md](README.md) 安装依赖并构建。双击 `dist/ATOM-V12.html` 可离线运行。构建产物被 Git 忽略，新克隆需要重新生成。在线入口和密钥配置见 README。

## 交接线索

工作目录为 `E:\wanwu`。用户在旧对话中反馈 Codex 内置预览持续卡顿、外部打开流畅。若再次遇到，先对比同设备同画面的独立浏览器和内置预览，避免未经测量就降低默认画质。

[lab.js](lab.js) 提供 read 和 command。单缸失火关联 [engine.js](engine.js) 的点火顺序和相位、[model.js](model.js) 的点火提示、[app.js](app.js) 的角度推进与监测面板。[comparison.js](comparison.js) 复用同一缸的机构矩阵，以燃气和箭头示意驱动关系。[firing.js](firing.js) 将燃烧室和故障标记绑定到原模型的气缸坐标，[transfer.js](transfer.js) 按每个 60° 时段显示动力路径。observe 慢放整机事件。普通剖视保留早期微光。replay 触发对照慢放，overview 在当前角度暂停并返回整机剖面。真实 API 已接入（TASK-004，百炼兼容端点实测通过，见 [AI_EVALUATION.md](docs/architecture/AI_EVALUATION.md)）。

## 国赛证据准备

截至建立记忆文档时有 57 条本地提交，未配置远端。dist 下有开场、拆解和微距分段视频。仓库内未见已跟踪的最终演示视频、技术 PDF 或完整对话归档。交付要求见 [ROADMAP.md](ROADMAP.md)。

| 可回查的协作过程 | 对应提交线索 |
| --- | --- |
| 四缸过于简单，改为 V12，验证共享曲柄销与双列相位 | `ddf57aa` → `f7cfee5` → `f30cd5c` |
| 冷光场景拉远消失，检查墙体、雾和特写镜头 | `967a288`、`8b4f8ae` |
| 拆解时线束与紧固件的先后顺序，细化到内部逐级拆装 | `5b4a7d1`、`f169c22`、`18bba6c`、`f1a17e7` |
| 整机失火难以观察，从局部对照扩展到原模型燃烧与动力缺口 | `5a2d000`、`526c769`、`78326b7` |
| “怎么做功的”无法识别，升级为问答、可选演示和条件搜索 | `18bbd5e`，另见本轮实验导师开发对话 |

以上仅为索引，提交前仍需逐项找齐真实原始记录。历史聊天不整份写入仓库。待补充评审访问方式、对话导出与复现验收结果。

更新本页时替换失效状态，保留 [CHANGELOG.md](CHANGELOG.md) 中的历史变化。

## 多智能体协作基线（TASK-001，2026-12-20）

项目已建立 `docs/` 协作体系，供 Codex、DeepSeek 和其他外部智能体在不读历史对话的情况下接手：

| 文档 | 作用 |
| --- | --- |
| [docs/README.md](docs/README.md) | 文档导航、接管流程、角色对照、任务生命周期、暂停事项 |
| [docs/QUICK_START.md](docs/QUICK_START.md) | 3 分钟快速接管索引 |
| [docs/agents/](docs/agents/ORCHESTRATOR.md) | 七个角色职责（总指挥、执行、AI、三维、界面、质量、比赛）与投递提示词模板 |
| [docs/architecture/](docs/architecture/OVERVIEW.md) | 架构总览、模块索引、AI 协议、实验控制协议、视觉规范 |
| [docs/tasks/](docs/tasks/BOARD.md) | 看板、任务书模板、PENDING/ACTIVE/REVIEW/COMPLETED/BLOCKED 生命周期 |
| [docs/handoff/](docs/handoff/README.md) | 跨智能体交接报告规范与模板 |
| [docs/competition/](docs/competition/SCORING.md) | 评分依据、证据索引、交付清单 |

本次只建设文档，未修改任何产品代码（`app.js`、`index.html`、`style.css` 及全部业务模块保持 `bc0b000` 状态）。

2026-12-20 在 `bc0b000` 基线实测：`npm test` 23 项通过、`npm run build` 生成 `dist/ATOM-V12.html`（约 4.17 MB）、`npm run check` 输出 `offline controls passed`、`node lab.check.js` 输出 `misfire lab passed`、`node lesson.check.js` 输出 `offline guided branches passed`、`node questions.check.js` 输出 `part selection, phase changes, drafts, motion and stop passed`。`npm run bench` 未运行，真实 API 仍暂停。

比赛信息补充核实（2026-12-20）：国赛作品提交截止 2026-12-27；国赛评审标准原图已下载并逐字读取，五维权重 25/25/20/15/15 与省赛文字表一致，**已核实**；具体截止时刻仍待官方通知。硬性材料（公开仓库、AI 对话导出、5–8 分钟演示视频、≤30 页技术 PDF）尚未完成，详见 [docs/competition/DELIVERY.md](docs/competition/DELIVERY.md)。

## 国赛材料状态（TASK-002，2026-12-20）

| 材料 | 状态 |
| --- | --- |
| README（10 分钟复现） | ✅ 已重写，[README.md](README.md) |
| 复现指南与实测 | ✅ [REPRODUCTION.md](docs/competition/REPRODUCTION.md)：核心路径 9.1 s，离线打开 3.39 s |
| 三条 AI 协作证据链 | ⚠️ 骨架完成，B/C 级证据完整，**A 级原始对话为 0** |
| 原始对话收集清单 | ✅ [ARCHIVE_CHECKLIST.md](docs/competition/ARCHIVE_CHECKLIST.md) |
| 公开仓库 / 评审访问 | 已验证网页与匿名克隆 |
| 演示视频 / 技术 PDF | ❌ 未制作 |
| 仓库交付前检查 | ✅ 14 项，见 [DELIVERY.md](docs/competition/DELIVERY.md) 第三节；**无 LICENSE，未擅自添加** |

独立克隆实测（提交 `d9dbfd4`）：`npm ci` 5.5 s、`npm test` 2.1 s（23 项）、`npm run build` 0.6 s、产物 4,173,371 字节、四个浏览器脚本全部 exit 0、完整回归 139.1 s。仅证明「干净工作目录可复现」，不代表全新电脑。

### 双机导师口语回归

固定 28 题中四次未匹配的追问来自往复运动和表冠校时的口语表达。本机导师补上部件与动作组合，保留否定表达优先。另用 scripts/coach-language.test.mjs 六条变式检查。已见题修复按回归统计，不能称为外部盲测。09 教学对比保留旧版规则与历史在线建议，作品内会重算当前规则。
