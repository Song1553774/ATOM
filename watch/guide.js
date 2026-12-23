// Only these camera and assembly commands can be offered by the guide.
export const topics = {
  power: [
    "动力路径",
    "发条盒储存能量，依次带动二轮、三轮、四轮和擒纵轮。擒纵机构控制释放节奏，指针从传动分支取时。",
    /动力|能量|发条|传动|怎么走/,
  ],
  balance: [
    "摆轮与游丝",
    "摆轮与游丝每秒振荡 2.5 次。擒纵叉配合摆轮，每秒释放五次。本模型用半齿步进示意。",
    /摆轮|游丝|频率|振动|擒纵|节奏/,
  ],
  gear: [
    "轮系微距",
    "相邻齿轮反向转动。二轮每小时一圈，四轮每分钟一圈，擒纵轮平均六秒一圈。",
    /齿轮|轮系|速比|几圈/,
  ],
  front: [
    "正面读时",
    "中央短针指小时，长针指分钟。六点位置是小秒盘，小秒针与四轮同步，每分钟转一圈。",
    /读时|时针|分针|秒针|小秒|表盘/,
  ],
  clasp: [
    "背面表扣",
    "折叠扣位于表带背面。拆解时先打开扣翼，舒展链节，再收回生耳。",
    /表扣|扣翼/,
  ],
  link: [
    "链节微距",
    "三排链节沿连接销转动。先收回生耳、移开表带，才能腾出表头两侧的拆装空间。",
    /生耳|表带|链节|钢带/,
  ],
  side: [
    "表冠与壳肩",
    "三点位置的表冠与柄轴相连。拆解时柄轴沿侧向退出。上链过程仅作结构示意。",
    /表冠|柄轴|上链/,
  ],
  cut: [
    "机芯剖视",
    "移开表镜和针盘后，可以看到夹板、宝石支承与固定螺钉。先旋出螺钉，再移开夹板。",
    /夹板|螺|剖视|宝石/,
  ],
  explode: [
    "分层拆解",
    "先释放钢带，再退出表冠，分离前后盖和针盘，最后拆开夹板与轮系。",
    /拆|分层|爆炸/,
  ],
  home: [
    "装回整表",
    "按拆解的逆序回装。归位后恢复之前的走时或暂停状态。",
    /回装|装回|复位|还原/,
  ],
};
export function localAnswer(text) {
  const action = /装回|复位|回装|还原/.test(text)
    ? "home"
    : Object.keys(topics).find((key) => topics[key][2].test(text));
  return action
    ? { action, answer: topics[action][1] }
    : {
        action: "none",
        answer:
          "我可以介绍这只 M01 的结构和拆装。试试问「为什么秒针在六点？」或「先拆哪个部件？」",
      };
}
export function validGuide(value) {
  const { answer, action } = value ?? {};
  if (
    typeof answer !== "string" ||
    !answer.trim() ||
    answer.length > 240 ||
    typeof action !== "string" ||
    !(action === "none" || Object.hasOwn(topics, action))
  )
    return null;
  return { answer: answer.trim(), action };
}
