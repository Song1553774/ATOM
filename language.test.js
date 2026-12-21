// TASK-011 language regressions, grouped:
// 1 预测与否定  2 疑问与不确定  3 外观与位置  4 上下文指代  5 双缸条件  6 歧义与越界
// Assertions cover targets, actions, facts and forbidden behaviour, never a
// verbatim match of a whole reply.
import test, { describe } from "node:test";
import assert from "node:assert/strict";
import {
  hypothesisFor,
  designFromLegacy,
  parseTarget,
  validateDesign,
  planPreview,
} from "./lesson-protocol.js";
import { localPlan } from "./lesson.js";
import { coach, invalidCylinder } from "./tutor.js";
import {
  cylinderQuery,
  describeCylinder,
  overlapSegments,
  spanLength,
  splitByStrokes,
  strokeSpan,
  tangentPoints,
} from "./cylinders.js";
import { order } from "./engine.js";

const ctx = (over = {}) => ({ angle: 390, n: 1, topic: null, ...over });
test("跨周期只报告真实冲程切换", () => {
  const answer = describeCylinder(cylinderQuery("二缸排气时三缸在干什么"));
  assert.match(answer, /660°–720° 进气，0°–60° 进气，60°–120° 压缩（在 60° 处切换）/);
});
const lab = { target: 7, angle: 108 };
const motionCtx = (text) => ({
  text,
  stage: "predict",
  goal: "motion",
  prediction: "",
  hint: 0,
  attempts: [],
  lab,
});

