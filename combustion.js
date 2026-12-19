import * as T from "three";
// Phase-driven teaching overlay. The turbulence is illustrative, not CFD.
export function chamber() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { phase: { value: 0 }, tint: { value: new T.Color() } },
    vertexShader: `
 varying vec3 local;
 varying float edge;
 void main(){
 local=position;
 vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
 vec3 N=normalize(normalMatrix*mat3(instanceMatrix)*normal);
 edge=1.-abs(dot(normalize(p.xyz),N));
 gl_Position=projectionMatrix*p;
 }`,
    fragmentShader: `
 uniform float phase;
 uniform vec3 tint;
 varying vec3 local;
 varying float edge;
 void main(){
 float h=local.y+.5;
 float angle=atan(local.z,local.x+.0001);
 float fire=1.-smoothstep(0.,165.,phase);
 float curl=sin(6.*angle+phase*.08+sin(h*6.))+sin(11.*angle-h*13.+phase*.06);
 float turbulence=.5+.5*sin(h*13.+curl*1.6-phase*.15);
 float plume=smoothstep(.24,.96,h+.18*curl)*fire;
 vec3 light=mix(tint,vec3(1.,.87,.39),plume);
 float halo=pow(edge,2.)+.36*pow(abs(local.y)*2.,8.);
 float strength=.12+.52*halo+fire*(.48+turbulence*.42);
 gl_FragColor=vec4(light,strength);
 #include <colorspace_fragment>
 }`,
  });
}
