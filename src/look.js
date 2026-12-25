// Scene, baked sky, baked reflections and the single sun shadow map.
import * as THREE from 'three';
import { U, SUN, skyBakeMat, skyMat, depthMat } from './shader.js';
import { surfaceTexture, dripTexture, paintTexture, floorTexture } from './textures.js';
import { buildWorld } from './world.js';

export function initLook(renderer, { skySize = 1024 } = {}) {
  renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = true;
  U.uTex.value = surfaceTexture(); U.uDrip.value = dripTexture(); U.uPaint.value = paintTexture(); U.uFloorTex.value = floorTexture();
  const scene = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), skyBakeMat()); dome.frustumCulled = false; dome.renderOrder = -10;

  const S = 2048, rt = new THREE.WebGLRenderTarget(S, S, { depthBuffer: true, stencilBuffer: false });
  rt.depthTexture = new THREE.DepthTexture(S, S, THREE.UnsignedIntType); rt.depthTexture.compareFunction = THREE.LessEqualCompare; rt.depthTexture.magFilter = rt.depthTexture.minFilter = THREE.LinearFilter;
  U.uShadow.value = rt.depthTexture;
  const E = 13, sc = new THREE.OrthographicCamera(-E, E, E, -E, 1, 70); sc.position.copy(SUN).multiplyScalar(34); sc.position.z -= 2; sc.lookAt(0, 0, -2); sc.updateMatrixWorld();
  U.uShadowM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(sc.projectionMatrix).multiply(sc.matrixWorldInverse);

  // sky at display encoding, for the background
  const skyRT = new THREE.WebGLCubeRenderTarget(skySize, { generateMipmaps: false }), bs = new THREE.Scene(); bs.add(dome);
  new THREE.CubeCamera(.1, 10, skyRT).update(renderer, bs);
  const envRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  // seed reflections with sky alone, then again with the harbour in view
  U.uEncode.value = 0; const ec = new THREE.CubeCamera(.3, 900, envRT); ec.position.set(0, 2.2, 0); ec.updateMatrixWorld();
  ec.update(renderer, bs); U.uEnv.value = envRT.texture;

  const world = buildWorld(scene);
  world.static.forEach((m) => { m.renderOrder = 3; }); world.floor.renderOrder = 2;
  const casters = [...world.static.slice(0, 3)]; // dynamic pots are appended by the game
  const shadowScene = new THREE.Scene();
  const L = {
    scene, world, casters,
    shadows() {
      const keep = casters.map((m) => m.material), par = casters.map((m) => m.parent);
      const xr = renderer.xr.enabled; renderer.xr.enabled = false; const old = renderer.getRenderTarget();
      casters.forEach((m) => { m.material = depthMat; }); const kids = shadowScene.children; shadowScene.children = casters.filter((m) => m.visible);
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(shadowScene, sc); renderer.setRenderTarget(old); shadowScene.children = kids;
      casters.forEach((m, i) => { m.material = keep[i]; }); renderer.xr.enabled = xr;
    },
    skip: 1, n: 0, // shadow map refresh interval, raised if the headset falls behind
    tick(t) { U.uTime.value = t; U.uPulse.value = .5 + .5 * Math.sin(t * 14); if (L.n++ % L.skip === 0) L.shadows(); },
  };
  shadowScene.matrixWorldAutoUpdate = false;
  L.shadows();
  const envRT2 = envRT.clone(), ec2 = new THREE.CubeCamera(.3, 900, envRT2); ec2.position.set(0, 2.2, 0); ec2.updateMatrixWorld();
  world.floor.visible = false; scene.add(dome); ec2.update(renderer, scene); scene.remove(dome); world.floor.visible = true;
  U.uEnv.value = envRT2.texture; U.uEncode.value = 1; envRT.dispose();
  const bg = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), skyMat(skyRT.texture)); bg.frustumCulled = false; bg.renderOrder = 4; scene.add(bg); L.sky = bg;
  return L;
}
