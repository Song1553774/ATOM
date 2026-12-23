// The beauty buffer is opaque. Reuse its spare alpha for local reflectivity,
// including the per-fragment machining roughness. No second geometry pass.
const tagged = new WeakSet();
export function encodeReflectance(material) {
  if (
    !material.isMeshStandardMaterial ||
    material.transparent ||
    tagged.has(material)
  )
    return;
  tagged.add(material);
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + "-reflectance-v1";
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
     #include <opaque_fragment>
     gl_FragColor.a=1.-metalnessFactor*(1.-smoothstep(.10,.56,roughnessFactor))*.86;
   `,
    );
  };
}

// Screen-space transport in linear HDR, before tone mapping. Samples use the
// unmodified scene so secondary light cannot accumulate across animation frames.
export const transport = `
float edgeFade(vec2 uv) {
 vec2 dist=min(uv,1.-uv);
 return smoothstep(.003,.084,min(dist.x,dist.y));
}
vec3 achromatic(vec3 c,float chroma){
 return mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,chroma);
}
vec4 traceSpecular(vec3 point,vec3 n,float gloss,float footprint){
 vec3 incident=normalize(point);
 vec3 ray=reflect(incident,n);
 float facing=max(0.,-dot(n,incident));
 float strength=gloss*gloss*smoothstep(.03,.24,facing)*edgeFade(coord);
 if(strength<.045)return vec4(0.);
 float travel=max(.012,footprint*1.85);
 float prior=0.;
 vec3 origin=point+n*max(.003,footprint*.66);
 for(int i=0;i<12;i++){
   vec3 q=origin+ray*travel;
   if(q.z>=-clip.x)break;
   vec2 uv=.5-.5*center-.5*q.xy/(q.z*halfFrustum);
   if(any(lessThan(uv,vec2(.002)))||any(greaterThan(uv,vec2(.998))))break;
   float gap=-q.z-distanceAt(uv);
   if(gap>0.){
     // Reject the back of a silhouette instead of dragging distant highlights across it.
     if(gap>.034+travel*.36)break;
     float lo=prior,hi=travel;
     for(int j=0;j<3;j++){
       float t=.5*(lo+hi);
       vec3 h=origin+ray*t;
       vec2 p=.5-.5*center-.5*h.xy/(h.z*halfFrustum);
       if(-h.z>distanceAt(p)){hi=t;uv=p;}else lo=t;
     }
     float error=abs(distanceAt(uv)+origin.z+ray.z*hi);
     float confidence=edgeFade(uv)*(1.-smoothstep(.006,.041,error))*
         smoothstep(.018,.085,hi)*(1.-smoothstep(.48,1.52,hi));
     if(confidence<.01)break;
     vec2 cone=vec2(1.,.53)*clamp((1.-gloss)*hi*.065/footprint,.6,4.)/resolution;
     vec3 hit=texture2D(image,uv).rgb*.4;
     hit+=.15*(texture2D(image,uv+cone).rgb+texture2D(image,uv-cone).rgb+
       texture2D(image,uv+vec2(-cone.x,cone.y)).rgb+texture2D(image,uv+vec2(cone.x,-cone.y)).rgb);
     hit=achromatic(min(hit,vec3(3.2)),.57);
     float fresnel=pow(1.-clamp(facing,0.,1.),4.);
     return vec4(hit,strength*confidence*(.38+.29*fresnel));
   }
   prior=travel;
   travel=travel*1.43+.012;
   if(travel>1.55)break;
 }
 return vec4(0.);
}
vec4 illuminate(float z,vec2 pixel,float gloss,float blur){
 if(z>52.)return vec4(0.,0.,0.,1.);
 vec3 p=viewPoint(coord,z);
 vec3 normal=cross(edgeTangent(p,vec2(pixel.x,0.)),edgeTangent(p,vec2(0.,pixel.y)));
 vec3 N=normal*inversesqrt(max(dot(normal,normal),1.e-16));
 float footprint=2.*halfFrustum.y*z*pixel.y;
 float radius=clamp(.24/footprint,5.,64.);
 float bias=max(.00065,footprint*.17);
 float sum=0.,block=0.;
 vec3 bounce=vec3(0.);

 // Stable, interleaved azimuths and radial strata. No temporal history to smear moving parts.
 float seed=fract(52.982*.999*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 float phi=.785398*seed;
 vec2 dir=vec2(cos(phi),sin(phi));
 for(int k=0;k<8;k++){
   float horizon=0.;
   for(int j=0;j<4;j++){
     float jitter=fract(seed*3.1+float(k)*.618+float(j)*.414);
     float stepPx=1.+radius*(j==0?.048:j==1?.23:j==2?.77:2.03)*(.55+.97*jitter);
     vec2 uv=coord+dir*pixel*stepPx;
     vec3 d=offsetTo(uv,p);
     float d2=dot(d,d);
     float above=max(0.,(dot(N,d)-bias)*inversesqrt(max(d2,1.e-10))-.055);
     if(j<3)horizon=max(horizon,above*(1.-smoothstep(.0012,.078,d2)));
     if(j>=2){
       float visibility=above*(1.-smoothstep(.025,.88,d2))*edgeFade(uv);
       block+=visibility;
       vec3 incoming=texture2D(image,uv).rgb;
       bounce+=visibility*(incoming/(1.+incoming*.82));
     }
   }
   sum+=horizon;
   dir=mat2(.7071068,.7071068,-.7071068,.7071068)*dir;
 }
 float occlusion=exp(-sum*.221-block*.054);
 float sharp=1.-smoothstep(.5,3.8,blur*resolution.y);
 vec4 reflected=traceSpecular(p,N,gloss*sharp,footprint);
 vec3 indirect=achromatic(bounce,.34)*(.038-.014*gloss);
 return vec4(reflected.rgb*reflected.a*occlusion+indirect*sqrt(occlusion),occlusion*(1.-reflected.a));
}
`;
