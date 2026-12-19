import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

export function obsidian(scene) {
  const source = Reflector.ReflectorShader;
  const shader = {
    ...source,
    fragmentShader: source.fragmentShader.replace(
      /vec4 base = texture2DProj[\s\S]*?gl_FragColor = .*?;/,
      `
 vec2 uv=vUv.xy/vUv.w;
 vec3 radiance=vec3(0.);
 for(int i=-4;i<=4;i++){
 float y=float(i);
 radiance+=texture2D(tDiffuse,uv+vec2(0.,y*.003)).rgb*(5.-abs(y))*.04;
 }
 float pool=exp(-6.*dot(uv-.5,uv-.5));
 gl_FragColor=vec4(vec3(.003,.004,.005)+pool*vec3(.004,.006,.009)+radiance*.085,1.);
 `,
    ),
  };
  const floor = new Reflector(new T.CircleGeometry(85, 96), {
    textureWidth: 512,
    textureHeight: 288,
    multisample: 0,
    shader,
  });
  floor.rotation.x = -Math.PI / 2;
  // A soft floor reflection tolerates a lower cadence when the eye is fixed.
  // Never reuse a projection across camera changes, resize or teardown.
  const drawReflection = floor.onBeforeRender;
  let previousTime = -Infinity,
    previousHeight,
    previousState;
  const previousCamera = new T.Matrix4(),
    previousProjection = new T.Matrix4();
  let time = 0,
    state = "";
  floor.onBeforeRender = function (renderer, scene, camera, ...args) {
    if (
      previousState === state &&
      previousHeight === this.position.y &&
      time - previousTime < 60 &&
      time >= previousTime &&
      camera.matrixWorld.equals(previousCamera) &&
      camera.projectionMatrix.equals(previousProjection)
    )
      return;
    previousTime = time;
    previousHeight = this.position.y;
    previousState = state;
    previousCamera.copy(camera.matrixWorld);
    previousProjection.copy(camera.projectionMatrix);
    drawReflection.call(this, renderer, scene, camera, ...args);
  };
  function prepare(t, signature) {
    time = t;
    state = signature;
  }
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext("2d");
  ctx.scale(2, 1);
  const grad = ctx.createRadialGradient(256, 285, 0, 256, 285, 283);
  grad.addColorStop(0, "#263441");
  grad.addColorStop(0.63, "#10161f");
  grad.addColorStop(1, "#07090d");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const sky = new T.CanvasTexture(c);
  sky.colorSpace = T.SRGBColorSpace;
  const sweep = new T.SpotLight(0xd5eaff, 170, 29, 0.41, 0.88, 2);
  sweep.position.set(4, 10, 4);
  scene.add(floor, sweep, sweep.target);
  return { floor, sky, sweep, prepare };
}
