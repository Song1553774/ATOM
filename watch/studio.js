import * as T from "three";
import { reflections } from "../film-studio.js";
export function studio(scene, r) {
  r.toneMapping = T.AgXToneMapping;
  r.toneMappingExposure = 1.48;
  // Keep the polished bevels distinct from the satin case and bracelet.
  m.edge.roughness = 0.105;
  m.body.roughness = 0.212;
  m.smoke.color.setHex(0x909daa);
  m.gilt.color.setHex(0xffb954);
  m.giltHub.color.setHex(0xdf923e);
  m.giltRim.color.setHex(0xffda8b);
  m.gold.color.setHex(0xffc460);
  m.ruby.color.setHex(0x840422);
  m.blue.color.setHex(0x5176ae);
  for (const mat of Object.values(m)) {
    if (mat.metalness > 0.8)
      mat.roughness = Math.max(0.105, mat.roughness * 0.86);
  }
  scene.environment = reflections(r, true);
  scene.environmentRotation.y = 0.32;
  scene.environmentIntensity = 0.83;
  const sun = new T.DirectionalLight(0xffdfbc, 2.3);
  sun.position.set(-40, 80, 60);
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
  const rim = new T.DirectionalLight(0xffb67e, 7.2);
  rim.position.set(20, 40, -60);
  // A gridded softbox above the lens lifts the front-facing gear planes.
  const fill = new T.DirectionalLight(0xffe6c7, 0.23);
  fill.position.set(-7, 11, 60);
  scene.add(sun, rim, fill, new T.HemisphereLight(0xfff0e2, 0x9aadc8, 0.12));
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
 wide*=1.-smoothstep(.7,3.,fwidth(uW));
 float uS=(vStock.y+.34*vStock.z)*58.;
 float fine=(sin(uS+.6*sin(uS*.32))*.53+sin(uS*1.77)*.26)*.55;
 fine*=1.-smoothstep(.7,3.,fwidth(uS));
 float r=clamp(mix(${roughSide},${roughTop},top)+wide*.098*top+fine*.02*(1.-top),.08,.6);
 r=mix(r,.13,.82*bevel);
 roughnessFactor=r;
 diffuseColor.rgb*=1.+wide*.12*top+fine*.012*(1.-top);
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
 // Overlapping tool passes. Paint the higher row last so that the visible
 // boundaries are circular arcs, not the nearest-centre hexagons.
 float dotR=dx*.72;
 float last=floor((pp.y+dotR)/dy);
 float per=0.;
 for(int k=0;k<2;k++){
   float row=last-1.+float(k);
   float shift=.5*mod(row,2.);
   vec2 centre=vec2((round(pp.x/dx-shift)+shift)*dx,row*dy);
   vec2 delta=(pp-centre)/dotR;
   float d=length(delta);
   float cres=dot(delta,vec2(.707,-.707))/max(.15,d);
   float grain=cos(31.*d)*.13;
   per=mix(per,.52*cres+grain,1.-smoothstep(.94,1.,d));
 }
 float region=1.-smoothstep(${radius},${radius}+1.6,length(pp-vec2(${cx},${cy})));
 float front=smoothstep(.3,.7,vON.z);
 float guard=1.-smoothstep(.05,.26,length(fwidth(pp))/dx);
 // keep the balance-window edge clear of the scales
 float win=smoothstep(5.14,5.74,length(pp-vec2(-10.44,-1.37)));
 float perlage=per*region*front*guard*win;
 roughnessFactor=clamp(roughnessFactor+perlage*.094,.1,.62);
 diffuseColor.rgb*=1.+perlage*.12;
`,
      );
  };
  return mat;
}
// WebGL screen-space transmission skips transparent dial markings and blurs
// the fine gearing. Composite only the surface reflection over the live dial.
// GLB keeps the physical transmission and thickness defined below.
export function useCrystalReflection(crystal, gain = 1) {
  crystal.transmission = 0;
  crystal.specularIntensity = 0.1;
  crystal.transparent = true;
  crystal.depthWrite = false;
  crystal.onBeforeCompile = (s) => {
    s.uniforms.crystalGain = { value: gain };
    const coord = "varying vec2 crystalPoint; varying vec3 crystalRadial;\n";
    s.vertexShader =
      coord +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
       crystalPoint = position.xy;
       crystalRadial = mat3(modelMatrix)*vec3(position.xy,0.);`,
      );
    s.fragmentShader =
      coord +
      "uniform float crystalGain;\n" +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec3 eye = normalize(vViewPosition);
      float facing = saturate(dot(normal,eye));
      float grazing = pow(1.-facing, 4.);
      vec3 ray = inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      #ifdef USE_ENVMAP
        ray = normalize(mix(ray,envMapRotation*ray,.12));
      #endif
      // Resolve the lip of the studio diffuser beyond the PMREM resolution.
      // The softer, displaced return comes from the inner polished surface.
      float u = dot(ray.xy,vec2(.48,.877));
      float v = dot(ray.xy,vec2(-.877,.48));
      float radius = length(crystalPoint);
      float d = u-.176+.096*v*v;
      float feather = .0025+fwidth(d);
      float key = smoothstep(-feather,feather,d)*exp2(-max(d,0.)*44.);
      float echo = exp2(-pow(abs(d+.011)/(.002+feather),2.));
      float panel = (key+.13*echo)*smoothstep(.16,.75,ray.z)*(1.-smoothstep(.39,.93,abs(v)));
      float fill = exp2(-pow(abs(u+.225)/.073,2.))*smoothstep(.16,.64,ray.z);
      float strip = dot(ray.xy,vec2(-.87,.493))-.805;
      float side = exp2(-pow(abs(strip)/(.037+fwidth(strip)),2.))*smoothstep(-.05,.34,ray.z);
      // Cool coating at the shoulder, neutral transmission over the dial.
      float rim = smoothstep(17.36,18.46,radius);
      float glint = exp2(-pow(abs(radius-18.08)/(.055+fwidth(radius)),2.));
      vec3 radial = crystalRadial / max(length(crystalRadial),.001);
      float edge = pow(abs(dot(radial,normalize(vec3(.51,.86,.2)))),6.);
      float energy = dot(totalSpecular,vec3(.2126,.7152,.0722));
      vec3 light = totalSpecular*(.27/(1.+energy*2.));
      light += (vec3(.208,.19,.161)*panel+vec3(.082,.092,.11)*side)
        *(.12+.88*smoothstep(7.,18.2,radius));
      light += vec3(.006,.011,.025)*fill+vec3(.023,.048,.086)*(rim*.35+grazing);
      light += vec3(.23,.29,.38)*glint*(.08+.92*edge);
      light *= crystalGain*(1.+1.65*grazing);
      float brightness = dot(light,vec3(.2126,.7152,.0722));
      diffuseColor.a = clamp(.018+.65*grazing+.14*rim+.70*sqrt(brightness),.025,.92);
      outgoingLight = light / diffuseColor.a;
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
