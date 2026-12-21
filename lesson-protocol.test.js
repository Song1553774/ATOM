import test from "node:test";
import assert from "node:assert/strict";
import { createExperiment } from "./experiment.js";
import { order } from "./engine.js";
import {
  VERSION,
  adjacentFrom,
  compareCylinders,
  designFromLegacy,
  gradeFocus,
  observationIds,
  parseTarget,
  planPreview,
  providerRequest,
  questionFor,
  transferFor,
  validateDesign,
  hypothesisFor,
} from "./lesson-protocol.js";
import { decide, decideDesign, localPlan } from "./lesson.js";

const lab = createExperiment();
lab.command({ action: "open" });
const base = {
  text: "第七缸不点火，活塞会停吗",
  stage: "predict",
  goal: "motion",
  prediction: "",
  hint: 0,
  attempts: [],
  lab: lab.read(108),
};
const good = {
  version: VERSION,
  goal: "motion",
  n: 7,
  hypothesis: "motion_stops",
  observations: ["combustion_marker", "piston_height"],
  move: "design",
  questionFocus: "evidence_of_combustion",
};

test("online predictions cannot omit or invert required motion evidence", async () => {
  for (const [text, hypothesis, observations] of [
    ["没点火它肯定就停了", "motion_stops", ["combustion_marker", "piston_height"]],
    ["还在动说明没失火", "motion_proves_burn", ["pulse_timeline", "combustion_marker"]],
    ["不点火活塞也能动", "motion_continues", ["piston_height", "combustion_marker"]],
  ]) {
    const ctx = { ...base, text };
    const plan = { ...good, hypothesis, observations };
    const run = patch => decideDesign(ctx, async () => ({ ...plan, ...patch }), new AbortController().signal);
    assert.equal((await run({})).source, "模拟模型");
    for (const patch of [{ observations: ["paired_motion", "piston_height"] }, { hypothesis: "unknown" }]) {
      const result = await run(patch);
      assert.equal(result.source, "本地回退");
      assert.deepEqual(result.design.observations, observations);
    }
  }
});

test("legacy three-field plan stays strictly validated", async () => {
  const plan = { n: 7, move: "compare", goal: "motion" };
  const run = (answer) =>
    decide(
      { ...base, stage: "review" },
      () => answer,
      new AbortController().signal,
    );
  assert.equal((await run(plan)).source, "模拟模型");
  for (const bad of [{ ...plan, code: "x" }, { ...plan, gap: 0 }])
    assert.equal((await run(bad)).source, "本地回退");
});

test("versioned design accepts a complete plan", () => {
  const checked = validateDesign(good, base);
  assert.equal(checked.ok, true);
  assert.deepEqual(checked.plan.observations, good.observations);
  assert.notEqual(checked.plan.observations, good.observations);
});

test("versioned design rejects every malformed field", () => {
  const cases = [
    [{ ...good, code: "run" }, "字段集合不符"],
    [{ ...good, version: 1 }, "协议版本不符"],
    [{ ...good, goal: "power" }, "未知探究目标"],
    [{ ...good, move: "run" }, "未知教学动作"],
    [{ ...good, hypothesis: "guess" }, "未知学生假设"],
    [{ ...good, questionFocus: "score" }, "未知追问方向"],
    [{ ...good, n: 13 }, "缸号越界"],
    [{ ...good, n: 7.5 }, "缸号越界"],
    [{ ...good, n: 5 }, "缸号与提问不一致"],
    [{ ...good, observations: [] }, "观察数量越界"],
    [
      { ...good, observations: [...observationIds.slice(0, 4)] },
      "观察数量越界",
    ],
    [
      { ...good, observations: ["combustion_marker", "combustion_marker"] },
      "观察重复",
    ],
    [{ ...good, observations: ["teleport"] }, "未知观察"],
    [
      { ...good, goal: "motion", observations: ["event_gap"] },
      "观察与探究目标不匹配",
    ],
    [{ ...good, move: "transfer" }, "换缸验证阶段不符"],
    [{ ...good, move: "limits" }, "能力边界须配边界追问"],
    [{ ...good, move: "clarify" }, "澄清须配澄清追问"],
    [
      { ...good, questionFocus: "limits" },
      "追问方向与动作冲突",
    ],
    [null, "不是对象"],
    [[], "不是对象"],
  ];
  for (const [plan, reason] of cases) {
    const checked = validateDesign(plan, base);
    assert.equal(checked.ok, false, reason);
    assert.equal(checked.reason, reason);
  }
});

