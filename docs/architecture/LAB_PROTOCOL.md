# 实验控制协议（window.ATOMLab）

最后核对：2026-12-20 · 基线 `bc0b000` · 核对方式：逐行阅读 `lab.js`、`experiment.js`，并运行 `node lab.check.js`

`window.ATOMLab` 由 `lab.js` 在场景挂载时创建，`Object.freeze` 后暴露，只有两个成员：`read()` 和 `command()`。它是同页控制器、实验导师和自动化测试共用的唯一入口，没有网络请求，不需要密钥。

```js
const lab = window.ATOMLab;
lab.command({ action: "select", n: 7 });   // true
lab.command({ action: "misfire" });        // true
const s = lab.read();
s.events.filter((e) => e.missing);          // [{ n: 7, angle: 60, missing: true }]
```

## 一、command 的合法动作

返回值是布尔值：`true` 表示**已被接受并同步更新了状态**，`false` 表示参数非法。字段集合必须完全匹配，多一个字段、少一个字段都返回 `false`。

| action | 额外字段 | 前置 | 行为 |
| --- | --- | --- | --- |
| `open` | 无 | 无 | 进入实验，从整机剖面开始；不改变目标缸 |
| `select` | `n`（1–12 整数） | 无 | 切换目标缸；定位到该缸做功起点并暂停；故障跟随新目标 |
| `locate` | 无 | 无 | 定位到当前目标缸起点并暂停 |
| `misfire` | 无 | 无 | 注入单缸持续失火；保持当前角度与播放状态 |
| `restore` | 无 | 无 | 恢复正常；保持当前角度与播放状态 |
| `play` | 无 | 无 | 播放 |
| `pause` | 无 | 无 | 暂停 |
| `sample` | 无 | 无 | 整机采样：暂停在该缸相位 48° |
| `still` | 无 | 无 | 局部静帧：切到同缸对照并停在该缸相位 115° |
| `observe` | 无 | 无 | 回到整机，从该缸相位 688°（即做功前 32°）慢放到 48°；开启减少动态效果时直接显示静帧 |
| `replay` | 无 | 无 | 保留当前故障开关，切到同缸对照并从该缸相位 0° 慢放到 125° |
| `overview` | 无 | 无 | 退出对照，在当前角度暂停并回到整机剖面 |
| `exit` | 无 | 无 | 退出实验，清除故障与对照，隐藏面板 |

补充规则（来自 `experiment.js` 与 `lab.js`）：

- 除 `exit` 外，任何动作都会把实验置为激活状态（`active = true`）。没有先 `open` 而直接 `select` 也能工作。
- `exit` 会同时把 `failed` 置回 `false`，即退出实验必然清除故障，避免影响其他模式。
- `misfire` / `restore` 不重置角度与播放状态，方便「同角度对照」。
- `select` 之后若目标缸改变，故障自动转移到新目标。
- 未知动作、非对象参数、数组参数、非法缸号一律返回 `false`，不抛异常。

## 二、read 的返回结构

`read()` 返回**独立快照**（每次新建对象），调用方可以随意改动。角度非法（`NaN`）时 `experiment.read()` 抛 `RangeError('无效转角')`。

