# AI 评估记录（TASK-004 真实调用）

最后更新：2026-12-21 · 真实上游：阿里云百炼 DashScope OpenAI 兼容端点

## 说明

本文记录 TASK-004 真实模型调用证据。密钥不在此处、不进 Git、不进日志、不进响应头；这里只记录模型回复本身带回的可观测事实（模型名、耗时、Token、状态码）与场景结论。

- 真实端点：`https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions`
- 实测模型：`deepseek-v4.1-flash-1214`（百炼兼容模式下 DeepSeek 模型 ID 带日期后缀）
- 调用上限：`live-eval.js` 内置 20 次预算，超出即中止，不自动重试
- 回退策略：协议校验不通过或内容不匹配时**整条回退本地**，不产生半执行

## 记录格式

`dist/live-eval-host.txt` 每行一条 JSON：

```json
{ "task": "TASK-004", "scenario": "A", "input": "…", "phase": "…",
  "source": "在线适配器", "chainSource": "在线适配器", "rejected": "",
  "stage": "plan", "goal": "motion", "hypothesis": "motion_stops",
  "move": "design", "observations": ["…"], "n": 7,
  "meta": { "model": "…", "tokens": "…", "ms": "…", "status": "…" }, "text": "…" }
```

`meta` 为空表示本次没有真实调用（本地回退或离线），不是接入失败。

## 真实调用记录（2026-12-21 实测）

两次联调共消耗 7 次真实调用（预算 20 次内，external=0）。最新一轮的逐条原始记录在 `dist/live-eval-host.txt`，其中 4 次真实调用均 HTTP 200：

| 场景 | 输入摘要 | 链路 | 模型 | Token | 耗时 | 状态 | 结论 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A | 我猜只要一不点火，活塞肯定就停下来了 | 在线适配器 | deepseek-v4.1-flash-1214 | 572 | 0.64s | 200 | 返回合法 v2 设计（燃烧标记 → 同缸并排运动） |
| B | 活塞明明还在动，哪来的失火？ | 在线适配器 | deepseek-v4.1-flash-1214 | 575 | 1.20s | 200 | 返回合法 v2 设计 |
| D1 | 有点绕，我没太明白 | 在线适配器 | deepseek-v4.1-flash-1214 | 560 | 0.64s | 200 | `move=clarify`，追问观察 |
| A2 | 曲轴转一圈，活塞会上下几次？ | 普通助手 DeepSeek | deepseek-v4.1-flash-1214 | 1743 | 1.0s | 200 | 正向回答，无虚构零件/读数 |

场景 C / D2 / E / F 在真实模型下按设计回退本地（服务端未采用 / 校验未过），证明「非法或不合意输出整条丢弃」的保护在真实模型上同样生效，不属于接入失败。

## 结论

1. 百炼兼容端点参数兼容：`thinking:{type:"disabled"}`、`response_format:{type:"json_object"}` 实测均正常，无思考输出。
2. `/api/plan` 不再硬编码 DeepSeek 官方地址（`plan()` 改用 `upstream()` = `DEEPSEEK_API_URL` 或官方默认），配置百炼后两条链路都能真实调用。
3. 真实模型能产出合法 v2 教学设计与合法普通助手回复；候补的本地回退路径无副作用、无费用。
4. 密钥未出现在响应头、日志与 Git：`lesson.online.check.js` 断言 `X-ATOM-*` 观测头不含 `Authorization`，`.env` 被 `.gitignore` 排除。
5. 样本量小（7 次），不据此宣称准确率；界面与文档只标注「真实调用已联调」，不夸大理解能力。