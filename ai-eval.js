// Observability for real model calls. This module never reads, writes or logs
// the API key: it only records what a response already returned. Keeping this
// in one place lets both /api/plan and /api/lesson share the same meta shape.
const logPath = () => process.env.ATOM_EVAL_LOG || "dist/ai-eval-host.txt";

// Extract usage facts from a chat-completions JSON body. Absent fields default
// to safe values so callers can still observe round-trip time and status.
export function usageOf(json) {
  if (!json || typeof json !== "object" || Array.isArray(json)) return {};
  const usage = json.usage;
  const choice = Array.isArray(json.choices) ? json.choices[0] : null;
  const prompt = Number(usage?.prompt_tokens) || 0;
  const completion = Number(usage?.completion_tokens) || 0;
  return {
    model: typeof json.model === "string" ? json.model : "",
    finishReason: choice?.finish_reason ?? "",
    promptTokens: prompt,
    completionTokens: completion,
    totalTokens: Number(usage?.total_tokens) || prompt + completion,
  };
}

// Combine a fetch Response, wall-clock timing and an optional parsed body.
export function observe(res, startedAt, json = null) {
  return {
    status: res?.status ?? 0,
    ms: Date.now() - startedAt,
    ...usageOf(json),
  };
}

// One stable JSON line per real call. Never include Authorization or the key.
export function recordLine(entry) {
  return JSON.stringify({ t: new Date().toISOString(), ...entry });
}

export async function appendRecord(entry, file = logPath()) {
  const fs = await import("node:fs/promises");
  const slash = Math.max(file.lastIndexOf("/"), file.lastIndexOf("\\"));
  if (slash > 0) {
    const dir = file.slice(0, slash);
    await fs.mkdir(dir, { recursive: true }).catch(() => {});
  }
  await fs.appendFile(file, recordLine(entry) + "\n", "utf8").catch(() => {});
}

// Write an observation onto a ServerResponse as X-ATOM-* custom headers. The
// response body stays unchanged so protocol validation and tests are intact.
export function headerSet(res, meta = {}) {
  const total = Number(meta.totalTokens) || 0;
  if (meta.model) res.setHeader("X-ATOM-Model", String(meta.model).slice(0, 60));
  if (total > 0) res.setHeader("X-ATOM-Tokens", String(total));
  res.setHeader("X-ATOM-Ms", String(Number(meta.ms) || 0));
  res.setHeader("X-ATOM-Status", String(Number(meta.status) || 0));
  return res;
}