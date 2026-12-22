import * as T from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import hdr from "../assets/studio-small-03.hdr";

// Reuse the V12 studio with narrow reflection panels and black flags for polished edges.
export function studio(scene, r) {
  r.toneMapping = T.AgXToneMapping;
  r.toneMappingExposure = 0.91;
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
        panel(0.64, 0.36, 0.014, 0.3) * 4 +
        panel(0.87, 0.68, 0.095, 0.024) * 4;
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
  scene.add(sun, rim, new T.HemisphereLight(0xffffff, 0x9aadc8, 0.64));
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
      float panel = exp(-pow(abs(offset)/.041,2.)) * smoothstep(.28,.75,ray.z);
      totalSpecular += vec3(.052,.075,.102)*panel;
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
