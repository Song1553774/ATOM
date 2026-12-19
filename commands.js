import { order } from "./engine.js";
export const parts = { rod: 12, piston: 12, pin: 13, crank: 16, fly: 10 };
const cylinder = (n) => order.includes(n);
export function validate(p) {
  if (!p || Array.isArray(p) || typeof p !== "object") return null;
  const keys = Object.keys(p).sort().join();
  if (
    p.action === "compare" &&
    keys === "a,action,b" &&
    cylinder(p.a) &&
    cylinder(p.b) &&
    p.a !== p.b
  )
    return p;
  if (
    p.action === "inspect" &&
    keys === "action,n,part" &&
    typeof p.part === "string" &&
    Object.hasOwn(parts, p.part) &&
    (["fly", "crank"].includes(p.part) ? p.n === null : cylinder(p.n))
  )
    return p;
  if (keys === "action" && ["home", "cut", "pause", "play"].includes(p.action))
    return p;
  return null;
}
export function local(text, n) {
  const t = text
    .replace(/[\s，。？！、,?!]/g, "")
    .replace(/十二|十一|[一二三四五六七八九十]/g, (x) =>
      "零 一 二 三 四 五 六 七 八 九 十 十一 十二".split(" ").indexOf(x),
    );
  const pair = t.match(
    /^(?:请)?(?:帮我)?(?:为什么|比较|对比|查看)?第?(\d+)号?(?:气?缸)?(?:和|与|跟|对比)第?(\d+)号?气?缸(?:的)?(?:运动状态|运动|相位|冲程)?(?:不同|不一样|有什么区别|差异|对比)?$/,
  );
  if (pair) return validate({ action: "compare", a: +pair[1], b: +pair[2] });
  const part = t.match(
    /^(?:请)?(?:帮我)?(?:拆解到|拆到|查看|放大|解释|观察|展示|拆解|高亮|看看)?(?:第?(\d+)号?气?缸的?)?(活塞连杆组|活塞销|活塞|连杆|曲轴|飞轮)(?:(?:并)?解释(?:一下)?连杆的作用|的作用|有什么用)?$/,
  );
  if (part) {
    const id = {
      活塞连杆组: "rod",
      活塞销: "pin",
      活塞: "piston",
      连杆: "rod",
      曲轴: "crank",
      飞轮: "fly",
    }[part[2]];
    return validate({
      action: "inspect",
      part: id,
      n: part[1] ? +part[1] : ["fly", "crank"].includes(id) ? null : n,
    });
  }
  return validate({
    action: {
      复位: "home",
      回装: "home",
      整机: "home",
      剖视: "cut",
      暂停: "pause",
      继续: "play",
      播放: "play",
    }[t],
  });
}
