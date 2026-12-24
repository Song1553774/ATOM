# ATOM · 万物解构｜项目定位

[AI 反证实验室](docs/handoff/TASK-036.md)把自然语言假设转为可复查的 V12 和 M01 对照实验。教师可以在浏览器内或用命令行从匿名记录重算。原引导挑战和单机模式仍保留。

[双模型开发验收版](docs/handoff/TASK-035.md)在匿名挑战中先采集两组腕表读数，再独立选择组别和依据。首答、复答、加试与提示来源可复制和打印。软件暂停仅用于构造控制条件。真人试用单列待实测。

[双模型探究挑战](docs/handoff/TASK-034.md)从展厅进入。学习者先辨认失火缸的燃烧证据，再区分手动调时和松手后的持续走时。结果仅描述本次观察，不能据此推断长期学习效果。

国赛展示以[双模型短片](docs/handoff/TASK-028.md)开场，从[统一模型库](docs/handoff/TASK-027.md)进入 V12 或 M01，可在同一网页中切换。保留独立的 [M01 机械腕表展示](docs/handoff/TASK-015.md)，可观察金属加工表面和拆装层次，支持[腕表问答](docs/superpowers/plans/m01-guide.md)、点选零件、拆装状态讲解、最近四轮追问、自然语言拆装与镜头控制、高亮和同步讲解。离线版支持常用演示指令。[双模型探究课堂](docs/handoff/TASK-029.md)支持 V12 随机失火诊断和证据答辩、M01 传动实验和六步拆装、动力与节奏跨模型对照。下文的燃烧、失火与曲轴实验适用于 V12。

## 我们要解决的问题

不了解发动机构造的人往往能描述自己看到的运动，却不知道零件名称，也不知道应该观察哪一步。项目希望让用户从日常疑问出发，通过三维观察、拆装、讲解和对照实验理解机械原理。当前可演示对象是 **60° V12 四冲程发动机**和 **M01 手动机械表**。

## 国赛定位

**在合规前提下争取高分，目标国家一等奖。** 参赛项目定位为 AI 驱动的沉浸式机械原理与虚拟实验平台。暂不限定学段，演示应让不了解零件术语的学习者也能从提问走到观察和验证。当前以 V12 为核心，跨学科扩展未定。

用户本轮确认参加 **2026 第九届传智杯全国大学生数智创新与 AI 应用大赛 · AI 创新应用挑战赛（Vibe Coding）**，B 组个人赛，国赛已报名。省赛作品 WordQuest 故事背词获三等奖。用户确认允许换题，国赛作品为 ATOM · 万物解构。以上个人参赛信息来自用户确认，换题依据建议留存备查。

