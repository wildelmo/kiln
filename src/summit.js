// The last level in baked art (art/summit/*.py): the top of a tower, the great plate set into it, the sea seventy metres below and
// a dusk sky that holds everything far away: the island world, the taller towers, the cloud. This file only loads it and puts it on stage.
// The giant stands in the sea behind the terrace. Until the fight wakes him he is part of the scenery here, drawn from the same model.
import * as THREE from 'three';
import { ART, AU, loadTex, loadSet, loadMeshes, loadEnv, loadCube, setMat, potMat, sea5Mat, skyCubeMat } from './art.js';
import { STAGE } from './stage.js';
import { COLOSSUS } from './colossus_rig.js';

export const SEA5 = -70;                        // the sea, in metres from the plate's floor
export const MAKER = [0, -15.5, -34.6];         // where his waist is: chest at the player's eye, head above
// how he sleeps (rotations of rig parts, radians). The fight should start him from this, so nothing jumps when he wakes.
export const SLEEP = { torso: [.10, 0, 0], hips: [-.10, 0, 0], head: [.42, .10, 0] };

let A = null;
export async function loadSummit() {
  const opt = (p) => p.catch(() => null);        // pieces still being made do not stop the level from loading
  const [sky, env, fl, tm, ts, tl, rm, rs, rl] = await Promise.all([loadCube('sky5'), loadEnv('env5'), opt(loadTex('floor5_l')),
    opt(loadMeshes('top')), opt(loadSet('top')), opt(loadTex('top_l')), opt(loadMeshes('rim5')), opt(loadSet('rim5')), opt(loadTex('rim5_l'))]);
  A = { sky, env, fl, tm, ts, tl, rm, rs, rl };
}

// the giant as scenery: every rig part a mesh, hung in the rig's own tree
function statue() {
  const geo = ART.mesh.colossus, set = ART.sets.colossus, root = new THREE.Group(); if (!geo || !set) return root;
  const mat = potMat(set, { giant: true }), nodes = []; mat.uniforms.uTint.value.set(0, 0, 0, 0);   // no damage, no heat, his own glaze
  for (const p of COLOSSUS) { const o = new THREE.Mesh(geo[p.name], mat); o.position.set(...p.pos); o.frustumCulled = false; o.renderOrder = 1; (p.parent === null ? root : nodes[COLOSSUS.findIndex((q) => q.name === p.parent)]).add(o); nodes.push(o); if (SLEEP[p.name]) o.rotation.set(...SLEEP[p.name]); }
  root.position.set(...MAKER); return root;
}

function summit() {
  const home = new THREE.Group(), fixed = new THREE.Group(), fm = ART.mesh.floor, fs = ART.sets.floor, fl = A.fl || ART.floorL;
  const add = (to, g, m, order) => { const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; o.renderOrder = order; to.add(o); return o; };
  add(fixed, fm.floor, setMat(fs, fl, { DETAIL: 1 }), 2); if (A.rm) add(fixed, A.rm.rim5, setMat(A.rs, A.rl), 3);
  if (A.tm) add(home, A.tm.top, setMat(A.ts, A.tl, { DETAIL: 1 }), 3);
  const sky = add(home, new THREE.BoxGeometry(2, 2, 2), skyCubeMat(A.sky), 4); sky.frustumCulled = false;
  const wg = new THREE.PlaneGeometry(1500, 1500, 1, 1); wg.rotateX(-Math.PI / 2); const sea = add(home, wg, sea5Mat(MAKER), 5); sea.position.y = SEA5; sea.updateMatrix();
  const st = statue(); home.add(st); let v = 0;
  return { home, fixed, casters: [], env: A.env, floorL: fl, floorK: .495 / 15.7, statue: st, tick(dt, t, G) {
    st.visible = STAGE.asleep !== false && !G?.cs?.some((c) => c.kind === 'colossus');
    // the plate climbs by the scenery sinking: to STAGE.lift metres if the fight sets it, else the old boss's thirteen
    const want = STAGE.lift ?? (STAGE.stop ? 13 : 0), left = want - STAGE.rise; if (Math.abs(left) > .004) { const top = want ? 3 : 5; v += Math.max(-dt * 2.4, Math.min(dt * 2.4, Math.sign(left) * Math.min(top, Math.sqrt(Math.abs(left) * 4)) - v)); STAGE.rise += v * dt; if (Math.abs(want - STAGE.rise) < .03) { STAGE.rise = want; v = 0; } }
  } };
}

// the modelling light of art/summit/dusk.py: from behind the player's left shoulder, so what faces them is lit. (The sun painted in the sky stands a little nearer the front.)
export const SUMMIT = { art: 1, sun: [-.826, .225, .516], sunC: [5.6, 2.6, .95], lo: [.16, .10, .13], hi: [.12, .10, .30], isle: null, statue: false, build: summit };
