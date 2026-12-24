import { transport } from "./lighting.js";
import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// Use the original surface depth, before display conversion. All scene units
// and focus distances use camera space, including at non-default zoom.
export function lens(renderer, scene, camera, film = false, watch = false) {
  const size = new T.Vector2();
  const depth = new T.DepthTexture(1, 1);
  const hdr = renderer.extensions.has("EXT_color_buffer_float");
  const target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: depth,
    generateMipmaps: film,
    minFilter: film ? T.LinearMipmapLinearFilter : T.LinearFilter,
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    samples: Math.min(4, renderer.capabilities.maxSamples),
  });
  const uniforms = {
    image: { value: target.texture },
    depth: { value: depth },
    resolution: { value: size },
    focus: { value: 10 },
    aperture: { value: 0 },

    quality: { value: 2 },
    reflection: { value: 0 },
    center: { value: new T.Vector2() },
    halfFrustum: { value: new T.Vector2() },
    clip: {
      value: new T.Vector2(camera.near, camera.far).multiplyScalar(
        watch ? 0.1 : 1,
      ),
    },
  };
  const lightSize = new T.Vector2();
  const light = new T.WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    type: target.texture.type,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  });
  const vertexShader = `varying vec2 coord;
 void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`;
  const shared = ` varying vec2 coord;
 uniform sampler2D image,depth;
 uniform vec2 resolution,clip,halfFrustum,center;
 uniform float quality,reflection;

 uniform float focus,aperture;
 float distanceAt(vec2 uv){
 float d=texture2D(depth,uv).r;
 return clip.x*clip.y/(clip.y*(1.-d)+clip.x*d);
 }
`;
  const gather = new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      fragmentShader:
        shared +
        `// Reconstruct view-space points from the same depth attachment used for focus.
// Use the nearer neighbour on each axis to avoid crossing the silhouette.
vec3 viewPoint(vec2 uv, float z){
  return vec3((uv*2.-1.+center)*halfFrustum*z,-z);
}
vec3 offsetTo(vec2 uv,vec3 p){
  return viewPoint(uv,distanceAt(uv))-p;
}
vec3 edgeTangent(vec3 p,vec2 stride){
  vec3 left=offsetTo(coord-stride,p), right=offsetTo(coord+stride,p);
  return abs(left.z)<abs(right.z)?-left:right;
}
${transport}
   void main(){
     float z=distanceAt(coord);
     float blur=min(.014,aperture*abs(1./focus-1./z));
     float gloss=clamp((1.-texture2D(image,coord).a)/.86,0.,1.);
     gl_FragColor=illuminate(z,1./resolution,quality>1.5?gloss:0.,blur);
   }`,
    }),
  );
  const quad = new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms: {
        ...uniforms,
        illumination: { value: light.texture },
        lightSize: { value: lightSize },
      },
      vertexShader,
      depthTest: false,
      depthWrite: false,
      premultipliedAlpha: film,
      defines: film ? { FILM: 1 } : watch ? { WATCH: 1 } : {},
      fragmentShader:
        shared +
        `
   uniform sampler2D illumination;
   uniform vec2 lightSize;
    void main(){
 float z=distanceAt(coord);
 float blur=min(.014,aperture*abs(1./focus-1./z));
 vec2 pixel=1./resolution;
 vec4 surface=texture2D(image,coord);
 vec3 color=surface.rgb;
 #ifdef FILM
 // The beauty alpha carries roughness, so use depth to matte the studio.
 float coverage=step(z,clip.y*.995);
 #endif
 float weight=1.;
 vec2 dir=vec2(1.,0.);
 #ifdef FILM
 const int taps=48;
 #else
 const int taps=20;
 #endif
 for(int i=0;i<taps;i++){
 dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
 float r=sqrt((float(i)+.5)/float(taps));

 if(blur*resolution.y>.42){
 vec2 sampleUV=coord+dir*r*blur*resolution.y*pixel;
 float sampleDepth=distanceAt(sampleUV);
 float w=smoothstep(-.28,.0,sampleDepth-z);
 #ifdef FILM
 coverage+=step(sampleDepth,clip.y*.995)*w;
 color+=textureLod(image,sampleUV,clamp(log2(blur*resolution.y*.24),0.,1.7)).rgb*w;
 #else
 color+=texture2D(image,sampleUV).rgb*w;
 #endif
 weight+=w;
 }
 }
 color/=weight;

 // Bilateral reconstruction. A bright reflection must not leak across a foreground edge.
 if(z<52. && quality>.5){
   vec2 grid=coord*lightSize-.5;
   vec2 cell=floor(grid+.5);
   vec4 lighting=vec4(0.);
   float mass=0.;
   float tolerance=.006+4.*halfFrustum.y*z/lightSize.y;
   for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
     vec2 offset=cell+vec2(float(x),float(y));
     vec2 uv=(offset+.5)/lightSize;
     vec2 delta=grid-offset;
     float dz=(distanceAt(uv)-z)/tolerance;
     float w=exp2(-.83*dot(delta,delta)-dz*dz);
     lighting+=texture2D(illumination,uv)*w;
     mass+=w;
   }
   lighting=(lighting+vec4(0.,0.,0.,.04))/(mass+.04);
   color=color*lighting.a+lighting.rgb;
 }
 color*=1.-.38*dot(coord-.5,coord-.5);
 #ifdef FILM
 // Narrow optical diffusion, taken from linear highlights before the display curve.
 vec3 glow=vec3(0.);
 for(int j=3;j<=6;j++){
   glow+=max(textureLod(image,coord,float(j)).rgb-.28,0.)*.042;
 }
 coverage=clamp(coverage/weight+dot(glow,vec3(.32)),0.,1.);
 gl_FragColor=vec4(color+glow,coverage);
 #else

 // Small diffusion kernel, only on bright metal. Keep text and picking crisp.
 if (quality>1.5 && z<52.) {
   vec3 spill=vec3(0.);
   for(int i=0;i<6;i++){
     vec2 tap=vec2(cos(float(i)*1.0472),sin(float(i)*1.0472));
     spill+=max(texture2D(image,coord+tap*pixel*3.).rgb-.55,0.);
   }
   color+=min(spill,vec3(6.))*.012;
 }
 // Tighten mid-tone contrast without clipping the linear specular peaks.
 color*=mix(vec3(.69),vec3(1.045),smoothstep(vec3(.02),vec3(.59),color));
 gl_FragColor=vec4(color,1.);
 #ifdef WATCH
 // Preserve the CSS studio behind the transparent watch. A vertically
 // diffused reflection samples the live bracelet, never the overlay UI.
 if(z>=clip.y*.995 && surface.a<.002){
   float y=reflection-coord.y;
   vec3 floorLight=vec3(0.);
   if(y>0. && reflection>0.){
     for(int i=-4;i<=4;i++){
       float k=float(i);
       vec2 uv=vec2(coord.x+.001*k,reflection+y*.87+k*.012);
       floorLight+=min(texture2D(image,uv).rgb,vec3(1.))*max(0.,5.-abs(k))*.04;
     }
   }
   gl_FragColor=vec4(floorLight*vec3(.47,.35,.24),.62*(1.-smoothstep(.0,.128,abs(y)))*smoothstep(.0,.012,y)*step(.001,reflection));
 }else if(z>=clip.y*.995){
   // A lifted crystal writes light and coverage but no depth. Undo the
   // linear blend before tone mapping and premultiply again for the canvas.
   gl_FragColor=vec4(color/surface.a,surface.a);
 }
 #endif
 #endif
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #ifdef WATCH
 gl_FragColor.rgb*=gl_FragColor.a;
 #endif
 #ifdef FILM
 #include <premultiplied_alpha_fragment>
 #endif

   }`,
    }),
  );
  const expose = (
    focus,
    aperture,
    closeInspection = false,
    quality = 2,
    reflection = 0,
    view = camera,
  ) => {
    uniforms.quality.value = quality;
    uniforms.reflection.value = reflection;
    const projection = view.projectionMatrix.elements;
    uniforms.center.value.set(projection[8], projection[9]);
    uniforms.halfFrustum.value.set(1 / projection[0], 1 / projection[5]);
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x, size.y);
    const scale = Math.min(
      quality === 1 ? 0.4 : closeInspection ? 0.75 : 0.625,
      Math.sqrt(1000000 / (size.x * size.y)),
    );
    lightSize.copy(size).multiplyScalar(scale).ceil();
    light.setSize(lightSize.x, lightSize.y);
    uniforms.focus.value = focus;
    uniforms.aperture.value = aperture;
    renderer.setRenderTarget(target);
    renderer.render(scene, view);
    if (quality > 0) {
      renderer.setRenderTarget(light);
      gather.render(renderer);
    }
    renderer.setRenderTarget(null);
    quad.render(renderer);
  };
  // Compile in the same linear HDR target as the beauty pass, so Three can
  // reuse the programs at draw time. Keep the real scene hierarchy intact.
  expose.prepare = async (metals) => {
    const variants = new T.Group();
    const seen = new Set();
    const collect = (mesh) => {
      if (!mesh.isMesh || (!watch && !mesh.isInstancedMesh)) return;
      const key = [
        mesh.material.id,
        !!mesh.isInstancedMesh,
        !!mesh.instanceColor,
      ].join("/");
      if (seen.has(key)) return;
      seen.add(key);
      variants.children.push(mesh);
    };
    if (metals) {
      // compileAsync only inspects material and geometry flags. The V12
      // batches share the same instancing layout and RGB color channels.
      // Three packs PCF depth and reverses the side of one-sided casters.
      // Queue both layouts and the visible studio floor with the metals.
      const shadows = [T.BackSide, T.DoubleSide].map(
        (side) =>
          new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side }),
      );
      variants.add(
        new T.InstancedMesh(new T.BufferGeometry(), [...metals, ...shadows], 1),
      );
      scene.traverseVisible((mesh) => {
        if (mesh.isMesh) variants.children.push(mesh);
      });
    } else scene.traverseVisible(collect);
    const previous = renderer.getRenderTarget();
    // The two full-screen passes have different output color spaces. Queue
    // both before waiting so a driver can compile them with the metal shaders.
    const post = new T.Scene();
    const pass = new T.Mesh(new T.BufferGeometry(), gather.material);
    try {
      renderer.setRenderTarget(target);
      const materials = renderer.compileAsync(variants, camera, scene);
      const lighting = renderer.compileAsync(pass, camera, post);
      renderer.setRenderTarget(null);
      pass.material = quad.material;
      const finish = renderer.compileAsync(pass, camera, post);
      renderer.getContext().flush();
      return Promise.all([materials, lighting, finish]);
    } finally {
      renderer.setRenderTarget(previous);
      pass.geometry.dispose();
    }
  };
  return expose;
}
