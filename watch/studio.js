import * as T from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import hdr from "../assets/studio-small-03.hdr";

// Reuse the V12 studio with narrow reflection panels and black flags for polished edges.
export function studio(scene, r) {
  r.toneMapping = T.AgXToneMapping;
  r.toneMappingExposure = 1.04;
  const {
    width: w,
    height: h,
    data,
  } = new HDRLoader().setDataType(T.FloatType).parse(hdr.buffer);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = x / w,
        v = y / h,
        i = 4 * (y * w + x);
      const panel = (a, b, c, d) =>
        Math.exp(-(((u - a) / c) ** 10 + ((v - b) / d) ** 8));
      const p =
        panel(0.19, 0.44, 0.038, 0.29) * 2.75 +
        panel(0.425, 0.31, 0.069, 0.12) * 1.8 +
        panel(0.64, 0.36, 0.012, 0.3) * 3.4 +
        panel(0.87, 0.68, 0.095, 0.024) * 3.3;
      // Feathered flags next to softboxes give broad steel faces a dark return.
      const flag =
        panel(0.47, 0.46, 0.031, 0.22) + panel(0.74, 0.52, 0.04, 0.21);
      const strip =
        panel(0.53, 0.47, 0.016, 0.23) * 1.45 +
        panel(0.795, 0.53, 0.019, 0.26) * 1.12;
      for (let k = 0; k < 3; k++)
        data[i + k] =
          (Math.min(7, data[i + k] * 0.43) + p + 0.025) * (1 - 0.84 * flag) +
          strip;
    }
  const map = new T.DataTexture(data, w, h, T.RGBAFormat, T.FloatType);
  map.mapping = T.EquirectangularReflectionMapping;
  map.flipY = true;
  map.needsUpdate = true;
  const pm = new T.PMREMGenerator(r);
  scene.environment = pm.fromEquirectangular(map).texture;
  scene.environmentRotation.y = 1.29;
  scene.environmentIntensity = 1.1;
  map.dispose();
  pm.dispose();
  const sun = new T.DirectionalLight(0xfff3e4, 1.85);
  sun.position.set(-41, 57, 48);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -33,
    right: 33,
    top: 33,
    bottom: -33,
    near: 0.1,
    far: 150,
  });
  sun.shadow.normalBias = 0.029;
  sun.shadow.bias = -0.00012;
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFSoftShadowMap;
  r.shadowMap.autoUpdate = false;
  const rim = new T.DirectionalLight(0xb2cfff, 2.65);
  rim.position.set(20, 7, -12);
  // A gridded softbox above the lens lifts the front-facing gear planes.
  const fill = new T.DirectionalLight(0xfff5e5, 0.125);
  fill.position.set(-7, 11, 60);
  scene.add(sun, rim, fill, new T.HemisphereLight(0xffffff, 0x9aadc8, 0.74));
}
// Grain follows object coordinates through the explosion. Derivative fade avoids aliasing.
function finish(color, roughness, grain = "", metalness = 1) {
  const m = new T.MeshStandardMaterial({ color, roughness, metalness });
  if (!grain) return m;
  m.customProgramCacheKey = () => "M01-" + grain;
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 stock;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nstock=position;",
      );
    const feed = {
      radial: "length(stock.xy)+stock.z",
      linear: "stock.x+.27*stock.z",
      vertical: "stock.y+.42*stock.z",
      circumferential: "stock.z+.12*length(stock.xy)",
      buckle: "stock.x+.15*stock.z",
    }[grain];
    s.fragmentShader =
      "varying vec3 stock;\n" +
      s.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
 float uCut=(${feed})*83.;
 float hair=sin(uCut+.6*sin(uCut*.32))*.53+sin(uCut*1.77)*.26+sin(uCut*.334)*.28;
 hair*=1.-smoothstep(.6,6.,fwidth(uCut));
 roughnessFactor=clamp(roughnessFactor+hair*.034,.1,.58);
 diffuseColor.rgb*=1.+hair*.036;`,
      );
  };
  return m;
}
// TASK-016 ③ bridge face: wide low-contrast parallel bands on the top face,
// fine vertical brushing on the side walls, and a narrow polished bevel around
// the true outline (detected via object normals). Sample-only material.
function finishPlate(color, roughTop, roughSide) {
  const mat = new T.MeshStandardMaterial({
    color,
    roughness: roughTop,
    metalness: 1,
  });
  mat.customProgramCacheKey = () => "M01-plateW";
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 vStock;\nvarying vec3 vON;\n" +
      s.vertexShader
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvStock=position;",
        )
        .replace(
          "#include <beginnormal_vertex>",
          "#include <beginnormal_vertex>\nvON=normalize(objectNormal);",
        );
    s.fragmentShader =
      "varying vec3 vStock;\nvarying vec3 vON;\n" +
      s.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
 float nz=abs(vON.z);
 float top=smoothstep(.42,.72,nz);
 float bevel=smoothstep(.5,.76,nz)*(1.-smoothstep(.86,.97,nz));
 float uW=(.36*vStock.x+.93*vStock.y)*4.6;
 float wide=(sin(uW+.55*sin(uW*.5))*.5+sin(uW*1.29)*.28)*.55;
 float uS=(vStock.y+.34*vStock.z)*58.;
 float fine=(sin(uS+.6*sin(uS*.32))*.53+sin(uS*1.77)*.26)*.55;
 float r=clamp(mix(${roughSide},${roughTop},top)+wide*.026*top+fine*.02*(1.-top),.08,.6);
 r=mix(r,.13,.82*bevel);
 roughnessFactor=r;
 diffuseColor.rgb*=1.+wide*.016*top+fine*.012*(1.-top);
`,
      );
  };
  return mat;
}
// TASK-016 ⑤ mainplate perlage: overlapping circular scales in a local region
// near the samples, tuned on roughness plus a faint diffuse crescent, fading
// with distance and dropping out when the plate is too small on screen.
// Front face only, base attributes mirror m.dark outside the region.
function finishPerlage(color, roughness, metalness, cx, cy, radius, cell) {
  const mat = new T.MeshStandardMaterial({ color, roughness, metalness });
  mat.customProgramCacheKey = () => "M01-perlage";
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 vStock;\nvarying vec3 vON;\n" +
      s.vertexShader
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvStock=position;",
        )
        .replace(
          "#include <beginnormal_vertex>",
          "#include <beginnormal_vertex>\nvON=normalize(objectNormal);",
        );
    s.fragmentShader =
      "varying vec3 vStock;\nvarying vec3 vON;\n" +
      s.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
 // base radial grain identical to m.dark
 float uCut=(length(vStock.xy)+vStock.z)*83.;
 float hair=sin(uCut+.6*sin(uCut*.32))*.53+sin(uCut*1.77)*.26+sin(uCut*.334)*.28;
 hair*=1.-smoothstep(.6,6.,fwidth(uCut));
 roughnessFactor=clamp(roughnessFactor+hair*.034,.1,.58);
 diffuseColor.rgb*=1.+hair*.036;
 // perlage scales: hex-packed rows (odd rows offset half a cell, dy=0.866*cell)
 // so neighbouring circles overlap; crescent lit on one side, soft disc edge.
 vec2 pp=vStock.xy;
 float dx=${cell};
 float dy=${cell}*.866;
 // TASK-017: true hex packing — nearest circle centre among the current row
 // and both adjacent rows, each row keeping its own Y and half-cell X offset
 // (the old code kept neighbour rows at the current row's Y, which left
 // repeated vertical seams and unclear overlap arcs).
 float row0=round(pp.y/dy);
 float rr=1e4;
 vec2 cc=vec2(0.);
 for(int kr=-1;kr<=1;kr++){
   float rw=row0+float(kr);
   float ox=dx*.5*mod(rw,2.);
   float ox2=round((pp.x-ox)/dx)*dx+ox;
   vec2 o=vec2(ox2,rw*dy);
   float d=length(pp-o);
   if(d<rr){rr=d;cc=o;}
 }
 float dotR=${cell}*.72;
 float disc=1.-smoothstep(dotR-.03,dotR+.03,rr);
 float ang=atan(cc.y-pp.y,cc.x-pp.x)+.75;
 float cres=.5+.5*cos(ang);
 float per=disc*cres;
 float region=1.-smoothstep(${radius},${radius}+1.6,length(pp-vec2(${cx},${cy})));
 float front=smoothstep(.3,.7,vON.z);
 float guard=1.-smoothstep(1.1,8.5,fwidth(pp).x*55.);
 // keep the balance-window edge clear of the scales
 float win=smoothstep(5.14,5.74,length(pp-vec2(-10.44,-1.37)));
 float perlage=per*region*front*guard*win;
 roughnessFactor=clamp(roughnessFactor+perlage*.055,.1,.62);
 diffuseColor.rgb*=1.+perlage*.04;
