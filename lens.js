import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// Use the original surface depth, before display conversion. All scene units
// and focus distances use camera space, including at non-default zoom.
export function lens(renderer, scene, camera) {
  const size = new T.Vector2();
  const depth = new T.DepthTexture(1, 1);
  const hdr = renderer.extensions.has("EXT_color_buffer_float");
  const target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: depth,
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    samples: Math.min(4, renderer.capabilities.maxSamples),
  });
  const uniforms = {
    image: { value: target.texture },
    depth: { value: depth },
    resolution: { value: size },
    focus: { value: 10 },
    aperture: { value: 0 },
    closeInspection: { value: false },
    halfFrustum: { value: new T.Vector2() },
    clip: { value: new T.Vector2(camera.near, camera.far) },
  };
  const quad = new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: `varying vec2 coord;
 void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
 varying vec2 coord;
 uniform sampler2D image,depth;
 uniform vec2 resolution,clip,halfFrustum;
 uniform bool closeInspection;
 uniform float focus,aperture;
 float distanceAt(vec2 uv){
 float d=texture2D(depth,uv).r;
 return clip.x*clip.y/(clip.y*(1.-d)+clip.x*d);
 }
// Reconstruct view-space points from the same depth attachment used for focus.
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
float contact(float z,vec2 pixel){
  if(z>48.)return 1.;
  vec3 p=viewPoint(coord,z);
  vec3 dx=edgeTangent(p,vec2(pixel.x,0.));
  vec3 dy=edgeTangent(p,vec2(0.,pixel.y));
  vec3 N=normalize(cross(dx,dy));
  float footprint=2.*halfFrustum.y*z*pixel.y;
  // 0.21 is about one crankpin radius. Limit screen cost for extreme zoom.
  float radius=clamp(.21/footprint,4.,66.);
  float bias=max(.00065,footprint*.16);
  float sum=0.;
  vec2 dir=vec2(.9659258,.258819);
  for(int k=0;k<8;k++){
    float horizon=0.;
    for(int j=0;j<3;j++){
      float stepPx=1.+radius*(j==0?.045:j==1?.24:.80);
      vec2 uv=coord+dir*pixel*stepPx;
      vec3 d=offsetTo(uv,p);
      float d2=dot(d,d);
      float above=max(0.,(dot(N,d)-bias)*inversesqrt(max(d2,1.e-10))-.055);
      horizon=max(horizon,above*(1.-smoothstep(.0008,.060,d2)));
    }
    sum+=horizon;
    dir=mat2(.7071068,.7071068,-.7071068,.7071068)*dir;
  }
  return exp(-sum*.245);
}
 void main(){
 float z=distanceAt(coord);
 float blur=min(.014,aperture*abs(1./focus-1./z));
 vec2 pixel=1./resolution;
 vec3 color=texture2D(image,coord).rgb;
 float weight=1.,occlusion=0.;
 vec2 dir=vec2(1.,0.);
 for(int i=0;i<20;i++){
 dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
 float r=sqrt((float(i)+.5)/20.);
 if(!closeInspection && i<8){
 float delta=z-distanceAt(coord+dir*pixel*(2.+float(i)*1.55));
 occlusion+=smoothstep(.018,.14,delta)*(1.-smoothstep(.18,1.05,delta));
 }
 if(blur*resolution.y>.42){
 vec2 sampleUV=coord+dir*r*blur*resolution.y*pixel;
 float sampleDepth=distanceAt(sampleUV);
 float w=smoothstep(-.28,.0,sampleDepth-z);
 color+=texture2D(image,sampleUV).rgb*w;
 weight+=w;
 }
 }
 color/=weight;
 color*=closeInspection?contact(z,pixel):1.-.054*occlusion;
 color*=1.-.38*dot(coord-.5,coord-.5);
 gl_FragColor=vec4(color,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    }),
  );
  return (focus, aperture, closeInspection = false) => {
    uniforms.closeInspection.value = closeInspection;
    const projection = camera.projectionMatrix.elements;
    uniforms.halfFrustum.value.set(1 / projection[0], 1 / projection[5]);
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x, size.y);
    uniforms.focus.value = focus;
    uniforms.aperture.value = aperture;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    quad.render(renderer);
  };
}
