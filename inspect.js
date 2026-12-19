import * as T from "three";
const catalog = {
  springSeat: [
    "气门弹簧下座",
    "表面硬化钢",
    "支承弹簧下端，限制弹簧横向偏移。",
  ],
  camCap: ["凸轮轴轴承盖", "铝合金", "与缸盖共同支承凸轮轴的轴颈。"],
  retainer: ["气门弹簧上座", "合金钢", "承托弹簧并将回位力传给气门。"],
  keepers: ["气门锁片", "淬硬钢", "成对扣入气门杆槽，锁定弹簧上座。"],
  pin: ["活塞销", "渗碳钢", "连接活塞和连杆小头，允许连杆摆动。"],
  circlip: ["活塞销挡圈", "弹簧钢", "限制活塞销沿轴向窜动。"],
  rodCap: ["连杆大头盖", "锻钢 · 轴瓦", "与连杆大头配合，包住曲柄销。"],
  mainCap: ["主轴承盖", "球墨铸铁 · 轴瓦", "定位主轴颈并承受曲轴的径向载荷。"],
  bolt: ["内六角螺栓", "合金钢", "通过螺纹预紧连接面，限制部件相对位移。"],
  seat: ["螺栓座", "铝合金", "定位紧固件并承受夹紧载荷。"],
  loom: [
    "点火线束",
    "铜导线 · 编织护套",
    "将点火信号传到各缸线圈，护套隔离磨损。",
  ],
  coil: ["点火线圈接口", "增强尼龙 · 铜触点", "连接线束与点火线圈。"],
  bell: ["进气喇叭口", "抛光铝合金", "卷边入口引导空气平顺进入进气道。"],
  inlet: ["进气与供给轨", "铝合金 · 钢", "为各缸组织进气和供给支路。"],
  header: ["排气集合器", "耐热不锈钢", "汇集同组气缸排出的高温废气。"],
  runner: ["排气歧管支管", "耐热不锈钢", "将单缸废气从排气口引向集合器。"],
  cover: ["气门室盖", "镁合金", "封闭配气机构，阻挡润滑油飞溅。"],
  block: ["气缸体", "铸铝合金 · 缸套", "支承缸套，为活塞往复运动提供导向。"],
  head: ["气缸盖总成", "铝合金 · 合金钢", "封闭缸孔上部，承载配气机构。"],
  case: ["曲轴箱总成", "铸铝合金", "定位曲轴支承并封闭下部润滑空间。"],
  crank: ["曲轴", "锻造合金钢", "通过曲柄销把连杆推力转换成旋转扭矩。"],
  piston: ["活塞", "铝硅合金", "承受燃气压力并通过活塞销向连杆传力。"],
  rod: ["连杆", "锻造合金钢", "连接活塞销与曲柄销，传递交变载荷。"],
  fly: ["飞轮", "钢", "储存转动能量，减小冲程间的转速波动。"],
  drive: ["前端传动总成", "合金钢 · 橡胶", "将曲轴的旋转传递至从动机构。"],
  pulley: ["传动带轮", "铝合金 · 钢", "通过皮带传递扭矩。"],
  idler: ["张紧轮", "钢 · 滚动轴承", "保持传动带张力，抑制松边振动。"],
  belt: ["传动带", "纤维增强橡胶", "沿轮系传递动力。"],
  cam: ["凸轮轴与凸轮", "表面硬化钢", "按曲轴相位控制气门的开启与升程。"],
  spring: ["气门弹簧", "弹簧钢", "凸轮转过后使气门复位并保持密封。"],
  intakeValve: ["进气门", "合金钢", "按配气相位打开或封闭进气通道。"],
  exhaustValve: ["排气门", "耐热钢", "在排气冲程开启，使废气离开燃烧室。"],
  hose: ["柔性连接管", "增强橡胶 · 金属卡箍", "连接相邻管段并吸收振动。"],
  oil: ["回流硬管", "不锈钢", "沿曲轴箱引导介质回流。"],
};
const tint = new T.MeshBasicMaterial({
  color: 0xff982d,
  transparent: true,
  opacity: 0.61,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -2,
});
const accent = tint.clone();
accent.opacity = 0.23;
export function inspector(scene) {
  const outline = new T.Group();
  scene.add(outline);
  const panel = document.getElementById("inspection");
  let joint;
  const pivot = new T.Group();
  scene.add(pivot);
  const batches = scene.children.filter(
    (m) => m.isInstancedMesh && m.userData.source,
  );
  let solo = false,
    canFloat = false;
  function clear() {
    if (solo) {
      for (const mesh of batches) mesh.layers.enable(0);
      scene.add(outline);
      outline.position.set(0, 0, 0);
      solo = false;
    }
    canFloat = false;
    joint = null;
    document.getElementById("socket").hidden = true;
    outline.clear();
    panel.hidden = true;
  }
  function pick(hit) {
    return select(hit.object.userData.source[hit.instanceId], hit.point);
  }
  function select(node, point) {
    clear();

    let cylinder, part;
    for (let p = node; p; p = p.parent) {
      cylinder ??= p.userData.n;
      if (!part && catalog[p.userData.part]) part = p;
    }
    if (!part) return;
    canFloat = [
      "cam",
      "camCap",
      "spring",
      "keepers",
      "retainer",
      "pin",
      "rodCap",
      "rod",
      "mainCap",
      "piston",
      "crank",
      "fly",
      "intakeValve",
      "exhaustValve",
    ].includes(part.userData.part);
    joint = part.userData.joint;
    const [name, material, role] = catalog[part.userData.part];
    document.getElementById("name").textContent =
      (cylinder ? cylinder + " 缸 · " : "") + name;
    document.getElementById("material").textContent = material;
    document.getElementById("role").textContent = role;
    panel.hidden = false;
    const bounds = new T.Box3();
    function highlight(o) {
      if (!o.visible || (o !== part && o.userData.part)) return;
      if (o.isMesh) {
        const overlay = new T.Mesh(o.geometry, tint);
        overlay.matrixAutoUpdate = false;
        overlay.source = o;
        if (joint) overlay.material = accent;
        overlay.matrix.copy(o.matrixWorld);
        overlay.renderOrder = 3;
        outline.add(overlay);
        bounds.expandByObject(overlay);
      }
      o.children.forEach(highlight);
    }
    highlight(part);
    const radius = bounds.getBoundingSphere(new T.Sphere()).radius;
    const target =
      radius < 2 ? bounds.getCenter(new T.Vector3()) : point.clone();
    return { target, cylinder, radius };
  }
  function sync() {
    for (const mesh of outline.children) {
      mesh.matrix.copy(mesh.source.matrixWorld);
      mesh.matrixWorldNeedsUpdate = true;
    }
  }
  return {
    get solo() {
      return solo;
    },
    get canFloat() {
      return canFloat;
    },
    isolate() {
      for (const mesh of batches) mesh.layers.disable(0);
      for (const mesh of outline.children) mesh.material = mesh.source.material;
      const bounds = new T.Box3().setFromObject(outline, true);
      outline.position.copy(bounds.getCenter(new T.Vector3())).negate();
      pivot.add(outline);
      pivot.position.set(0, 2, 0);
      pivot.rotation.y = 0;
      solo = true;
      const span = bounds.getSize(new T.Vector3());
      return {
        radius: bounds.getBoundingSphere(new T.Sphere()).radius,
        wide: span.x > 2.5 * Math.max(span.y, span.z),
      };
    },
    animate(t) {
      pivot.rotation.y = 0.24 * Math.sin(t * 0.00047);
      pivot.position.y = 2 + 0.019 * Math.sin(t * 0.0011);
    },
    pick,
    select,
    sync,
    clear,
    get joint() {
      return joint;
    },
  };
}
