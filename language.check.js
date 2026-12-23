// TASK-011 browser rechecks for natural language understanding and mechanical
// interactions. Offline Edge runs against dist/ATOM-V12.html; the local state
// is the fact source, so assertions read snapshots and DOM text, never the
// network and never a real model.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
const url = pathToFileURL("dist/ATOM-V12.html").href;

// Five tutor inputs from TASK-011's reproduce table, with the design that the
// offline guide must produce. Expectations come from localPlan + designFromLegacy.
const tutorCases = [
  {
    input: "没点火它肯定就停了",
    goal: "motion",
    hypothesis: "motion_stops",
    observations: ["combustion_marker", "piston_height"],
    questionFocus: "motion_source",
    text: ["同角度的燃烧标记", "两个相位的活塞销高度"],
  },
  {
    input: "不点火活塞也能动",
    goal: "motion",
    hypothesis: "motion_continues",
    observations: ["piston_height", "combustion_marker"],
    questionFocus: "evidence_of_combustion",
    text: ["两个相位的活塞销高度", "同角度的燃烧标记"],
  },
  {
    input: "间隔变短了",
    goal: "rhythm",
    hypothesis: "rhythm_gap_shorter",
    observations: ["event_gap", "adjacent_events"],
    questionFocus: "gap_arithmetic",
    text: ["缺失事件与最大间隔", "缺口前后有效事件的起点"],
  },
  {
    input: "还在动说明没失火",
    goal: "motion",
    hypothesis: "motion_proves_burn",
    observations: ["pulse_timeline", "combustion_marker"],
    questionFocus: "evidence_of_combustion",
    text: ["脉冲缺口的位置", "同角度的燃烧标记"],
  },
  {
    input: "换一缸影响一样吗",
    goal: "repeat",
    hypothesis: "unknown",
    observations: ["event_gap", "adjacent_events"],
    questionFocus: "gap_arithmetic",
    text: ["缺失事件与最大间隔", "缺口前后有效事件的起点"],
    questionKeepsPrediction: true,
  },
];

async function freshLesson(p) {
  await p.goto(url);
  await p.waitForTimeout(700);
  await p.click("#lab");
  await p.click("#startLesson");
  await p.waitForFunction(
    () => window.ATOMTeaching.snapshot().stage === "predict",
  );
}

async function runTutorCase(p, tc) {
  await p.fill("#student", tc.input);
  await p.press("#student", "Enter");
  await p.waitForFunction(
    (t) =>
      (window.ATOMTeaching.snapshot().history ?? []).some(
        (h) => h.kind === "你" && h.text === t,
      ),
    tc.input,
    { timeout: 15000 },
  );
  await p.waitForFunction(
    () => window.ATOMTeaching.snapshot().stage === "plan",
    null,
    { timeout: 15000 },
  );
  const s = await p.evaluate(() => window.ATOMTeaching.snapshot());
  assert.equal(s.goal, tc.goal, tc.input + " goal");
  assert.equal(s.hypothesis, tc.hypothesis, tc.input + " hypothesis");
  assert.deepEqual(
    s.design.observations,
    tc.observations,
    tc.input + " observations",
  );
  assert.equal(
    s.design.questionFocus,
    tc.questionFocus,
    tc.input + " questionFocus",
  );
  assert.equal(s.source, "离线引导", tc.input + " source");
  const lessonText = await p.textContent("#lessonText");
  for (const frag of tc.text)
    assert.ok(lessonText.includes(frag), tc.input + " plan text: " + lessonText);
  assert.deepEqual(
    await p.locator("#planSteps li").allTextContents(),
    tc.text,
    tc.input + " plan steps",
  );
  const original = await p.evaluate(
    () => window.ATOMTeaching.snapshot().predictionOriginal || "",
  );
  if (tc.questionKeepsPrediction)
    assert.equal(original, "", tc.input + " must keep prediction empty");
  else assert.ok(original.includes(tc.input), tc.input + " predictionOriginal");
}