test("legacy moves convert into valid, goal-consistent designs", () => {
  for (const move of [
    "design",
    "compare",
    "rhythm",
    "repeat",
    "explain",
    "hint",
    "transfer",
    "limits",
    "clarify",
  ]) {
    const plan = localPlan({
      ...base,
      text: move === "transfer" ? "曲轴带动活塞" : "第七缸失火",
      stage: "review",
    });
    const design = designFromLegacy({ ...plan, move }, {
      ...base,
      stage: "review",
      text: "第七缸失火",
    });
    assert.equal(design.version, VERSION);
    assert.equal(validateDesign(design, { ...base, stage: "review", text: "第七缸失火" }).ok, true, move);
  }
});

test("same context, two legal designs produce different observation orders", async () => {
  const a = {
    ...good,
    observations: ["combustion_marker", "piston_height"],
    questionFocus: "evidence_of_combustion",
  };
  const b = {
    ...good,
    observations: ["piston_height", "paired_motion"],
    move: "compare",
    questionFocus: "motion_source",
  };
  const first = await decideDesign(base, () => a);
  const second = await decideDesign(base, () => b);
  assert.deepEqual(first.design.observations, a.observations);
  assert.deepEqual(second.design.observations, b.observations);
  assert.notEqual(first.design.questionFocus, second.design.questionFocus);
  assert.notDeepEqual(
    planPreview(first.design).steps,
    planPreview(second.design).steps,
  );
});

test("design decision discards the whole answer on any invalid field", async () => {
  const rejected = await decideDesign(base, () => ({ ...good, observations: ["teleport"] }));
  assert.equal(rejected.source, "本地回退");
  assert.equal(rejected.rejected, "未知观察");
  assert.equal(validateDesign(rejected.design, base).ok, true);
  const legacy = await decideDesign(
    { ...base, stage: "review" },
    () => ({ n: 7, move: "compare", goal: "motion" }),
  );
  assert.equal(legacy.source, "模拟模型");
  assert.equal(legacy.design.version, VERSION);
});

test("design decision times out, aborts and survives provider errors", async () => {
  const slow = await decideDesign(base, () => new Promise(() => {}), undefined, 25);
  assert.equal(slow.source, "本地回退");
  assert.equal(slow.rejected, "超时或已取消");
  const boom = await decideDesign(base, () => {
    throw Error("upstream");
  });
  assert.equal(boom.source, "本地回退");
  const controller = new AbortController();
  const aborted = decideDesign(
    base,
    (_, signal) =>
      new Promise((_, reject) => {
        signal.addEventListener("abort", () => reject(Error("aborted")));
        controller.abort();
      }),
  );
  assert.equal((await aborted).source, "本地回退");
  const none = await decideDesign(base, null);
  assert.equal(none.source, "离线引导");
});

test("provider request carries enums only and no privileged fields", () => {
  const request = providerRequest({
    ...base,
    text: "x".repeat(400),
    observed: ["event_gap", "pulse_timeline", "event_gap"],
    lab: { ...base.lab, angle: 108.4 },
  });
  assert.equal(request.version, VERSION);
  assert.equal(request.text.length, 200);
  assert.equal(request.lab.angle, 108);
  assert.deepEqual(request.observed, ["event_gap", "pulse_timeline", "event_gap"]);
  for (const key of ["key", "endpoint", "model", "system", "url", "commands"])
    assert.equal(Object.hasOwn(request, key), false);
  assert.equal(Object.hasOwn(request, "lab"), true);
  assert.equal(Object.hasOwn(request.lab, "events"), false);
  assert.ok(request.schema.observations.includes("paired_motion"));
  assert.equal(request.schema.move.length, 9);
});

test("student-facing preview and questions cover every enum", () => {
  for (const focus of [
    "evidence_of_combustion",
    "motion_source",
    "gap_arithmetic",
    "transfer_difference",
    "limits",
    "clarify",
  ]) {
    const q = questionFor(focus);
    assert.ok(q.text.length > 4);
    assert.ok(q.options.length >= 2);
    for (const option of q.options) {
      assert.equal(typeof option.id, "string");
      assert.ok(option.label.length > 0);
    }
  }
  const preview = planPreview(
    designFromLegacy({ n: 7, move: "design", goal: "motion" }, { ...base, text: "活塞会停" }),
  );
  assert.equal(preview.steps.length, 2);
  assert.ok(preview.why.includes("活塞"));
  assert.equal(hypothesisFor("活塞肯定停了"), "motion_stops");
  assert.equal(hypothesisFor("它还动，所以根本没失火"), "motion_proves_burn");
  assert.equal(parseTarget("换到一号缸", 7), 1);
  assert.equal(parseTarget("换到十三号缸", 7), null);
});

