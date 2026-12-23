import { MeshPhysicalMaterial } from "three";

// Local millimetres keep the finish attached to rotating wheels and links.
// The feed is perpendicular to each scratch, along the wider GGX lobe.
const cuts = {
  brush: ["stock.x + .045*stock.z", "vec3(1.,0.,.045)"],
  turned: ["length(stock.xy)+.32*stock.z", "vec3(position.xy,0.)"],
  case: ["stock.z+.035*length(stock.xy)", "vec3(0.,0.,1.)"],
};
const vary = `
varying vec3 stock, toolAxis;
varying vec3 stockNormal;
`;

const grooves = `
float cutSample(float i) {
  float p = fract(i * .1031);
  p *= p + 33.33;
  return fract(p * (p + p)) - .5;
}
// Fade each scale independently before it can sparkle in a distant shot.
float passAt(float p) {
  float width = fwidth(p);
  float t = fract(p);
  float a = mix(cutSample(floor(p)),cutSample(floor(p)+1.),t*t*(3.-2.*t));
  return a*(1.-smoothstep(.22,1.12,width));
}
`;

export function machined(color, roughness, cut, stretch) {
  const mat = new MeshPhysicalMaterial({
    color,
    metalness: 1,
    roughness,
    anisotropy: stretch,
  });
  const [path, axis] = cuts[cut];
  if (cut === "brush") mat.defines.M01_LINK = 1;
  mat.customProgramCacheKey = () => "M01-machined-" + cut;
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      vary +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      stock = position;
      #if defined(USE_INSTANCING) && defined(M01_LINK)
        stock.x += 3.79*float(gl_InstanceID);
      #endif
      stockNormal = normal;
      vec3 tool = ${axis};
      #ifdef USE_INSTANCING
        tool = mat3(instanceMatrix)*tool;
      #endif
      toolAxis = mat3(modelViewMatrix)*tool;
    `,
      );
    s.fragmentShader =
      vary +
      grooves +
      s.fragmentShader
        .replace(
          "#include <roughnessmap_fragment>",
          `
        #include <roughnessmap_fragment>
        float pathMM = ${path};
        float scratch = .16*passAt(pathMM*8.6)+.70*passAt(pathMM*26.3)+.82*passAt(pathMM*54.7);
        #ifdef USE_ANISOTROPY
          scratch *= smoothstep(.1,.53,anisotropyVector.x);
        #endif
        float nz = abs(normalize(stockNormal).z);
        float chamfer = smoothstep(.08,.36,nz)*(1.-smoothstep(.83,.975,nz));
        scratch *= 1.-chamfer;
        roughnessFactor = mix(clamp(roughnessFactor+.078*scratch,.12,.48),.105,chamfer);
      `,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `
        #include <normal_fragment_maps>
        // Replace UV tangents on caps, extrusions and instanced hardware.
        vec3 across = toolAxis-normal*dot(normal,toolAxis);
        if(dot(across,across)<.000001) {
          across = cross(normal, abs(normal.z)<.9 ? vec3(0.,0.,1.) : vec3(0.,1.,0.));
        }
        across = normalize(across);
        normal = normalize(normal + across*scratch*.032);
        vec3 along = normalize(cross(normal,across));
        #ifdef USE_ANISOTROPY
          tbn = mat3(cross(along,normal),along,normal);
        #endif
      `,
        )
        .replace(
          "#include <lights_physical_fragment>",
          `
        #include <lights_physical_fragment>
        #ifdef USE_ANISOTROPY
          material.anisotropy *= 1.-.94*chamfer;
          material.alphaT = mix(pow2(material.roughness),1.,pow2(material.anisotropy));
        #endif
      `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
        // Reflect two narrow studio strips across the polished bevel.
        // Keep their angular width stable below a pixel.
        vec3 beam = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        #ifdef USE_ENVMAP
          beam = envMapRotation*beam;
        #endif
        float line = dot(beam,normalize(vec3(.83,.31,-.29)));
        float aa = .053+min(.17,.4*fwidth(line));
        float key = exp2(-pow(abs(line-.42)/aa,2.));
        float rim = exp2(-pow(abs(line+.54)/(aa*1.8),2.));
        vec3 cards = vec3(1.,.86,.72)*key+vec3(.69,.83,1.)*rim*.53;
        outgoingLight *= (1.+.23*scratch);
        outgoingLight += diffuseColor.rgb*cards*(.035+1.42*chamfer);
        #include <opaque_fragment>
      `,
        );
  };
  return mat;
}
