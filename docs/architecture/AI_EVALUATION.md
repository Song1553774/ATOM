# AI 评估记录（TASK-004 真实调用）

最后更新：2026-12-21 · 真实上游：阿里云百炼 DashScope OpenAI 兼容端点

## 说明

本文记录 TASK-004 真实模型调用证据。密钥不在此处、不进 Git、不进日志、不进响应头；这里只记录模型回复本身带回的可观测事实（模型名、耗时、Token、状态码）与场景结论。

- 真实端点：`https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions`
- 实测模型：`deepseek-v4.1-flash-1214`（百炼兼容模式下 DeepSeek 模型 ID 带日期后缀）
- 调用上限：`live-eval.js` 内置 20 次预算标记，脚本在请求后核对浏览器计数，不能保证上游硬限额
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

**独立复核**　空 meta 仅表示缺少可用观测值。上游失败或校验拒绝也可能缺失。原报告称两轮 7 次，现有材料不足以独立核实总调用数和费用。external=0 只描述浏览器侧。详细问题见 [TASK-004 复核](../handoff/TASK-004.md)。

## 真实调用记录（2026-12-21 实测）

两次联调共消耗 7 次真实调用（预算 20 次内，external=0）。最新一轮的逐条原始记录在 `dist/live-eval-host.txt`，其中 4 次真实调用均 HTTP 200：

| 场景 | 输入摘要 | 链路 | 模型 | Token | 耗时 | 状态 | 结论 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A | 我猜只要一不点火，活塞肯定就停下来了 | 在线适配器 | deepseek-v4.1-flash-1214 | 572 | 0.64s | 200 | 返回合法 v2 设计（燃烧标记 → 同缸并排运动） |
| B | 活塞明明还在动，哪来的失火？ | 在线适配器 | deepseek-v4.1-flash-1214 | 575 | 1.20s | 200 | 返回合法 v2 设计 |
| D1 | 有点绕，我没太明白 | 在线适配器 | deepseek-v4.1-flash-1214 | 560 | 0.64s | 200 | `move=clarify`，追问观察 |
| A2 | 曲轴转一圈，活塞会上下几次？ | 普通助手 DeepSeek | deepseek-v4.1-flash-1214 | 1743 | 1.0s | 未单列 | 正向回答，无虚构零件/读数 |

C、D2、E 记录为服务端未采用，无法仅据此定位上游失败原因。F 为本地能力边界检查。A、B 相同假设与计划，D1、D2 重复澄清。现有证据支持接入成功，尚未证明真实模型能针对这些误解调整教学或完成实际对照。