// R1-1: adjacent events come from the timeline, never from one-sided gap arithmetic.
test("adjacent valid events match the real timeline for all twelve cylinders", () => {
  const lab = createExperiment();
  lab.command({ action: "open" });
  for (const n of order) {
    lab.command({ action: "select", n });
    lab.command({ action: "misfire" });
    const s = lab.read(0);
    const a = adjacentFrom(s);
    const i = order.indexOf(n);
    assert.equal(a.missing, n, "missing cylinder " + n);
    assert.equal(a.missingStart, i * 60);
    assert.equal(a.previous, order[(i + 11) % 12]);
    assert.equal(a.previousStart, ((i + 11) % 12) * 60);
    assert.equal(a.next, order[(i + 1) % 12]);
    assert.equal(a.nextStart, ((i + 1) % 12) * 60);
    assert.equal(a.count, 11);
    assert.equal(a.gap, 120);
  }
});

test("cylinder 7 reads 1 at 0 -> 5 at 120 with the gap at 60, not 660/180", () => {
  const lab = createExperiment();
  lab.command({ action: "open" });
  lab.command({ action: "select", n: 7 });
  lab.command({ action: "misfire" });
  const a = adjacentFrom(lab.read(108));
  assert.deepEqual(
    [a.previous, a.previousStart, a.next, a.nextStart, a.missing, a.missingStart],
    [1, 0, 5, 120, 7, 60],
  );
  // Sample angle, event start and in-cylinder phase are three different numbers.
  assert.equal(a.sampleAngle, 108);
  assert.equal(a.start, 60);
  assert.equal(a.phase, 48);
});

test("cylinder 1 wraps across the cycle boundary: 10 at 660 -> 7 at 60", () => {
  const lab = createExperiment();
  lab.command({ action: "open" });
  lab.command({ action: "select", n: 1 });
  lab.command({ action: "misfire" });
  const a = adjacentFrom(lab.read(48));
  assert.deepEqual(
    [a.previous, a.previousStart, a.next, a.nextStart, a.missing, a.missingStart],
    [10, 660, 7, 60, 1, 0],
  );
  assert.equal(a.phase, 48);
});

// R1-2: cross-cylinder grading uses exact ids against two real samples.
test("two sustained faults differ only in missing cylinder and angle", () => {
  const before = { n: 7, start: 60, count: 11, gap: 120 };
  const after = { target: 11, start: 180, count: 11, gap: 120 };
  const facts = compareCylinders(before, after);
  assert.deepEqual(
    [facts.sameCount, facts.sameGap, facts.moved],
    [true, true, true],
  );
  assert.equal(gradeFocus("transfer_difference", "gap_only", facts), true);
  assert.equal(gradeFocus("transfer_difference", "count_gap", facts), false);
  assert.equal(gradeFocus("transfer_difference", "nothing", facts), false);
  const broken = compareCylinders(before, { target: 11, start: 180, count: 10, gap: 180 });
  assert.equal(gradeFocus("transfer_difference", "gap_only", broken), false);
});

test("only the exact option id is accepted, never a wording match", () => {
  assert.equal(gradeFocus("gap_arithmetic", "120", { gap: 120 }), true);
  assert.equal(gradeFocus("gap_arithmetic", "60", { gap: 120 }), false);
  assert.equal(gradeFocus("motion_source", "crank", { failed: true }), true);
  assert.equal(gradeFocus("motion_source", "gas", { failed: true }), false);
  assert.equal(gradeFocus("evidence_of_combustion", "cannot", { failed: true }), true);
  assert.equal(gradeFocus("evidence_of_combustion", "can", { failed: false }), false);
  for (const id of ["一样", "不一样", "次数与最大间隔", "曲轴带动的"])
    assert.equal(gradeFocus("transfer_difference", id, { sameCount: true, sameGap: true, moved: true }), false, id);
});

