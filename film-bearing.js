import * as T from "three";
import { lathe } from "./watch/parts.js";

// Use a denser angular mesh than the interactive part at macro scale.
function ring(g, mat, R, r, z, h, b) {
  const a = h / 2;
  return lathe(
    g,
    mat,
    [
      [r, b - a],
      [r + b, -a],
      [R - b, -a],
      [R, b - a],
      [R, a - b],
      [R - b, a],
      [r + b, a],
      [r, a - b],
      [r, b - a],
    ],
    z,
    256,
  );
}
export const sweep = { value: 0 };
// The two match-cut props share a turned profile and local reflection space.
// +Z points to the lens. Units here are the native M01 millimetres.
function finish(base, kind) {
  const mat = new T.MeshStandardMaterial({
    color: base,
    metalness: 0.92,
    roughness: 0.18,
  });
  mat.userData.filmProp = true;
  mat.customProgramCacheKey = () => "cut-" + kind;
  mat.onBeforeCompile = (s) => {
    s.uniforms.sweep = sweep;
    s.vertexShader =
      "varying vec3 stock;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nstock=position;",
      );
    s.fragmentShader =
      "uniform float sweep; varying vec3 stock;\n" +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 {
 float r=length(stock.xy);
 vec2 axis=stock.xy/max(.0001,r);
 float pitch=r*650.;
 float hair=.029*(sin(pitch)+.52*sin(pitch*1.71))*(1.-smoothstep(1.,5.,fwidth(pitch)));
 float radial=pow(abs(dot(axis,vec2(cos(sweep),sin(sweep)))),29.);
 float stripe=pow(abs(dot(axis,normalize(vec2(-.34,.94)))),39.);
 vec3 spec=reflect(-normalize(vViewPosition),normal);
 float strip=exp(-pow(abs(spec.x-.36*spec.y-.26)*32.,2.));
 vec3 brushed=diffuseColor.rgb*(.046+radial*.84+stripe*.41+hair+.32*strip);
 float bevel=smoothstep(.08,.48,length(normal.xy));
 vec3 edge=vec3(.92,.76,.57)*(.08+4.*strip+radial*.76);
 ${
   kind === "jewel"
     ? `
 float rim=pow(max(0.,1.-abs(r-.483)*6.),2.);
 float light=pow(max(0.,dot(axis,vec2(-.65,-.76))),4.);
 vec3 ruby=vec3(.22,.001,.019)*(.036+rim*.44+light*.85+radial*.31);
 ruby+=vec3(1.,.06,.09)*light*pow(max(0.,1.-abs(r-.23)*18.),2.);
 outgoingLight=ruby+bevel*edge*.024+strip*vec3(.2,.081,.072);
 `
     : kind === "pin"
       ? `
 vec2 flare=stock.xy-.091*vec2(cos(sweep),sin(sweep));
 float glint=exp(-dot(flare,flare)*47000.);
 outgoingLight=vec3(.043,.046,.05)*(.2+strip*.6+radial*.44+hair*.8)+vec3(1.,.9,.74)*glint*14.+bevel*edge*.21;
 `
       : `
 outgoingLight=brushed*.52+edge*bevel*.28;
 `
 }
 }
 #include <opaque_fragment>`,
      );
  };
  return mat;
}
export function bearing(parent) {
  const g = new T.Group();
  parent.add(g);
  const gold = finish(0xe5b876, "gold"),
    pin = finish(0x7d8792, "pin");
  ring(g, gold, 0.858, 0.61, -0.072, 0.15, 0.022);
  ring(g, gold, 0.638, 0.578, -0.008, 0.052, 0.013);
  lathe(
    g,
    finish(0xb00021, "jewel"),
    [
      [0.173, -0.102],
      [0.603, -0.102],
      [0.603, -0.006],
      [0.585, 0.02],
      [0.54, 0.039],
      [0.47, 0.041],
      [0.41, 0.034],
      [0.28, 0.001],
      [0.217, 0.003],
      [0.173, 0.017],
    ],
    0,
    256,
  );
  ring(g, gold, 0.188, 0.142, 0.012, 0.047, 0.009);
  lathe(g, pin, [
    [0.147, -0.08],
    [0.147, 0.025],
    [0.142, 0.034],
    [0.128, 0.041],
    [0.1, 0.046],
    [0.055, 0.05],
    [0, 0.052],
  ]);
  return g;
}

// Thin turned lips catch alternating light on the original eight-hole pulley.
export function dressWheel(parent) {
  const g = new T.Group();
  parent.add(g);
  g.rotation.y = Math.PI / 2;
  const steel = new T.MeshStandardMaterial({
    color: 0xbac6d5,
    roughness: 0.19,
    metalness: 1,
  });
  const dark = new T.MeshStandardMaterial({
    color: 0x262128,
    roughness: 0.29,
    metalness: 0.92,
  });
  ring(g, steel, 0.688, 0.68, -0.016, 0.019, 0.004);
  ring(g, steel, 0.602, 0.589, -0.017, 0.016, 0.004);
  ring(g, steel, 0.244, 0.176, 0.054, 0.027, 0.006);
  ring(g, dark, 0.181, 0.147, 0.064, 0.018, 0.004);
  ring(g, steel, 0.331, 0.326, 0.009, 0.017, 0.002);
  ring(g, dark, 0.58, 0.352, -0.334, 0.035, 0.008);
  return g;
}