| 字段 | 类型 | 单位/取值 | 含义 |
| --- | --- | --- | --- |
| `active` | boolean | — | 实验是否激活 |
| `target` | number | 1–12 | 当前目标缸 |
| `failed` | boolean | — | 是否处于故障状态 |
| `angle` | number | 曲轴度 | 当前曲轴角度 |
| `phase` | number | 0–720 | 目标缸在本缸循环中的相位 |
| `stroke` | string | 做功/排气/进气/压缩 | 目标缸当前冲程（失火时仍需结合 `failed` 判断） |
| `pin` | number | 模型尺度 | 活塞销相对高度 |
| `intake` | number | 0–0.16 | 理想进气门升程 |
| `exhaust` | number | 0–0.16 | 理想排气门升程 |
| `start` | number | 曲轴度 | 目标缸做功起点（`index * 60`） |
| `event` | number | 1–12 | 当前 60° 时段计划做功的缸号 |
| `previous` / `next` | number | 1–12 | 点火顺序上的相邻缸 |
| `count` | number | 12 或 11 | 一个 720° 周期内的有效做功事件数 |
| `gap` | number | 60 或 120 | 计划做功事件的最大有效间隔（度） |
| `events` | array | 12 项 | `{ n, angle, missing }`，`angle = i * 60`，失火目标那项 `missing = true` |
| `playing` | boolean | — | 曲轴是否在播放（来自 `app.js` 快照，不是实验内部状态） |
| `comparing` | boolean | — | 是否处于同缸并排对照 |
| `demo` | boolean | — | 局部对照自动演示中 |
| `observing` | boolean | — | 整机事件慢放中 |
| `burn` / `flow` | boolean | — | 燃烧图层 / 动力路径图层开关 |

语义提醒：

- `count = 11`、`gap = 120` 只描述**事件数与间隔**。不能据此推断功率下降 1/12、扭矩变化或转速波动，模型没有这些求解。
- `stroke` 只反映相位分区，失火缸依然有冲程名称，因为机构仍在运动。

## 三、同步返回 ≠ 动画播完

这是最容易写错的地方：

- `command()` 是同步的，`true` 只代表「已接受」。
- 慢放、对照演示、整机观察都是**异步推进**的：由 `app.js` 的渲染循环驱动 `lab.advance(dt)` 和 `lab.tick()` 逐帧改写角度。
- 因此不能用 `command()` 的返回值判断动画结束。

判断结束的正确方式（轮询 `read()`）：

| 目标 | 判据 |
| --- | --- |
| 整机观察结束 | `observing === false` 且 `phase` 停在 48° 附近 |
| 局部对照演示结束 | `demo === false` 且 `phase` 到 125° |
| 播放停止 | `playing === false` |
| 已在对照布局 | `comparing === true` |

`lab.check.js` 里实际使用的就是轮询等待，而不是等返回值。

## 四、进入与退出

- 用户点「实验」按钮 → `command({action:"open"})`，随后 `app.js` 把模式切到剖视（`setMode("cut")`）、暂停拆解与开场。
- `sidePanel.enter()` 会先关掉 AI 面板，避免两个浮层打架。
- 退出：`command({action:"exit"})` → `active=false`、`failed=false`、`comparing=false`、面板隐藏、`body.inLab` 移除。
- 实验中点 AI 不会清除故障（`README.md` 明确要求保留故障现场）。

## 五、与其它模块的耦合

- `lab.js` 内部持有 `lesson-ui.js` 的实例，每次 `command` 成功后调用 `lesson.change(action)` 记录到教学历史。
- 拖动曲轴、单步、播放会同样触发 `lesson.change(id)`，并被视为手动接管。
- 实验导师读取的 `lab` 就是 `read()` 的快照，它无法直接写实验状态，只能通过任务书允许的动作间接触发。
- `firing.js` 与 `comparison.js` 从 `app.js` 拿到同一份 `angle`、`fault`，因此视觉与读数永远同源。

## 六、常见误用

| 误用 | 后果 | 正确做法 |
| --- | --- | --- |
| `command({action:"select", n:7, x:1})` | 返回 `false`，无副作用 | 只传 `action` 与 `n` |
| 用 `true` 直接截图 | 动画才刚开始，截到错误帧 | 轮询 `read()` 到目标相位 |
| 把 `count` 当功率 | 与能力边界冲突 | 只说「少一次做功事件」 |
| 退出前不 `restore` | 视觉上仍显示故障 | `exit` 会兜底清除，但演示脚本应显式恢复 |
| 在在线模式里让模型直接改 `target` | 绕过校验 | 走 `commands.validate` / `validPlan` |