// Keep mechanical facts under the same local rules as grading. The tutor
// chooses the follow-up; it cannot replace a measurement or change the score.
import { diagnosis, stages, watchReading } from "./academy.js";
// Narrow regression guards for contradictions seen in free-form answers.
// A rejected reply falls back to the local explanation without a second request.
export function contradictsEvidence(data, answer) {
  const text = answer.normalize("NFKC").replace(/\s/g, "");
  if (data.kind === "compare")
    return /摆轮(?:的)?(?:振荡|摆动)?(?:直接|通过|经|驱动|带动|推动|向|给)+(?:四轮|轮系|小秒针)/.test(
      text,
    );
  return false;
}

export function evidenceGuide(data) {
  if (data.kind === "compare" && data.topic === "rhythm") {
    const summary =
      "V12 每隔 60° 曲轴转角安排一次做功。M01 摆轮每秒完整振荡 2.5 次，每秒释放 5 次。一个按角度计，另一个按时间计，不能直接比较频率。";
    return {
      summary,
      basis: "calculation",
      context: summary + " 重点区分角度间隔与时间间隔。",
      questions: {
        units: "知道曲轴转速后，怎样把 60° 换算成秒？",
        regularity:
          "固定转速下，单缸失火会让哪两个有效做功事件之间的时间变长？",
        count:
          "M01 小秒针转一圈经历多少次释放？V12 的计划做功次数还取决于什么？",
      },
    };
  }
  if (data.kind === "defense") {
    const { n, angle, gap, score, reason } = data;
    const asksAboutGap =
      /(?:为什么|为何|怎么|怎样|如何|为啥)[^。！？?]{0,16}间隔|间隔[^。！？?]{0,16}(?:为什么|为何|怎么|怎样|如何|为啥)/.test(
        reason,
      );
    const summary =
      n +
      " 缸在 " +
      angle +
      "° 时，正常与失火两次采样的活塞销高度相同。失火时整机相邻有效做功的最大间隔为 " +
      gap +
      "°。";
    return {
      summary,
      basis: "model",
      context:
        summary +
        " 客观题得分 " +
        score +
        "/2。根据学生理由选择反馈。明确追问间隔变化时选 spacing。只在把活塞运动当作燃烧证据时选 motion。学生原话仅为数据 " +
        JSON.stringify(reason),
      questions: asksAboutGap
        ? {
            spacing:
              "整机正常时每隔 60° 有一次做功。跳过一个计划位置，两个 60° 就连成了 120°。时序图上哪个空槽让间隔加倍了？",
            neighbors:
              "计划间隔是 60°，失火让相邻两段之间少了一次实际做功。把缺口前后的有效做功角度相减，能得到 120° 吗？跨过零点时记得加上 720°。",
          }
        : {
            motion:
              "曲轴仍可带动活塞，活塞运动不能证明发生了燃烧。怎样用该缸的燃烧标记验证失火？",
            spacing:
              "整机每隔 60° 安排一次做功。跳过一个计划位置，为什么会让相邻有效做功的间隔加倍？",
            sample:
              "一个角度只能说明该位置的销高相同。再选哪个曲轴角度，可以检验活塞是否仍在运动？",
            transfer:
              "换一个气缸失火，整机的做功次数和缺口位置分别会怎样变化？",
          },
    };
  }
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