describe("1 预测与否定", () => {
  test("没点火它肯定就停了 -> motion_stops，观察同缸燃烧与两相位销高", () => {
    const text = "没点火它肯定就停了";
    assert.equal(hypothesisFor(text, "unknown", "motion"), "motion_stops");
    const d = designFromLegacy(
      { n: 7, move: "design", goal: "motion" },
      motionCtx(text),
    );
    assert.equal(d.hypothesis, "motion_stops");
    assert.deepEqual(d.observations, ["combustion_marker", "piston_height"]);
    assert.equal(d.questionFocus, "evidence_of_combustion");
  });
  test("浏览器真实路径：compare 动作的停转预测同样验证同缸燃烧与两相位销高", () => {
    // localPlan("没点火它肯定就停了") 因“停了”走 compare 分支；观察项不得退回
    // paired_motion，必须与任务书一致落到 combustion_marker + piston_height。
    const plan = localPlan({
      text: "没点火它肯定就停了",
      lab,
      stage: "predict",
      goal: "motion",
    });
    assert.equal(plan.move, "compare");
    const d = designFromLegacy(plan, motionCtx("没点火它肯定就停了"));
    assert.equal(d.hypothesis, "motion_stops");
    assert.deepEqual(d.observations, ["combustion_marker", "piston_height"]);
  });
  test("不点火活塞也能动 -> 保留继续运动，不推断已理解动力来源", () => {
    const text = "不点火活塞也能动";
    assert.equal(hypothesisFor(text, "unknown", "motion"), "motion_continues");
    const d = designFromLegacy(
      { n: 7, move: "design", goal: "motion" },
      motionCtx(text),
    );
    assert.equal(d.hypothesis, "motion_continues");
    assert.deepEqual(d.observations, ["piston_height", "combustion_marker"]);
    assert.equal(d.questionFocus, "evidence_of_combustion");
    assert.ok(planPreview(d).hypothesis.includes("动"));
  });
  test("不点火时活塞照样还在动 -> motion_continues", () => {
    assert.equal(
      hypothesisFor("不点火时活塞照样还在动", "unknown", "motion"),
      "motion_continues",
    );
  });
  test("没点火，活塞不动了 -> motion_stops", () => {
    assert.equal(
      hypothesisFor("没点火，活塞不动了", "unknown", "motion"),
      "motion_stops",
    );
  });
  test("活塞会停 -> motion_stops", () => {
    assert.equal(hypothesisFor("活塞会停", "unknown", "motion"), "motion_stops");
  });
  test("活塞不会停 -> 否定不是断言", () => {
    assert.equal(hypothesisFor("活塞不会停"), "unknown");
  });
  test("还在动所以没失火 -> 先脉冲缺口再同缸燃烧标记", () => {
    const text = "它还动，所以根本没失火";
    assert.equal(
      hypothesisFor(text, "unknown", "motion"),
      "motion_proves_burn",
    );
    const d = designFromLegacy(
      { n: 7, move: "design", goal: "motion" },
      motionCtx(text),
    );
    assert.deepEqual(d.observations, ["pulse_timeline", "combustion_marker"]);
  });
  test("活塞还在动，但不能证明有燃烧 -> unknown", () => {
    assert.equal(
      hypothesisFor("活塞还在动，但不能证明有燃烧", "unknown", "motion"),
      "unknown",
    );
  });
  test("是曲轴在带动活塞 -> crank_drives_piston", () => {
    assert.equal(
      hypothesisFor("是曲轴在带动活塞", "unknown", "motion"),
      "crank_drives_piston",
    );
  });
  test("间隔变短了 -> rhythm_gap_shorter，观察后可用相邻事件纠正", () => {
    const text = "间隔变短了";
    assert.equal(
      hypothesisFor(text, "unknown", "rhythm"),
      "rhythm_gap_shorter",
    );
    const d = designFromLegacy(
      { n: 7, move: "design", goal: "rhythm" },
      { ...motionCtx(text), goal: "rhythm" },
    );
    assert.equal(d.hypothesis, "rhythm_gap_shorter");
    for (const id of d.observations)
      assert.ok(["event_gap", "adjacent_events"].includes(id), id);
    assert.equal(d.questionFocus, "gap_arithmetic");
    assert.ok(planPreview(d).why.includes("间隔"));
  });
  test("间隔变长了 -> rhythm_gap_doubles", () => {
    assert.equal(
      hypothesisFor("间隔变长了", "unknown", "rhythm"),
      "rhythm_gap_doubles",
    );
  });
  test("间隔不变 -> rhythm_unchanged", () => {
    assert.equal(
      hypothesisFor("间隔不变", "unknown", "rhythm"),
      "rhythm_unchanged",
    );
  });
  test("换一缸影响一样吗 -> 保持目标缸、repeat 目标、不虚构假设", () => {
    const text = "换一缸影响一样吗";
    const plan = localPlan({ text, lab, stage: "predict", goal: "motion" });
    assert.deepEqual(plan, { move: "repeat", goal: "repeat", n: 7 });
    const d = designFromLegacy(plan, { ...motionCtx(text), goal: "repeat" });
    assert.equal(d.goal, "repeat");
    assert.equal(d.n, 7);
    assert.equal(d.hypothesis, "unknown");
    assert.equal(validateDesign(d, motionCtx(text)).ok, true);
  });
  test("不同缸失火影响不同 -> fault_cylinder_specific", () => {
    assert.equal(
      hypothesisFor("不同缸失火影响不同", "unknown", "repeat"),
      "fault_cylinder_specific",
    );
  });
  test("哪一缸失火都一样 -> fault_local", () => {
    assert.equal(
      hypothesisFor("哪一缸失火都一样", "unknown", "repeat"),
      "fault_local",
    );
  });
});

describe("2 疑问与不确定", () => {
  for (const [text, goal] of [
    ["不点火活塞一定会停吗？", "motion"],
    ["不点火活塞不一定会停", "motion"],
    ["明明失火了，活塞怎么还在动？", "motion"],
    ["不点火就肯定会停吗", "motion"],
    ["间隔没有变短", "rhythm"],
    ["间隔并未缩短", "rhythm"],
    ["间隔没变长", "rhythm"],
    ["间隔会变成多少度", "rhythm"],
  ]) test(text, () => assert.equal(hypothesisFor(text, "unknown", goal), "unknown"));

  const questions = [
    "不点火会怎样",
    "不点火会怎么样",
    "不点火，活塞会不会停",
    "活塞会停吗",
    "不是曲轴带动的吧",
    "曲轴真的会带动它吗？",
    "间隔变短了吗",
    "换了缸影响一样吗",
    "我猜可能不是失火",
    "说不准会不会停",
    "想看间隔变化",
    "为什么活塞还在动",
  ];
  test("问题与不确定一律不是断言", () => {
    for (const q of questions)
      assert.equal(hypothesisFor(q, "unknown", "motion"), "unknown", q);
  });
  test("会怎样/会不会/能不能 都是问题，不落成停转预测", () => {
    for (const q of ["不点火会怎样", "活塞会不会停", "不点火还能不能动"])
      assert.equal(hypothesisFor(q, "unknown", "motion"), "unknown", q);
  });
  test("反问式否定仍是断言，不因带问号退化成 unknown", () => {
    assert.equal(
      hypothesisFor("活塞明明还在动，哪来的失火？", "unknown", "motion"),
      "motion_proves_burn",
    );
    assert.equal(
      hypothesisFor("它还在转，怎么可能失火？", "unknown", "motion"),
      "motion_proves_burn",
    );
  });
});

