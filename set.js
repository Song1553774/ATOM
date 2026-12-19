import * as T from "three";
// The scenery is built locally so all camera angles work offline.
export function buildSet(scene, platform) {
  const brushed = new T.MeshLambertMaterial({ color: 0x212b34 });
  function disc(radius, height, y, material) {
    const o = new T.Mesh(
      new T.CylinderGeometry(radius, radius, height, 144),
      material,
    );
    o.position.y = y;
    platform.add(o);
    o.receiveShadow = true;
    return o;
  }
  disc(7.68, 0.21, -0.14, brushed);
  disc(
    7.5,
    0.16,
    -0.31,
    new T.MeshStandardMaterial({
      color: 0x10161c,
      metalness: 0.82,
      roughness: 0.28,
    }),
  );
  const edge = new T.MeshBasicMaterial({ color: 0x7ecbdd });
  disc(7.49, 0.025, -0.238, edge);
  const wall = new T.Group();
  scene.add(wall);
  const ribs = new T.MeshStandardMaterial({
    color: 0x283139,
    metalness: 0.67,
    roughness: 0.46,
  });
  const seams = new T.MeshBasicMaterial({ color: 0x517988 });
  const lamp = new T.MeshBasicMaterial({ color: 0xafcfda });
  for (let i = 0; i < 40; i++) {
    const angle = (i * Math.PI) / 20,
      bay = new T.Group();
    bay.rotation.y = angle;
    wall.add(bay);
    for (const [width, height, z, y, material] of [
      [5.14, 15, -32, 2.4, ribs],
      [0.1, 11, -31.8, 2.5, seams],
      [4.36, 0.075, -31.6, 6.6, lamp],
      [1.12, 0.12, -31.6, -1.1, seams],
    ]) {
      const panel = new T.Mesh(
        new T.BoxGeometry(width, height, 0.18),
        material,
      );
      panel.position.set(0, y, z);
      bay.add(panel);
    }
  }
  const ground = new T.Mesh(
    new T.CircleGeometry(43, 96),
    new T.MeshLambertMaterial({ color: 0x17222d }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -3.99;
  scene.add(ground);
  const grid = new T.GridHelper(76, 38, 0x304453, 0x304453);
  grid.material.transparent = true;
  grid.material.opacity = 0.18;
  grid.position.y = -3.97;
  scene.add(grid);
  const fog = new T.Fog(0x162432, 28, 65);
  // Keep the far half of the cyclorama behind the specimen at every zoom.
  scene.onBeforeRender = (_renderer, _scene, camera) => {
    for (const bay of wall.children) {
      const a = bay.rotation.y;
      bay.visible =
        -Math.sin(a) * camera.position.x - Math.cos(a) * camera.position.z < 0;
    }
    const distance = camera.position.length();
    fog.near = Math.max(28, distance + 11);
    fog.far = fog.near + 38;
  };
  return (theme) => {
    const lab = theme === "lab",
      warm = theme === "gallery";
    wall.visible = lab;
    grid.visible = lab;
    scene.fog = fog;
    fog.color.setHex(lab ? 0x162432 : warm ? 0x282120 : 0x0c1119);
    scene.background = fog.color;
    fog.far = lab ? 59 : 77;
    ground.visible = theme !== "obsidian";
    ground.material.color.setHex(warm ? 0x352c29 : 0x17222d);
    edge.color.setHex(warm ? 0xf4a977 : lab ? 0x82c9ed : 0xbecdd6);
  };
}