test("transfer questions carry ids and never rely on substring wording", () => {
  const repeat = transferFor("repeat", 11);
  assert.deepEqual(repeat.options.map((o) => o.id), ["gap_only", "count_gap", "nothing"]);
  assert.ok(repeat.options[0].label.includes("角度"));
  assert.ok(repeat.options[1].label.includes("次数"));
  assert.equal(
    repeat.options.some((o) => /^不一样$/.test(o.label)),
    false,
  );
  const rhythm = transferFor("rhythm", 11);
  assert.deepEqual(rhythm.options.map((o) => o.id), ["60", "120", "180"]);
  const motion = transferFor("motion", 11);
  assert.deepEqual(motion.options.map((o) => o.id), ["moving", "stops"]);
});

// R1-4: offline predictions keep goal, evidence, reason and question aligned.
test("rhythm and cross-cylinder predictions no longer ask about combustion", () => {
  const rhythm = designFromLegacy(
    { n: 7, move: "design", goal: "rhythm" },
    { ...base, text: "间隔变长" },
  );
  assert.equal(rhythm.goal, "rhythm");
  assert.equal(rhythm.questionFocus, "gap_arithmetic");
  assert.equal(rhythm.hypothesis, "rhythm_gap_doubles");
  for (const id of rhythm.observations)
    assert.ok(["event_gap", "pulse_timeline", "adjacent_events"].includes(id), id);
  assert.ok(planPreview(rhythm).why.includes("间隔"));

  const repeat = designFromLegacy(
    { n: 7, move: "design", goal: "repeat" },
    { ...base, text: "影响相同" },
  );
  assert.equal(repeat.goal, "repeat");
  assert.equal(repeat.questionFocus, "gap_arithmetic");
  assert.equal(repeat.hypothesis, "fault_local");
  for (const id of repeat.observations)
    assert.ok(["event_gap", "pulse_timeline", "adjacent_events"].includes(id), id);

  const motion = designFromLegacy(
    { n: 7, move: "design", goal: "motion" },
    { ...base, text: "活塞会停" },
  );
  assert.equal(motion.questionFocus, "evidence_of_combustion");
  assert.equal(motion.hypothesis, "motion_stops");
});

test("questions are not predictions and negations are not understanding", () => {
  for (const text of ["活塞不会停", "活塞还在动，但不能证明有燃烧", "活塞明明还在动，是否失火我不确定"]) assert.equal(hypothesisFor(text), "unknown");
  assert.equal(hypothesisFor("活塞会停吗"), "unknown");
  assert.equal(hypothesisFor("不是曲轴带动的吧"), "unknown");
  assert.equal(hypothesisFor("曲轴真的会带动它吗？"), "unknown");
  assert.equal(hypothesisFor("活塞会停", "unknown", "motion"), "motion_stops");
  assert.equal(hypothesisFor("不一样", "unknown", "repeat"), "fault_cylinder_specific");
  assert.equal(hypothesisFor("一样", "unknown", "repeat"), "fault_local");
  assert.equal(hypothesisFor("间隔不变", "unknown", "rhythm"), "rhythm_unchanged");
  assert.equal(hypothesisFor("间隔变长", "unknown", "rhythm"), "rhythm_gap_doubles");
  assert.equal(hypothesisFor("想看做功间隔"), "unknown");
});

test("rhetorical motion denials count as assertions, not questions", () => {
  assert.equal(hypothesisFor("活塞明明还在动，哪来的失火？"), "motion_proves_burn");
  assert.equal(hypothesisFor("它还一直在转，根本没有失火"), "motion_proves_burn");
  // Genuine questions and hedged negations stay unresolved.
  assert.equal(hypothesisFor("活塞会停吗"), "unknown");
  assert.equal(hypothesisFor("不是曲轴带动的吧"), "unknown");
  assert.equal(hypothesisFor("真的会失火吗？"), "unknown");
});

test("motion denial routes to the whole-machine pulse gap first", () => {
  const a = designFromLegacy(
    { n: 7, move: "design", goal: "motion" },
    { ...base, text: "我猜只要一不点火，活塞肯定就停下来了" },
  );
  assert.equal(a.hypothesis, "motion_stops");
  assert.deepEqual(a.observations, ["combustion_marker", "piston_height"]);

  const b = designFromLegacy(
    { n: 7, move: "design", goal: "motion" },
    { ...base, text: "活塞明明还在动，哪来的失火？" },
  );
  assert.equal(b.hypothesis, "motion_proves_burn");
  assert.deepEqual(b.observations, ["pulse_timeline", "combustion_marker"]);
  assert.notDeepEqual(a.observations, b.observations);
  const checked = validateDesign(b, {
    ...base,
    text: "活塞明明还在动，哪来的失火？",
  });
  assert.equal(checked.ok, true, checked.reason);
});
