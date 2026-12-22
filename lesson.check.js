import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { order } from "./engine.js";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
const url = pathToFileURL("dist/ATOM-V12.html").href;
try {
  const p = await browser.newPage({
    offline: true,
    reducedMotion: "reduce",
    viewport: { width: 1366, height: 768 },
  });
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("request", (r) => {
    if (/^http/.test(r.url())) errors.push(r.url());
  });
  const read = () => p.evaluate(() => window.ATOMLab.read());
  const snap = () => p.evaluate(() => window.ATOMTeaching.snapshot());
  const text = () => p.textContent("#lessonText");
  const choose = (t) =>
    p.locator("#responses").getByText(t, { exact: true }).click();
  const say = async (t) => {
    await p.fill("#student", t);
    await p.press("#student", "Enter");
  };
  const stage = (s) =>
    p.waitForFunction((x) => window.ATOMTeaching.snapshot().stage === x, s);
  const mock = (design) =>
    p.evaluate((d) => window.ATOMTeaching.useMock(async () => d), design);
  const fresh = async () => {
    await p.goto(url);
    await p.evaluate(() => window.ATOMTeaching.useMock(null));
    await p.click("#lab");
    await p.click("#startLesson");
    await stage("predict");
  };
  const design = (patch) => ({
    version: 2,
    goal: "motion",
    hypothesis: "motion_stops",
    observations: ["combustion_marker"],
    move: "design",
    questionFocus: "evidence_of_combustion",
    n: 7,
    ...patch,
  });

  for (const action of ["退出实验", "结束实验", "自由探索", "恢复正常"]) {
    await fresh();
    await choose("活塞会停");
    await choose("开始验证");
    if (action === "自由探索") await p.click("#leaveLesson");
    else await say(action);
    const immediate = await read();
    await p.waitForTimeout(1900);
    const later = await read();
    for (const key of ["active", "failed", "comparing", "playing", "angle"])
      assert.equal(later[key], immediate[key], action + " " + key);
  }
  // A. Adjacent valid events come from the timeline, including the 1-cylinder wrap.
  await fresh();
  await mock(
    design({
      goal: "repeat",
      hypothesis: "fault_local",
      observations: ["adjacent_events"],
      move: "repeat",
      questionFocus: "transfer_difference",
      n: 7,
    }),
  );
  await say("换缸看看");
  await stage("plan");
  assert.deepEqual(
    await p.locator("#planSteps li").allTextContents(),
    ["缺口前后有效事件的起点"],
  );
  await choose("开始验证");
  await stage("review");
  assert.equal(await p.locator("#planFold").evaluate((el) => el.open), false);
  assert.ok(
    (await p.textContent("#planSummary")).includes("已完成计划 · 查看依据"),
  );
  await p.click("#planSummary");
  assert.equal(await p.locator("#planFold").evaluate((el) => el.open), true);
  await p.click("#planSummary");
  let s = await snap();
  let r = s.runs[0];
  assert.deepEqual(
    [r.previous, r.previousStart, r.next, r.nextStart, r.missing, r.missingStart],
    [1, 0, 5, 120, 7, 60],
  );
  assert.deepEqual([r.sampleAngle, r.start, r.phase], [108, 60, 48]);
  let review = await text();
  assert.ok(review.includes("1 缸 0° → 5 缸 120°"), review);
  assert.ok(review.includes("缺失 7 缸 60°"), review);
  assert.ok(review.includes("采样角 108°"), review);
  assert.ok(review.includes("本缸相位 48°"), review);
  assert.equal(/660°|180°/.test(review), false, review);
  await p.screenshot({ path: "dist/t3-adjacent.png" });

  // The same reader wraps 1 -> 660 on cylinder 1.
  await fresh();
  await mock(
    design({
      goal: "repeat",
      hypothesis: "fault_local",
      observations: ["adjacent_events"],
      move: "design",
      questionFocus: "gap_arithmetic",
      n: 1,
    }),
  );
  await say("换到一号缸看看");
  await stage("plan");
  await choose("开始验证");
  await stage("review");
  s = await snap();
  r = s.runs[0];
  assert.deepEqual(
    [r.previous, r.previousStart, r.next, r.nextStart, r.missing, r.missingStart],
    [10, 660, 7, 60, 1, 0],
  );
  review = await text();
  assert.ok(review.includes("10 缸 660° → 7 缸 60°"), review);
  assert.ok(review.includes("缺失 1 缸 0°"), review);

  // Every cylinder agrees with the engine order, not with gap arithmetic.
  const all = await p.evaluate((sequence) => {
    const lab = window.ATOMLab;
    const out = [];
    for (const n of sequence) {
      lab.command({ action: "select", n });
      lab.command({ action: "misfire" });
      const x = lab.read();
      const i = sequence.indexOf(n);
      out.push({
        n,
        previous: x.previous,
        next: x.next,
        prevAngle: x.events[(i + 11) % 12].angle,
        nextAngle: x.events[(i + 1) % 12].angle,
        missing: x.events.filter((e) => e.missing).map((e) => e.n),
        count: x.count,
        gap: x.gap,
      });
    }
    lab.command({ action: "restore" });
    return out;
  }, order);
  for (const x of all) {
    const i = order.indexOf(x.n);
    assert.equal(x.previous, order[(i + 11) % 12], "previous " + x.n);
    assert.equal(x.next, order[(i + 1) % 12], "next " + x.n);
    assert.equal(x.prevAngle, ((i + 11) % 12) * 60, "previous angle " + x.n);
    assert.equal(x.nextAngle, ((i + 1) % 12) * 60, "next angle " + x.n);
    assert.deepEqual(x.missing, [x.n], "missing " + x.n);
    assert.deepEqual([x.count, x.gap], [11, 120], "stats " + x.n);
  }

  // B. Cross-cylinder grading uses exact ids and two real samples.
  await fresh();
  await mock(
    design({
      goal: "repeat",
      hypothesis: "fault_local",
      observations: ["adjacent_events"],
      move: "repeat",
      questionFocus: "transfer_difference",
      n: 7,
    }),
  );
  await say("换缸看看");
  await stage("plan");
  await choose("开始验证");
  await stage("review");
  // "次数和最大间隔也变了" is wrong; the old wording match accepted it.
  await choose("次数和最大间隔也变了");
  s = await snap();
  assert.equal(s.stage, "review");
  assert.equal(s.attempts.length, 0);
  assert.ok((await text()).includes("记录你的答案：次数和最大间隔也变了"));
  await choose("只有缺失缸号和角度变了");
  await stage("transfer");
  s = await snap();
  assert.deepEqual(s.transferBase, { n: 7, start: 60, count: 11, gap: 120 });
  assert.equal((await read()).target, 11);
  assert.ok((await text()).includes("换成 11 缸失火，哪些量会变？"));
  // Retry: a wrong option must not pass, and it must be retryable in place.
  await choose("什么都不变");
  s = await snap();
  assert.equal(s.attempts.length, 1);
  assert.equal(s.attempts[0].ok, false);
  assert.equal(s.attempts[0].id, "nothing");
  assert.ok((await text()).includes("记录你的答案：什么都不变"));
  assert.ok((await text()).includes("提示"));
  await choose("只有缺失缸号和角度变了");
  s = await snap();
  assert.equal(s.attempts.length, 2);
  assert.equal(s.attempts[1].ok, true);
  assert.equal(s.attempts[1].id, "gap_only");
  assert.equal(s.attempts[1].extra.before, 7);
  assert.deepEqual(s.attempts[1].extra.after, { n: 11, start: 180 });
  review = await text();
  assert.ok(review.includes("7 缸缺口 60°"), review);
  assert.ok(review.includes("11 缸缺口 180°"), review);
  assert.ok(review.includes("11 次"), review);
  assert.ok(review.includes("120°"), review);
  assert.ok(review.includes("变的只有缺失缸号和角度"), review);
  await p.click("#lessonReport");
  await stage("report");
  review = await text();
  assert.ok(review.includes("换缸作答"), review);
  assert.ok(review.includes("需复习"), review);
  assert.ok(review.includes("与采样吻合"), review);
  await p.screenshot({ path: "dist/t3-cross.png" });

  // C. Motion evidence is a normal/misfire pair at one angle, then a second phase.
  await fresh();
  await choose("活塞会停");
  await stage("plan");
  await choose("开始验证");
  await stage("review");
  s = await snap();
  assert.deepEqual(
    s.runs.map((x) => x.id),
    ["combustion_marker", "piston_height"],
  );
  const motion = s.runs[1];
  assert.equal(motion.pair.valid, true);
  assert.equal(motion.pair.normal.failed, false);
  assert.equal(motion.pair.failed.failed, true);
  assert.equal(motion.pair.normal.angle, motion.angleA);
  assert.equal(motion.pair.failed.angle, motion.angleA);
  assert.equal(motion.pair.failed.pin, motion.pinA);
  assert.equal(motion.moving, true);
  assert.equal(motion.failed, true);
  assert.deepEqual(
    s.rows.map((x) => [x.n, x.angle, x.failed]),
    [
      [7, 108, true],
      [7, 108, false],
      [7, 108, true],
      [7, 175, true],
    ],
  );
  review = await text();
  assert.ok(review.includes("同角度对照 108° 正常"), review);
  assert.ok(review.includes("工况一致"), review);
  assert.ok(review.includes("在动"), review);
  await p.screenshot({ path: "dist/t3-motion-pair.png" });
  // Old cylinder evidence must not survive the switch.
  await choose("不能说明燃烧");
  await stage("transfer");
  s = await snap();
  assert.deepEqual(s.runs, []);
  assert.deepEqual(s.verified, []);
  assert.equal(s.rounds.at(-1).answer, "不能说明燃烧");
  assert.equal((await text()).includes("7 缸"), false);
  await choose("还会动");
  s = await snap();
  assert.equal(s.attempts[0].ok, true);
  assert.equal(s.attempts[0].extra.pair.valid, true);
  assert.equal(s.attempts[0].extra.moved, true);

  // paired_motion as the first observation must still be a misfire reading.
  await fresh();
  await mock(
    design({
      goal: "motion",
      hypothesis: "crank_drives_piston",
      observations: ["paired_motion"],
      questionFocus: "motion_source",
      n: 7,
    }),
  );
  await say("想并排看");
  await stage("plan");
  await choose("开始验证");
  await stage("review");
  s = await snap();
  assert.equal(s.runs[0].substitutedFrom, "paired_motion");
  assert.equal(s.runs[0].failed, true);
  assert.equal(s.runs[0].pair.valid, true);
  assert.equal(s.runs[0].moving, true);
  assert.notEqual(s.runs[0].angleA, s.runs[0].angleB);

  // D. Goal, evidence, reason and question stay aligned for rhythm and repeat.
  await fresh();
  await p.locator("#topics button", { hasText: "做功节奏" }).click();
  await stage("predict");
  await choose("间隔变长");
  await stage("plan");
  s = await snap();
  assert.equal(s.design.goal, "rhythm");
  assert.equal(s.design.hypothesis, "rhythm_gap_doubles");
  assert.equal(s.design.questionFocus, "gap_arithmetic");
  for (const id of s.design.observations)
    assert.ok(["event_gap", "pulse_timeline", "adjacent_events"].includes(id), id);
  assert.ok((await p.textContent("#planWhy")).includes("间隔"));
  await choose("开始验证");
  await stage("review");
  review = await text();
  assert.ok(review.includes("缺口前后两次有效做功之间隔了多少度"), review);
  assert.equal(review.includes("燃烧"), false, review);

  await fresh();
  await p.locator("#topics button", { hasText: "多缸比较" }).click();
  await stage("predict");
  await choose("影响相同");
  await stage("plan");
  s = await snap();
  assert.equal(s.design.goal, "repeat");
  assert.equal(s.design.hypothesis, "fault_local");
  assert.equal(s.design.questionFocus, "gap_arithmetic");
  assert.ok((await p.textContent("#planWhy")).includes("换缸"));

  // A question and a negation are not predictions or understanding.
  await fresh();
  await say("活塞会停吗");
  await stage("review");
  s = await snap();
  assert.equal(s.hypothesis, "unknown");
  assert.ok((await text()).includes("我还不能确定你的意思"));
  assert.equal((await text()).includes("活塞会停"), false);
  await fresh();
  await say("不是曲轴带动的吧");
  s = await snap();
  assert.equal(s.hypothesis, "unknown");
  assert.ok((await text()).includes("我还不能确定你的意思"));
  assert.equal((await text()).includes("曲轴在带动"), false);

  // Changing a prediction keeps both the original and the latest one.
  await fresh();
  await choose("活塞会停");
  await stage("plan");
  await choose("修改预测");
  await stage("predict");
  await choose("活塞还会动");
  await stage("plan");
  s = await snap();
  assert.equal(s.predictionOriginal, "活塞会停");
  assert.equal(s.prediction, "活塞还会动");
  await p.click("#lessonReport");
  await stage("report");
  review = await text();
  assert.ok(review.includes("最初判断 · 活塞会停"), review);
  assert.ok(review.includes("最新预测 · 活塞还会动"), review);

  // Local intents run before the model and cancel whatever is in flight.
  await fresh();
  await p.evaluate(() => {
    window.modelCalls = 0;
    window.ATOMTeaching.useMock(async () => {
      window.modelCalls++;
      return new Promise(() => {});
    });
  });
  await say("暂停");
  assert.equal(await p.evaluate(() => window.modelCalls), 0);
  assert.equal((await read()).playing, false);
  assert.ok((await text()).includes("已暂停"));
  await say("恢复正常");
  s = await snap();
  assert.equal(s.stage, "review");
  assert.equal((await read()).failed, false);
  assert.deepEqual([(await read()).count, (await read()).gap], [12, 60]);
  await say("退出");
  assert.equal(await p.evaluate(() => window.modelCalls), 0);
  s = await snap();
  assert.equal(s.open, false);
  const out = await read();
  assert.equal(out.active, false);
  assert.equal(out.failed, false);
  assert.equal(out.comparing, false);
  assert.equal(out.demo, false);
  assert.equal(out.observing, false);
  assert.equal(await p.evaluate(() => window.modelCalls), 0);
  // Re-entering leaves no residue and returns to a clean whole engine.
  await p.click("#lab");
  await p.click("#startLesson");
  await stage("predict");
  const reenter = await read();
  assert.equal(reenter.active, true);
  assert.equal(reenter.failed, false);

  // Two legal plans must change the visible picture, not only the run ids.
  await fresh();
  await mock(
    design({
      observations: ["combustion_marker", "valve_state"],
      questionFocus: "evidence_of_combustion",
      n: 7,
    }),
  );
  await say("第一种安排");
  await stage("plan");
  await choose("开始验证");
  await stage("review");
  const a = {
    runs: (await snap()).runs.map((x) => x.id),
    comparing: (await read()).comparing,
    angle: (await read()).angle,
    text: await text(),
    buttons: await p.locator("#responses button").allTextContents(),
  };
  await p.screenshot({ path: "dist/t3-plan.png" });
  await p.click("#lessonReport");
  await stage("report");
  await choose("重新探究");
  await stage("predict");
  await mock(
    design({
      goal: "motion",
      hypothesis: "motion_proves_burn",
      observations: ["valve_state", "piston_height"],
      move: "compare",
      questionFocus: "motion_source",
      n: 7,
    }),
  );
  await say("第二种安排");
  await stage("plan");
  await choose("开始验证");
  await stage("review");
  const b = {
    runs: (await snap()).runs.map((x) => x.id),
    comparing: (await read()).comparing,
    angle: (await read()).angle,
    text: await text(),
    buttons: await p.locator("#responses button").allTextContents(),
  };
  assert.deepEqual(a.runs, ["combustion_marker", "valve_state"]);
  assert.deepEqual(b.runs, ["valve_state", "piston_height"]);
  assert.equal(a.comparing, false);
  assert.equal(b.comparing, true);
  assert.equal(a.angle, 108);
  assert.equal(b.angle, 175);
  assert.notEqual(a.text, b.text);
  assert.notDeepEqual(a.buttons, b.buttons);
  await p.screenshot({ path: "dist/t3-mock-b.png" });

  // E. Late replies, takeover and animation cleanup still hold.
  await p.evaluate(() => {
    window.pending = [];
    window.ATOMTeaching.useMock(
      () => new Promise((resolve) => window.pending.push(resolve)),
    );
  });
  await say("慢一点");
  await p.click("#leaveLesson");
  const before = await snap();
  await p.evaluate((n) => {
    window.pending[0](
      Object.assign(
        {
          version: 2,
          goal: "motion",
          hypothesis: "motion_stops",
          observations: ["paired_motion"],
          move: "design",
          questionFocus: "evidence_of_combustion",
        },
        { n },
      ),
    );
  }, (await read()).target);
  await p.waitForTimeout(400);
  assert.deepEqual(await snap(), before);

  await p.click("#startLesson");
  await p.evaluate(() =>
    document.getElementById("angle").dispatchEvent(new Event("input")),
  );
  assert.equal((await snap()).stage, "review");
  assert.ok((await text()).includes("已交还控制"));

  // F. The animated comparison still runs when motion is allowed.
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.click("#lessonReport");
  await stage("report");
  await choose("重新探究");
  await stage("predict");
  await mock(
    design({
      goal: "motion",
      hypothesis: "motion_proves_burn",
      observations: ["paired_motion"],
      move: "compare",
      questionFocus: "motion_source",
      n: (await read()).target,
    }),
  );
  await say("并排动画");
  await stage("plan");
  await choose("开始验证");
  await p.waitForFunction(
    () => window.ATOMTeaching.snapshot().runs.length === 1,
    null,
    { timeout: 25000 },
  );
  s = await snap();
  assert.equal(s.runs[0].pair.valid, true);
  assert.equal(s.runs[0].id, "paired_motion");
  assert.equal(s.runs[0].failed, true);
  assert.equal(await p.evaluate(() => window.ATOMLab.read().comparing), true);

  // G. Graded hints for a repeated "没看清".
  await choose("没看清");
  const first = await text();
  await choose("没看清");
  const second = await text();
  assert.notEqual(first, second);
  assert.ok(second.includes("同一角度"), second);
  // Review distinguishes "saw the explanation" from independent mastery.
  await choose("直接讲原理");
  await stage("review");
  await p.click("#lessonReport");
  await stage("report");
  const explainedReport = await text();
  assert.ok(explainedReport.includes("已看过讲解，未独立复述传动关系"), explainedReport);
  assert.ok(!explainedReport.includes("尚未独立解释"), explainedReport);
  await choose("重新探究");
  await stage("predict");

  // Rhythm second hint stays on the gap, never jumps to the linkage.
  await fresh();
  await mock(
    design({
      goal: "rhythm",
      hypothesis: "rhythm_gap_doubles",
      observations: ["event_gap", "pulse_timeline"],
      move: "design",
      questionFocus: "gap_arithmetic",
      n: 7,
    }),
  );
  await say("想看间隔变长");
  await stage("plan");
  await choose("开始验证");
  await stage("review");
  await choose("没看清");
  await choose("没看清");
  const rhythmSecond = await text();
  assert.ok(!rhythmSecond.includes("曲轴带着"), rhythmSecond);
  assert.ok(/缺口|间隔|峰/.test(rhythmSecond), rhythmSecond);

  // D1/D2 clarification escalates instead of repeating the same menu.
  await fresh();
  await say("有点绕，我没太明白");
  await stage("review");
  const d1 = await text();
  assert.ok(d1.includes("我还不能确定你的意思"), d1);
  await say("还是不太懂，能换种说法再讲一遍吗");
  await stage("review");
  const d2 = await text();
  assert.notEqual(d2, d1);
  assert.ok(!d2.includes("我还不能确定你的意思"), d2);
  // Same sentence, later history: the identical confusion escalates, not the
  // first menu again.
  await say("有点绕，我没太明白");
  await stage("review");
  const d3 = await text();
  assert.notEqual(d3, d1);
  assert.ok(!d3.includes("我还不能确定你的意思"), d3);

  await fresh();
  await say("直接讲原理");
  assert.equal((await read()).failed, false);
  await say("我知道曲轴带动，想看节奏");
  await choose("开始验证");
  await choose("120°");
  await choose("120°");
  await p.click("#lessonReport");
  assert.match(await text(), /11 缸.*独立答对/);
  assert.doesNotMatch(await text(), /还没有完成观察|曲轴如何/);
  assert.equal(await p.textContent("#lessonPhase"), "");
  // H. TASK-013 guided comparison evidence: typing the motion prediction runs
  // the same two-phase plan, and the structured record/report carry samples.
  await fresh();
  await say("没点火它肯定就停了");
  await stage("plan");
  s = await snap();
  assert.equal(s.goal, "motion");
  assert.equal(s.hypothesis, "motion_stops");
  assert.deepEqual(
    s.design.observations,
    ["combustion_marker", "piston_height"],
  );
  await choose("开始验证");
  await stage("review");
  s = await snap();
  assert.deepEqual(
    s.runs.map((x) => x.id),
    ["combustion_marker", "piston_height"],
  );
  assert.equal(s.runs[1].pair.valid, true);
  assert.equal(s.runs[1].moving, true);
  // Normal/misfire are paired at the same 108°; the second phase is another angle.
  assert.equal(s.runs[1].pair.normal.angle, s.runs[1].pair.failed.angle);
  assert.equal(s.runs[1].pair.normal.angle, 108);
  assert.notEqual(s.runs[1].angleA, s.runs[1].angleB);
  // The 108° slow-motion stop frame is a sample angle, never a missing event.
  let ev = await read();
  assert.deepEqual(
    ev.events.filter((e) => e.missing).map((e) => [e.n, e.angle]),
    [[7, 60]],
  );
  assert.deepEqual([ev.count, ev.gap], [11, 120]);
  // Both conditions reuse the same kinematics; the note says the curves match.
  assert.ok(
    (await p.textContent("#consistencyNote")).includes("两组一致"),
    await p.textContent("#consistencyNote"),
  );
  const recProbe = await p.evaluate(() => window.ATOMLab.records.stats());
  assert.equal(recProbe.exp, "LAB-01");
  assert.ok(recProbe.kept >= 4, "kept " + recProbe.kept);
  assert.ok(recProbe.pairs >= 1, "pairs " + recProbe.pairs);
  assert.deepEqual(recProbe.cylinders, [7]);
  // Restore returns the 60° cadence without moving the current angle.
  const beforeRestore = await read();
  await p.evaluate(() => window.ATOMLab.command({ action: "restore" }));
  const afterRestore = await read();
  assert.equal(afterRestore.angle, beforeRestore.angle);
  assert.deepEqual([afterRestore.count, afterRestore.gap], [12, 60]);
  assert.equal(afterRestore.events.some((e) => e.missing), false);
  // Back in the whole-engine view the comparison note clears; in comparing view
  // it stays because the same kinematics still match.
  await p.evaluate(() => window.ATOMLab.command({ action: "overview" }));
  assert.equal((await read()).comparing, false);
  assert.equal(await p.textContent("#consistencyNote"), "");
  // Switching cylinder isolates the historical block; cross-block never pairs.
  await p.evaluate(() => {
    window.ATOMLab.command({ action: "select", n: 11 });
    window.ATOMLab.command({ action: "misfire" });
    window.ATOMLab.command({ action: "sample" });
  });
  const recSwitch = await p.evaluate(() => window.ATOMLab.records.stats());
  assert.deepEqual(recSwitch.cylinders.slice().sort((a, b) => a - b), [7, 11]);
  assert.equal(recSwitch.pairs, recProbe.pairs);
  // Cancel since the mark removes only the unconfirmed samples.
  const cancelProbe = await p.evaluate(() => {
    const r = window.ATOMLab.records;
    const before = r.stats();
    const m = r.mark();
    window.ATOMLab.command({ action: "misfire" });
    window.ATOMLab.command({ action: "sample" });
    const cancelled = r.cancelSince(m);
    const after = r.stats();
    return {
      cancelled,
      keptBefore: before.kept,
      keptAfter: after.kept,
      pairs: after.pairs,
    };
  });
  assert.equal(cancelProbe.cancelled, 1);
  assert.equal(cancelProbe.keptAfter, cancelProbe.keptBefore);
  // The report quotes the same structured record.
  await p.click("#lessonReport");
  await stage("report");
  review = await text();
  assert.ok(review.includes("结构化记录 · LAB-01"), review);
  assert.ok(review.includes("有效采样"), review);
  assert.ok(review.includes("同缸同角对照"), review);
  // H. Viewports and overflow.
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



