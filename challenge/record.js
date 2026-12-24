export const labels = { yes: "能", no: "不能", unsure: "还不确定" };
export const prompts = {
  v12: "活塞还在动，能断定这缸有燃烧吗？",
  m01: "手动拨快分针，能证明腕表恢复走时吗？",
};
export const choices = {
  v12: {
    pin: "活塞销的位置",
    pulse: "整机做功总次数",
    burn: "该缸的燃烧标记与时序空槽",
  },
  m01: {
    hands: "分针到了新位置",
    seconds: "松手后小秒针仍在连续前进",
    reserve: "动力储备大于零",
  },
};
export const names = { v12: "十二缸发动机", m01: "机械腕表" };

export const reasons = {
  reserve: "动力储备大于零",
  motion: "松手后小秒针继续前进，擒纵持续释放",
  position: "分针曾被拨到新位置",
};
const source = {
  local: "本地提示",
  online: "在线 AI 选题",
  fallback: "本地回退",
};
export const describeAnswer = (x) =>
  x
    ? x.group +
      " 组 · " +
      reasons[x.reason] +
      (x.correct ? "（正确）" : "（需复核）")
    : "未作答";
export function sampleRows(s) {
  return [
    ["观察时长", (s.wallMs / 1000).toFixed(2) + " 秒"],
    [
      "剩余储备",
      s.reserveStart.toFixed(1) + " → " + s.reserveEnd.toFixed(1) + " 秒",
    ],
    ["小秒针转角", "+" + s.angle.toFixed(1) + "°"],
    ["擒纵释放", s.beats + " 次"],
  ];
}
export function buildRecord(state) {
  const t = state.transfer;
  const cards = ["v12", "m01"].map((model) => {
    const p = state[model],
      e = p.evidence;
    const rows = [
      ["首次判断", labels[p.first]],
      ["复答依据", choices[model][p.answer]],
    ];
    const details = [
      ["提示来源", p.sources.map((x) => source[x]).join("、") || "未用提示"],
      ["重试次数", p.retries + " 次"],
    ];
    if (p.mistakes.length)
      details.push(["首次误选", choices[model][p.mistakes[0]]]);
    if (model === "v12") {
      rows.push([
        e.n + " 缸 · 空槽 " + e.missing + "°",
        e.normalCount + " → " + e.count + " 次 / 720°",
      ]);
      if (p.prior)
        details.push([
          "加试前 · 7 缸",
          labels[p.prior.first] +
            " · " +
            (p.prior.independent ? "独立完成" : "已复核"),
        ]);
      e.angles.forEach((a, i) =>
        details.push([
          a + "° 销高 · 正常 / 失火",
          e.normal[i].toFixed(4) + " / " + e.failed[i].toFixed(4),
        ]),
      );
      details.push([
        e.neighbors.join("° → ") +
          "°" +
          (e.neighbors[0] > e.neighbors[1] ? " 跨零" : ""),
        "间隔 " + e.gap + "°",
      ]);
    } else {
      rows.push([
        "调时 +" + e.minutes + " 分 · 储备 " + e.reserve + " 秒",
        "上链 +" + e.added + " 秒",
      ]);
      details.push(
        ["松手后 " + e.elapsed.toFixed(1) + " 秒", e.beats + " 次释放"],
        ["小秒针转角", "+" + e.angle.toFixed(1) + "°"],
        ["采样剩余", e.remaining.toFixed(1) + " 秒"],
      );
      if (p.extra)
        details.push([
          "暂停加试",
          "储备 +" + Math.round(p.extra.added) + " 秒 · 时钟未推进",
        ]);
    }
    return {
      model,
      question: prompts[model],
      rows,
      details,
      status: p.independent
        ? "独立完成"
        : p.first === "no"
          ? "提示后完成"
          : "复核后改正",
    };
  });
  const status = t.skipped
    ? t.first
      ? "复答已跳过"
      : "已跳过"
    : !t.first.correct
      ? "复答后改正"
      : t.independent
        ? "独立题首次答对"
        : "首次答对 · 已看提示或加试";
  const rows = [["首次判断", describeAnswer(t.first)]];
  if (t.attempts > 1) rows.push(["最后复答", describeAnswer(t.latest)]);
  const details = [["作答次数", (t.attempts || 0) + " 次"]];
  for (const [name, s] of Object.entries(t.groups || {}))
    details.push([
      name + " 组 · " + (s.beats ? "走时" : "软件暂停"),
      sampleRows(s)
        .map((r) => r.join(" "))
        .join(" · "),
    ]);
  const next =
    t.skipped || !t.first.correct
      ? "保持储备大于零，比较暂停前后的小秒针。"
      : !state.v12.independent
        ? "换一个失火缸，找出时序中缺失的位置。"
        : "换一个气缸，检验做功总数相同时空槽是否改变。";
  return { cards, status, rows, details, next };
}
export function formatRecord(r) {
  const lines = (p) => [...p.rows, ...p.details].map((x) => x.join("　"));
  return [
    "ATOM · 双模型探究记录",
    ...r.cards.flatMap((p) => [
      p.model.toUpperCase() + " · " + p.question,
      p.status,
      ...lines(p),
    ]),
    "独立判断 · " + r.status,
    ...lines(r),
    "下一步　" + r.next,
    "仅记录本次教学模拟。",
  ].join("\n");
}
