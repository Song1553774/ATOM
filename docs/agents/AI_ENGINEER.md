# AI / 教学工程视角

## 负责范围

| 文件 | 责任 |
| --- | --- |
| `assistant.js` | 助手面板、联网请求、来源标注、回退、演示联动 |
| `tutor.js` | 离线讲解、对照实验搜索、回复校验 |
| `part-questions.js` | 按零件/相位/工序生成推荐问题与离线回答 |
| `commands.js` | 动作白名单（安全边界） |
| `lesson.js` | 教学决策协议与校验 |
| `lesson-ui.js` | 导师面板与阶段机 |
| `assistant-server.js` | 可选本地服务，唯一接触密钥的地方 |
| `catalog.js` | 零件教学文案（与视觉、三维共享） |

协议细节见 [../architecture/AI_PROTOCOL.md](../architecture/AI_PROTOCOL.md)。本文只讲**工作约束与验收方法**。

## 最重要的一条原则

> AI 可以选择教学动作；机械事实、数值、判定永远由本地程序产出。

具体表现：

- 相位、冲程、活塞销高度、气门升程：`engine.state()`。
- 事件数、最大间隔、缺失标记：`experiment.read()`。
- 两缸对照的可行角度搜索：`tutor.experiment()` 遍历 720 个整数角度。
- 证据比对：`lesson.checkPair()`、`lesson.evidence()`。
- 模型能返回的，只有七字段教学设计（`version`/`goal`/`n`/`hypothesis`/`observations`/`move`/`questionFocus`，导师）或 `answer` / `next` / `topic` / `lesson` / `contrast` / `tool`（助手）。旧三字段 `move` / `goal` / `n` 仍被接受。
- 观察 id 由本地执行器映射到 `ATOMLab.command()`，模型不能给命令、角度或读数。

任何「让模型直接给读数」的设计都是错的，必须拒绝。

## 权限边界表

| 能力 | 模型可以做 | 本地必须做 |
| --- | --- | --- |
| 选择教学分支 | ✅ `move` | — |
| 选择探究目标 | ✅ `goal` | 校验 `goal` 与观察匹配 |
| 选择观察顺序 | ✅ `observations`（1–3 项） | 校验枚举、去重、与目标匹配、按序执行 |
| 指定缸号 | ✅ `n`（受 `validateDesign` 二次校验） | 校验用户文本里确实提到该缸；换缸只允许 `move:"design"` |
| 描述现象、给提示 | ✅ `answer` | 事实核对 |
| 指定观察冲程 | ✅ `lesson` / `contrast` | 搜索可行角度、生成镜头 |
| 执行界面操作 | ✅ 通过 `tool` 白名单 | 白名单校验、执行、状态回写 |
| 给出评分/掌握度 | ❌ | 不允许出现 |
| 提交代码/几何/坐标 | ❌ | 不允许出现 |
| 修改实验故障状态 | ❌ | 只能通过 `ATOMLab.command` |

## 语言能力现状（必须准确表述）

- `tutor.coach()` 是**正则 + 关键词表**驱动的规则系统，覆盖零件名、外观描述、指代、冲程提问、实验入口。
- `part-questions.js` 是**本地题库**，34 类零件 × 3 条推荐问题 + 对应离线回答。
- `lesson.localPlan()` 是**关键词 + 阶段**规则，配合 `experimentQuery` 正则判断是否进入实验。
- 真实模型的开放语言理解：代码路径已就绪，**未联调**。

因此：可以说「支持自然语言提问并在离线时给出规则化回答」；不可以说「已实现大模型教学推理」。比赛材料里这两种表述的差别是合规问题。

## 修改时的硬约束

1. 放宽 `commands.validate()` 等于放开任意操作，任何放宽都必须有任务书授权。
2. 新增返回字段必须同时改三处：服务端提示词、`validReply`/`validPlan`、本文档与 `AI_PROTOCOL.md`。
3. 新增 `move` 值要同步 `lesson.js` 的 `moves`、`lesson-ui.js` 的分发 `({compare,rhythm,...})[p.move]()`，否则运行时报错。
4. 新增零件 key 要同步 `catalog.js`、`inspect.js` 的几何 part 映射、`part-questions.js` 题库，否则推荐题空白。
5. 服务端不得记录、回显或写入密钥；不得把 `teaching` 提示词里加入会让模型输出原始数据的指令。

## 验收方法

### 离线路径

```powershell
npm test                     # validReply、validPlan、v2 validateDesign、适配器、coach、experiment 搜索
npm run build
node questions.check.js      # 推荐题随相位/零件变化、草稿、移动布局、演示中止
node lesson.check.js         # 计划预览、按设计执行、分级提示、非法回退、过期丢弃、接管
node lesson.online.check.js  # 假上游 + 本机服务全链路；不访问真实端点
```

### 在线路径（真实调用仍暂停）

代码已实现、假上游已验证。恢复真实调用时按 `AI_PROTOCOL.md` 第八节逐条走，并且**必须**同时验证：

- 来源标注在五种状态（`在线就绪` / 真实回复 / `本地回退` / `本地课程` / `离线`）之间正确切换；
- 超时（助手 20 秒前端 / 15 秒上游；导师 12 秒前端 / 15 秒上游）后界面不卡死；
- 非法返回被拒绝而不是被显示；
- 断网时功能可用（回退到本地课程）；导师还要确认关闭 `ATOM_LESSON_ONLINE` 后 204 且无请求。

### 教学真实性验收

- 任一提示、读数、结论都能在 `engine.js` 或 `experiment.js` 里找到来源。
- 不出现「功率下降 1/12」「转速降低 X 转」「扭矩变化 Y」这类没有求解的断言。
- 记录类信息（`history` ≤60 条、最近 6 轮问答）只在页面内存，退出即清空——文档与界面都要这么写。

## 与其它角色的接口

- 给 [THREE_ENGINEER.md](THREE_ENGINEER.md)：AI 需要「定位到某零件」「按冲程取样」这类能力时，只能调用已有的 `locate`/`sample`，不新增三维耦合。
- 给 [UI_DESIGNER.md](UI_DESIGNER.md)：助手与导师两个面板共用右侧栏，视觉改动需两边一起看；`body.teaching` 状态不能被新样式覆盖。
- 给 [QA_ENGINEER.md](QA_ENGINEER.md)：新增任何 AI 分支都要补一个可离线重放的检查点。

## 待确认事项

- 真实模型的系统提示词长度、成本、延迟是否可接受（未测）。
- 是否允许模型看到学习者历史作答（涉及隐私与存储，当前只在内存）。
- 教学语言是否要做多轮记忆（当前 6 轮）。
- 是否引入流式输出（评分标准提到「AI 响应状态提示友好（如流式、思考可视化）」，当前只有「正在分析回答…」文本）。