describe("3 外观与位置", () => {
  test("活塞下面那根斜着的杆子有什么用 -> 连杆，不是活塞", () => {
    const r = coach("活塞下面那根斜着的杆子有什么用", ctx());
    assert.equal(r.topic, "rod");
    assert.ok(r.answer.startsWith("连杆"));
    assert.ok(r.answer.includes("曲柄销") || r.answer.includes("摆动"));
  });
  test("连杆有什么作用 -> rod", () => {
    assert.equal(coach("连杆有什么作用", ctx()).topic, "rod");
  });
  test("这个凸轮轴是干什么的 -> 涉及气门", () => {
    assert.ok(coach("这个凸轮轴是干什么的", ctx()).answer.includes("气门"));
  });
  test("飞轮是干嘛的 -> 动能与波动", () => {
    const r = coach("飞轮是干嘛的", ctx());
    assert.equal(r.topic, "fly");
    assert.ok(/(动能|波动)/.test(r.answer));
  });
  test("它现在在干什么 -> 当前缸冲程", () => {
    assert.match(coach("它现在在干什么", ctx({ topic: "spring" })).answer, /进气/);
  });
  test("它是什么材料？ -> 返回该零件材质", () => {
    const r = coach("它是什么材料？", ctx({ topic: "rod" }));
    assert.ok(r.answer.includes("连杆"));
    assert.ok(r.answer.includes("合金钢"));
  });
  test("活塞往下走的时候在干什么 -> 做功/进气对照", () => {
    const r = coach("活塞往下走的时候在干什么", ctx());
    assert.deepEqual(r.contrast, ["做功", "进气"]);
    assert.ok(r.answer.includes("进气"));
  });
  test("怎么工作的 -> 四冲程列表", () => {
    const r = coach("怎么工作的", ctx());
    assert.deepEqual(r.lesson, ["进气", "压缩", "做功", "排气"]);
  });
  test("谁把它压下去 -> 凸轮", () => {
    assert.equal(coach("谁把它压下去", ctx()).topic, "cam");
  });
  test("怎么做功的 -> 解释且不触发指令", () => {
    const r = coach("怎么做功的", ctx());
    assert.equal(r.tool, undefined);
    assert.ok(r.answer.includes("活塞"));
  });
});

