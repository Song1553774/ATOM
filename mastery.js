// Scores come from the local model and quiz controls. Only enumerated choices
// become part of the longitudinal record, never free text or an ungraded guess.
const skills = {
  motion: [
    "活塞运动",
    "V12",
    ["motion"],
    { stops: "活塞会停", moving: "还会动" },
  ],
  rhythm: [
    "做功间隔",
    "V12",
    ["rhythm", "fault", "defense"],
    { 60: "60°", 120: "120°", 180: "180°" },
  ],
  repeat: [
    "换缸对比",
    "V12",
    ["repeat"],
    {
      gap_only: "只有位置变化",
      count_gap: "次数和间隔也变",
      nothing: "都不变",
    },
  ],
  location: [
    "失火定位",
    "V12",
    ["fault"],
    Object.fromEntries(
      Array.from({ length: 12 }, (_, i) => [i + 1, i + 1 + " 缸"]),
    ),
  ],
  height: [
    "同角度销高",
    "V12",
    ["defense"],
    { same: "相同", higher: "升高", lower: "降低" },
  ],
  beat: ["擒纵释放", "M01", ["watch"], { 1: "一次", 2: "两次", 5: "五次" }],
  sequence: [
    "拆装顺序",
    "M01",
    ["train"],
    { screws: "固定螺钉", plates: "夹板", train: "轮系" },
  ],
};
const routes = {
  motion: ["失火后活塞还动吗？", "比较两个相位的销高和燃烧标记。"],
  rhythm: ["做功间隔怎么变？", "换一缸，量出缺口两侧有效脉冲的距离。"],
  repeat: ["换缸之后，什么变了？", "比较两次失火的位置、次数和最大间隔。"],
  fault: ["找出缺失的做功脉冲", "采集新一轮脉冲，先定位空槽再计算间隔。"],
  defense: ["同角度对照实验", "对齐正常和失火样本，用销高和做功时序作答。"],
  watch: [
    "一次往返，释放几次？",
    "观察摆轮微距，逐步数出一次往返中的释放次数。",
  ],
  train: ["机芯拆装训练", "从固定螺钉开始，拆开机芯后按相反顺序装回。"],
};
const status = { retry: "需复习", help: "需独立验证", solo: "独立答对" };
function valid(a) {
  if (
    !a ||
    !Object.hasOwn(skills, a.skill) ||
    typeof a.skill !== "string" ||
    typeof a.outcome !== "string" ||
    !Object.hasOwn(status, a.outcome)
  )
    return false;
  const [, model, , choices] = skills[a.skill];
  return (
    (model === "M01"
      ? a.n == null
      : Number.isInteger(a.n) && a.n >= 1 && a.n <= 12) &&
    (a.choice === undefined ||
      (typeof a.choice === "string" && Object.hasOwn(choices, a.choice)))
  );
}
export function masteryStore(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS progress(
 memory_id INTEGER PRIMARY KEY REFERENCES memory(id) ON DELETE CASCADE,
 total INTEGER NOT NULL, errors INTEGER NOT NULL, independent INTEGER NOT NULL, streak INTEGER NOT NULL,
 outcome TEXT NOT NULL, mistake TEXT, cylinder INTEGER);`);
  const rows =
    db.prepare(`SELECT m.id,m.topic skill,m.updated,p.total,p.errors,p.independent,p.streak,p.outcome,p.mistake,p.cylinder
 FROM memory m JOIN progress p ON m.id=p.memory_id WHERE owner=? ORDER BY updated DESC,m.id DESC`);
  function read(owner) {
    return rows
      .all(owner)
      .map((r) => ({
        ...r,
        label: skills[r.skill][0],
        level: r.streak >= 2 ? "已掌握" : status[r.outcome],
      }));
  }
  function grade(owner, attempts) {
    if (
      !Array.isArray(attempts) ||
      !attempts.length ||
      attempts.length > 2 ||
      !attempts.every(valid) ||
      new Set(attempts.map((a) => a.skill)).size !== attempts.length
    )
      return 400;
    const prior = read(owner);
    db.exec("BEGIN IMMEDIATE");
    try {
      for (const { skill, n, outcome, choice } of attempts) {
        const [name, model, , choices] = skills[skill];
        const old = prior.find((s) => s.skill === skill);
        const total = (old?.total ?? 0) + 1,
          errors = (old?.errors ?? 0) + Number(outcome === "retry"),
          independent = (old?.independent ?? 0) + Number(outcome === "solo"),
          streak = outcome === "solo" ? (old?.streak ?? 0) + 1 : 0;
        const mistake =
          outcome === "retry"
            ? (choices[choice] ?? null)
            : (old?.mistake ?? null);
        const subject = skill === "rhythm" ? "单缸失火 · 最大做功间隔题" : name;
        const text =
          subject +
          (n ? " · " + n + " 缸" : "") +
          " · " +
          (streak >= 2 ? "已掌握" : status[outcome]) +
          (mistake && !streak ? " · 上次错选" + mistake : "");
        const { id } = db
          .prepare(
            `INSERT INTO memory(owner,kind,model,topic,text,updated) VALUES(?,'review',?,?,?,?)
      ON CONFLICT(owner,kind,model,topic) DO UPDATE SET text=excluded.text,updated=excluded.updated RETURNING id`,
          )
          .get(owner, model, skill, text, Date.now());
        db.prepare(
          "INSERT OR REPLACE INTO progress VALUES(?,?,?,?,?,?,?,?)",
        ).run(
          id,
          total,
          errors,
          independent,
          streak,
          outcome,
          mistake,
          n ?? null,
        );
      }
      db.exec("COMMIT");
      return 200;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  return { read, grade };
}
export function candidates(records) {
  const priority = { retry: 0, help: 1, solo: 2 };
  const pending = records
    .filter((x) => x.streak < 2)
    .sort(
      (a, b) =>
        priority[a.outcome] - priority[b.outcome] ||
        b.errors - a.errors ||
        b.updated - a.updated,
    );
  const best = pending[0];
  if (!best) return [];
  return pending
    .filter((x) => x.outcome === best.outcome && x.errors === best.errors)
    .flatMap((x) => {
      const { skill, mistake, outcome, cylinder, level } = x;
      const [name, model, options] = skills[skill];
      const reason =
        name +
        " · " +
        (mistake && outcome !== "solo" ? "上次错选" + mistake + " · " : "") +
        (outcome === "solo" ? "再独立验证一次" : level);
      return options.map((route) => ({
        skill,
        route,
        model,
        reason,
        title: routes[route][0],
        hint: routes[route][1],
        cylinder,
      }));
    });
}

// Let the tutor choose only an eligible experiment, never an answer or command.
export async function planPractice(choices, endpoint, key, send = fetch) {
  if (!key || !choices.length) return null;
  const res = await send(endpoint, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(12000),
    redirect: "error",
    body: JSON.stringify({
      model: process.env.DEEPSEEK_MODEL || "deepseek-flash",
      thinking: { type: "disabled" },
      temperature: 0.1,
      max_tokens: 190,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "你是机械实验导师。依据学生上次错选或待验证的知识点，从候选实验中选一项。只返回 JSON，index 为候选的数字编号，hint 用中文给出一句具体观察方法，限45字。不要给答案、数字、分数、指令或虚构操作。",
        },
        {
          role: "user",
          content: JSON.stringify({
            experiments: choices.map(({ title, reason, hint }, index) => ({
              index,
              title,
              reason,
              observation: hint,
            })),
          }),
        },
      ],
    }),
  });
  if (!res.ok) return null;
  const reply = (await res.json()).choices?.[0];
  if (reply?.finish_reason !== "stop") return null;
  const { index, hint } = JSON.parse(reply.message.content);
  if (
    !Number.isInteger(index) ||
    !choices[index] ||
    typeof hint !== "string" ||
    hint.trim().length < 5 ||
    hint.length > 64 ||
    /[0-9<>°]|答案是|次释放|释放两次/.test(hint)
  )
    return null;
  return { ...choices[index], hint: hint.trim(), online: true };
}
