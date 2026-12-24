import * as T from "three";

// Local cutting directions stay attached to each mesh, including during isolated inspection.
// Store the fine irregularities in mip levels. Periodic passes below fade before Nyquist.
function swarf() {
  const size = 256,
    data = new Uint8Array(size * size * 4);
  let seed = 812;
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed >>> 24;
  };
  for (let i = 0; i < data.length; i += 4) {
    data[i] = noise();
    data[i + 1] = noise();
    data[i + 2] = noise();
    data[i + 3] = 255;
  }
  const tex = new T.DataTexture(data, size, size);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}
const grain = swarf();
const passes = {
  pulley: {
    direction: "vec3(0.,position.yz)",
    mapping: `
      feed=length(p.yz);
      grainUV=vec2(feed,p.y+.5*p.z);
      float recess=1.-smoothstep(.34,.41,feed);
      roughnessFactor+=.046*recess;
    `,
  },
  cheek: {
    direction: "vec3(0.,position.y+.488,position.z)",
    mapping: `
      feed=length(p.yz+vec2(.488,0.));
      grainUV=vec2(feed,p.z);
      float ground=smoothstep(.82,.99,abs(vStockNormal.x));
      diffuseColor.rgb*=.48+.52*ground;
      roughnessFactor+=.11*(1.-ground);
    `,
  },
  rail: {
    direction: "vec3(0.,.24,1.)",
    mapping: `
      feed=p.z+.24*p.y;
      grainUV=vec2(feed,p.x);
    `,
  },
  crown: {
    direction: "vec3(position.x,0.,position.z)",
    mapping: `
      float r=length(p.xz);
      feed=r;
      grainUV=vec2(r,p.z+.22*p.x);
      float ringEdge=abs(length(vec2(p.x,abs(p.z)-.246))-.197);
      float seat=min(ringEdge,abs(r-.5));
      float relief=1.-smoothstep(.004,.024,seat);
      diffuseColor.rgb*=1.-.22*relief;
      roughnessFactor+=.045*relief;
    `,
  },
  skirt: {
    direction: "vec3(0.,1.,0.)",
    mapping: `
      feed=p.y;
      grainUV=vec2(p.y,p.x+.43*p.z);
      float lands=abs(mod(p.y-.136+.0465,.093)-.0465);
      float root=(1.-smoothstep(.024,.038,lands))*step(.095,p.y)*step(p.y,.37);
      diffuseColor.rgb*=1.-root*.40;
      roughnessFactor+=.035*root;
    `,
  },
  grind: {
    direction: "vec3(1.,0.,0.)",
    mapping: `
      float endFace=smoothstep(.72,.99,abs(vStockNormal.x));
      feed=mix(p.x,length(p.yz),endFace);
      grainUV=vec2(feed,p.y+.51*p.z);
      roughnessFactor+=.13*endFace;
      diffuseColor.rgb*=1.-endFace*.24;
    `,
  },
  beam: {
    direction: "vec3(0.,0.,1.)",
    mapping: `
      feed=p.z;
      grainUV=vec2(p.z,p.y+.36*p.x);
      float recess=1.-smoothstep(.048,.102,abs(p.x));
      roughnessFactor+=.11*recess;
      diffuseColor.rgb*=1.-.29*recess;
    `,
  },
};
// The tool path is constant across a draw. Share the physical lighting
// program across finishes, preserving each pass's mapping and anisotropy.
const types = Object.keys(passes);
const selectPass = (code) =>
  types
    .map(
      (name, i) =>
        (i === types.length - 1 ? "" : "if (toolPass == " + i + ") ") +
        "{ " +
        code(passes[name]) +
        " }",
    )
    .join(" else ");
