# 质量验收视角

## 验收的基本原则

1. **只认跑过的结果**。「以前通过」和「本次通过」必须分开写。
2. **只认可复现的命令**。手工点几下不算验收，除非同时给出视口、步骤和截图。
3. **区分五类状态**：本次已验证 / 历史验证 / 尚未验证 / 已知限制 / 技术阻塞。
4. **测试数量不写死**。写「23 项，2026-12-20 实测」，不写「本项目有 23 项测试」。

## 真实可执行的检查入口

已在 2026-12-20 核对，全部存在于 `package.json` 或仓库根目录：

| 命令 | 性质 | 依赖 | 耗时量级 |
| --- | --- | --- | --- |
| `npm test` | Node 单元测试（`engine` / `assembly` / `commands` / 教学协议 / 服务端适配） | 无（纯 Node + three） | 约 1–2 秒 |
| `npm run build` | esbuild 打包单文件 | `node_modules` | 约 1 秒 |
| `npm run check` | Edge + Playwright 离线验收 | `dist/ATOM-V12.html`、Edge | 数十秒 |
| `node lab.check.js` | 实验专项 | 同上 | 数十秒 |
| `node lesson.check.js` | 导师专项（离线） | 同上 | 约 1 分钟 |
| `node lesson.online.check.js` | 导师在线链路（假上游 + 本机服务 + Edge） | 同上，另需空闲端口 4173/4174 | 约 30 秒 |
| `node questions.check.js` | 推荐问题专项 | 同上 | 数十秒 |
| `npm run bench` | 性能基准 | Edge，可选 `-- --full --sync` | 分钟级 |
| `npm run assistant` | 启动本地服务（构建 + 监听 4173） | **需要密钥，当前暂停** | — |

所有浏览器类检查都在 `dist/` 生成截图；`dist/` 被 Git 忽略。

## 覆盖范围（按模块）

| 模块 | 单元测试 | 浏览器专项 | 说明 |
| --- | --- | --- | --- |
| 运动学 `engine.js` | ✅ `engine.test.js` 逐度校验两列曲柄销、连杆长度、冲程、理想气门时序 | 间接（`check.js` 切缸/单步） | 数字改动必须重跑 |
| 拆装 `assembly.js` / `model.js` | ✅ 关节轨迹、皮带避让、销孔对齐、开场回程、批次上传一致性 | `check.js`（拆解模式） | `assembly.test.js` 会实名验证部件存在 |
| 失火实验 `experiment.js` | ✅ 失火保留相位、缺一事件、恢复、回绕 | ✅ `lab.check.js` | 含控制接口与退出清理 |
| 教学决策 `lesson.js` / `lesson-protocol.js` | ✅ v1 校验器、v2 七字段与 20 条拒绝、超时/取消/异常回退、观察与目标匹配、相邻事件逐缸、精确判分 | ✅ `lesson.check.js` | 含过期丢弃、新问题覆盖、接管、成对证据、换缸重试 |
| 服务端适配 `assistant-server.js` | ✅ `lessonPlan()` 请求/响应/校验、`validLessonRequest()` 白名单、无密钥静默 | ✅ `lesson.online.check.js` | 假上游，不访问真实端点 |
| 离线指令与契约 `commands.js` / `tutor.js` | ✅ 白名单、DeepSeek 契约、零件映射、缸号、导师分支 | 间接 | — |
| 推荐问题 `part-questions.js` | ✅ 每类零件三条不重复回答 | ✅ `questions.check.js` | 含相位联动、草稿、移动布局 |
| 视觉与渲染 | ❌ 无自动断言 | 截图比对（人工） | 只能靠人工判断 |
| 在线模型 | ⚠️ 适配器已实现、假上游已验证 | 同左 | **真实联调未进行** |

## 本次（2026-12-21，TASK-003-R1）真实结果

在 `9f2556b`（R1 最后一个代码提交）上执行：

