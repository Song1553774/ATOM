import test from "node:test";
import assert from "node:assert/strict";
import { coachRequest, localCoach } from "../challenge/diagnostic-coach.js";
import { trial } from "../challenge/diagnosis.js";
for (const [model, reason, expected] of [
  ["V", "那根杆子还在来回移动，缸里一定点着了", "mark"],
  ["V", "推杆一直向下滑，说明里头仍然有火", "mark"],
  ["M", "把表盘的时刻改到晚上，能不能多用一会", "reserve"],
  ["M", "表冠在校时挡，旋转也能存动力吗", "reserve"],
  ["M", "我不看校时挡，只关心走多久", "endurance"],
  ["V", "先不看那根杆子，只关心哪个角度没烧", "slot"],
])
  test(reason, () =>
    assert.equal(
      localCoach(coachRequest(trial(model, 0), 0, reason)).nextProbe,
      expected,
    ),
  );
