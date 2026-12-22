// records.js — TASK-013 结构化实验记录（TASK-014 报告与 CSV 的数据源）
//
// 每个证据样本保留：实验编号、缸号、角度、工况、机械读数与事件。
// 明确区分两类值：
//   - source: "sample"  学生实际采样（实验内真实读数，本模块记录）
//   - source: "cycle"   整周期计算值（由 telemetry.cycle 在 TASK-014 导出时生成，
//                      每工况 0°–719° 共 720 行，本模块不存放）
// 只配对同缸同角：normal 与 misfire 样本在同一实验、同一缸块、同一角度
// （±1e-6）且销高一致时才形成对照对。换缸（isolate）隔离历史缸块，跨块
// 不配对。取消/过期采样标记 status 后不计入证据（移出对照对与统计）。
export function createRecords() {
  const sessions = [];
  let session = null;
  let block = 0;
  const round3 = (v) => Math.round(v * 1000) / 1000;
  const same = (a, b) => Math.abs(a - b) < 1e-6;

  function current() {
    return session;
  }
  function begin(spec = {}) {
    session = {
      id: "LAB-" + String(sessions.length + 1).padStart(2, "0"),
      createdAt: spec.time ?? Date.now(),
      goal: spec.goal ?? "",
      hypothesis: spec.hypothesis ?? "unknown",
      prediction: spec.prediction ?? "",
      target: spec.target ?? 0,
      ended: false,
      ops: [],
      samples: [],
      pairs: [],
      blocks: [{ id: 0, n: spec.target ?? 0, isolated: false }],
    };
    block = 0;
    sessions.push(session);
    return session.id;
  }
  function meta(patch = {}) {
    if (!session) return null;
    Object.assign(session, patch);
    return session;
  }
  // 换缸隔离历史：关闭当前缸块，后续样本进入新块，跨块不配对。
  function isolate(n) {
    if (!session) return null;
    if (session.blocks.at(-1)?.n === n) return session.blocks.at(-1);
    session.blocks.at(-1).isolated = true;
    block = session.blocks.length;
    session.blocks.push({ id: block, n, isolated: false });
    return session.blocks.at(-1);
  }
  function end() {
    if (session) session.ended = true;
  }
  function addOp(action, s = {}) {
    if (!session) return null;
    const op = {
      exp: session.id,
      t: Date.now(),
      action,
      n: s.target ?? session.target,
      angle: s.angle,
      condition: s.failed ? "misfire" : "normal",
    };
    session.ops.push(op);
    if (session.ops.length > 400) session.ops.splice(0, session.ops.length - 400);
    return op;
  }
  // s 为一次真实读数（lab.read 结果或 evidence 平铺），flatten 提取所需字段。
  function pick(s) {
    const t = s.telemetry || {};
    const ev = Array.isArray(s.events) ? s.events.find((e) => e.n === s.target) : null;
    return {
      n: s.n ?? s.target,
      angle: s.angle,
      condition: s.failed ? "misfire" : "normal",
      phase: s.phase,
      stroke: s.stroke,
      start: s.start,
      event: s.event ?? ev?.n,
      missing: s.missing ?? ev?.missing ?? false,
      pin: s.pin,
      displacement: s.displacement ?? t.displacement,
      velocity: s.velocity ?? t.velocity,
      exhaust: s.exhaust ?? t.exhaust,
      intake: s.intake ?? t.intake,
      count: s.count,
      gap: s.gap,
    };
  }
  function addSample(s, via = "guide") {
    if (!session) return null;
    const rec = {
      id: "S" + (session.samples.length + 1),
      exp: session.id,
      source: "sample",
      via,
      status: "kept",
      block: block,
      time: Date.now(),
      ...pick(s),
    };
    session.samples.push(rec);
    pairWith(rec);
    return rec;
  }
  function pairWith(rec) {
    if (rec.status !== "kept") return null;
    const mate = session.samples.find(
      (x) =>
        x.status === "kept" &&
        x.exp === rec.exp &&
        x.block === rec.block &&
        x.id !== rec.id &&
        x.n === rec.n &&
        x.condition !== rec.condition &&
        same(x.angle, rec.angle) &&
        Math.abs((x.pin ?? 0) - (rec.pin ?? 0)) < 1e-9,
    );
    if (!mate) return null;
    const pair = {
      exp: rec.exp,
      block: rec.block,
      n: rec.n,
      angle: round3(rec.angle),
      normal: rec.condition === "normal" ? rec.id : mate.id,
      failed: rec.condition === "misfire" ? rec.id : mate.id,
      valid: true,
    };
    session.pairs.push(pair);
    return pair;
  }
  // 取消/过期采样不计证据：从配对与统计中移除。
  function markStatus(id, status) {
    if (!session || !["cancelled", "expired"].includes(status)) return null;
    const rec = session.samples.find((x) => x.id === id);
    if (!rec) return null;
    rec.status = status;
    session.pairs = session.pairs.filter(
      (p) => p.normal !== id && p.failed !== id,
    );
    return rec;
  }
  // 观察起点标记：记录当前样本数，便于取消"未完成观察"的采样。
  function mark() {
    return session ? { index: session.samples.length, block } : null;
  }
  // 取消自标记以来仍未确认的采样（迟到/中断观察），不计入证据。
  function cancelSince(m = {}) {
    if (!session) return 0;
    let n = 0;
    for (const rec of session.samples.slice(m.index ?? 0)) {
      if (rec.status === "kept") {
        rec.status = "cancelled";
        n++;
      }
    }
    session.pairs = session.pairs.filter((p) => {
      const a = session.samples.find((x) => x.id === p.normal);
      const b = session.samples.find((x) => x.id === p.failed);
      return a?.status === "kept" && b?.status === "kept";
    });
    return n;
  }
  function stats() {
    if (!session) return null;
    const kept = session.samples.filter((x) => x.status === "kept");
    return {
      exp: session.id,
      kept: kept.length,
      cancelled: session.samples.filter((x) => x.status === "cancelled").length,
      expired: session.samples.filter((x) => x.status === "expired").length,
      pairs: session.pairs.length,
      cylinders: [...new Set(kept.map((x) => x.n))],
    };
  }
  function snapshot() {
    return { sessions: structuredClone(sessions), current: session ? session.id : null };
  }
  return {
    begin,
    meta,
    isolate,
    end,
    addOp,
    addSample,
    markStatus,
    mark,
    cancelSince,
    stats,
    snapshot,
    current,
  };
}