import { state, stages, order } from "./engine.js";

export const cycle = ["进气", "压缩", "做功", "排气"];
export const explanations = {
  进气: {
    title: "把新鲜气体吸进来",
    takeaway: "就像拉开针筒，里面的空间变大了。",
    beats: [
      ["左边的进气门打开", "新鲜气体有了入口，右边的排气门关着。"],
      ["活塞向下移动", "曲轴通过连杆拉下活塞，缸内空间变大，气体流入。"],
      ["进气门逐渐关上", "活塞降到最低处时，进气门关好，新鲜气体留在缸内。"],
    ],
  },
  压缩: {
    title: "把气体挤在一起",
    takeaway: "就像堵住针筒口，再把推杆往里推。",
    beats: [
      ["两扇气门都关着", "进气门和排气门都关闭，气体被封在气缸里。"],
      ["活塞向上移动", "曲轴通过连杆推高活塞，同样多的气体挤进更小的空间。"],
      ["气体被压紧", "气体的温度和压力升高，接下来准备点火。"],
    ],
  },
  做功: {
    title: "燃气推着活塞走",
    takeaway: "在这个气缸里，只有这一步靠燃烧出力。",
    beats: [
      ["点火，气体迅速膨胀", "两扇气门都关着，燃烧产生的高压气体向下推活塞。"],
      ["活塞向下推连杆", "看连杆下端的铜色圆点。它被推着绕中心转，直线运动就变成了转动。"],
      ["曲轴被带着转动", "就像踩自行车踏板，向下的推力让轴转起来。"],
    ],
  },
  排气: {
    title: "把废气推出去",
    takeaway: "活塞同样向上。有了出口，气体就能排走。",
    beats: [
      ["右边的排气门打开", "燃烧后的废气有了出口，左边的进气门仍然关着。"],
      ["活塞把废气向上推", "曲轴继续转，通过连杆推高活塞，废气从右边排出。"],
      ["排气门逐渐关上", "活塞回到最高处时，排气门关好，下一步又能吸气。"],
    ],
  },
};

// Use the same cylinder reference as the engine. Approach a boundary from
// inside the requested stroke, so pausing at 100% never shows the next one.
export function lessonPose(n, name, fraction) {
  const start = order.indexOf(n) * 60 + stages.indexOf(name) * 180;
  const angle = (start + Math.min(179.99999, Math.max(0, fraction * 180))) % 720;
  return { ...state(angle, n), angle, power: name === "做功" };
}

export function createSteps(count) {
  const motion = 7.2,
    rest = 1.35;
  let elapsed = 0;
  return {
    index: 0,
    playing: true,
    hold: false,
    speed: 1,
    get fraction() {
      return Math.min(1, elapsed / motion);
    },
    get finished() {
      return this.index === count - 1 && this.fraction === 1 && !this.playing;
    },
    go(index) {
      this.index = Math.min(count - 1, Math.max(0, index));
      elapsed = 0;
      this.playing = true;
    },
    seek(value) {
      elapsed = Math.max(0, Math.min(value, 1)) * motion;
      this.playing = false;
    },
    toggle() {
      if (!this.playing && this.fraction === 1) this.go((this.index + 1) % count);
      else this.playing = !this.playing;
    },
    tick(dt) {
      if (!this.playing) return;
      elapsed += dt * this.speed;
      if (elapsed < motion) return;
      if (this.hold || this.index === count - 1) this.playing = false;
      else if (elapsed >= motion + rest) this.go(this.index + 1);
    },
  };
}
