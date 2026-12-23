// Keep mechanical facts under the same local rules as grading. The tutor
// chooses the follow-up; it cannot replace a measurement or change the score.
import { diagnosis, stages, watchReading } from "./academy.js";
export function evidenceGuide(data) {
  if (data.kind === "diagnosis") {
    const { n, score } = data;
    const {
      missing,
      neighbors: [before, after],
      gap,
    } = diagnosis(n).grade(n, 120);
    const wrap = after < before ? "（跨过 720°）" : "";
    const summary =
      n +
      " 缸在 " +
      missing +
      "° 有计划做功，但本周期失火，实际未做功。相邻有效事件从 " +
      before +
      "° 到 " +
      after +
      "°" +
      wrap +
      "，间隔 " +
      gap +
      "°。";
    return {
      summary,
      basis: "model",
      context:
        summary + " 学生答对 " + score + "/2。答对后优先迁移，答错先引导读图。",
      questions: {
        sequence: "沿点火顺序检查空槽，两侧分别是哪两个缸？",
        interval: "正常每隔 60° 做功一次。跳过一个位置，要跨几个间隔？",
        transfer: "换成另一个气缸失火，缺口位置和最大间隔各会怎样变化？",
      },
    };
  }
  if (data.kind === "watch") {
    const { beats, degrees } = watchReading(data.seconds);
    const summary =
      "摆轮每次完整振荡释放两次，每个半振释放一次。每秒释放 5 次，小秒针与四轮同步。已释放 " +
      beats +
      " 次，小秒针累计 " +
      degrees[3] +
      "°。";
    return {
      summary,
      basis: "calculation",
      context:
        summary +
        " 本次观察 " +
        data.seconds.toFixed(2) +
        " 秒。短时优先观察半振，整分钟优先验证传动比。",
      questions: {
        beat: "连续单步两次，摆轮和小秒针各有什么变化？",
        ratio: "四轮转一圈时，二轮转过多少度？",
        release: "小秒针一圈要经过多少次释放？每次前进多少度？",
      },
    };
  }
  if (data.kind === "train") {
    const { step, reverse, mistakes } = data;
    const stage = stages.find(([, name]) => step === name);
    if (!stage) return null;
    const [id] = stage;
    const reasons = reverse
      ? {
          train: "轮系的轴端需要先对位，夹板才能落座。",
          plates: "夹板要先支承轮轴，螺钉才能将它固定。",
          screws: "夹板已就位，拧紧螺钉才能固定夹板。",
        }
      : {
          screws: "螺钉仍固定着夹板，不能直接抬起夹板。",
          plates: "夹板仍在支承轮轴，抬离它后才能取出轮系。",
          train: "夹板已移开，轮轴不再受夹板约束。",
        };
    const summary =
      (reverse ? "回装阶段，当前应装回" : "拆解阶段，当前应拆下") +
      step +
      "。" +
      reasons[id];
    return {
      summary,
      basis: "model",
      context:
        summary +
        " 已错序 " +
        mistakes +
        " 次。首次可观察零件关系，多次错序可回顾操作顺序。",
      questions: {
        dependency: "夹板和螺钉分别负责支承和固定什么？",
        order: reverse
          ? "从轮系开始，这三个部件应按什么顺序归位？"
          : "从固定螺钉开始，这三个部件应按什么顺序移开？",
        observe: "观察当前画面，轮轴的上端是否还在夹板内？",
      },
    };
  }
  return null;
}
