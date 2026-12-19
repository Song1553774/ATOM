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
 uniform vec2 resolution,clip;
 uniform float focus,aperture;
 float distanceAt(vec2 uv){
 float d=texture2D(depth,uv).r;
 return clip.x*clip.y/(clip.y*(1.-d)+clip.x*d);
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
 if(i<8){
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
 color*=1.-.054*occlusion;
 color*=1.-.38*dot(coord-.5,coord-.5);
 gl_FragColor=vec4(color,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    }),
  );
  return (focus, aperture) => {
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
