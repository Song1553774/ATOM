import { transport } from "./lighting.js";
import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// Use the original surface depth, before display conversion. All scene units
// and focus distances use camera space, including at non-default zoom.
export function lens(renderer, scene, camera, film = false) {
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

    halfFrustum: { value: new T.Vector2() },
    clip: { value: new T.Vector2(camera.near, camera.far) },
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
 uniform vec2 resolution,clip,halfFrustum;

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
  return vec3((uv*2.-1.)*halfFrustum*z,-z);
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
     gl_FragColor=illuminate(z,1./resolution,gloss,blur);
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
      defines: film ? { FILM: 1 } : {},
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
 if(z<52.){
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
 gl_FragColor=vec4(color,1.);
 #endif
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #ifdef FILM
 #include <premultiplied_alpha_fragment>
 #endif

   }`,
    }),
  );
  return (focus, aperture, closeInspection = false) => {
    const projection = camera.projectionMatrix.elements;
    uniforms.halfFrustum.value.set(1 / projection[0], 1 / projection[5]);
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x, size.y);
    const scale = Math.min(
      closeInspection ? 0.75 : 0.625,
      Math.sqrt(1000000 / (size.x * size.y)),
    );
    lightSize.copy(size).multiplyScalar(scale).ceil();
    light.setSize(lightSize.x, lightSize.y);
    uniforms.focus.value = focus;
    uniforms.aperture.value = aperture;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(light);
    gather.render(renderer);
    renderer.setRenderTarget(null);
    quad.render(renderer);
  };
}
