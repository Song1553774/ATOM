import { MeshPhysicalMaterial, MeshStandardMaterial } from "three";
import { machined } from "./metal.js";

// The chapter ring and the recessed seconds track are concentric with
// different pivots. Keep the machining centred in each part's local space.
export function chapterRing() {
  const mat = new MeshPhysicalMaterial({
    color: 0x182537,
    roughness: 0.34,
    metalness: 0.85,
    clearcoat: 0.19,
    clearcoatRoughness: 0.27,
  });
  mat.customProgramCacheKey = () => "M01-chapter";
  mat.onBeforeCompile = (s) => {
    const vary = "varying vec2 dialXY; varying vec3 spoke;\n";
    s.vertexShader =
      vary +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      dialXY=position.xy;
      spoke=mat3(modelViewMatrix)*vec3(position.xy,0.);
    `,
      );
    s.fragmentShader =
      vary +
      s.fragmentShader
        .replace(
          "#include <roughnessmap_fragment>",
          `
      #include <roughnessmap_fragment>
      float r=length(dialXY);
      vec2 dir=dialXY/max(r,.001);
      float arc=atan(dir.y,dir.x);
      float radialFade=1.-smoothstep(.7,3.,length(fwidth(dir))*900.);
      float rays=sin(arc*716.+1.3*sin(arc*187.))*.52+cos(arc*1197.)*.48;
      float lathe=sin(112.*r)*(1.-smoothstep(.7,3.,fwidth(r)*112.));
      float lines=mix(lathe,rays*radialFade,step(9.,r));
      roughnessFactor+=lines*.053;
      diffuseColor.rgb*=1.+lines*.17;
    `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
      vec3 radial=normalize(spoke);
      vec3 halfLamp=normalize(normalize(vViewPosition)+mat3(viewMatrix)*normalize(vec3(-.7,1.,.82)));
      float shine=pow(max(0.,1.-abs(dot(radial,halfLamp))),5.);
      float incised=abs(r-mix(4.26,17.36,step(9.,r)));
      float groove=1.-smoothstep(.012,.028+fwidth(r),incised);
      outgoingLight+=vec3(.011,.021,.041)*shine*(1.+lines*.19);
      outgoingLight*=1.-.58*groove;
      #include <opaque_fragment>
    `,
        );
  };
  return mat;
}

// Polished, faceted steel surrounds a matte ivory inlay. A narrow reflected
// strip follows the true ridge normals, even as the hands cross each other.
export function brightCut() {
  const mat = machined(0xf2e3cd, 0.185, "brush", 0.31);
  const compile = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => "M01-bright-cut";
  mat.onBeforeCompile = (s) => {
    compile(s);
    s.fragmentShader = s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      float bevelLight=dot(beam,normalize(vec3(.87,.45,-.18)));
      float sweepLamp=exp2(-pow(abs(bevelLight+.15)/.19,2.));
      outgoingLight*=.76+.24*chamfer;
      outgoingLight+=vec3(.64,.72,.85)*sweepLamp*.32+vec3(.024,.018,.012);
      outgoingLight+=vec3(.74,.55,.32)*chamfer*(.21+.82*key);
      #include <opaque_fragment>
    `,
    );
  };
  return mat;
}

export function inlay() {
  const mat = new MeshStandardMaterial({
    color: 0xfbf1d3,
    metalness: 0.035,
    roughness: 0.52,
  });
  mat.customProgramCacheKey = () => "M01-inlay";
  mat.onBeforeCompile = (s) => {
    const vary = "varying vec2 inlayXY;\n";
    s.vertexShader =
      vary +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ninlayXY=position.xy;",
      );
    s.fragmentShader =
      vary +
      s.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `
      #include <roughnessmap_fragment>
      vec2 p=inlayXY*54.;
      vec3 u=fract(floor(p).xyx*vec3(.1031,.103,.0973));
      u+=dot(u,u.yzx+33.33);
      float fleck=fract((u.x+u.y)*u.z)-.5;
      diffuseColor.rgb*=1.+.16*fleck*(1.-smoothstep(.3,1.2,length(fwidth(p))));
    `,
      );
  };
  return mat;
}

// The gold setting remains visible through a coloured internal return.
// Use the annular profile coordinate instead of a transmission buffer, so
// the actual steel pivot is never blurred or drawn over.
export function ruby() {
  const mat = new MeshPhysicalMaterial({
    color: 0x770322,
    metalness: 0,
    roughness: 0.17,
    ior: 1.76,
    clearcoat: 0.78,
    clearcoatRoughness: 0.095,
  });
  mat.customProgramCacheKey = () => "M01-pierced-ruby";
  mat.onBeforeCompile = (s) => {
    const vary = "varying vec3 jewelRadial; varying float jewelWidth;\n";
    s.vertexShader =
      vary +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      vec3 radial=vec3(position.xy,0.);
      #ifdef USE_INSTANCING
        radial=mat3(instanceMatrix)*radial;
      #endif
      jewelRadial=mat3(modelViewMatrix)*radial;
      jewelWidth=uv.y;
    `,
      );
    s.fragmentShader =
      vary +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec3 eye=normalize(vViewPosition);
      vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      vec3 lamp=normalize(mat3(viewMatrix)*vec3(-.57,.79,.48)+.62*eye);
      float side=dot(normalize(jewelRadial),normalize(lamp+vec3(-.27,.38,-.56)));
      float sparkle=exp2(-pow(abs(jewelWidth-.74)/.09,2.))*pow(max(0.,side),28.);
      float bounce=pow(max(0.,-side),3.);
      float band=exp2(-pow(abs(jewelWidth-.28)/.16,2.));
      float glint=exp2(-pow(abs(dot(ray,vec3(.61,.79,0.))-.31)/.085,2.));
      float rim=exp2(-pow(abs(jewelWidth-.82)/.065,2.));
      vec3 body=vec3(.023,.0001,.002)+vec3(.106,.0003,.009)*sin(3.14159*jewelWidth);
      body+=vec3(1.42,.006,.048)*bounce*(.44+1.65*band+.46*rim);
      body+=vec3(.45,.001,.029)*rim*(.26+max(0.,side));
      float lip=exp2(-pow(abs(jewelWidth-.16)/.055,2.));
      body+=lip*vec3(.37,.035,.037)*max(0.,side)+sparkle*vec3(1.38,.79,.66);
      outgoingLight=body*(.45+.55*max(0.,dot(normal,eye)))+
        .39*totalSpecular/(1.+.64*totalSpecular)+vec3(.48,.32,.37)*glint*glint;
      #include <opaque_fragment>
    `,
      );
  };
  return mat;
}