try {
  // Tutor: full suite with regular motion, then the motion cases with
  // reduced motion (TASK-011 requires the motion lesson in both modes).
  for (const reduced of [false, true]) {
    const page = await browser.newPage({
      offline: true,
      reducedMotion: reduced ? "reduce" : "no-preference",
      viewport: { width: 1366, height: 768 },
    });
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const cases = reduced ? tutorCases.slice(0, 2) : tutorCases;
    for (const tc of cases) {
      await freshLesson(page);
      await runTutorCase(page, tc);
    }
    if (!reduced) {
      for (const input of ["不点火活塞一定会停吗？", "间隔没有变短", "明明失火了，活塞怎么还在动？", "我猜可能会停", "不点火活塞不一定会停"]) {
        await freshLesson(page);
        await page.fill("#student", input);
        await page.press("#student", "Enter");
        await page.waitForFunction(() => ["plan", "review"].includes(window.ATOMTeaching.snapshot().stage));
        const s = await page.evaluate(() => window.ATOMTeaching.snapshot());
        assert.deepEqual([s.hypothesis, s.predictionOriginal, s.prediction], ["unknown", "", ""], input);
      }
    }
    assert.deepEqual(errors, [], "tutor page errors: " + errors.join("; "));
    await page.close();
  }
  console.log("tutor language cases passed (offline guide)");

  // Assistant: five local-course interactions in a fresh session each time.
  const p = await browser.newPage({
    offline: true,
    viewport: { width: 1366, height: 768 },
  });
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(url);
  await p.waitForTimeout(700);
  await p.click("#ask");
  const askAI = async (text) => {
    await p.fill("#question", text);
    await p.press("#question", "Enter");
    await p.waitForFunction(
      () =>
        !document
          .getElementById("answer")
          .textContent.startsWith("正在结合当前模型分析"),
      null,
      { timeout: 10000 },
    );
    return p.textContent("#answer");
  };
  const fresh = async () => {
    await p.click("#fresh");
    await p.waitForFunction(
      () => document.getElementById("answer").textContent.includes("可以点选零件"),
      null,
      { timeout: 8000 },
    );
  };

  // 1. "活塞下面那根斜着的杆子" is the rod hint, not the piston.
  await fresh();
  let a = await askAI("活塞下面那根斜着的杆子有什么用");
  assert.ok(a.includes("连杆"), a);
  assert.ok(a.includes("活塞销"), a);
  assert.equal(await p.textContent("#source"), "本地课程");

  // The old topic still answers "它有什么用" until a new part is picked.
  a = await askAI("它有什么用");
  assert.ok(a.includes("连杆"), a);

  // 2. Picking the flywheel in the cut view must win over the old rod topic.
  await p.click("#cut");
  await p.waitForFunction(
    () => Number(document.querySelector("#stage").dataset.section) === 1,
    null,
    { timeout: 15000 },
  );
  await p.waitForTimeout(900);
  let picked = false;
  // The tutor sidebar narrows the cutaway. Target the visible left-hand
  // flywheel rim relative to the stage rather than the old page coordinates.
  const stage = await p.locator("#stage").boundingBox();
  for (const [x, y] of [[0.267, 0.535], [0.254, 0.52], [0.28, 0.58]]) {
    await p.mouse.click(stage.x + stage.width*x, stage.y + stage.height*y);
    await p.waitForTimeout(350);
    if (
      await p.evaluate(
        () =>
          !document.getElementById("inspection").hidden &&
          document.getElementById("name").textContent.includes("飞轮"),
      )
    ) {
      picked = true;
      break;
    }
  }
  assert.ok(picked, "flywheel pick failed in cut view");
  a = await askAI("它有什么用");
  assert.ok(a.includes("飞轮"), a);
  assert.ok(/转速波动|转动能量/.test(a), a);

  // 3. Dual-cylinder "what" with the angle basis stated.
  await fresh();
  a = await askAI("一缸进气的时候七缸在干什么");
  assert.ok(a.includes("360°–420° 排气"), a);
  assert.ok(a.includes("420°–540° 进气"), a);
  assert.ok(a.includes("曲轴转角"), a);
  assert.ok(a.includes("全局 0°"), a);

  // 4. Dual-cylinder interval overlap answered from the local phase model.
  await fresh();
  a = await askAI("一缸进气时七缸也能进气吗");
  assert.ok(a.includes("会"), a);
  assert.ok(a.includes("420°–540°"), a);
  assert.ok(a.includes("重叠"), a);

  // 5. The compare demo still opens the two-cylinder pair.
  await fresh();
  a = await askAI("比较1和7缸");
  await p.waitForFunction(
    () => !document.getElementById("pair").hidden,
    null,
    { timeout: 10000 },
  );
  const pairText = await p.textContent("#pair");
  assert.ok(pairText.includes("1 缸"), pairText);
  assert.ok(pairText.includes("7 缸"), pairText);
  assert.ok(/共用曲柄销|四冲程/.test(a), a);

  assert.deepEqual(errors, [], "assistant page errors: " + errors.join("; "));
  console.log("assistant language cases passed (local course)");
  console.log("language check passed");
} finally {
  await browser.close();
}