`,
      );
  };
  return mat;
}
// WebGL screen-space transmission skips transparent dial markings and blurs
// the fine gearing. Composite only the surface reflection over the live dial.
// GLB keeps the physical transmission and thickness defined below.
export function useCrystalReflection(crystal) {
  crystal.transmission = 0;
  crystal.transparent = true;
  crystal.depthWrite = false;
  crystal.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      float facing = clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      float grazing = pow(1.-facing, 4.);
      // Reflection is already weighted by the physical material's Fresnel term.
      // A long, narrow softbox resolved in world space beyond HDR resolution.
      vec3 ray = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float offset = dot(ray.xy,vec2(.54,.842))-.137;
      float panel = exp(-pow(abs(offset)/.032,2.)) * smoothstep(.28,.75,ray.z);
      totalSpecular += vec3(.036,.053,.078)*panel;
      float intensity = dot(totalSpecular,vec3(.2126,.7152,.0722));
      diffuseColor.a = clamp(.026 + .66*grazing + .67*sqrt(intensity),.03,.84);
      outgoingLight = totalSpecular / max(diffuseColor.a,.08);
      #include <opaque_fragment>
    `,
    );
  };
}

export const m = {
  satin: finish(0xc7ccd1, 0.295, "linear"),
  turn: finish(0xc6cacf, 0.277, "radial"),
  edge: finish(0xe3e7eb, 0.134),
  smoke: finish(0xbabec5, 0.25, "vertical"),
  body: finish(0xbec3c9, 0.282, "circumferential"),
  buckle: finish(0xbec3c8, 0.244, "buckle"),
  gold: finish(0xedc884, 0.255, "radial"),
  pale: finish(0xffe4af, 0.16),
  bridge: finish(0x545b68, 0.36, "linear"),
  dark: finish(0x222837, 0.43, "radial", 0.86),
  ink: finish(0x101419, 0.47, "", 0.48),
  blue: finish(0x446192, 0.235),
  ruby: finish(0xb81238, 0.14, "", 0.38),
  rubyV: finish(0xb81238, 0.14, "", 0),
  gilt: finish(0xd9b87f, 0.34, "radial"),
  giltHub: finish(0xd2b076, 0.3, "radial"),
  giltRim: finish(0xe9cf9d, 0.24, "circumferential"),
  plateW: finishPlate(0xb9bdc5, 0.34, 0.3),
  plateMain: finishPerlage(0x222837, 0.43, 0.86, -7, -8.5, 6.4, 0.42),
  mark: finish(0xf1ebdf, 0.27, "", 0.13),
  glass: new T.MeshPhysicalMaterial({
    color: 0xf9fcff,
    transmission: 1,
    thickness: 0.8,
    ior: 1.76,
    specularIntensity: 0.46,
    specularColor: 0xb4d4ff,
    roughness: 0.045,
    metalness: 0,
    side: T.FrontSide,
  }),
};