describe("4 上下文指代", () => {
  test("先问连杆，再点飞轮问它有什么用 -> 回答飞轮", () => {
    const first = coach("连杆有什么用", ctx());
    assert.equal(first.topic, "rod");
    assert.ok(coach("它有什么用", ctx({ topic: "rod" })).answer.includes("连杆"));
    const fly = coach("它有什么用", ctx({ topic: "fly" }));
    assert.ok(fly.answer.includes("飞轮"));
    assert.ok(fly.answer.includes("动能"));
  });
  test("它有什么用 跟随最近点选的零件", () => {
    for (const [t, word] of [
      ["fly", "飞轮"],
      ["piston", "活塞"],
      ["spring", "弹簧"],
      ["crank", "曲轴"],
    ]) {
      assert.ok(coach("它有什么用", ctx({ topic: t })).answer.includes(word), t);
    }
  });
  test("这个呢 -> 沿用当前话题", () => {
    assert.ok(coach("这个呢", ctx({ topic: "crank" })).answer.includes("曲轴"));
  });
  test("刚才那个是干什么的 -> 沿用上次话题", () => {
    assert.ok(coach("刚才那个是干什么的", ctx({ topic: "piston" })).answer.includes("活塞"));
  });
  test("那个大圆盘是干什么的 -> 按外观识别飞轮", () => {
    assert.equal(coach("那个大圆盘是干什么的", ctx()).topic, "fly");
  });
  test("没有话题的代词 -> 不虚构答案", () => {
    const r = coach("它有什么用", ctx({ topic: null }));
    assert.ok(r.answer.includes("无法判断"));
    assert.equal(r.topic, undefined);
  });
  test("点选后的零件提问返回本地资料", () => {
    const r = coach("这个零件有什么用", ctx({ topic: "cam" }));
    assert.ok(r.answer.includes("凸轮"));
  });
  test("带材质问法的指代仍落到当前零件", () => {
    const r = coach("它是用什么做的", ctx({ topic: "fly" }));
    assert.ok(r.answer.includes("钢"));
  });
  test("指代与具体名称同时出现时以具体名称为准", () => {
    const r = coach("它（连杆）是干什么的？", ctx({ topic: "spring" }));
    assert.ok(r.answer.includes("连杆"));
  });
  test("指代到整机部件时说明传动关系", () => {
    const r = coach("这个传动带连着谁", ctx({ topic: "belt" }));
    assert.ok(/带轮|皮带/.test(r.answer));
  });
});

describe("5 双缸条件", () => {
  test("解析 一缸进气时七缸在干什么", () => {
    assert.deepEqual(cylinderQuery("一缸进气的时候七缸在干什么"), {
      a: 1,
      aStroke: 2,
      b: 7,
      mode: "what",
    });
  });
  test("一缸进气期间七缸：360-420 排气，420-540 进气", () => {
    const segs = splitByStrokes(strokeSpan(1, 2), 7);
    assert.deepEqual(segs, [
      { start: 360, end: 420, stroke: 1 },
      { start: 420, end: 540, stroke: 2 },
    ]);
  });
  test("一缸进气时七缸也能进气吗 -> 420-540 重叠 120°", () => {
    const q = cylinderQuery("一缸进气时七缸也能进气吗");
    assert.deepEqual(q, { a: 1, aStroke: 2, b: 7, bStroke: 2, mode: "can" });
    const overlap = overlapSegments(strokeSpan(1, 2), strokeSpan(7, 2));
    assert.equal(spanLength(overlap), 120);
    assert.deepEqual(overlap, [{ start: 420, end: 540 }]);
    assert.ok(describeCylinder(q).includes("会"));
  });
  test("二缸进气时七缸也能进气吗 -> 无重叠", () => {
    const q = cylinderQuery("二缸进气时七缸也能进气吗");
    assert.equal(q.mode, "can");
    assert.equal(spanLength(overlapSegments(strokeSpan(2, 2), strokeSpan(7, 2))), 0);
    assert.equal(tangentPoints(strokeSpan(2, 2), strokeSpan(7, 2)).length, 0);
    assert.ok(describeCylinder(q).includes("不会"));
  });
  test("三缸进气时七缸也能进气吗 -> 仅 600° 相切", () => {
    assert.deepEqual(
      tangentPoints(strokeSpan(3, 2), strokeSpan(7, 2)),
      [600],
    );
    assert.ok(describeCylinder(cylinderQuery("三缸进气时七缸也能进气吗")).includes("600"));
  });
  test("十缸做功时一缸在干什么 -> 跨周期回绕", () => {
    const q = cylinderQuery("十缸做功时一缸在干什么");
    assert.deepEqual(q, { a: 10, aStroke: 0, b: 1, mode: "what" });
    const segs = splitByStrokes(strokeSpan(10, 0), 1);
    assert.deepEqual(segs, [
      { start: 660, end: 720, stroke: 3 },
      { start: 0, end: 120, stroke: 0 },
    ]);
  });
  test("十缸做功时一缸也能做功吗 -> 跨周期重叠 120°", () => {
    const overlap = overlapSegments(strokeSpan(10, 0), strokeSpan(1, 0));
    assert.equal(spanLength(overlap), 120);
    assert.ok(describeCylinder(cylinderQuery("十缸做功时一缸也能做功吗")).includes("会"));
  });
  test("一缸做功时七缸在干什么 -> 0-60 压缩，60-180 做功", () => {
    assert.deepEqual(splitByStrokes(strokeSpan(1, 0), 7), [
      { start: 0, end: 60, stroke: 3 },
      { start: 60, end: 180, stroke: 0 },
    ]);
  });
  test("答复注明角度基准", () => {
    const r = describeCylinder(cylinderQuery("一缸进气时七缸在干什么"));
    assert.ok(r.includes("曲轴转角"));
    assert.ok(r.includes("全局 0°"));
  });
  test("非法缸号不参与双缸解析", () => {
    assert.equal(cylinderQuery("十六缸做功时一缸在干什么"), null);
    assert.equal(cylinderQuery("13缸进气时1缸在干什么"), null);
    assert.equal(cylinderQuery("比较1和7缸"), null);
  });
  test("双缸解析对换行与标点不敏感", () => {
    const q = cylinderQuery("1缸进气的时候，7缸在干什么？");
    assert.deepEqual(q, { a: 1, aStroke: 2, b: 7, mode: "what" });
  });
  test("普通助手直接回答双缸事实，不触发工具", () => {
    const r = coach("一缸进气的时候七缸在干什么", ctx());
    assert.equal(r.tool, undefined);
    assert.ok(r.answer.includes("排气"));
    assert.ok(r.answer.includes("进气"));
  });
});

