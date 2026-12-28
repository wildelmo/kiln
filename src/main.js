import * as THREE from 'three';
import { initLook } from './look.js';
import { ceramic, U } from './shader.js';
import { PotShop } from './pots.js';
import { ART, initArt, loadCreatures, loadGear } from './art.js';
import { loadHarbour } from './harbour.js';
import { loadSummit } from './summit.js';
import { oldHarbour, oldTerrace } from './places.js';
import { FX, Panel, Popups, text, lavaBallMat, INK, CRM, GOLD, RED, DARK, SLATE, RULE } from './fx.js';
import { AudioKit } from './audio.js';
import { GunFeel } from './gunfx.js';
import { Game } from './game.js';
import { STAGE, PLAYER_Z } from './stage.js';
import { LEVELS } from './levels.js';
import { pistolGeo, busterGeo, kettleGeo, mortarGeo, handGeo, Orb } from './gear.js';
import { BonusView, DROPS } from './bonus.js';

const $ = (i) => document.getElementById(i), touch = matchMedia('(pointer:coarse)').matches, q = new URLSearchParams(location.search);
const RIDE_ON = !!document.documentElement.dataset.ride || q.has('ride');   // the ride experiment (ride/index.html): one moving level in place of the five standing ones
const next = () => new Promise((r) => setTimeout(r, 30));
async function boot() {
  const say = (t, p) => { $('load').textContent = t; $('bar').style.width = p + '%'; };
  say('Wedging the clay', 10); await next();
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: q.has('dev') });
  renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.5 : 1.75)); renderer.setSize(innerWidth, innerHeight); renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFramebufferScaleFactor(+(q.get('res') || 1.0)); document.body.prepend(renderer.domElement);
  try { await Promise.all([document.fonts.load('700 40px Cinzel'), document.fonts.load('600 40px "Barlow Condensed"')]); } catch { /* fallback face */ }
  if (ART.on) { try { initArt(renderer); if (RIDE_ON) oldTerrace(); else await Promise.all([loadHarbour(), loadSummit().catch((e) => { console.warn('the new last level did not load, using the old one', e); oldTerrace(); })]); } catch (e) { console.warn('the new art did not load, using the old art', e); ART.on = false; ART.failed = true; oldHarbour(); oldTerrace(); } }   // the new art is the default: a failed download or decode must not stop the game
  if (RIDE_ON) (await import('./ride.js')).install();   // sets up its own level, place and breakable scenery before the world is built
  say('Throwing the harbour', 30); await next(); const L = initLook(renderer);
  say('Firing the creatures', 65); await next(); const art = ART.on ? await loadCreatures(ART.creatures) : {}; const shop = new PotShop(ceramic({ SHADOWED: 1, POTS: 1 }), 900, art); for (const m of shop.meshes) { m.renderOrder = 1; L.scene.add(m); L.dyn.push(m); L.casters.push(m); }
  say('Loading the guns', 88); await next();

  const scene = L.scene, audio = new AudioKit(); await audio.ready; const fx = new FX(scene, audio), pops = new Popups(scene);
  const rig = new THREE.Group(); rig.position.set(0, 0, PLAYER_Z); scene.add(rig); const cam = new THREE.PerspectiveCamera(74, innerWidth / innerHeight, .03, 1000); cam.position.y = 1.62; rig.add(cam);

  // ---- hands and guns
  const gm = ceramic({ SHADOWED: 1 }), mesh = (g) => { const m = new THREE.Mesh(g, gm); m.frustumCulled = false; return m; };
  const guns = [0, 1, 2, 3].map(() => new THREE.Group()); guns[2].add(mesh(kettleGeo())); guns[3].add(mesh(mortarGeo())); guns[2].orbs = []; guns[3].orbs = []; const GA = ART.on ? await loadGear() : null, amesh = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o; }; guns[0].add(GA ? amesh(GA.g.pistol, GA.gm) : mesh(pistolGeo())); guns[1].add(GA ? amesh(GA.g.buster, GA.gm) : mesh(busterGeo())); guns[0].orbs = [new Orb(guns[0], -.015, .058, .034)]; guns[1].orbs = [-.156, -.088, -.02].map((z) => new Orb(guns[1], z, .058, .025)); const gunRoot = new THREE.Group(); gunRoot.add(...guns); scene.add(gunRoot);
  const H = {}; for (const [n, s] of [['left', -1], ['right', 1]]) { const g = new THREE.Group(); for (const p of ['open', 'grip', 'fist']) { const m = GA ? amesh(GA.h[p], GA.hm) : mesh(handGeo(s, p)); if (GA) m.scale.x = s; m.name = p; g.add(m); } scene.add(g); H[n] = g; }
  const pose = (h, p) => h.children.forEach((c) => { if (['open', 'grip', 'fist'].includes(c.name)) c.visible = c.name === p; });
  const boltM = new THREE.InstancedMesh(new THREE.CapsuleGeometry(1, 14, 3, 8).rotateX(Math.PI / 2), lavaBallMat(), 80); boltM.frustumCulled = false; scene.add(boltM);
  const gobM = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 3), lavaBallMat(), 24); gobM.frustumCulled = false; scene.add(gobM);
  const gobV = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: 0xb884ff }), 8); gobV.frustumCulled = false; gobV.renderOrder = 4; scene.add(gobV);
  const ringM = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff7a18, transparent: true, opacity: .85, depthWrite: false, blending: THREE.AdditiveBlending })); ringM.visible = false; scene.add(ringM);
  const ropeM = new THREE.InstancedMesh(new THREE.CylinderGeometry(.055, .055, 1, 7).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: 0x6b4a26 }), 12); ropeM.frustumCulled = false; scene.add(ropeM);
  // violet walls: the one thing here that cannot be shot
  const bladeM = [0, 1, 2, 3, 4].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uA: { value: 1 }, uS: { value: new THREE.Vector2(1, 1) } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'precision highp float;varying vec2 u;uniform float uTime,uA;uniform vec2 uS;void main(){vec2 p=u*uS;float e=min(min(p.x,uS.x-p.x),min(p.y,uS.y-p.y));float s=.5+.5*sin((p.x+p.y)*9.-uTime*9.);float g=smoothstep(.10,.0,e);vec3 c=mix(vec3(.42,.10,.95)*(.75+.5*s),vec3(.95,.82,1.),g);gl_FragColor=vec4(c,uA*(.42+.2*s+g*.6));}' })); m.frustumCulled = false; m.renderOrder = 22; m.visible = false; scene.add(m); return m; });
  const laneM = bladeM.map((b) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), b.material.clone()); m.frustumCulled = false; m.renderOrder = 5; m.visible = false; scene.add(m); return m; });
  const laser = new THREE.Mesh(new THREE.CylinderGeometry(.0012, .0012, 1, 5).rotateX(Math.PI / 2).translate(0, 0, -.5), new THREE.MeshBasicMaterial({ color: 0xffb35a, transparent: true, opacity: .35, depthWrite: false })); scene.add(laser); laser.visible = false;

  // ---- signs
  const board = new Panel(scene, 2.3, .62, 420, 25); board.m.position.set(0, .34, PLAYER_Z - 3.3); board.m.rotation.x = -.62; board.m.material.depthTest = true;
  const ban = new Panel(scene, 7, 2.6, 170, 26); ban.m.position.set(0, 4.3, -7.5); ban.m.visible = false; ban.m.material.depthTest = true; let banT = 0;
  const logo = new Panel(scene, 5.6, 3.2, 200, 26); logo.m.position.set(0, 3.55, -4.2); logo.m.material.depthTest = true;
  const hurtM = new THREE.Mesh(new THREE.SphereGeometry(.28, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, uniforms: { ...U, uH: { value: 0 }, uF: { value: new THREE.Vector3() } }, vertexShader: 'varying vec3 d;void main(){d=mat3(modelMatrix)*position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'precision highp float;varying vec3 d;uniform vec3 uF;uniform float uH;uniform sampler2D uTex;void main(){vec3 n=normalize(d);float a=acos(clamp(dot(n,uF),-1.,1.));float e=smoothstep(.66,1.2,a+uH*.14);float c=1.-smoothstep(.03,.12,texture2D(uTex,n.xy*.9+n.z*.3).r);gl_FragColor=vec4(mix(vec3(.75,.06,.01),vec3(1.,.62,.15),c),e*uH*(.45+c*.55));}' })); hurtM.frustumCulled = false; hurtM.renderOrder = 60; hurtM.visible = false; scene.add(hurtM);
  const veil = new THREE.Mesh(new THREE.SphereGeometry(.26, 16, 12), new THREE.MeshBasicMaterial({ color: 0x1230a4, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false })); veil.frustumCulled = false; veil.renderOrder = 70; veil.visible = false; scene.add(veil);
  // between levels: dip to blue, swap the world, come back
  let trip = null; const travel = (i, then) => { trip = { i, then, t: 0, k: 0 }; };
  function tripTick(dt) {
    if (!trip) return; const T = trip; T.t += Math.min(dt, .05); let o = 1;
    if (T.k === 0) { o = Math.min(1, T.t / .45); if (T.t > .5) { T.k = 1; T.t = 0; G.clear(); banT = 0; L.load(T.i); G.level = LEVELS[T.i]; } } else if (T.k === 1) { if (T.t > .15) { T.k = 2; T.t = 0; T.then?.(); } } else { o = 1 - Math.min(1, T.t / .6); if (T.t > .6) trip = null; }
    veil.material.opacity = o; veil.visible = !!trip; veil.position.copy(G.player.head);
  }
  const ui = {
    travel,
    banner(a, b, t) { banT = t; ban.m.visible = true; ban.draw(a + b, (g, w, h) => { text(g, a, w / 2, h * .36, h * .40, { max: w * .94, face: 'title' }); text(g, b, w / 2, h * .78, h * .15, { fill: '#ffd27a', max: w * .94, lw: .3 }); }); },
    pop: (p, s, c, k) => pops.add(p, s, c, k), rumble: (s) => { for (const i of Object.values(inp)) pulse(i, Math.min(1, s), 90 + s * 90); },
    hitmark() { $('x').classList.remove('h'); void $('x').offsetWidth; $('x').classList.add('h'); }, onGun() { setTimeout(() => swap(1), 900); }, onStart() { gun = base = 0; ammo[0] = cap(0); ammo[1] = cap(1); ammo[2] = ammo[3] = 0; rel = 0; frames = 0; ftime = 0; },
    arm(n) { ammo[n] = GUNS[n].cap; rel = 0; if (gun !== n) { gun = n; swapA = 1; } audio.reload(null); }, onPerk(k) { if (k === 'tank') { ammo[0] = cap(0); ammo[1] = cap(1); } }, caught() { pulse(inp[other()], .6, 45); }, felt(big) { feel.kill(big); },
  };
  // cap shots, wait between shots, reload time, auto keeps firing while held, once is thrown away when empty
  // the pistol is a hand cannon: fewer, harder shots than it used to fire (16 a magazine, one every .12 s, 2 damage each), the same damage a second and a magazine
  const GUNS = [{ cap: 13, wait: .15, rel: .55, auto: 1 }, { cap: 6, wait: .5, rel: .85 }, { cap: 80, wait: .055, auto: 1, once: 1 }, { cap: 6, wait: .65, once: 1 }];
  const G = new Game(L, shop, audio, fx, ui); let base = 0, gun = 0, cool = 0, rel = 0, gunHand = 'right', swapA = 0, frames = 0, ftime = 0; const cap = (n) => GUNS[n].cap + (GUNS[n].once ? 0 : G.bonus.n('tank') * (n ? 2 : 6)), ammo = [13, 6, 0, 0], brisk = () => 1 - G.bonus.n('quick') * .22;
  const inp = {}; // hand -> live XR input
  const pulse = (i, s, ms) => { try { i?.src?.gamepad?.hapticActuators?.[0]?.pulse?.(s, ms); } catch { /* no motor */ } };
  const feel = new GunFeel(fx, (off, s, ms) => pulse(inp[off ? other() : gunHand], s, ms));
  function swap(n) { if ((n === 1 && G.gunsUnlocked < 2) || (n > 1 && ammo[n] <= 0) || gun === n) return; gun = n; if (n < 2) base = n; swapA = 1; rel = 0; audio.reload(null); }
  function nextGun() { for (let i = 1; i < 4; i++) { const n = (gun + i) % 4; if (n > 1 ? ammo[n] > 0 : n === 0 || G.gunsUnlocked > 1) return swap(n); } }
  const muzzle = new THREE.Vector3(), aimD = new THREE.Vector3();
  function reload() { if (GUNS[gun].once) { if (ammo[gun] <= 0) swap(ammo[5 - gun] > 0 ? 5 - gun : base); return; } if (rel > 0 || ammo[gun] >= cap(gun)) return; rel = GUNS[gun].rel * brisk(); audio.reload(muzzle, gun); pulse(inp[gunHand], .4, 60); }
  function shoot(edge) {
    if (paused) { if (edge) menuClick(); return; }
    if (cool > 0 || rel > 0 || swapA > .5) return; if (ammo[gun] <= 0) { audio.dry(muzzle); reload(); return; }
    if (!(G.fever > 0) || GUNS[gun].once) ammo[gun]--; cool = GUNS[gun].wait * brisk() * (G.fever > 0 ? .75 : 1); G.fire(muzzle, aimD, gun); [() => audio.pistol(), () => audio.shotgun(), () => audio.kettle(), () => audio.mortar()][gun](); feel.fire(gun, muzzle, aimD); if (ammo[gun] <= 0) setTimeout(reload, 180);
  }

  // ---- boomerang: it lives in the free hand. Squeeze, swing, let go. No swing also works: it goes where you look
  const view = new BonusView(scene, gm, G.bonus); view.warm();
  const hold = { want: false, was: false, prev: new THREE.Vector3(), vel: new THREE.Vector3(), top: new THREE.Vector3() }, tv = new THREE.Vector3();
  function throwing(dt, pos, dir, gaze) {
    G.bonus.hand.copy(pos).addScaledVector(dir, .09); hold.vel.lerp(tv.copy(pos).sub(hold.prev).divideScalar(Math.max(dt, .004)), .5); hold.prev.copy(pos); hold.top.multiplyScalar(Math.exp(-dt * 7)); if (hold.vel.lengthSq() > hold.top.lengthSq()) hold.top.copy(hold.vel);
    const xr = renderer.xr.isPresenting, go = xr ? hold.was && !hold.want : hold.want && !hold.was; hold.was = hold.want; if (!go || paused) return;
    const d = tv.copy(gaze); if (xr) d.addScaledVector(hold.top.length() > 1.2 ? hold.top.normalize() : dir, .55); if (G.bonus.toss(d.normalize().clone())) pulse(inp[other()], .7, 60); hold.top.set(0, 0, 0);
  }
  const other = () => (gunHand === 'right' ? 'left' : 'right');

  // ---- flat-screen controls
  const lean = { x: 0, d: 0 }; let yaw = 0, pit = .02, down = false, flat = false, look = null, looks = {};
  const el = renderer.domElement; const begin = () => { audio.start(); audio.mute(pref.mute); audio.tunes(pref.music); if (!flat) { flat = true; document.body.classList.add('play'); } };
  $('flat').onclick = () => { begin(); if (!touch) try { el.requestPointerLock()?.catch?.(() => {}); } catch { /* drag still works */ } };
  addEventListener('mousemove', (e) => { if (!flat || touch) return; if (document.pointerLockElement === el) { yaw -= e.movementX * .0021; pit -= e.movementY * .0021; } else { yaw = -(e.clientX / innerWidth - .5) * 2.6; pit = -(e.clientY / innerHeight - .5) * 1.6; } });
  el.addEventListener('mousedown', (e) => { if (!flat) return; if (!touch && document.pointerLockElement !== el) try { el.requestPointerLock()?.catch?.(() => {}); } catch { /* keep pointer aim */ } if (e.button === 0) { down = true; shoot(true); } if (e.button === 2) hold.want = true; }); addEventListener('mouseup', (e) => { if (e.button === 0) down = false; if (e.button === 2) hold.want = false; }); addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => { if (!flat || e.repeat) return; if (e.code === 'KeyR') reload(); if (e.code === 'KeyQ' || e.code === 'Digit1' || e.code === 'Digit2') e.code === 'KeyQ' ? nextGun() : swap(e.code === 'Digit1' ? 0 : 1); if (e.code === 'KeyE') hold.want = true; if (e.code === 'KeyA' || e.code === 'ArrowLeft') lean.x = -1; if (e.code === 'KeyD' || e.code === 'ArrowRight') lean.x = 1; if (e.code === 'KeyS' || e.code === 'ArrowDown' || e.code === 'KeyC') lean.d = 1; if (e.code === 'Space') shoot(true); if (e.code === 'KeyP' || e.code === 'Escape') paused ? resume() : pause(); if (e.code === 'KeyV') recentre(); }); addEventListener('keyup', (e) => { if (e.code === 'KeyE') hold.want = false; if (/KeyA|KeyD|ArrowLeft|ArrowRight/.test(e.code)) lean.x = 0; if (/KeyS|ArrowDown|KeyC/.test(e.code)) lean.d = 0; });
  el.addEventListener('touchstart', (e) => { if (!flat) return; e.preventDefault(); for (const t of e.changedTouches) looks[t.identifier] = { x: t.clientX, y: t.clientY, t: performance.now(), m: 0 }; }, { passive: false });
  el.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) { const l = looks[t.identifier]; if (!l) continue; yaw += (t.clientX - l.x) * .0042; pit += (t.clientY - l.y) * .0042; l.m += Math.abs(t.clientX - l.x) + Math.abs(t.clientY - l.y); l.x = t.clientX; l.y = t.clientY; } }, { passive: true });
  el.addEventListener('touchend', (e) => { for (const t of e.changedTouches) { const l = looks[t.identifier]; if (l && l.m < 14) { const p = new THREE.Vector3(t.clientX / innerWidth * 2 - 1, 1 - t.clientY / innerHeight * 2, .5).unproject(cam).sub(cam.getWorldPosition(new THREE.Vector3())).normalize(); tapDir = p; } delete looks[t.identifier]; } }); let tapDir = null;
  for (const [id, f, g] of [['bfire', () => { down = true; shoot(true); }, () => { down = false; }], ['bgrab', () => { hold.want = true; }, () => { hold.want = false; }], ['bswap', nextGun, () => {}], ['bl', () => { lean.x = -1; }, () => { lean.x = 0; }], ['br', () => { lean.x = 1; }, () => { lean.x = 0; }], ['bd', () => { lean.d = 1; }, () => { lean.d = 0; }], ['bmenu', () => (paused ? resume() : pause()), () => {}]]) { $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); f(); }); for (const n of ['pointerup', 'pointercancel']) $(id).addEventListener(n, g); }
  addEventListener('resize', () => { if (renderer.xr.isPresenting) return; cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

  // ---- headset
  const vr = $('vr'), note = $('note'); let ok = false; try { ok = !!navigator.xr && await navigator.xr.isSessionSupported('immersive-vr'); } catch { ok = false; }
  if (ok) { vr.hidden = false; $('flat').className = 'alt'; vr.onclick = async () => { audio.start(); audio.mute(pref.mute); audio.tunes(pref.music); vr.disabled = true; try { const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['layers'] }); await enter(s); } catch (e) { note.textContent = 'The headset refused to start VR: ' + e.message; } vr.disabled = false; }; } else note.innerHTML = location.hostname.endsWith('github.io') || q.has('dev') ? 'Open this page in the Quest browser to play it in VR.' : 'This copy plays on a flat screen. For VR, open <a style="color:#ffd27a" href="https://wildelmo.github.io/kiln/">wildelmo.github.io/kiln</a> in the Quest browser.';
  async function enter(s) {
    s.addEventListener('end', () => { leave(); for (const k in inp) delete inp[k]; hurtM.visible = false; rig.position.set(0, 0, PLAYER_Z); rig.rotation.y = 0; cam.position.set(0, 1.62, 0); });
    s.addEventListener('visibilitychange', () => { if (s.visibilityState !== 'visible') { if (G.state === 'play') pause(); audio.stop(); } else audio.start(); });
    paused = false; G.toTitle(); await renderer.xr.setSession(s); wantCentre = 3; renderer.xr.getReferenceSpace().addEventListener('reset', () => { wantCentre = 2; if (paused) replace = 5; }); renderer.xr.setFoveation(+(q.get('fov') || .7)); document.body.classList.add('play');
    try { const r = s.supportedFrameRates; if (r && s.updateTargetFrameRate) await s.updateTargetFrameRate([...r].includes(+(q.get('hz') || 90)) ? +(q.get('hz') || 90) : 72); } catch { /* keep default */ }
  }
  // frame rate read-out, switched on from the menu: sits above the score board, refreshed twice a second
  const fpsP = new Panel(scene, .46, .17, 300, 27); fpsP.m.visible = false; fpsP.m.frustumCulled = false; const Fp = { n: 0, t: 0, v: 0 };
  function fpsTick(raw) {
    fpsP.m.visible = !!pref.fps && board.m.visible && !paused; if (fpsP.m.visible) { board.m.updateMatrixWorld(); fpsP.m.position.set(1.56, -.14, 0).applyMatrix4(board.m.matrixWorld); fpsP.m.quaternion.copy(board.m.quaternion); fpsP.m.scale.copy(board.m.scale).multiplyScalar(1.5); fpsP.m.material.depthTest = board.m.material.depthTest; } if (!pref.fps || !(raw > 0) || raw > 2) return; Fp.n++; Fp.t += raw; if (Fp.t < .5) return; Fp.v = Math.round(Fp.n / Fp.t); Fp.n = Fp.t = 0; window.__fps = Fp.v;
    fpsP.draw('f' + Fp.v, (g, w, h) => { g.fillStyle = 'rgba(8,14,40,.72)'; g.beginPath(); g.roundRect(3, 3, w - 6, h - 6, 12); g.fill(); text(g, Fp.v + ' fps', w / 2, h / 2 + 2, h * .56, { fill: Fp.v < 66 ? '#ff9a6b' : '#d8f0c0', line: null }); });
  }
  // if frames run long, trade edge sharpness, then refresh rate, then shadow rate
  const Pc = { n: 0, t: 0, lvl: 0 };
  function pace(raw) {
    if (raw > .3) return; Pc.n++; Pc.t += raw; if (Pc.t < 2.5) return; const s = renderer.xr.getSession(), fps = Pc.n / Pc.t, want = s?.frameRate || 72; Pc.n = Pc.t = 0; if (fps > want * .93 || Pc.lvl > 2) return; Pc.lvl++;
    if (Pc.lvl === 1) renderer.xr.setFoveation(1); else if (Pc.lvl === 2) { try { s.updateTargetFrameRate?.(72)?.catch?.(() => {}); } catch { /* fixed rate */ } } else L.skip = 2;
  }
  // ---- where the player stands: whatever corner of the room they are in becomes the firing spot
  let wantCentre = 0, replace = 0, lift = 0; const DIFF = [['easy', .8], ['normal', 1], ['hard', 1.22]], pref = { floor: 0, mute: false, diff: 1, music: true, fps: false }; try { Object.assign(pref, JSON.parse(localStorage.getItem('kiln-prefs') || '{}')); } catch { /* defaults */ }
  G.diff = (DIFF[pref.diff] || DIFF[1])[1];
  const keep = () => { try { localStorage.setItem('kiln-prefs', JSON.stringify(pref)); } catch { /* private mode */ } };
  function recentre() { if (renderer.xr.isPresenting) wantCentre = 1; else { yaw = 0; pit = .02; } if (paused) replace = 4; }
  function centre(p) { // p: raw headset pose in its own floor space
    const o = p.transform.orientation, t = p.transform.position, f = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion(o.x, o.y, o.z, o.w));
    if (f.x * f.x + f.z * f.z < .05) return false; // looking straight up or down: wait for a usable heading
    const a = -Math.atan2(-f.x, -f.z), c = Math.cos(a), s = Math.sin(a); lift = t.y < 1.25 ? 1.5 - t.y : t.y > 2.15 ? 1.75 - t.y : 0; // seated, or a floor set wrongly
    rig.rotation.y = a; rig.position.set(-(t.x * c + t.z * s), lift + pref.floor, PLAYER_Z - (-t.x * s + t.z * c)); rig.updateMatrixWorld(true); return true;
  }

  // ---- pause menu
  let paused = false, hover = -1; const MW = 1.5, MH = 1.36, menu = new Panel(scene, MW, MH, 640, 45); menu.m.material.depthTest = true; menu.m.visible = false;
  const items = [
    { t: () => (G.state === 'play' ? 'Resume' : 'Close menu'), r: [0, 0, 2], f: () => resume(), c: GOLD },
    { t: () => 'Reset view', r: [0, 1, 1], f: () => recentre() }, { t: () => 'Restart', r: [1, 1, 1], f: () => { resume(); G.restart(); } },
    { t: () => 'Floor down', r: [0, 2, 1], f: () => floor(-.05) }, { t: () => 'Floor up', r: [1, 2, 1], f: () => floor(.05) },
    { t: () => 'Gun: ' + gunHand, r: [0, 3, 1], f: () => { gunHand = other(); } }, { t: () => (pref.mute ? 'Sound: off' : 'Sound: on'), r: [1, 3, 1], f: () => { pref.mute = !pref.mute; audio.mute(pref.mute); audio.tunes(pref.music); keep(); } },
    { t: () => 'Level: ' + LEVELS[STAGE.i].name.replace('THE ', '').toLowerCase(), r: [0, 4, 1], f: () => { const i = (STAGE.i + 1) % LEVELS.length; G.toTitle(); travel(i, () => G.toTitle()); } }, { t: () => 'Skill: ' + DIFF[pref.diff][0], r: [1, 4, 1], f: () => { pref.diff = (pref.diff + 1) % 3; G.diff = DIFF[pref.diff][1]; keep(); } },
    { t: () => (pref.music ? 'Music: on' : 'Music: off'), r: [0, 5, 1], f: () => { pref.music = !pref.music; audio.tunes(pref.music); keep(); } },
    { t: () => (pref.fps ? 'Frame rate: on' : 'Frame rate: off'), r: [1, 5, 1], f: () => { pref.fps = !pref.fps; keep(); } },
    { t: () => (renderer.xr.isPresenting ? 'Exit VR' : 'Leave game'), r: [0, 6, 2], f: () => exit(), c: RED, ink: CRM },
  ];
  const box = (it, w, h) => { const [cx, ry, sp] = it.r, bw = (w - 150) / 2, bh = (h - 300) / 7; return [60 + cx * (bw + 30), 170 + ry * (bh + 15), sp === 2 ? bw * 2 + 30 : bw, bh]; };
  function floor(d) { pref.floor = Math.max(-.6, Math.min(.6, Math.round((pref.floor - d) * 100) / 100)); keep(); rig.position.y = lift + pref.floor; rig.updateMatrixWorld(true); replace = 3; }
  function pause() { if (paused || !(renderer.xr.isPresenting || flat)) return; paused = true; replace = 1; down = false; hold.want = false; audio.music(false); shop.show(false); if (document.pointerLockElement) document.exitPointerLock(); }
  function resume() { if (!paused) return; paused = false; down = false; menu.m.visible = false; shop.show(true); cool = .25; audio.music(true); if (G.state === 'play') G.slow(.7); }
  function exit() { const s = renderer.xr.getSession(); if (s) s.end().catch(() => {}); else leave(); }
  function leave() { paused = true; resume(); flat = false; G.toTitle(); audio.stop(); document.body.classList.remove('play'); if (document.pointerLockElement) document.exitPointerLock(); yaw = pit = 0; banT = 0; ban.m.visible = false; }
  const ray = new THREE.Raycaster();
  function menuHover(o, d) { ray.set(o, d); const h = ray.intersectObject(menu.m)[0], was = hover; hover = -1; if (h) { const w = menu.c.width, k = menu.c.height, x = h.uv.x * w, y = (1 - h.uv.y) * k; items.forEach((it, i) => { const [bx, by, bw, bh] = box(it, w, k); if (x > bx && x < bx + bw && y > by && y < by + bh) hover = i; }); } if (hover !== was && hover >= 0) pulse(inp[gunHand], .25, 20); return h; }
  function menuClick() { if (hover < 0) return; pulse(inp[gunHand], .6, 40); const it = items[hover]; it.f(); }
  function menuTick(head, dir) {
    if (replace > 0 && --replace === 0) { v1.copy(dir).setY(0); if (v1.lengthSq() < .01) v1.set(0, 0, -1); v1.normalize(); menu.m.position.copy(head).addScaledVector(v1, 1.45).setY(head.y - .08); menu.m.lookAt(head); menu.m.visible = true; }
    const xr = renderer.xr.isPresenting; menu.draw([hover, gunHand, pref.mute, pref.music, G.state, xr, STAGE.i, pref.diff, pref.fps].join(), (g, w, h) => {
      g.fillStyle = 'rgba(11,16,36,.94)'; g.strokeStyle = RULE; g.lineWidth = 5; g.beginPath(); g.roundRect(14, 14, w - 28, h - 28, 26); g.fill(); g.stroke(); text(g, G.state === 'play' ? 'PAUSED' : 'MENU', w / 2, 98, 70, { fill: CRM, line: null, face: 'title' });
      items.forEach((it, i) => { const [x, y, bw, bh] = box(it, w, h), on = i === hover; g.fillStyle = on ? CRM : it.c || '#1b2444'; g.strokeStyle = on ? CRM : 'rgba(253,246,230,.30)'; g.lineWidth = 3; g.beginPath(); g.roundRect(x, y, bw, bh, 14); g.fill(); g.stroke(); text(g, it.t(), x + bw / 2, y + bh / 2 + 3, 46, { fill: on || it.c === GOLD ? DARK : CRM, line: null, max: bw - 40 }); });
    });
  }
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && flat && !paused && G.state === 'play') pause(); });
  const mat = new THREE.Matrix4(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), qx = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), lastAim = new THREE.Vector3(), HB = new THREE.Vector3();
  function readXR(frame, dt) {
    const s = renderer.xr.getSession(), ref = renderer.xr.getReferenceSpace(); for (const k in inp) inp[k].seen = false;
    for (const src of s.inputSources) { if (!src.gripSpace || !src.gamepad || src.handedness === 'none') continue; const a = frame.getPose(src.targetRaySpace, ref), g = frame.getPose(src.gripSpace, ref); if (!a || !g) continue; const i = inp[src.handedness] ||= { b: [], aim: new THREE.Matrix4(), grip: new THREE.Matrix4() }; i.src = src; i.seen = true; i.aim.fromArray(a.transform.matrix).premultiply(rig.matrixWorld); i.grip.fromArray(g.transform.matrix).premultiply(rig.matrixWorld); const now = src.gamepad.buttons.map((b) => b.pressed), was = i.b; i.b = now;
      const hit = (k) => now[k] && !was[k]; if (hit(0)) { if (src.handedness !== gunHand && G.state !== 'play') gunHand = src.handedness; else if (src.handedness === gunHand) shoot(true); else if (paused) { gunHand = src.handedness; } } if (src.handedness === gunHand) { if (paused) i.holdT = -1e6; else if (GUNS[gun].auto && now[0] && cool <= 0 && ammo[gun] > 0 && i.holdT > (gun ? .05 : .24)) shoot(); i.holdT = now[0] ? (i.holdT || 0) + dt : 0; if (hit(1) && !paused) reload(); } if (hit(5) || hit(6) || hit(12)) paused ? resume() : pause(); if (hit(4) && !paused) nextGun(); if (src.handedness === other()) hold.want = !!now[1] || !!now[0]; }
    for (const k in inp) if (!inp[k].seen) delete inp[k];
  }

  // ---- frame
  let last = 0, acc = 0; const F = {};
  function frame(ms, xf) {
    if (renderer.xr.isPresenting && renderer.xr.getSession().visibilityState !== 'visible') { last = ms; renderer.render(scene, cam); return; }
    const dt = Math.min(.05, Math.max(.001, (ms - last) / 1000)); const raw = (ms - last) / 1000; last = ms; acc += dt; tick(dt, acc, xf, raw);
  }
  function tick(dt, t, xf, raw = dt) { fpsTick(raw);
    const xr = renderer.xr.isPresenting; cool -= dt; feel.update(dt); swapA = Math.max(0, swapA - dt * 3.4); if (rel > 0 && (rel -= dt) <= 0) ammo[gun] = cap(gun);
    if (xr && xf) { if (wantCentre > 0) { const p = xf.getViewerPose(renderer.xr.getReferenceSpace()); if (p && (wantCentre > 1 || centre(p))) wantCentre--; } readXR(xf, dt); const c = renderer.xr.getCamera(); G.player.head.setFromMatrixPosition(c.matrixWorld); if (G.state === 'play' && !paused && raw < .5) { frames++; ftime += raw; } pace(raw); }
    else { if (!RIDE_ON) yaw = Math.max(-1.9, Math.min(1.9, yaw)); pit = Math.max(-.9, Math.min(1.1, pit)); const s = G.shakeV * .012; F.lx = (F.lx || 0) + (lean.x * .5 - (F.lx || 0)) * Math.min(1, dt * 11); F.ld = (F.ld || 0) + (lean.d * .48 - (F.ld || 0)) * Math.min(1, dt * 11); cam.position.set(F.lx, 1.62 - F.ld, 0); cam.rotation.set(pit + Math.sin(t * 61) * s, yaw + Math.sin(t * 47) * s, 0, 'YXZ'); if (!flat && !q.has('dev')) cam.rotation.y += Math.sin(t * .13) * .22; cam.updateMatrixWorld(); G.player.head.setFromMatrixPosition(cam.matrixWorld); }
    const head = G.player.head, hq = xr ? q1.setFromRotationMatrix(renderer.xr.getCamera().matrixWorld) : cam.getWorldQuaternion(q1); v1.set(0, 0, -1).applyQuaternion(hq); v2.set(0, 1, 0).applyQuaternion(hq); G.player.gaze.copy(v1); audio.listen(head, v1, v2); hurtM.material.uniforms.uF.value.copy(v1); hurtM.position.copy(head); hurtM.visible = G.hurtV > .01; hurtM.material.uniforms.uH.value = G.hurtV;
    // place gun and hands
    guns.forEach((g, i) => { g.visible = i === gun; }); const gi = inp[gunHand], fi = inp[other()], gh = H[gunHand], fh = H[other()], tip = [-.19, -.36, -.30, -.29][gun];
    if (xr) { gunRoot.visible = gh.visible = !!gi; if (gi) { gi.aim.decompose(gunRoot.position, gunRoot.quaternion, v1); gunRoot.position.add(v1.set(0, -.012, .035).applyQuaternion(gunRoot.quaternion)); } }
    else { gunRoot.visible = gh.visible = (flat || q.has('dev')) && !paused; const px = Math.min(1, cam.aspect / 1.2); v1.set(.17 * px, -.155, -.40).applyQuaternion(hq).add(head); gunRoot.position.copy(v1); gunRoot.quaternion.copy(hq); v2.set(0, 0, -12).applyQuaternion(hq).add(head).sub(v1).normalize(); gunRoot.quaternion.setFromRotationMatrix(mat.lookAt(v1.set(0, 0, 0), v2, up)); }
    aimD.set(0, 0, -1).applyQuaternion(gunRoot.quaternion); if (tapDir) { aimD.copy(tapDir); } muzzle.set(0, .012, tip).applyQuaternion(gunRoot.quaternion).add(gunRoot.position);
    if (tapDir) { v1.copy(head).addScaledVector(tapDir, 12); aimD.copy(v1).sub(muzzle).normalize(); if (paused) { menuHover(head, tapDir); menuClick(); } else shoot(true); tapDir = null; }
    if (!xr && down && GUNS[gun].auto && !paused) shoot();
    if (xr && gi) { const w = lastAim.angleTo(aimD) / dt; if (w > 9 && aimD.y > .35) reload(); lastAim.copy(aimD); }
    feel.pose(gunRoot, aimD, -Math.sin(Math.min(1, swapA) * Math.PI) * 1.1 + (rel > 0 ? Math.sin(Math.min(1, rel * 1.4) * Math.PI) * .5 : 0)); gunRoot.updateMatrixWorld(true);
    const af = rel > 0 ? 1 - rel / (GUNS[gun].rel * brisk()) : ammo[gun] / cap(gun); if (gun === 0) guns[0].orbs[0].want = af; else if (gun === 1) guns[1].orbs.forEach((o, i) => { o.want = Math.max(0, Math.min(1, af * 3 - i)); }); guns[gun].orbs.forEach((o) => o.update(dt));
    pose(gh, 'grip'); gh.quaternion.copy(gunRoot.quaternion).multiply(qx.setFromEuler(new THREE.Euler(-.12, 0, 0))); gh.position.copy(gunRoot.position).add(v1.set(gunHand === 'right' ? .026 : -.026, -.062, .082).applyQuaternion(gunRoot.quaternion)); gh.children.forEach((c) => { c.scale.setScalar(1); });
    laser.visible = xr && !!gi && (paused || G.state !== 'play'); if (laser.visible) { laser.position.copy(muzzle); laser.quaternion.copy(gunRoot.quaternion); laser.scale.set(1, 1, 7); }
    if (xr) { fh.visible = !!fi; if (fi) { fi.grip.decompose(fh.position, fh.quaternion, v1); fh.quaternion.multiply(qx.setFromEuler(new THREE.Euler(-.75, 0, 0))); v2.set(0, 0, -1).applyQuaternion(fh.quaternion); throwing(dt, fh.position, v2, HB.set(0, 0, -1).applyQuaternion(hq)); } }
    else { fh.visible = gunRoot.visible; const r = G.bonus.ready() ? 0 : 1; F.r = (F.r || 0) + (r - (F.r || 0)) * Math.min(1, dt * 12); const px = Math.min(1, cam.aspect / 1.2); fh.position.set(-.235 * px, -.20 + F.r * .05, -.42 - F.r * .10).applyQuaternion(hq).add(head); fh.quaternion.copy(hq).multiply(qx.setFromEuler(new THREE.Euler(.30, -.30, .35))); v2.set(0, 0, -1).applyQuaternion(fh.quaternion); throwing(dt, fh.position, v2, HB.set(0, 0, -1).applyQuaternion(hq)); }
    pose(fh, G.bonus.ready() ? 'grip' : 'open'); view.update(head, fh.quaternion, fh.visible && !paused, t);

    v2.set(0, 0, -1).applyQuaternion(xr ? q1.setFromRotationMatrix(renderer.xr.getCamera().matrixWorld) : cam.getWorldQuaternion(q1)); if (paused) { if (xr) { const h = menuHover(muzzle, aimD); laser.scale.z = h ? h.distance : 7; } else menuHover(head, v2); menuTick(head, v2); } else G.update(dt); tripTick(dt);
    // instanced shots
    let n = 0; for (const b of G.bolts) if (n < 80) { q1.setFromUnitVectors(v1.set(0, 0, 1), b.d); const far = b.p.distanceTo(head), r = Math.max(b.r, far * .0021), big = b.gun === 0 ? 5 : 3; boltM.setMatrixAt(n++, mat.compose(b.p, q1, v2.set(r, r, b.boom ? r * .3 : b.r * big * Math.max(1, far * .04)))); if (b.gun === 0 || b.boom || Math.random() < .5) fx.glow.add({ x: b.p.x, y: b.p.y, z: b.p.z, s0: r * (b.gun === 0 ? 9 : 7), s1: .01, life: b.gun === 0 ? .14 : .1, r: 1, gr: .5, b: .12, a: .55 }); } boltM.count = n; boltM.visible = n > 0; boltM.instanceMatrix.needsUpdate = true;
    n = 0; let nv = 0; q1.identity(); for (const b of [...G.gobs, ...G.hearts]) { const w = Math.sin(t * 17 + n) * .12; if (b.violet) { if (nv < 8) gobV.setMatrixAt(nv++, mat.compose(b.p, q1, v2.set(b.r * (1 - w), b.r * (1 + w), b.r))); } else if (n < 22) gobM.setMatrixAt(n++, mat.compose(b.p, q1, v2.set(b.r * (1 + w), b.r * (1 - w), b.r))); }
    for (const r of G.rings) if (n < 24 && r.r > .8) { const k = .2 + Math.sin(t * 22) * .03; gobM.setMatrixAt(n++, mat.compose(r.f, q1, v2.set(k, k, k))); }
    gobM.count = n; gobM.visible = n > 0; gobM.instanceMatrix.needsUpdate = true; gobV.count = nv; gobV.visible = nv > 0; gobV.instanceMatrix.needsUpdate = true;
    n = 0; for (const [x, y, z] of G.ropes) if (n < 12) ropeM.setMatrixAt(n++, mat.compose(v1.set(x, y, z), q1.identity(), v2.set(1, 14 - y, 1))); ropeM.count = n; ropeM.visible = n > 0; ropeM.instanceMatrix.needsUpdate = true;
    bladeM.forEach((m, i) => { const b = G.blades[i]; m.visible = !!b && !paused; if (!b) return; const gr = Math.min(1, b.t * 2.5), wd = b.k === 'duck' ? 9 : 3.8, cx = b.k === 'duck' ? b.x : b.x + b.s * 1.9, ln = laneM[i], far = Math.max(.2, head.z + .4 - b.z); if (b.k === 'duck') { m.position.set(cx, b.y + .7, b.z); m.scale.set(wd * gr, 1.4, 1); } else { m.position.set(cx, 1.5, b.z); m.scale.set(wd, 3.4 * gr, 1); } m.material.uniforms.uS.value.set(m.scale.x, m.scale.y); m.material.uniforms.uA.value = gr * .95;
      ln.visible = b.z < head.z; ln.position.set(cx, b.k === 'duck' ? .035 : .045, b.z + far / 2); ln.scale.set(wd, 1, far); ln.material.uniforms.uS.value.set(wd, far); ln.material.uniforms.uTime = U.uTime; ln.material.uniforms.uA.value = gr * (b.k === 'duck' ? .28 : .6); }); laneM.forEach((m, i) => { if (!G.blades[i] || paused) m.visible = false; });
    const rg = G.rings[0]; ringM.visible = !!rg; if (rg) { ringM.position.set(rg.p.x, .05, rg.p.z); ringM.scale.setScalar(rg.r); ringM.material.opacity = .9 * (1 - rg.r / 16); }
    pops.update(dt, head); signs(dt); if (!paused || L.at === undefined) L.tick(t, dt, G); else L.tick(t, 0, G); renderer.render(scene, cam);
  }
  function signs(dt) {
    if (paused || trip) { ban.m.visible = logo.m.visible = board.m.visible = false; if (trip?.k === 2 && banT > 0) ban.m.visible = true; return; } if (G.state !== 'play' && G.state !== 'travel') banT = 0; ban.m.visible = banT > 0;
    if (banT > 0) { banT -= dt; const k = Math.min(1, banT * 3); ban.m.material.opacity = k; ban.m.scale.setScalar(.92 + .08 * k); if (banT <= 0) ban.m.visible = false; }
    if (!renderer.xr.isPresenting) { const w = Math.min(1, cam.aspect * .62); board.m.position.set(0, .56, -.95).applyQuaternion(cam.quaternion).add(G.player.head); board.m.quaternion.copy(cam.quaternion); board.m.scale.setScalar(.26 * w); board.m.material.depthTest = false; } else { board.m.position.set(0, .30, PLAYER_Z - 2.6); board.m.rotation.set(-.75, 0, 0); board.m.scale.setScalar(.62); board.m.material.depthTest = true; }
    const p = G.player, play = G.state === 'play'; board.m.visible = play; if (play) board.draw([G.pts, G.combo, p.hp, G.wave, Math.ceil(G.chainT * 4), Math.ceil(G.bossHp() * 90), G.maxHp, G.bonus.shield, Math.floor(G.bonus.charge * 14), Math.ceil(G.fever), gun > 1 ? ammo[gun] : '', ...['fan', 'trio', 'slow'].map((k) => Math.ceil(G.bonus.time[k] || 0))].join(), (g, w, h) => {
      g.fillStyle = SLATE; g.strokeStyle = RULE; g.lineWidth = 4; g.beginPath(); g.roundRect(14, 14, w - 28, h - 28, 18); g.fill(); g.stroke();
      const live = [gun > 1 ? DROPS[gun === 2 ? 'kettle' : 'mortar'].name + ' ' + ammo[gun] : '', ...['fan', 'trio', 'slow'].map((k) => (G.bonus.on(k) ? DROPS[k].name + ' ' + Math.ceil(G.bonus.time[k]) : '')), G.bonus.shield > 0 ? 'SHIELD ' + G.bonus.shield : '', G.fever > 0 ? 'WHITE HEAT ' + Math.ceil(G.fever) : ''].filter(Boolean); if (live.length) text(g, live.slice(0, 2).join('   '), w / 2, h * .235, h * .19, { fill: '#ff8a5c', line: null, max: w * .42 });
      text(g, G.pts.toLocaleString(), w * .5, h * (live.length ? .52 : .42), h * (live.length ? .32 : .40), { fill: CRM, line: null, max: w * .44 }); g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(w * .32, h * .74, w * .36, 14); const bh = G.bossHp(); g.fillStyle = bh >= 0 ? RED : GOLD; g.fillRect(w * .32, bh >= 0 ? h * .71 : h * .74, w * .36 * Math.max(0, bh >= 0 ? bh : G.chainT / 3.6), bh >= 0 ? 30 : 14);
      text(g, '×' + G.combo, w * .845, h * .5, h * .50, { fill: G.combo > 1 ? GOLD : CRM, line: null, max: w * .2 }); const nh = Math.max(G.maxHp, p.hp), hs = Math.min(.046, .232 / nh);
      const ch = G.bonus.charge; g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(w * .055, h * .70, w * .23, 34); g.fillStyle = ch >= 1 ? GOLD : '#7a4fc0'; g.fillRect(w * .055, h * .70, w * .23 * ch, 34); text(g, ch >= 1 ? 'THROW!' : 'BOOMERANG', w * .17, h * .70 + 19, 28, { fill: ch >= 1 ? DARK : CRM, line: null, max: w * .22 });
      for (let i = 0; i < nh; i++) { const x = w * .075 + i * w * hs, y = h * .42; g.beginPath(); g.moveTo(x, y - h * .20); g.bezierCurveTo(x + w * .036, y - h * .02, x + w * .024, y + h * .19, x, y + h * .19); g.bezierCurveTo(x - w * .024, y + h * .19, x - w * .036, y - h * .02, x, y - h * .20); g.fillStyle = i < p.hp ? GOLD : 'rgba(255,255,255,.08)'; g.fill(); g.lineWidth = 3; g.strokeStyle = i < p.hp ? '#7a3a10' : 'rgba(255,255,255,.25)'; g.stroke(); }
    });
    logo.m.visible = !play && G.state !== 'travel'; if (!play) { const e = G.state !== 'title'; logo.draw([G.state, G.pts, G.best, renderer.xr.isPresenting].join(), (g, w, h) => {
      if (!e) { text(g, 'KILN', w / 2, h * .27, h * .46, { face: 'title' }); text(g, 'Shoot the pot to begin', w / 2, h * .60, h * .11, { fill: '#ffd27a', lw: .3 }); if (G.best) text(g, 'Best ' + G.best.toLocaleString(), w / 2, h * .74, h * .08, { lw: .3 }); if (renderer.xr.isPresenting) { text(g, 'Free hand: squeeze, swing, let go to throw', w / 2, h * .86, h * .07, { lw: .32, max: w * .96 }); text(g, 'Violet cannot be shot: duck or step aside.   B or Y: menu', w / 2, h * .95, h * .07, { lw: .32, max: w * .96 }); } }
      else { const won = G.state === 'won'; text(g, won ? G.level.won || 'KILN COLD' : 'SHATTERED', w / 2, h * .15, h * .21, { max: w * .95, face: 'title' }); text(g, G.pts.toLocaleString(), w * .40, h * .43, h * .26, { fill: '#ffd27a', max: w * .62 }); text(g, G.rank, w * .84, h * .43, h * .34, { fill: won ? GOLD : CRM }); text(g, `Hit rate ${Math.round(G.acc * 100)}%   Cracked ${G.parries}   Best chain ×${G.maxCombo}`, w / 2, h * .68, h * .08, { lw: .32, max: w * .96 }); text(g, (G.rec ? 'New record.  ' : '') + (won ? 'Shoot the pot to go again' : 'Shoot the pot to try this round again') + (frames > 200 ? `   ${Math.round(frames / ftime)} fps` : ''), w / 2, h * .85, h * .08, { fill: '#ffd27a', lw: .32, max: w * .96 }); }
    }); }
  }
  if (q.has('dev')) { window.K = { audio, feel, LEVELS, travel, STAGE, get trip() { return trip; }, get S() { return { paused, gunHand, hover, floor: pref.floor, lift, mute: pref.mute, audio: audio.ctx?.state, flat }; }, items, pause, resume, recentre, rig, menu, G, L, renderer, cam, scene, tick, enter, shoot, swap, nextGun, DROPS, inp, view, hold, get gun() { return gun; },  ammo, set gun(v) { gun = v; }, setView(y, p) { yaw = y; pit = p; }, dodge(x, d) { lean.x = x; lean.d = d; F.lx = x * .5; F.ld = d * .48; }, shop, fx }; }
  if (!q.has('dev') || q.has('xr')) renderer.setAnimationLoop(frame);
  say('', 100); document.body.classList.add('ready'); window.ready = 1; if (ART.failed) $('keys').insertAdjacentText('afterbegin', 'The new art did not load, so this is the old art. Refresh to try again. ');
}
boot().catch((e) => { console.error(e); $('load').textContent = 'Something cracked while loading: ' + e.message; });
