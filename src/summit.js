// The last level in baked art (art/summit/*.py): the top of a tower, the great plate set into it, the sea seventy metres below and
// a dusk sky that holds everything far away: the island world, the taller towers, the cloud. This file only loads it and puts it on stage.
// The giant stands in the sea behind the terrace. Until the fight wakes him he is part of the scenery here, drawn from the same model.
import * as THREE from 'three';
import { ART, AU, loadTex, loadSet, loadMeshes, loadEnv, loadCube, setMat, potMat, sea5Mat, skyCubeMat } from './art.js';
import { STAGE } from './stage.js';
import { COLOSSUS, POSES } from './colossus_rig.js';

export const SEA5 = -70;                        // the sea, in metres from the plate's floor
export const MAKER = [0, -8, -34.6];            // where his waist is (the fight's HOME in src/maker.js): his heart a little above the player's eyes, clear of the rim

let A = null;
export async function loadSummit() {
  // the tower top (art/summit/build.py) has to be there, or the old terrace stays: a plate hanging in the sky is no level. ?summit shows the place without it, for work in progress
  const force = new URLSearchParams(location.search).has('summit'), opt = (p) => p.catch((e) => { if (force) return null; throw e; });
  const three = (n) => Promise.all([loadMeshes(n), loadSet(n), loadTex(n + '_l')]).then(([mesh, set, light]) => ({ mesh: mesh[n], set, light }));
  const [sky, env, top, wall, rim, fl] = await Promise.all([loadCube('sky5'), loadEnv('env5'), opt(three('top')), opt(three('wall5')), opt(three('rim5')), opt(loadTex('floor5_l'))]);
  A = { sky, env, top, wall, rim, fl };
}

// the giant as scenery: every rig part a mesh, hung in the rig's own tree
function statue() {
  const geo = ART.mesh.colossus, set = ART.sets.colossus, root = new THREE.Group(); if (!geo || !set) return root;
  const mat = potMat(set, { giant: true }), nodes = []; mat.uniforms.uTint.value.set(0, 0, 0, 0);   // no damage, no heat, his own glaze
  for (const p of COLOSSUS) { const o = new THREE.Mesh(geo[p.name], mat); o.position.set(...p.pos); o.frustumCulled = false; o.renderOrder = 1; (p.parent === null ? root : nodes[COLOSSUS.findIndex((q) => q.name === p.parent)]).add(o); nodes.push(o); if (POSES.sleep[p.name]) o.rotation.set(...POSES.sleep[p.name]); }
  root.position.set(...MAKER); return root;
}

function summit() {
  const home = new THREE.Group(), fixed = new THREE.Group(), fm = ART.mesh.floor, fs = ART.sets.floor, fl = A.fl || ART.floorL;
  const add = (to, g, m, order) => { const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; o.renderOrder = order; to.add(o); return o; };
  const dry = (m) => { m.uniforms.uSea = { value: -999 }; return m; };          // the harbour's waterline is not this level's: the sea is seventy metres down and nothing here stands in it
  add(fixed, fm.floor, dry(setMat(fs, fl, { DETAIL: 1 })), 2); if (A.rim) add(fixed, A.rim.mesh, dry(setMat(A.rim.set, A.rim.light)), 3);     // the plate and its lip go up with the player
  if (A.top) add(home, A.top.mesh, dry(setMat(A.top.set, A.top.light, { DETAIL: 1 })), 3); if (A.wall) add(home, A.wall.mesh, dry(setMat(A.wall.set, A.wall.light)), 3);
  const sky = add(home, new THREE.BoxGeometry(2, 2, 2), skyCubeMat(A.sky), 4); sky.frustumCulled = false;
  const wg = new THREE.PlaneGeometry(1500, 1500, 1, 1); wg.rotateX(-Math.PI / 2); const sea = add(home, wg, sea5Mat(MAKER), 5); sea.position.y = SEA5; sea.updateMatrix();
  const st = statue(); home.add(st); let v = 0;
  return { home, fixed, casters: [], env: A.env, floorL: fl, floorK: .495 / 15.7, statue: st, tick(dt, t, G) {
    st.visible = STAGE.asleep !== false && !G?.cs?.some((c) => c.kind === 'colossus');           // the fight puts the real one on stage from the first wave; this one is for a build without it
    // the plate climbs by the scenery sinking. The fight drives STAGE.rise itself while STAGE.held is set
    const want = STAGE.held ? STAGE.rise : STAGE.stop ? 13 : 0, left = want - STAGE.rise; if (Math.abs(left) > .004) { const top = want ? 3 : 5; v += Math.max(-dt * 2.4, Math.min(dt * 2.4, Math.sign(left) * Math.min(top, Math.sqrt(Math.abs(left) * 4)) - v)); STAGE.rise += v * dt; if (Math.abs(want - STAGE.rise) < .03) { STAGE.rise = want; v = 0; } }
  } };
}

// the modelling light of art/summit/dusk.py: from behind the player's left shoulder, so what faces them is lit. (The sun painted in the sky stands a little nearer the front.)
export const SUMMIT = { art: 1, sun: [-.826, .225, .516], sunC: [5.6, 2.6, .95], lo: [.16, .10, .13], hi: [.12, .10, .30], isle: null, statue: false, build: summit };
