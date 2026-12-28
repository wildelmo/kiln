// Scene, baked sky, baked reflections and the single sun shadow map.
import * as THREE from 'three';
import { U, SUN, skyBakeMat, skyMat, depthMat } from './shader.js';
import { surfaceTexture, dripTexture, paintTexture, floorTexture } from './textures.js';
import { buildWorld } from './world.js';
import { STAGE } from './stage.js';
import { PLACES } from './places.js';
import { probe } from './art.js';

export function initLook(renderer, { skySize = 1024 } = {}) {
  renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = true;
  U.uTex.value = surfaceTexture(); U.uDrip.value = dripTexture(); U.uPaint.value = paintTexture(); U.uFloorTex.value = floorTexture();
  const scene = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), skyBakeMat()); dome.frustumCulled = false; dome.renderOrder = -10;

  const S = 2048, rt = new THREE.WebGLRenderTarget(S, S, { depthBuffer: true, stencilBuffer: false });
  rt.depthTexture = new THREE.DepthTexture(S, S, THREE.UnsignedIntType); rt.depthTexture.compareFunction = THREE.LessEqualCompare; rt.depthTexture.magFilter = rt.depthTexture.minFilter = THREE.LinearFilter;
  U.uShadow.value = rt.depthTexture;
  const E = 13, sc = new THREE.OrthographicCamera(-E, E, E, -E, 1, 70), sun = new THREE.Vector3();
  const aimSun = (d) => { SUN.set(...d).normalize(); sc.position.copy(SUN).multiplyScalar(34); sc.position.z -= 2; sc.lookAt(0, 0, -2); sc.updateMatrixWorld(); U.uShadowM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(sc.projectionMatrix).multiply(sc.matrixWorldInverse); };
  aimSun(PLACES[0].sun);

  // one sky per hour of the day, baked to a cube the first time it is needed
  const bs = new THREE.Scene(); bs.add(dome); const skies = {};
  const sky = (k0) => { const k = k0 + U.uLook.value; return (skies[k] ||= (() => { const t = new THREE.WebGLCubeRenderTarget(skySize, { generateMipmaps: false }), e = U.uEncode.value; U.uEncode.value = 1; new THREE.CubeCamera(.1, 10, t).update(renderer, bs); U.uEncode.value = e; return t.texture; })()); };
  const bg = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), skyMat(sky('day'))); bg.frustumCulled = false; bg.renderOrder = 4; scene.add(bg);
  const envs = [], cube = () => new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const first = cube(); U.uEncode.value = 0; new THREE.CubeCamera(.3, 900, first).update(renderer, bs); U.uEnv.value = first.texture; U.uEncode.value = 1;

  const world = buildWorld(scene), places = [], shadowScene = new THREE.Scene(); shadowScene.matrixWorldAutoUpdate = false;
  world.static.forEach((m) => { m.renderOrder = 3; }); world.floor.renderOrder = 2;
  const L = {
    scene, world, dyn: [], casters: [], place: null, sky: bg,
    // stand in level i: build it if this is the first visit, light it, and photograph it for the reflections
    load(i) {
      const P = PLACES[i]; let o = places[i];
      if (!o) { o = places[i] = P.build({ scene, world, renderer }); if (!o.home) { o.home = new THREE.Group(); } if (o.home !== world.home) { scene.add(o.home); if (o.fixed) scene.add(o.fixed); } [o.home, o.fixed].forEach((g) => g?.traverse((m) => { if (m.isMesh && !m.renderOrder) m.renderOrder = 3; })); }
      places.forEach((q, k) => { q.home.visible = k === i; if (q.fixed) q.fixed.visible = k === i; }); world.home.visible = o.home === world.home; L.place = o; L.i = i;
      Object.assign(STAGE, { i, R: 8.2, ground: 0, sea: -.6, deep: -.6, on: null, lava: false, rise: 0, perch: null, vats: null, fly: null, swift: null, stop: 0, asleep: false, hound: (s) => [s * 13.6, 0, -9.2], bull: () => [.5, 0, -15.2] }, P.stage); STAGE.ground ||= STAGE.R;
      const isle = P.isle; world.isle.visible = !!isle; world.statue.visible = P.statue !== false; if (isle) { world.isle.rotation.y = isle[3] || 0; world.isle.position.set(isle[0], isle[1], isle[2]); L.base = isle[1]; } else L.base = -999; L.settle();
      U.uDusk.value = P.dusk || 0; U.uLook.value = P.look || 0; aimSun(P.sun); U.uSunC.value.setRGB(...(P.sunC || [3.5, 3.05, 2.45])); U.uAmbLo.value.setRGB(...(P.lo || [.42, .36, .30])); U.uAmbHi.value.setRGB(...(P.hi || [.52, .72, 1.08])); U.uFog.value.set(...(P.fog || [.30, .55, .92, 1]));
      bg.visible = !!isle; bg.material.uniforms.uSky.value = sky(P.dusk ? 'dusk' : 'day'); L.casters = [...o.casters, ...L.dyn];
      L.shadows(); if (o.env) envs[i] = { texture: o.env }; probe(o); if (!envs[i]) { const t = envs[i] = cube(), ec = new THREE.CubeCamera(.3, 900, t), hide = [bg, ...(o.unseen || []), ...L.dyn].filter((m) => m.visible); ec.position.set(0, 2.2, 0); ec.updateMatrixWorld(); U.uEncode.value = 0; hide.forEach((m) => { m.visible = false; }); if (isle) scene.add(dome); else scene.background = new THREE.Color(0, 0, 0); U.uEnv.value = first.texture; if (!isle) { const t0 = cube(), e0 = new THREE.CubeCamera(.3, 900, t0); e0.position.copy(ec.position); e0.updateMatrixWorld(); e0.update(renderer, scene); U.uEnv.value = t0.texture; ec.update(renderer, scene); U.uEnv.value = first.texture; t0.dispose(); } else ec.update(renderer, scene); scene.background = null; scene.remove(dome); bs.add(dome); hide.forEach((m) => { m.visible = true; }); U.uEncode.value = 1; }
      U.uEnv.value = envs[i].texture;
    },
    // the platform climbs by lowering everything else
    settle() { const y = STAGE.rise; if (L.place) { L.place.home.position.y = -y; L.place.home.updateMatrixWorld(true); } world.isle.position.y = L.base - y; world.isle.updateMatrixWorld(true); U.uSeaY.value = L.base - y - .55; L.at = y; },
    shadows() {
      const list = L.casters.filter((m) => m.visible && (!m.parent || m.parent.visible)), keep = list.map((m) => m.material), xr = renderer.xr.enabled, old = renderer.getRenderTarget(), kids = shadowScene.children; renderer.xr.enabled = false;
      list.forEach((m) => { m.material = depthMat; }); shadowScene.children = list; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(shadowScene, sc); renderer.setRenderTarget(old); shadowScene.children = kids;
      list.forEach((m, i) => { m.material = keep[i]; }); renderer.xr.enabled = xr;
    },
    skip: 1, n: 0, // shadow map refresh interval, raised if the headset falls behind
    tick(t, dt, G) { U.uTime.value = t; U.uPulse.value = .5 + .5 * Math.sin(t * 14); L.place.tick?.(dt, t, G); if (L.at !== STAGE.rise) L.settle(); if (L.n++ % L.skip === 0) L.shadows(); },
  };
  L.load(0); return L;
}
