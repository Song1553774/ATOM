# 实验控制协议（window.ATOMLab）

最后核对：2026-12-20（R1 返工） · 基线 `974a3ba` · 核对方式：逐行阅读 `experiment.js`、`lab.js`、`app.js`（第 798–816、904–967、1040–1044 行）、`lab.check.js`、`lesson-ui.js`

本文分四层写，避免把「状态机」「公开接口」「界面按钮」「逐帧动画」混成一句：

1. `experiment.js` 的纯状态机（不认识 DOM、不认识动画）。
2. `window.ATOMLab.command()` / `read()` 的公开行为（只做状态与角度设置）。
3. 界面按钮在公开行为之外**额外**做的事情。
4. 逐帧推进与结束判据（由 `app.js` 渲染循环驱动）。

## 一、experiment.js：纯状态机

```js
createExperiment() → { command(cmd), read(angle), active, fault }
```

- 内部只有三个变量：`target`（默认 7）、`failed`（默认 false）、`active`（默认 false）。
- `command()` 只认字段集合完全匹配的动作；不合法返回 `false`，不抛异常、不影响已有状态。
- `read(angle)` 是纯函数式快照：角度非法（`NaN`）时抛 `RangeError('无效转角')`。
- 它不涉及角度推进、不涉及播放、不涉及动画——那些都在 `lab.js` 与 `app.js`。

动作与状态迁移（仅状态机层面）：

| action | 字段 | 状态变化 |
| --- | --- | --- |
| `select` | `action,n` | `target = n`（`n` 必须在 1–12） |
| `misfire` | `action` | `failed = true` |
| `restore` | `action` | `failed = false` |
| `exit` | `action` | `active = false`、`failed = false` |
| 其余 9 个 | `action` | `active = true`（不改变 target/failed） |

其余 9 个是：`open`、`observe`、`sample`、`still`、`replay`、`overview`、`locate`、`play`、`pause`。

## 二、window.ATOMLab：公开行为

`lab.js` 在挂载时 `Object.freeze({ read, command })`，只有这两个成员。

### 2.1 command() 做了什么

`execute(cmd)` 的顺序（`lab.js:30–77`）：

1. 记 `was = lab.active`，把命令交给状态机；状态机拒绝则返回 `false`。
2. `misfire` / `restore` **不清** `demo`；其余动作把 `demo = false`。
3. 一律把 `observing = false`。
4. 读一次快照；若已不活跃，退出对照布局并把播放置 false。
5. 若「现在活跃、之前不活跃」→ 调用 `enter()` 回调（`app.js` 提供：关 AI 面板、停开场、退出环绕、清拆解、`setMode("cut")`）→ 显示面板、`body.inLab`。
6. 按动作决定角度与播放：
   - `still` / `sample`：跳到 `start + 115`（still，进入对照）或 `start + 48`（sample），并暂停。
   - `replay`：进入对照，`demo` 置 true（见 2.2），角度 `start + 0`。
   - `observe`：清对照，`observing` 置 true（见 2.2），角度 `start + 688`。
   - `overview`：退出对照，角度不变、暂停。
   - 其它：`select`/`locate`/首次进入会 `jump` 到 `start` 并暂停；`play` 置播放；`pause` 置暂停；其余保持当前角度。
7. 首次进入或 `overview` 时调用 `focus(!!lab.fault)` 调整相机。

### 2.2 减少动态效果只影响部分调用路径

`reduced()` 只在 **UI 的 `auto` 参数** 处参与判断：

```js
function observe(auto = false) { observing = !(auto && reduced()); … }
function replay(auto = false)  { demo = !(auto && reduced()); … }
```

