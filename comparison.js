import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { state, R, rad } from "./engine.js";

// One source for the experiment pair and the single-cylinder tutorial.
export function copyCylinder(unit, pair) {
  const copies = [];
  pair.forEach((view) => view.parts.clear());
  for (const part of unit.children) {
    if (
      !["piston", "rod", "pin", "circlip", "rodCap"].includes(
        part.userData.part,
      )
    )
      continue;
    part.traverse((o) => {
      if (!o.isMesh || o.material.isMeshBasicMaterial) return;
      const twins = pair.map((view) => {
        const mesh = new T.Mesh(o.geometry, o.material);
        mesh.matrixAutoUpdate = false;
        view.parts.add(mesh);
        return mesh;
      });
      copies.push({ o, twins, rod: part.userData.part === "rod" });
    });
  }

  return copies;
}

// Both views sample the same assembled mechanism, even when combustion is absent.
export function createComparison(renderer, studio, details) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera();
  camera.position.z = 10;
  const key = new T.DirectionalLight(0xfff4e6, 3);
  key.position.set(3, 5, 4);
  scene.add(key, new T.HemisphereLight(0xe1efff, 0x505666, 1.2));
  const metal = new T.MeshStandardMaterial({
    color: 0x8996a6,
    metalness: 0.85,
    roughness: 0.32,
  });
  const dark = new T.MeshStandardMaterial({
    color: 0x344457,
    metalness: 0.7,
    roughness: 0.34,
  });
  const glow = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: { phase: { value: 0 } },
    vertexShader:
      "varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: [
      "varying vec2 v; uniform float phase;",
      "void main(){",
      "float x=v.x-.5; float t=phase*.09;",
      "float ripple=.09*sin(x*25.+t+sin(v.y*5.+t))+.055*sin(x*49.-t*1.7+v.y*5.);",
      "float heat=clamp(1.1-abs(x)*1.2-v.y*.42+ripple,0.,1.);",
      "vec3 c=mix(vec3(1.,.19,.02),vec3(1.,.97,.64),pow(heat,3.));",
      "gl_FragColor=vec4(c,.94-.4*phase/180.); }",
    ].join("\n"),
  });
  const cold = new T.MeshBasicMaterial({
    color: 0x406381,
    transparent: true,
    opacity: 0.29,
  });
  const ice = new T.MeshBasicMaterial({ color: 0xb5e1ff, toneMapped: false });
  function add(parent, geometry, mat, x, y, z) {
    const mesh = new T.Mesh(geometry, mat);
    parent.add(mesh);
    mesh.position.set(x, y, z);
    return mesh;
  }
  function build() {
    const root = new T.Group(),
      crank = new T.Group(),
      parts = new T.Group();
    scene.add(root);
    root.add(crank, parts);
    parts.rotation.y = 1.36;
    for (const side of [-1, 1]) {
      add(
        root,
        new RoundedBoxGeometry(0.075, 2.38, 0.43),
        metal,
        side * 0.65,
        2.04,
        0,
      );
      add(
        root,
        new RoundedBoxGeometry(0.12, 2.38, 0.26),
        dark,
        side * 0.735,
        2.04,
        0,
      );
      for (let k = 0; k < 6; k++)
        add(
          root,
          new RoundedBoxGeometry(0.22, 0.038, 0.35),
          metal,
          side * 0.755,
          3.13 - k * 0.12,
          0,
        );
    }
    add(root, new RoundedBoxGeometry(1.74, 0.13, 0.6), metal, 0, 3.295, 0);
    add(root, new RoundedBoxGeometry(1.58, 0.055, 0.48), dark, 0, 3.39, 0);
    add(root, new T.TorusGeometry(0.932, 0.014, 8, 96), metal, 0, 0, -0.55);
    add(crank, new RoundedBoxGeometry(0.49, 1.25, 0.24), metal, 0, 0.23, -0.34);
    for (const [r, y, z, d, m] of [
      [0.44, -0.42, -0.34, 0.25, dark],
      [0.235, 0, 0.03, 0.54, metal],
      [0.14, 0, 0.32, 0.05, dark],
      [0.195, R, 0, 0.51, metal],
      [0.118, R, 0.27, 0.04, dark],
    ]) {
      add(crank, new T.CylinderGeometry(r, r, d, 64), m, 0, y, z).rotation.x =
        Math.PI / 2;
    }
    const gas = add(root, new T.PlaneGeometry(1.21, 1), glow, 0, 0, 0.02);
    const cross = new T.Group();
    root.add(cross);
    for (const side of [-1, 1])
      add(
        cross,
        new RoundedBoxGeometry(0.32, 0.038, 0.02),
        ice,
        0,
        0,
        0.16,
      ).rotation.z = (side * Math.PI) / 4;

    const push = new T.Group(),
      spin = new T.Group();
    root.add(push);
    crank.add(spin);
    const white = new T.MeshBasicMaterial({
      color: 0xfff9df,
      toneMapped: false,
    });
    for (const x of [-0.31, 0, 0.31]) {
      add(
        push,
        new T.CylinderGeometry(0.016, 0.016, 0.24, 12),
        white,
        x,
        0.24,
        0.2,
      );
      add(
        push,
        new T.ConeGeometry(0.075, 0.12, 16),
        white,
        x,
        0.075,
        0.2,
      ).rotation.z = Math.PI;
    }
    add(spin, new T.TorusGeometry(0.974, 0.017, 8, 48, 1.24), ice, 0, 0, 0.81);
    add(
      spin,
      new T.ConeGeometry(0.065, 0.15, 16),
      ice,
      0.974,
      0,
      0.81,
    ).rotation.z = Math.PI;
    spin.rotation.z = -2.4;
    // Rotate the arrow with the crank rather than the fixed cylinder.
    const light = new T.PointLight(0xff7624, 0, 2.2);
    root.add(light);
    return { root, crank, parts, gas, cross, push, spin, light };
  }
  const pair = [build(), build()];
  const highlight = new T.MeshStandardMaterial({
    color: 0x70cfff,
    emissive: 0x123a57,
    metalness: 0.56,
    roughness: 0.29,
  });
  let source, copies;
  const inverse = new T.Matrix4();
  return (angle, n, failed, aspect, teaching) => {
    const unit = details[n].pistonDetail.parent.parent;
    if (source !== unit) {
      source = unit;
      copies = copyCylinder(unit, pair);
    }
    inverse.copy(unit.matrixWorld).invert();
    for (const { o, twins, rod } of copies) {
      twins[1].material = teaching && rod ? highlight : o.material;
      twins[0].matrix.multiplyMatrices(inverse, o.matrixWorld);
      twins[1].matrix.copy(twins[0].matrix);
    }
    scene.environment = studio.environment;
    scene.environmentRotation.copy(studio.environmentRotation);
    const height = Math.max(5.95, 4.25 / aspect),
      width = height * aspect;
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = 1.34 + height / 2;
    camera.bottom = 1.34 - height / 2;
    camera.updateProjectionMatrix();
    const { phase, pin } = state(angle, n);
    glow.uniforms.phase.value = phase;
    pair.forEach(({ root, crank, gas, cross, push, spin, light }, i) => {
      root.position.x = (i - 0.5) * width * 0.5;
      crank.rotation.z = -phase * rad;
      const power = phase < 180,
        burning = power && !(i && failed);
      gas.material = burning ? glow : cold;
      gas.scale.y = 3.23 - pin - 0.44;
      gas.position.y = cross.position.y = 3.23 - gas.scale.y / 2;
      push.visible = burning;
      push.position.y = pin + 0.46;
      push.scale.y = Math.min(1, gas.scale.y * 2);
      spin.visible = power && !burning;
      cross.visible = power && !burning;
      cross.scale.setScalar(Math.min(1, gas.scale.y * 3));
      light.position.set(0, 3.24, 0.74);
      light.intensity = burning ? 3.2 * (1 - phase / 200) : 0;
    });
    renderer.render(scene, camera);
  };
}