| 检查 | 结果 |
| --- | --- |
| `npm test` | 47 项通过，0 失败（`lesson-protocol.test.js` 17 项） |
| `npm run build` | 成功（单文件产物） |
| `npm run check` | `offline controls passed` |
| `node lab.check.js` | `misfire lab passed` |
| `node lesson.check.js` | `adaptive teaching branches passed` |
| `node lesson.online.check.js` | `online lesson path passed · upstream calls: 6 · external: 0`、`lesson adapter disabled by default passed` |
| `node questions.check.js` | `part selection, phase changes, drafts, motion and stop passed` |
| `npm run bench` | **本次未运行** |
| 在线模型联调 | **未运行（暂停）** |
| 实体手机 | **未测**（仅 390×844 浏览器视口） |

修复前缺陷与前后证据见 [../handoff/TASK-003.md](../handoff/TASK-003.md) 的 §14。

## 历史（2026-12-21，TASK-003 首轮）结果

在 `604f3c4`（TASK-003 最后一个代码提交）上执行：

| 检查 | 结果 |
| --- | --- |
| `npm test` | 39 项通过，0 失败（duration ≈ 1.1–1.4 s） |
| `npm run build` | 成功（单文件产物） |
| `npm run check` | `offline controls passed` |
| `node lab.check.js` | `misfire lab passed` |
| `node lesson.check.js` | `adaptive teaching branches passed` |
| `node lesson.online.check.js` | `online lesson path passed · upstream calls: 6 · external: 0`、`lesson adapter disabled by default passed` |
| `node questions.check.js` | `part selection, phase changes, drafts, motion and stop passed` |
| `npm run bench` | **本次未运行** |
| 在线模型联调 | **未运行（暂停）** |

## 历史（2026-12-20，TASK-001）结果

在 `bc0b000` 基线上执行：

| 检查 | 结果 |
| --- | --- |
| `npm test` | 23 项通过，0 失败（duration ≈ 1.1 s） |
| `npm run build` | 成功，生成 `dist/ATOM-V12.html`（约 4.17 MB） |
| `npm run check` | `offline controls passed` |
| `node lab.check.js` | `misfire lab passed` |
| `node lesson.check.js` | `offline guided branches passed` |
| `node questions.check.js` | `part selection, phase changes, drafts, motion and stop passed` |
| `npm run bench` | **本次未运行** |
| 在线模型联调 | **未运行（暂停）** |
| 实体手机 | **未测**（仅 390×844 浏览器视口） |

## 回归清单（改动后按影响范围选择）

### 任何改动

```powershell
npm test
npm run build
```

### 碰了 `app.js`、`index.html`、`style.css`

```powershell
npm run check
node lab.check.js
node lesson.check.js
node questions.check.js
```

### 碰了 `engine.js`、`model.js`、`assembly.js`

`npm test` 必须全绿；再跑 `npm run check` 看视觉与交互；涉及实验读数时补 `node lab.check.js`。

### 碰了 `experiment.js`、`lab.js`

`npm test` + `node lab.check.js` + `npm run check`。

### 碰了 `lesson.js`、`lesson-ui.js`、`assistant.js`

`npm test` + `node lesson.check.js` + `node questions.check.js`。

### 碰了渲染与后处理

`npm run check` + `npm run bench`（记录参数与结果）。

## 手工验收补充

自动脚本覆盖不到的项目，必须人工确认并记录：

- 开场 15.45 秒运镜是否完整播放（11 秒起回退，14.85 秒到位），用户滚轮/拖动能否接管。
- 「减少动态效果」下的静帧行为是否正常。
- 键盘 Tab 顺序、Esc 关闭、焦点可见。
- 控制台是否有非致命告警（`check.js` 只断言无错误）。
- 三个视口下无遮挡、无溢出。

## 缺陷记录格式

```text
现象：
复现步骤：
期望：
实际：
环境（浏览器/视口/是否离线）：
影响范围：
是否回归（上一版是否正常）：
```

不要写「有些卡」「偶尔不对」这种无法复现的描述。

## 验收结论的写法

- **通过**：所有必查项实测通过，列出命令与关键输出。
- **有条件通过**：功能达成但有已知限制，把限制写清楚。
- **不通过**：明确哪一条验收未达成、证据是什么、影响多大。

## 禁止事项

- 不编造测试通过、截图或性能数据。
- 不在需求未完成时用「基本可用」下结论。
- 不把「未运行」写成「通过」。
- 不为了绿而弱化断言。
- 不把浏览器视口模拟说成真机验证。