import * as T from "three";
import { lens } from "./lens.js";
import { encodeReflectance } from "./lighting.js";

// As in Three's RoomEnvironment, light cards appear in reflections only.
// Negative space between the strips gives polished steel its dark return.
function reflections(renderer, warm) {
  const room = new T.Scene();
  room.background = new T.Color(0.012, 0.013, 0.017);
  const cool = warm ? 0xc5dcff : 0x84c3ff,
    gold = warm ? 0xffbb79 : 0xffc592;
  function card(x, y, z, w, h, tint, power, angle = 0) {
    const panel = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        color: new T.Color(tint).multiplyScalar(power),
        side: T.DoubleSide,
      }),
    );
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    panel.rotateZ(angle);
    room.add(panel);
  }
  card(-2, 6, -4, 11, 1.26, warm ? gold : cool, 30);
  card(1, 6, 2, 9, 1.75, warm ? 0xffe1c1 : 0xfff9ef, 5.4, -0.22);
  card(5, 2, -3, 0.75, 7, gold, 11);
  card(-6, 2, 2, 1.25, 6, warm ? gold : cool, 13, 0.28);
  card(0, 1, 7, 8, 0.43, 0xfff3e5, 3.5, 0.4);
  card(4, -1, 4, 0.48, 6, warm ? gold : cool, 6, -0.25);
  card(0, -4, 2, 10, 1.2, warm ? gold : cool, 0.82);
  card(-2, -1, -5, 8, 1, gold, 3);
  const pm = new T.PMREMGenerator(renderer);
  const env = pm.fromScene(room, 0.009).texture;
  pm.dispose();
  for (const o of room.children) {
    o.material.dispose();
    o.geometry.dispose();
  }
  return env;
}

// Circular machining on the pulley, with the tool pitch filtered at distance.
// Use world coordinates so instanced screws and the turning face agree.
function finishSurface(mat, warm) {
  const compile = mat.onBeforeCompile,
    key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + "-studio";
  mat.onBeforeCompile = function (s, r) {
    compile.call(this, s, r);
    const pos = "varying vec3 studioPos;\n";
    s.vertexShader =
      pos +
      s.vertexShader.replace(
        "#include <project_vertex>",
        `
 vec4 pointOnSet=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 pointOnSet=instanceMatrix*pointOnSet;
 #endif
 studioPos=(modelMatrix*pointOnSet).xyz;
 #include <project_vertex>`,
      );
    s.fragmentShader =
      pos +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        (warm
          ? `
 // Black flags around the movement keep reflections from the rear links
 // from washing out the hairspring through the open balance window.
 float falloff=smoothstep(-.28,.02,studioPos.z);
 outgoingLight*=mix(.68,1.,falloff);
 float inCase=1.-smoothstep(1.1,1.8,length(studioPos.xy));
 outgoingLight*=mix(1.,.012,(1.-falloff)*inCase);
 `
          : `
 {vec2 hub=studioPos.yz-vec2(3.39,1.96);
 float radius=length(hub);
 float face=smoothstep(5.24,5.33,studioPos.x)*(1.-smoothstep(.74,.76,radius));
 vec2 axis=hub/max(.0001,radius);
 float turn=radius*1160.;
 float cut=(sin(turn)+.42*sin(turn*1.765))*(1.-smoothstep(1.,4.,fwidth(turn)));
 vec2 beam=normalize(vec2(.64,.74)+.5*cameraPosition.yz/max(cameraPosition.x,.1));
 float along=abs(dot(axis,beam));
 float sheen=pow(along,16.)+.54*pow(1.-along,6.);
 vec3 tint=mix(vec3(.33,.61,1.),vec3(1.,.62,.31),smoothstep(-.38,.38,axis.y));
 outgoingLight=mix(outgoingLight,(outgoingLight*.56+tint*sheen*.085*smoothstep(.14,.21,radius))*(.96+.11*cut),face); }
 `) + "\n#include <opaque_fragment>",
      );
  };
}

export function rig(setup, warm = false) {
  const scene = new T.Scene(),
    r = new T.WebGLRenderer({ alpha: true });
  r.setSize(1920, 1080);
  r.setClearColor(0, 0);
  r.toneMapping = T.AgXToneMapping;
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFSoftShadowMap;
  const cam = new T.PerspectiveCamera(30, 16 / 9, 0.012, 110);
  scene.environment = reflections(r, warm);
  scene.environmentIntensity = warm ? 0.83 : 0.92;
  const sun = new T.DirectionalLight(warm ? 0xffdfbc : 0xfff3e2, 2.3);
  const a = warm ? 4 : 8;
  sun.position.set(-a, 2 * a, 1.5 * a);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -a,
    right: a,
    top: a,
    bottom: -a,
    near: 0.1,
    far: 4 * a,
  });
  sun.shadow.normalBias = 0.002 * a;
  sun.shadow.bias = -0.00009;
  const rim = new T.DirectionalLight(warm ? 0xffb67e : 0x88caff, 5.1);
  rim.position.set(2, 4, -6);
  const fill = new T.DirectionalLight(warm ? 0xffe6c7 : 0xcbe2ff, 0.23);
  fill.position.set(0.2, 0.4, 2);
  scene.add(sun, rim, fill);
  setup(scene);
  const finished = new Set();
  scene.traverse((o) => {
    const mat = o.material;
    if (!mat?.isMeshStandardMaterial || finished.has(mat)) return;
    finished.add(mat);
    if (!mat.transparent) finishSurface(mat, warm);
    encodeReflectance(mat);
    if (mat.metalness > 0.8)
      mat.roughness = Math.max(0.105, mat.roughness * 0.83);
    if (!warm && mat.vertexColors) mat.color.setHex(0xffc390);
  });
  const shoot = lens(r, scene, cam, true);
  return ({
    target,
    dir,
    d,
    roll = 0,
    focus = d,
    aperture = 0,
    pan = 0,
    floor = null,
    exposure = 1,
  }) => {
    scene.environmentRotation.y = pan;
    r.toneMappingExposure = exposure;
    cam.position.copy(dir).setLength(d).add(target);
    cam.lookAt(target);
    cam.rotateZ(roll);
    if (floor !== null) {
      cam.position.y = 2 * floor - cam.position.y;
      const reflected = target.clone();
      reflected.y = 2 * floor - target.y;
      cam.lookAt(reflected);
      r.toneMappingExposure = exposure * 1.55;
      r.render(scene, cam);
      return r.domElement;
    }
    shoot(focus, aperture, true);
    return r.domElement;
  };
}