| 调用方式 | 是否读取减少动态效果 | 结果 |
| --- | --- | --- |
| `ATOMLab.command({action:"observe"})` | **否**（`execute` 内部调用 `observe()`，`auto=false`） | 一定进入慢放 |
| `ATOMLab.command({action:"replay"})` | **否** | 一定进入演示 |
| 界面「慢放本缸 / 定位缺口」按钮（未故障分支） | 否（也是 `command({action:"observe"})`） | 一定慢放 |
| 界面「重播做功冲程」按钮 | 否（同样是 `command`） | 一定演示 |
| 缸号按钮、脉冲条点击、标记点击、`switchLab`、`inspectCylinder` | 是（调用 `observe(true)` / `replay(true)`） | 偏好开启时直接停在 `start+48` / `start+115` |
| 「实验」入口按钮 | 是（`update(…, !reduced())`） | 偏好开启时不自动播放 |

因此**不能**把「开启减少动态效果后实验一律静态」写进文档或验收标准。

### 2.3 open 的两个入口不同

| 入口 | 行为差异 |
| --- | --- |
| `ATOMLab.command({action:"open"})` | 激活实验；若此前未激活：跳到目标缸起点并暂停、执行 `enter()`、`focus(fault)` |
| 点击「实验」按钮（`lab.js:112–117`） | 先 `command({action:"open"})`，随后**额外**执行 `update(target, (start+48)%720, !reduced())`：跳到 `start+48`，并在未开启减少动态效果时自动播放 |

若实验已经激活，`command({action:"open"})` 不会 `jump`（`jump = !was || …`），角度与播放保持不变；若此时正处于对照（`comparing`），命令内部会 `setCompare(false)` 退出对照。

### 2.4 misfire / restore 不总是「保持角度与播放」

| 前置状态 | `misfire` / `restore` 的行为 |
| --- | --- |
| 实验已激活 | 角度与 `playing` 不变；`observing` 被清为 false；`demo` 保持原值；`comparing` 不变 |
| 实验未激活 | 激活并 `enter()`；因为 `was=false` 触发 `jump`，角度跳到 `start` 且**暂停**；对照被清除 |
| 处理中（`demo` 或 `observing` 为 true） | 命令本身不停止演示（`demo` 不动），但 `observing` 被清 false |

界面按钮还会叠加：

- 「模拟 N 缸失火」：`command(misfire)` 后若不在对照，再 `observe(true)` → 立刻进入慢放（减少动态效果时停在 `start+48`）。
- 「恢复正常」（`#normal`）：只清故障——`command(restore)` 保留缸号与当前角度，若不在对照再 `focus(false)`；无故障时按钮禁用并同步 `aria-pressed`。播放/暂停由共享时间轴 `#play` 负责，不再由该按钮兼管。

### 2.5 exit 会清除故障

`exit` 在状态机里同时把 `active` 与 `failed` 置 false，随后 `execute` 退出对照、把播放置 false、隐藏面板、移除 `body.inLab`。

退出时立即清除故障。`e591e27` 有已知缺陷，若在导师两相位采样之间退出，旧回调可能再次开启失火对照。复现见 [TASK-006](../handoff/TASK-006.md)。

### 2.6 play / pause 不受实验状态机限制

`command({action:"play"})` 只把 `playing` 置 true，没有「拆解期间禁止」的检查。该限制存在于助手动作链路（`app.js` 的 `begin()`：`mode === "expand" || e !== 0` 时返回提示，不执行），两者不是同一条通路。

## 三、read() 返回什么

`read()` 每次新建对象：

| 字段 | 来源 | 含义 |
| --- | --- | --- |
| `active` / `target` / `failed` | 状态机 | 实验激活、目标缸、故障 |
| `angle` | `app.js` 快照 | 当前曲轴角度 |
| `phase` / `stroke` / `pin` / `intake` / `exhaust` | `engine.state(angle,target)` | 目标缸机械事实 |
| `start` | `index * 60` | 目标缸做功起点 |
| `event` | 当前 60° 时段 | 该时段计划做功的缸 |
| `previous` / `next` | 点火顺序 | 相邻缸 |
| `count` / `gap` | 故障或否 | 有效事件数（12/11）、最大有效间隔（60/120） |
| `events` | 12 项 | `{n, angle, missing}` |
| `playing` | `app.js` | 曲轴是否在播放 |
| `comparing` | `lab.js` 内部 | 是否处于同缸并排对照布局 |
| `demo` | `lab.js` 内部 | 局部对照自动演示是否进行中 |
| `observing` | `lab.js` 内部 | 整机事件慢放是否进行中 |
| `burn` / `flow` | 图层开关 | 燃烧图层、动力路径图层 |

