import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    offline: true,
    reducedMotion: "reduce",
    viewport: { width: 1366, height: 768 },
  });
  p.setDefaultTimeout(10000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("request", (r) => {
    if (/^http/.test(r.url())) errors.push(r.url());
  });
  await p.goto(pathToFileURL("dist/ATOM-V12.html").href);
  const read = () => p.evaluate(() => window.ATOMLab.read());
  const snap = () => p.evaluate(() => window.ATOMTeaching.snapshot());
  const text = () => p.textContent("#lessonText");
  const choose = (t) =>
    p.locator("#responses").getByText(t, { exact: true }).click();
  const say = async (t) => {
    await p.fill("#student", t);
    await p.press("#student", "Enter");
  };
  const stage = (s) => p.waitForFunction((x) => window.ATOMTeaching.snapshot().stage === x, s);
  const mock = (fn) => p.evaluate((f) => window.ATOMTeaching.useMock(eval(f)), fn.toString());

  // 1. Offline rules: prediction button enters the same decision path as free text.
  await p.click("#lab");
  await p.click("#startLesson");
  await choose("活塞会停");
  await stage("plan");
  let s = await snap();
  assert.equal(s.design.version, 2);
  assert.equal(s.design.hypothesis, "motion_stops");
  assert.deepEqual(s.design.observations, ["combustion_marker", "piston_height"]);
  assert.equal(s.source, "离线引导");
  assert.equal(await p.locator("#planSteps li").count(), 2);
  await p.screenshot({ path: "dist/t3-plan.png" });
  await choose("开始验证");
  await stage("review");
  s = await snap();
  assert.deepEqual(
    s.runs.map((r) => r.id),
    ["combustion_marker", "piston_height"],
  );
  assert.ok(s.rows.length >= 2);
  const reviewText = await text();
  assert.ok(reviewText.includes("无燃烧"));
  assert.ok(reviewText.includes("销高"));
  assert.ok(reviewText.includes("在动"));
  await p.screenshot({ path: "dist/t3-review.png" });

  // 2. Answer moves to transfer, then report separates verified from unverified.
  await choose("不能说明燃烧");
  await stage("transfer");
  assert.notEqual((await read()).target, 7);
  await choose("还会动");
  await stage("review");
  assert.ok((await text()).includes("最大间隔 120°"));
  await p.click("#lessonReport");
  await stage("report");
  const report = await text();
  assert.ok(report.includes("最初判断"));
  assert.ok(report.includes("实际采样"));
  assert.ok(report.includes("仍未验证"));
  assert.equal((await snap()).attempts.length, 1);
  await p.screenshot({ path: "dist/t3-report.png" });

  // 3. Same site, two legal designs: observation order and question differ.
  const target = (await read()).target;
  const planA = {
    version: 2,
    goal: "motion",
    n: target,
    hypothesis: "motion_stops",
    observations: ["combustion_marker", "valve_state"],
    move: "design",
    questionFocus: "evidence_of_combustion",
  };
  const planB = {
    version: 2,
    goal: "motion",
    n: target,
    hypothesis: "motion_proves_burn",
    observations: ["valve_state", "piston_height", "combustion_marker"],
    move: "compare",
    questionFocus: "motion_source",
  };
  const restart = async () => {
    await p.click("#lessonReport");
    await stage("report");
    await choose("重新探究");
    await stage("predict");
  };
  const runMock = async (plan) => {
    await p.evaluate(
      (design) => window.ATOMTeaching.useMock(async () => design),
      plan,
    );
    await say("换一种看法");
    await stage("plan");
    await choose("开始验证");
    await stage("review");
    const state = await snap();
    return {
      ids: state.runs.map((r) => r.id),
      text: await text(),
      source: state.source,
    };
  };
  const a = await runMock(planA);
  await restart();
  const b = await runMock(planB);
  assert.equal(a.source, "模拟模型");
  assert.deepEqual(a.ids, ["combustion_marker", "valve_state"]);
  assert.deepEqual(b.ids, ["valve_state", "piston_height", "combustion_marker"]);
  assert.notEqual(a.text, b.text);
  assert.equal((await snap()).design.hypothesis, "motion_proves_burn");
  await p.screenshot({ path: "dist/t3-mock-b.png" });

  // 4. Invalid model output is discarded whole, not partly executed.
  await restart();
  await p.evaluate(() =>
      window.ATOMTeaching.useMock(async () => ({
        version: 2,
        goal: "motion",
        n: 7,
        hypothesis: "motion_stops",
        observations: ["teleport"],
        move: "design",
        questionFocus: "evidence_of_combustion",
      })),
  );
  await say("第七缸失火");
  await stage("plan");
  s = await snap();
  assert.equal(s.source, "本地回退");
  assert.equal(s.rejected, "未知观察");
  assert.deepEqual(s.design.observations, ["combustion_marker", "piston_height"]);
  const now = (await read()).target;

  // 5. Reduced motion substitutes two static phases for the animated pair.
  await p.evaluate(
    (n) =>
      window.ATOMTeaching.useMock(async () => ({
        version: 2,
        goal: "motion",
        n,
        hypothesis: "crank_drives_piston",
        observations: ["paired_motion"],
        move: "design",
        questionFocus: "motion_source",
      })),
    now,
  );
  await say("想并排看");
  await stage("plan");
  await choose("开始验证");
  await stage("review");
  s = await snap();
  assert.equal(s.runs[0].substitutedFrom, "paired_motion");
  assert.equal(s.runs[0].moving, true);
  assert.ok(s.runs[0].angleA !== s.runs[0].angleB);

  // 6. Late replies never land after closing the panel.
  await p.evaluate(
    (n) =>
      window.ATOMTeaching.useMock(
        () =>
          new Promise((resolve) => {
            window.finish = () =>
              resolve({
                version: 2,
                goal: "motion",
                n,
                hypothesis: "motion_stops",
                observations: ["paired_motion"],
                move: "design",
                questionFocus: "evidence_of_combustion",
              });
          }),
      ),
    now,
  );
  await say("慢一点");
  await p.click("#leaveLesson");
  const before = await snap();
  await p.evaluate(() => window.finish());
  await p.waitForTimeout(400);
  const after = await snap();
  assert.equal(after.stage, before.stage);
  assert.deepEqual(after.design, before.design);
  assert.equal(after.source, before.source);

  // 7. Manual control invalidates the running plan.
  await p.click("#startLesson");
  await p.evaluate(() =>
    document.getElementById("angle").dispatchEvent(new Event("input")),
  );
  assert.equal((await snap()).stage, "review");
  assert.ok((await text()).includes("已交还控制"));

  // 8. Local facts: 12/60 normal, missing 7 leaves 1 and 5 at 0 and 120.
  const facts = await p.evaluate(() => {
    const lab = window.ATOMLab;
    lab.command({ action: "overview" });
    lab.command({ action: "select", n: 7 });
    lab.command({ action: "restore" });
    const normal = lab.read();
    lab.command({ action: "misfire" });
    const failed = lab.read();
    const events = failed.events;
    lab.command({ action: "restore" });
    const restored = lab.read();
    return {
      normal: [normal.count, normal.gap],
      failed: [failed.count, failed.gap],
      restored: [restored.count, restored.gap],
      one: events.find((e) => e.n === 1).angle,
      five: events.find((e) => e.n === 5).angle,
      missing: events.filter((e) => e.missing).map((e) => e.n),
      seven: events.find((e) => e.n === 7).angle,
    };
  });
  assert.deepEqual(facts.normal, [12, 60]);
  assert.deepEqual(facts.failed, [11, 120]);
  assert.deepEqual(facts.restored, [12, 60]);
  assert.equal(facts.one, 0);
  assert.equal(facts.five, 120);
  assert.deepEqual(facts.missing, [7]);
  assert.equal(facts.seven, 60);

  // 9. Animated comparison still runs when motion is allowed.
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.evaluate(
    (n) =>
      window.ATOMTeaching.useMock(async () => ({
        version: 2,
        goal: "motion",
        n,
        hypothesis: "motion_proves_burn",
        observations: ["paired_motion"],
        move: "compare",
        questionFocus: "motion_source",
      })),
    (await read()).target,
  );
  await p.click("#lessonReport");
  await stage("report");
  await choose("重新探究");
  await stage("predict");
  await choose("活塞还会动");
  await stage("plan");
  await choose("开始验证");
  await p.waitForFunction(() => window.ATOMTeaching.snapshot().runs.length === 1, null, {
    timeout: 20000,
  });
  s = await snap();
  assert.equal(s.runs[0].id, "paired_motion");
  assert.equal(s.runs[0].comparing, true);
  assert.equal(await p.evaluate(() => window.ATOMLab.read().comparing), true);

  // 10. Graded hints for a repeated "没看清".
  await choose("没看清");
  const first = await text();
  await choose("再提示");
  const second = await text();
  assert.notEqual(first, second);
  assert.ok(second.includes("同一角度"));

  // 11. A newer question supersedes a pending one; the stale reply never lands.
  await p.evaluate(() => {
    window.pending = [];
    window.ATOMTeaching.useMock(
      () => new Promise((resolve) => window.pending.push(resolve)),
    );
  });
  await say("第一个问题");
  await say("第二个问题");
  const answers = await p.evaluate(() => {
    const n = window.ATOMLab.read().target;
    const plan = (hypothesis) => ({
      version: 2,
      goal: "motion",
      n,
      hypothesis,
      observations: ["combustion_marker"],
      move: "design",
      questionFocus: "evidence_of_combustion",
    });
    window.pending[0](plan("motion_stops"));
    window.pending[1](
      Object.assign(plan("motion_proves_burn"), { move: "compare" }),
    );
    return window.pending.length;
  });
  assert.equal(answers, 2);
  await p.waitForTimeout(300);
  s = await snap();
  assert.equal(s.design.hypothesis, "motion_proves_burn");
  assert.equal(s.design.move, "compare");

  // 12. Viewports and overflow.
  for (const [w, h, name] of [
    [1600, 900, "t3-1600.png"],
    [390, 844, "t3-390.png"],
  ]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    const overflow = await p.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    assert.ok(overflow <= 1, name + " " + overflow);
    await p.screenshot({ path: "dist/" + name });
  }
  assert.deepEqual(errors, []);
  console.log("adaptive teaching branches passed");
} finally {
  await browser.close();
}