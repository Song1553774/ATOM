# 项目决策记录

“用户决定”来自本次对话中明确的要求。“现有实现”可从代码和 Git 核查，后续允许根据新需求重新评估。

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

后续新增决策时记录来源、影响和依据。若决定发生变化，注明哪一条被替代，保留原来的背景。
