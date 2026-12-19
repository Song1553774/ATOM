import * as T from "three";
// Only the selected chamber gets a low-energy ignition cue.
export function chamber() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { phase: { value: 0 } },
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

 varying vec3 local;
 varying float edge;
 void main(){

 // The flash falls off along the wall so the crown stays visible.
 float h=clamp(local.y+.5,0.,1.);
 float burn=smoothstep(0.,9.,phase)*(1.-smoothstep(14.,105.,phase));
 float wall=pow(clamp(edge,0.,1.),2.7);
 float falloff=1.-smoothstep(.05,.84,h);
 gl_FragColor=vec4(vec3(1.,.63,.30),burn*falloff*(.055+.30*wall));
 #include <colorspace_fragment>
 }`,
  });
}