const direction = selectPass((pass) => "axis=" + pass.direction + ";");
const mapping = selectPass((pass) => pass.mapping);
export function cutMetal(type, color, roughness, anisotropy) {
  const index = types.indexOf(type);
  if (index < 0) throw Error("Unknown finish " + type);
  const mat = new T.MeshPhysicalMaterial({
    color,
    roughness,
    metalness: 0.971,
    anisotropy,
  });
  mat.name = "finish-" + type;
  mat.customProgramCacheKey = () => "v12-tool-path";
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.toolPass = { value: index };
    shader.uniforms.toolStrength = {
      value: type === "grind" ? 0.48 : type === "beam" ? 0.53 : 0.92,
    };
    shader.uniforms.radialX = {
      value: ["pulley", "cheek", "grind", "beam"].includes(type),
    };
    const shared =
      "uniform int toolPass; varying vec3 vStock,vStockNormal,vFeed;\n";
    shader.uniforms.stockNoise = { value: grain };
    shader.vertexShader =
      shared +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
     #include <begin_vertex>
     vStock=position;
     vStockNormal=normal;
     vec3 axis;
     ${direction}
     #ifdef USE_INSTANCING
       axis=mat3(instanceMatrix)*axis;
     #endif
     vFeed=mat3(modelViewMatrix)*axis;
   `,
      );
    shader.fragmentShader =
      shared +
      `
     uniform sampler2D stockNoise;
     uniform float toolStrength;
     uniform bool radialX;
     float tracePass(float x){
        float visibility=1.-smoothstep(.16,.47,fwidth(x));
        return sin(6.2831853*x)*visibility;
     }
   ` +
      shader.fragmentShader
        .replace(
          "#include <normal_fragment_maps>",
          `
      #include <normal_fragment_maps>
      vec3 p=vStock;
      float feed;
      vec2 grainUV;
      ${mapping}
      vec3 grainSample=texture2D(stockNoise,grainUV*vec2(1.46,.049)).rgb-.5;
      vec3 speckle=texture2D(stockNoise,(p.xy+p.zy*vec2(.73,.41))*1.17).rgb-.5;
      float cut=tracePass(feed*96.+grainSample.r*.09);
      float fineCut=tracePass(feed*223.+grainSample.g*.1);
      float marks=(cut*.31+fineCut*.29+grainSample.b*.84)*toolStrength;
      roughnessFactor=clamp(roughnessFactor+.088*marks+.045*speckle.r,.125,.64);
      vec3 axis=vFeed-normal*dot(normal,vFeed);
      float len2=dot(axis,axis);
      vec3 reference=abs(normal.z)<.92?vec3(0.,0.,1.):vec3(0.,1.,0.);
      axis=len2<.000001?normalize(cross(reference,normal)):axis*inversesqrt(len2);
      normal=normalize(normal+axis*(marks*.023+speckle.g*.013)+cross(normal,axis)*speckle.b*.009);
      vec3 along=normalize(cross(normal,axis));
      tbn=mat3(cross(along,normal),along,normal);
      // The transition between machined planes catches a short glint.
      vec3 nStock=abs(normalize(vStockNormal));
      float crownNormal=radialX?nStock.x:nStock.y;
      float bevel=smoothstep(.08,.42,crownNormal)*(1.-smoothstep(.84,.993,crownNormal));
      roughnessFactor=mix(roughnessFactor,.126,bevel);
   `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
      vec3 refl=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      #ifdef USE_ENVMAP
        refl=envMapRotation*refl;
      #endif
      float strip=dot(refl,normalize(vec3(.28,.82,-.48)));
      float spread=.065+min(.12,fwidth(strip)*.5);
      float amber=exp2(-pow(abs(strip-.38)/spread,2.));
      float blue=exp2(-pow(abs(strip+.55)/(spread*1.6),2.));
      vec3 cards=vec3(1.,.75,.52)*amber+vec3(.48,.72,1.)*blue;
      outgoingLight+=diffuseColor.rgb*(cards*(.048+.88*bevel)+vec3(.038,.045,.058)*bevel);
      #include <opaque_fragment>
   `,
        );
  };
  return mat;
}