[赛氪赛道页第六节](https://m.saikr.com/vse/2026AICXYY)列出的作品截止日期为 **2026 年 12 月 27 日**。旧对话提及的 15:00 尚无最新通知佐证，不据此倒排到最后一刻。交付清单和评分资料状态见 [ROADMAP.md](ROADMAP.md)。

## 方案 C 的教学目标

以单缸失火为主线，让学习者提出猜想、改变一个条件、比较证据并解释结果。本地模型负责机械状态和判定；离线导师依据规则选择观察重点，在线时由模型在受校验的七字段协议内安排观察顺序与追问（默认关闭；假上游已验证，历史真实联调有接入记录，新版教学效果待验）。开发协作记录和产品内的在线推理分别验收。

[实验数据分析与报告系统](ROADMAP.md)支持曲线与三维同步、同角度失火对照和[网页报告](report-dialog.js)。[V12](report-ui.js)展示失火时序与采样，[M01](watch/report.js)展示表冠调时、动力变化或传动实验读数。报告可离线查看、保存 PDF 和导出 CSV，服务版可基于同一份快照向 AI 提问。

[报告库](report-library.js)从模型库顶栏和单份报告进入。通过 [idb-keyval](https://github.com/jakearchibald/idb-keyval) 保存浏览器内的历史记录，按账号与游客区分，支持两份同类报告的读数对比和按需 AI 分析。没有服务器备份或跨设备同步。

## 视觉和交互方向

沿用深空黑曜实验室、低饱和银灰合金和少量暖色提示。特写要能看清焊纹、紧固件、线束、刀纹和接触阴影。以 Blender Cycles 静帧作视觉参考，同时检查网页交互流畅度。开场由整机推进到排气与线束特写，再平滑返回全景，用户可随时接管。拆解应呈现松脱与分离的先后关系，支持聚焦、高亮、装配引导和独立观察。

## 一条能说明项目价值的演示路径

1. 问“怎么做功的？”先读解释，需要时再播放做功冲程。
2. 描述“下面斜着摆动的杆子”，或直接点选模型，认识连杆并追问“它有什么作用？”
3. 问“活塞下行就一定在做功吗？”选择验证卡。在默认 1 缸起点，曲轴 90° 时 1 缸做功、6 缸进气。两缸活塞同高同向，进气门状态不同。
4. 拖动曲轴角度，自行检查状态变化。讲解负责提出观察重点，读数来自同一套运动学模型。

## 代码入口

M01 [发条储能实验](docs/handoff/TASK-033.md)在表冠实验中展示[三维发条](watch/mainspring.js)的收放。剩余动力决定走时轮系可推进的时间，导师从同一状态解释停表与重启。

M01 [表冠实验](docs/handoff/TASK-032.md)支持上链与调时切换、透视传动、指针转角预测和导师问答。[传动状态](watch/crown.js)把调时偏移同正常走时分开，[操作区](watch/crown-ui.js)负责手势、接管与本地反馈。

[知识掌握度与实验推荐](mastery.js)按本机账号统计七类练习。模型库展示下一次实验，[腕表问答](watch/guide.js)把零件问题与本地演示步骤关联。实际覆盖与验证见 [TASK-031](docs/handoff/TASK-031.md)。

[本机账号与学习记忆](docs/handoff/TASK-030.md)由 [account-server.js](account-server.js) 管理，服务版模型库提供登录和记忆管理。V12 与 M01 共用 [memory-client.js](memory-client.js)。游客可直接使用模型，独立离线包不依赖账号。

| 关注点 | 文件 | 作用 |
| --- | --- | --- |
| 应用与操作 | [app.js](app.js)、[index.html](index.html)、[style.css](style.css) | 模式、相机、动画循环、交互面板 |
| 机械与几何 | [engine.js](engine.js)、[model.js](model.js)、[combustion.js](combustion.js) | 相位、连杆运动、理想升程、几何和点火示意 |
| 拆解与点选 | [assembly.js](assembly.js)、[guides.js](guides.js)、[inspect.js](inspect.js)、[catalog.js](catalog.js) | 工序、引导线、拾取、高亮、零件资料 |
| 单缸失火实验 | [experiment.js](experiment.js)、[lab.js](lab.js)、[firing.js](firing.js)、[transfer.js](transfer.js)、[comparison.js](comparison.js)、[lab.check.js](lab.check.js) | 整机分缸燃烧、动力路径、做功脉冲、同缸同步对照、时序与故障判定、受限控制接口、离线交互验收 |
| 方案 C 引导 | [lesson.js](lesson.js)、[lesson-protocol.js](lesson-protocol.js)、[lesson-ui.js](lesson-ui.js)、[lesson.check.js](lesson.check.js) | 教学决策入口、v2 设计协议、计划执行、实测对照、换缸验证和复盘 |
| 实验导师 | [assistant.js](assistant.js)、[tutor.js](tutor.js)、[commands.js](commands.js)、[assistant-server.js](assistant-server.js)、[lesson.online.check.js](lesson.online.check.js) | 对话、实验搜索、指令校验、默认关闭的在线推理与假上游验收 |
| 画面与开场 | [studio.js](studio.js)、[lighting.js](lighting.js)、[lens.js](lens.js)、[opening.js](opening.js) | 场景、光照、镜头与开场轨迹 |
| 构建和复现 | [build.js](build.js)、[package.json](package.json)、[README.md](README.md) | Node.js 24、Three.js、esbuild、Edge 验收与可选 Blender 工作流 |

## 能力边界

模型用于教学。未对应量产车型，未求解真实燃烧、流体、载荷、材料寿命或完整机械碰撞。演示转速、模拟扭矩和理想气门升程不能当作实车参数。实验能验证指定模型内的运动关系，不能证明所有生成文字正确。

## 资料来源与未决项

2026-12-20 根据用户指定的 Codex 对话《检查上下文和环境》及本轮补充整理。历史回复中的建议、估分与排期需同用户确认的决定分开。国赛评分标准已通过官方原图核实（见 [ROADMAP.md](ROADMAP.md)），精确截止时刻和现场设备或网络限制仍待确认。以组委会针对本赛道的最新通知与实际提交入口为准。

当前进度见 [PROGRESS.md](PROGRESS.md)，后续安排见 [ROADMAP.md](ROADMAP.md)。