注意：模块对外还暴露一个 **`demo` getter**（`demo || observing`），仅供 `app.js` 判断是否需要 `advance(dt)`；`read().demo` 不等于这个 getter。

## 四、逐帧推进与结束判据

`app.js` 渲染循环：

```js
if (lab.demo) lab.advance(dt);   // 这里的 lab.demo 是 getter：demo || observing
lab.tick(a);
```

`advance(dt)` 两条路径：

| 状态 | 起点 | 推进 | 结束条件 |
| --- | --- | --- | --- |
| `observing` | 目标缸相位 688°（即 −32°） | 负相位按 38°/s、正相位按 17°/s | 到 48° 时 `observing = false` |
| `demo` | 目标缸相位 0° | 6°/s × 速度档位 | 到 125° 时 `demo = false` |

`command()` 返回 `true` 只代表「命令已接受、状态已同步」。动画是异步的，判断结束必须轮询 `read()`：

| 想确认 | 判据 |
| --- | --- |
| 整机慢放结束 | `read().observing === false` 且 `phase ≈ 48` |
| 局部对照演示结束 | `read().demo === false` 且 `phase ≈ 125` |
| 已切到对照布局 | `read().comparing === true` |
| 曲轴停止 | `read().playing === false` |

`lab.check.js` 就是这么做的（轮询而非等返回值）。

## 五、状态组合与可观察差异

| 状态 | `active` | `comparing` | `observing` | `demo` | 界面表现 |
| --- | --- | --- | --- | --- | --- |
| 未进入实验 | false | false | false | false | 无实验面板，点选零件为普通拾取 |
| 已进入、整机观察 | true | false | false | false | 脉冲条、缸号轨、事件文字 |
| 整机慢放中 | true | false | true | false | 事件文字前缀「慢放 · 」，角度自动前进 |
| 同缸对照（静态） | true | true | false | false | 左右标签、`body.comparing` |
| 同缸对照演示中 | true | true | false | true | 「慢放中 · 从头播放」 |
| 对照 + 故障 | true | true | false | 不定 | 右侧标「未燃烧 · 曲轴带动」 |

## 六、与其它模块的耦合

- `lab.js` 内部持有 `lesson-ui.js` 实例，每次 `command` 成功后调用 `lesson.change(action)` 记录教学历史；`lab.teach` 即 `lesson.start`。
- 实验导师读的是 `read()` 快照，只能通过任务允许的动作间接影响实验。
- `firing.js` / `comparison.js` 由 `app.js` 传入同一个 `angle` 与 `lab.fault`，视觉与读数同源。
- 离开剖视会退出实验：`app.js:524` 在 `next !== "cut"` 时调用 `lab.exit()`。

## 七、常见误用（已按代码修正）

| 误用 | 实际后果 |
| --- | --- |
| 认为 `command()` 返回 `true` 就是动画播完 | 只是接受命令，动画还没开始推进 |
| 认为减少动态效果会阻止直接调用的 `observe`/`replay` | 只有 UI 的 `auto` 路径会跳过 |
| 认为 `misfire` 永远保持角度 | 未激活时会被跳转到起点并暂停 |
| 认为退出实验会保留故障 | `exit` 同时清除 `active` 与 `failed` |
| 把 `count=11` / `gap=120` 换算成功率 | 模型没有功率、扭矩、转速求解 |
| 在文档里引用 `sidePanel.enter()` | 不存在；进入实验室的回调是 `mountLab({enter})` 的 `enter`，由 `app.js` 实现 |
