import * as T from "three";
import { lens } from "./lens.js";
import { encodeReflectance } from "./lighting.js";

// As in Three's RoomEnvironment, light cards appear in reflections only.
// Negative space between the strips gives polished steel its dark return.
export function reflections(renderer, warm) {
  const room = new T.Scene();
  room.background = new T.Color(0.012, 0.013, 0.017);
  const cool = warm ? 0xc5dcff : 0x9ecfff,
    gold = warm ? 0xffcb98 : 0xffc592;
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
  card(-2, 6, -4, 11, 0.81, warm ? gold : cool, 42);
  card(1, 6, 2, 9, 1.05, warm ? 0xffe1c1 : 0xfff9ef, 6.1, -0.22);
  card(5, 2, -3, 0.75, 7, gold, 11);
  card(-6, 2, 2, 0.76, 6, warm ? gold : cool, 13, 0.28);
  card(0, 1, 7, 8, 0.43, 0xfff3e5, 3.5, 0.4);
  card(4, -1, 4, 0.48, 6, warm ? gold : cool, 6, -0.25);
  card(0, -4, 2, 10, 1.2, gold, 1.03);
  card(-4, 2, -4, 0.22, 6, 0xfff0d9, 22, -0.16);
  card(0.8, 0.24, 6, 0.14, 7, 0xfff5ed, 9, 0.32);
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

// A neutral roughness texel and a zero bump scale let the interactive V12
// reuse one program for bare, brushed and cast steel. Never perturb a bare
// normal, even on geometry without UVs.
const white = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
white.needsUpdate = true;

// World coordinates keep instanced screws and the turning face in sync.
export function finishSurface(mat, warm, shareMaps = false) {
  const standard =
    shareMaps && !mat.isMeshPhysicalMaterial && mat.side === T.FrontSide;
  if (standard) {
    mat.roughnessMap ??= white;
    if (!mat.vertexColors && !mat.bumpMap) {
      mat.bumpMap = white;
      mat.bumpScale = 0;
    }
  }
  const compile = mat.onBeforeCompile,
    key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + "-studio";
  mat.onBeforeCompile = function (s, r) {
    compile.call(this, s, r);
    if (standard && !mat.vertexColors) {
      s.fragmentShader = s.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        "if (bumpScale != 0.0) {\n#include <normal_fragment_maps>\n}",
      );
    }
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
 float inCase=1.-smoothstep(1.7,2.05,length(studioPos.xy));
 outgoingLight*=mix(1.,.31,(1.-falloff)*inCase*smoothstep(-1.,-.58,studioPos.z));
 // Keep detail in the specular reflections on the hands and bezel.
 outgoingLight=min(outgoingLight,vec3(6.));

 `
          : `
 {vec2 hub=studioPos.yz-vec2(3.39,1.96);
 float radius=length(hub);
 float face=smoothstep(5.24,5.33,studioPos.x)*(1.-smoothstep(.74,.76,radius));
 vec2 axis=hub/max(.0001,radius);
 float turn=radius*1160.;
 float cut=(sin(turn)+.42*sin(turn*1.765))*(1.-smoothstep(1.,4.,fwidth(turn)));
 vec2 beam=normalize(vec2(.88,.24)+.6*cameraPosition.yz/max(cameraPosition.x,.1));
 float along=clamp(abs(dot(axis,beam)),0.,1.);
 float sheen=pow(along,30.)+.73*pow(max(0.,1.-along),10.);
 vec3 tint=mix(vec3(1.,.65,.35),vec3(.41,.66,1.),smoothstep(-.38,.38,axis.y));
 float machined=(smoothstep(.17,.19,radius)-smoothstep(.33,.35,radius)) + smoothstep(.57,.61,radius);
 float fastener=smoothstep(.223,.246,radius)*(1.-smoothstep(.321,.33,radius))*smoothstep(5.428,5.44,studioPos.x);
 vec3 milled=outgoingLight*(.32+.52*fastener) + tint*sheen*(.025+.69*machined)*(1.-.99*fastener);
 outgoingLight=mix(outgoingLight,milled*(.915+.245*cut),face);
 // Negative fill behind the wheel and below the polished trumpet lips.
 float flag=smoothstep(5.18,5.31,studioPos.x);
 float closeUp=1.-smoothstep(4.,12.,length(cameraPosition-vec3(5.58,3.39,1.96)));
 outgoingLight*=mix(1.,.24+.76*flag,closeUp);
 outgoingLight*=mix(vec3(1.),vec3(1.5,1.,.63),closeUp*(1.-flag)*smoothstep(-1.,1.,1.96-studioPos.z));
 outgoingLight+=closeUp*(1.-flag)*vec3(.09,.21,.32)*pow(clamp(1.-abs(dot(normal,normalize(vViewPosition))),0.,1.),5.);
 float lift=smoothstep(4.42,5.23,studioPos.y);
 float macro=1.-smoothstep(4.,12.,distance(cameraPosition,vec3(0.,5.,1.3)));
 float grain=sin(1517.*studioPos.y)*.053*(1.-smoothstep(.9,4.,fwidth(1517.*studioPos.y)));
 outgoingLight*=mix(vec3(1.),vec3(.51,.43,.39)*(.25+.45*lift+grain),macro*(1.-closeUp));
 float grazing=pow(clamp(1.-abs(dot(normal,normalize(vViewPosition))),0.,1.),4.);
 outgoingLight+=vec3(.86,.91,1.)*grazing*lift*(.6+macro*1.25);
 float lid=smoothstep(1.7,2.3,abs(studioPos.z))*smoothstep(1.,2.,studioPos.y);
 outgoingLight*=mix(vec3(1.),vec3(.50,.43,.36),lid);
 outgoingLight*=mix(vec3(1.),vec3(1.77,1.5,1.17),(1.-smoothstep(1.28,1.56,studioPos.y))*smoothstep(1.67,2.,abs(studioPos.z)));
 }
 `) + "\n#include <opaque_fragment>",
      );
  };
}

// The bell is one turned mesh. Separate the inward-facing wall, the
// rolled lip and the outside using the local radial normal before instancing.
export function turnedAlloy() {
  const mat = new T.MeshStandardMaterial({
    color: 0xb5aca3,
    metalness: 0.97,
    roughness: 0.32,
  });
  mat.onBeforeCompile = (s) => {
    const vary = "varying vec3 bellPoint; varying float facingRadius;\n";
    s.vertexShader =
      vary +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
    #include <begin_vertex>
    bellPoint=position;
    facingRadius=dot(normal.xz,normalize(position.xz));
  `,
      );
    s.fragmentShader =
      vary +
      s.fragmentShader
        .replace(
          "#include <roughnessmap_fragment>",
          `
    #include <roughnessmap_fragment>
    float inside=1.-smoothstep(-.32,-.05,facingRadius);
    float lip=smoothstep(5.249,5.265,bellPoint.y);
    float feed=(bellPoint.y+.32*length(bellPoint.xz))*1150.;
    float hair=(sin(feed)+.46*sin(1.83*feed))*(1.-smoothstep(.65,3.,fwidth(feed)));
    float coarse=sin(feed*.247+.34*sin(feed*.191))*(1.-smoothstep(.6,3.,fwidth(feed*.247)));
    hair+=coarse*.54;
    roughnessFactor=mix(.267,.39,inside)-.155*lip+.026*hair;
  `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
    float height=smoothstep(4.86,5.266,bellPoint.y);
    float rim=pow(clamp(1.-abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);
    vec3 ray=reflect(-normalize(vViewPosition),normal);
    float panel=exp(-pow(abs(ray.x-.38*ray.y-.67)*3.9,2.));
    float wide=smoothstep(5.,14.,length(vViewPosition));
    float cavity=.013+(.24+.44*wide)*height*height*height;
    float edge=exp(-pow(abs(bellPoint.y-5.265)*245.,2.));
    vec2 radial=normalize(bellPoint.xz);
    float pin=pow(max(dot(radial,normalize(vec2(-.45,-.89))),0.),23.);
    float band=pow(abs(dot(radial,normalize(vec2(.93,.37)))),9.);
    vec3 wall=(outgoingLight/(1.+outgoingLight*1.8)+vec3(.28,.3,.36)*(panel+.57*band))*cavity;
    vec3 skin=outgoingLight*vec3(.53,.49,.46)+vec3(.13,.139,.16)*rim;
    outgoingLight=mix(skin,wall,inside);
    outgoingLight=mix(outgoingLight,vec3(.52,.52,.54)*(.12+1.65*rim+panel+.5*band),lip*.44);
    vec3 reflected=inverseTransformDirection(ray,viewMatrix);
    #ifdef USE_ENVMAP
      reflected=envMapRotation*reflected;
    #endif
    float card=dot(reflected,normalize(vec3(.34,.78,-.49)));
    float width=.067+min(.18,fwidth(card)*.44);
    vec3 streak=vec3(1.,.70,.45)*exp2(-pow(abs(card-.29)/width,2.))
       +vec3(.49,.74,1.)*exp2(-pow(abs(card+.41)/(1.6*width),2.));
    outgoingLight+=streak*(.13+.79*lip)*mix(1.,height,inside);
    outgoingLight+=edge*vec3(.93,.96,1.)*(.49+pin*5.6+band*1.12+wide*.62);
    outgoingLight+=vec3(.55,.69,.91)*band*height*inside*(.17+.38*wide);
    float specLine=exp(-pow(abs(ray.x-.24*ray.y+.31)*15.,2.));
    outgoingLight+=vec3(.85,.8,.72)*specLine*(.093+.61*lip)*(1.-inside)*height;
    outgoingLight*=1.+.13*hair;
    float speckle=fract(sin(dot(floor(bellPoint*490.),vec3(8.23,36.61,13.5)))*2145.6)-.5;
    outgoingLight*=1.+speckle*.09*(1.-wide)*(1.-smoothstep(.35,1.,length(fwidth(bellPoint))*490.));
    #include <opaque_fragment>
  `,
        );
  };
  return mat;
}
export function finishBells(scene, material = turnedAlloy()) {
  const mesh = scene.children.find(
    (o) =>
      o.isInstancedMesh &&
      o.userData.source?.[0]?.parent?.userData.part === "bell" &&
      o.geometry.getAttribute("position").count > 5000,
  );
  if (!mesh || mesh.count !== 12) throw Error("Intake profile not found");
  mesh.material = material;
  mesh.material.userData.bell = true;
}

export function rig(setup, warm = false) {
  const scene = new T.Scene(),
    r = new T.WebGLRenderer({ alpha: true });
  r.setSize(1920 * FILM_SCALE, 1080 * FILM_SCALE);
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
  const rim = new T.DirectionalLight(warm ? 0xffb67e : 0xa3d5ff, 7.2);
  rim.position.set(2, 4, -6);
  const fill = new T.DirectionalLight(warm ? 0xffe6c7 : 0xcbe2ff, 0.23);
  fill.position.set(0.2, 0.4, 2);
  scene.add(sun, rim, fill);
  setup(scene);
  const finished = new Set();
  scene.traverse((o) => {
    const mat = o.material;
    if (mat?.userData.bell || !mat?.isMeshStandardMaterial || finished.has(mat))
      return;
    finished.add(mat);
    if (!mat.transparent && !mat.userData.filmProp) finishSurface(mat, warm);
    encodeReflectance(mat);
    if (mat.metalness > 0.8)
      mat.roughness = Math.max(0.105, mat.roughness * 0.73);
    if (!warm && mat.vertexColors) mat.color.setHex(0xffc97c);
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
    footprint,
    exposure = 1,
  }) => {
    scene.environmentRotation.y = pan;
    r.toneMappingExposure = exposure;
    cam.position.copy(dir).setLength(d).add(target);
    cam.lookAt(target);
    cam.rotateZ(roll);
    if (footprint) {
      cam.updateMatrixWorld();
      footprint(
        [
          [-4.8, 1.12],
          [4.8, 1.12],
          [4.8, -1.12],
          [-4.8, -1.12],
        ].map(([x, z]) => new T.Vector3(x, -1.56, z).project(cam)),
      );
    }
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
