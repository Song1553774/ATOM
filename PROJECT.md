# ATOM · 万物解构｜项目定位

## 我们要解决的问题

不了解发动机构造的人往往能描述自己看到的运动，却不知道零件名称，也不知道应该观察哪一步。项目希望让用户从日常疑问出发，通过三维观察、拆装、讲解和对照实验理解机械原理。当前可演示对象是 **60° V12 四冲程发动机**。

国赛是当前准备场景。下列内容是根据项目代码和用户已确认的教学方向整理的产品目标，不能直接当作赛事正式要求。

## 一条能说明项目价值的演示路径

1. 问“怎么做功的？”先读解释，需要时再播放做功冲程。
2. 描述“下面斜着摆动的杆子”，或直接点选模型，认识连杆并追问“它有什么作用？”
3. 问“活塞下行就一定在做功吗？”选择验证卡。在默认 1 缸起点，曲轴 90° 时 1 缸做功、6 缸进气。两缸活塞同高同向，进气门状态不同。
4. 拖动曲轴角度，自行检查状态变化。讲解负责提出观察重点，读数来自同一套运动学模型。

## 代码入口

| 关注点 | 文件 | 作用 |
| --- | --- | --- |
| 应用与操作 | [app.js](app.js)、[index.html](index.html)、[style.css](style.css) | 模式、相机、动画循环、交互面板 |
| 机械与几何 | [engine.js](engine.js)、[model.js](model.js)、[combustion.js](combustion.js) | 相位、连杆运动、理想升程、几何和点火示意 |
| 拆解与点选 | [assembly.js](assembly.js)、[guides.js](guides.js)、[inspect.js](inspect.js)、[catalog.js](catalog.js) | 工序、引导线、拾取、高亮、零件资料 |
| 实验导师 | [assistant.js](assistant.js)、[tutor.js](tutor.js)、[commands.js](commands.js)、[assistant-server.js](assistant-server.js) | 对话、实验搜索、指令校验、可选在线推理 |
| 画面与开场 | [studio.js](studio.js)、[lighting.js](lighting.js)、[lens.js](lens.js)、[opening.js](opening.js) | 场景、光照、镜头与开场轨迹 |
| 构建和复现 | [build.js](build.js)、[package.json](package.json)、[README.md](README.md) | Node.js 24、Three.js、esbuild、Edge 验收与可选 Blender 工作流 |

## 能力边界

模型用于教学。未对应量产车型，未求解真实燃烧、流体、载荷、材料寿命或完整机械碰撞。演示转速、模拟扭矩和理想气门升程不能当作实车参数。实验能验证指定模型内的运动关系，不能证明所有生成文字正确。

## 待用户补充

- 赛事全称、赛道、评分标准与交付截止时间：____
- 目标学习者的具体学段和使用场景：____
- 最终产品范围，是否扩展到其他机构或学科：____
- 参赛必须交付的材料、现场设备与网络限制：____

当前进度见 [PROGRESS.md](PROGRESS.md)，后续安排见 [ROADMAP.md](ROADMAP.md)。
