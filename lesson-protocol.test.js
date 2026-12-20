import test from "node:test";
import assert from "node:assert/strict";
import { createExperiment } from "./experiment.js";
import {
  VERSION,
  designFromLegacy,
  observationIds,
  parseTarget,
  planPreview,
  providerRequest,
  questionFor,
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
  }
  const preview = planPreview(designFromLegacy({ n: 7, move: "design", goal: "motion" }, base));
  assert.equal(preview.steps.length, 2);
  assert.ok(preview.why.includes("活塞"));
  assert.equal(hypothesisFor("活塞肯定停了"), "motion_stops");
  assert.equal(hypothesisFor("它还动，所以根本没失火"), "motion_proves_burn");
  assert.equal(parseTarget("换到一号缸", 7), 1);
  assert.equal(parseTarget("换到十三号缸", 7), null);
});