describe("6 歧义与越界", () => {
  test("换一缸/换一个缸 -> 保留当前目标缸", () => {
    assert.equal(parseTarget("换一缸影响一样吗", 7), 7);
    assert.equal(parseTarget("换一个缸", 11), 11);
  });
  test("换到一号缸 -> 明确的缸号仍生效", () => {
    assert.equal(parseTarget("换到一号缸", 7), 1);
    assert.equal(parseTarget("换成3号缸", 9), 3);
  });
  test("换到十三号缸 -> 非法", () => {
    assert.equal(parseTarget("换到十三号缸", 7), null);
  });
  test("invalidCylinder 只拒绝非法缸号", () => {
    assert.equal(invalidCylinder("查看十三缸活塞"), true);
    assert.equal(invalidCylinder("一缸进气时七缸在干什么"), false);
    assert.equal(invalidCylinder("看0号缸"), true);
  });
  test("普通助手拒绝越界缸号", () => {
    assert.ok(coach("查看十三缸活塞", ctx()).answer.includes("无法确认"));
  });
  test("比较1和7缸 -> 走 compare 指令", () => {
    const r = coach("比较1和7缸", ctx());
    assert.deepEqual(r.tool, { action: "compare", a: 1, b: 7 });
  });
  test("六缸和七缸有什么不同 -> 也走 compare 指令", () => {
    const r = coach("六缸和七缸有什么不同", ctx());
    assert.deepEqual(r.tool, { action: "compare", a: 6, b: 7 });
  });
  test("功率问题 -> 边界说明，不虚构读数", () => {
    const r = coach("这台车多少马力", ctx());
    assert.ok(r.answer.includes("无法"));
    assert.equal(r.tool, undefined);
  });
  test("不点火会怎样 -> 本地计划仍进实验，假设 unknown", () => {
    const plan = localPlan({ text: "不点火会怎样", lab, stage: "predict", goal: "motion" });
    assert.equal(plan.move, "design");
    assert.equal(plan.n, 7);
    const d = designFromLegacy(plan, motionCtx("不点火会怎样"));
    assert.equal(d.hypothesis, "unknown");
    assert.equal(validateDesign(d, motionCtx("不点火会怎样")).ok, true);
  });
  test("单缸话题不得被双缸解析劫持", () => {
    const q = cylinderQuery("活塞在做功时在干什么");
    assert.equal(q, null);
  });
  test("未知问题 -> 明确无法判断而非乱答", () => {
    const r = coach("这台发动机的扭矩曲线是什么", ctx());
    assert.ok(/无法/.test(r.answer));
    assert.equal(r.tool, undefined);
  });
  test("对冲程名的同义改写（工作=做功）可解析", () => {
    assert.equal(cylinderQuery("一缸工作的时候七缸在干什么").aStroke, 0);
  });
});
