// The harbour in baked art: the great plate, its mooring posts and stepping plates, the seabed, the sea and the sky.
// Everything here is modelled, painted and lit offline (art/harbour/*.py); this file only loads it and puts it on stage.
import * as THREE from 'three';
import { ART, AU, loadTex, loadSet, loadMeshes, loadEnv, loadCube, setMat, seaMat, skyCubeMat, bandMat } from './art.js';

let A = null;
export async function loadHarbour() {
  const lin = (n, wrap) => loadTex(n).then((t) => { if (wrap) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; } return t; });
  const [fm, dm, bm, fs, ds, fl, dl, bl, wat, sky, env, band, b0, b1, rm, rs, rl, det, foam] = await Promise.all([loadMeshes('floor'), loadMeshes('dock'), loadMeshes('bed'), loadSet('floor'), loadSet('dock'),
    lin('floor_l'), lin('dock_l'), lin('bed_l'), lin('water', true), loadCube('sky'), loadEnv('env'), loadMeshes('band'), lin('band0'), lin('band1'), loadMeshes('reef'), loadSet('reef'), lin('reef_l'), lin('glaze', true), lin('foam')]);
  A = { fm, dm, bm, fs, ds, fl, dl, bl, wat, sky, env, band, b0, b1, rm, rs, rl, det, foam }; ART.floorL = fl;
}

function harbour() {
  const home = new THREE.Group(), add = (g, m, order) => { const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; o.renderOrder = order; home.add(o); return o; };
  AU.uWat.value = A.wat; AU.uSea.value = -.62; AU.uDet.value = A.det; AU.uFoam.value = A.foam;
  add(A.fm.floor, setMat(A.fs, A.fl, { DETAIL: 1 }), 2); add(A.dm.dock, setMat(A.ds, A.dl), 3); add(A.bm.bed, setMat(null, A.bl, { BED: 1 }), 3); add(A.rm.reef, setMat(A.rs, A.rl), 3);
  const sky = add(new THREE.BoxGeometry(2, 2, 2), skyCubeMat(A.sky), 4); sky.frustumCulled = false;
  const wg = new THREE.PlaneGeometry(900, 900, 1, 1); wg.rotateX(-Math.PI / 2); const sea = add(wg, seaMat(), 5); sea.position.y = -.62; sea.updateMatrix();
  add(A.band.band0, bandMat(A.b0, A.band._meta.fire), 6); add(A.band.band1, bandMat(A.b1), 6);                    // the far shore, over the sea it stands in
  return { home, casters: [], env: A.env, floorL: A.fl, floorK: .495 / 15.7 };
}

// sun: late afternoon, low over the player's left shoulder (the same light the art was baked under, art/kit.py LIGHT)
export const HARBOUR = { art: 1, sun: [-.68, .69, .24], sunC: [3.49, 3.28, 2.93], lo: [.20, .21, .22], hi: [.30, .46, .78], isle: null, build: harbour };
