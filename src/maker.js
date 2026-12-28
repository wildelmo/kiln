// The Maker: the last fight. A colossus standing in the sea behind the tower, with a hand as big as the plate you stand on.
// Four acts: the tower (his hand sweeps and chops, you break the sherds over his heart), the grab (thumb and fingers stab
// through the plate and he lifts it to his face), the cage (you fight under his palm and break his fingers), and the palm
// (he catches the plate from below, his head splits, and on the last shot he sets to stone still holding you up).
// Everything his arm does is driven by where the wrist should be: the torso leans and twists to reach, the arm bends to fit.
import * as THREE from 'three';
import { BRAINS } from './bosses.js';
import { SPECIES } from './pots.js';
import { STAGE, PLAYER_Z } from './stage.js';
import { ss, lerp } from './geo.js';

const V3 = THREE.Vector3, QT = THREE.Quaternion, PI = Math.PI;
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const v = (x = 0, y = 0, z = 0) => new V3(x, y, z), unit = (x, y, z) => new V3(x, y, z).normalize();
const A = v(), B = v(), C = v(), D = v(), X = v(), Y = v(), Z = v(), M4 = new THREE.Matrix4(), IM = new THREE.Matrix4(), Q0 = new QT(), Q1 = new QT(), Q2 = new QT(), EU = new THREE.Euler();
const HOME = v(0, -8, -34.6);      // his waist while the plate sits on the tower: his heart is 28 m off and a little above your eyes, clear of the rim
const LIFT = 20.5;                 // how far he raises the plate, to bring it level with his face
const DOWN = v(0, -1, 0), UP = v(0, 1, 0);
// how much breaking each part takes (times the difficulty). Hull parts cannot be hurt
const HP = { plateA: 32, plateB: 32, plateC: 32, heart: 60, fire: 60, shellA: 40, shellB: 40 }, DIGIT = 54, EMBER = 100;
const CRACK = [3.3, 13.4, 4.3], SEAM = [-.3, -6.2, 4.0]; // where the fire shows through his head, and the mend under his palm (from the rig)
{ const S = SPECIES.colossus; if (S) { S.hp = EMBER; S.reach = 120; for (const p of S.parts) { p.hp = HP[p.name] ?? (/^f\d[ab]$/.test(p.name) ? DIGIT : 999); p.vital = 0; } } }
const cue = (name, p, k = 1) => STAGE.cue?.(name, p?.x ?? 0, p?.y ?? 0, p?.z ?? 0, k);
// he is far away and sound falls off fast: bring a sound of his to within a few metres of the listener, on the line to where it came from
const ear = (g, at, d = 7) => { const h = g.player.head; return at.clone().sub(h).clampLength(0, d).add(h); };

// local -y of a part is its length, local +z its front: turn it so that -y lies along `down` and +z as near `front` as it can
function basis(out, down, front) {
  Y.copy(down).normalize().negate(); Z.copy(front).addScaledVector(Y, -front.dot(Y)); if (Z.lengthSq() < 1e-8) Z.set(Y.y, Y.z, Y.x).addScaledVector(Y, -(Y.y * Y.x + Y.z * Y.y + Y.x * Y.z));
  Z.normalize(); X.crossVectors(Y, Z); return out.setFromRotationMatrix(M4.makeBasis(X, Y, Z));
}
// ---------------------------------------------------------------- hand poses
// w: wrist. q: fingers along F, palm facing N. c: [thumb across, thumb curl, thumb tip curl, knuckle curl, mid curl, spread]. e: which way the elbow goes
const ELBOW_LOW = [-1, -.55, .25], ELBOW_HIGH = [-1, .9, .1];
const pose = (w, F, N, c, e = ELBOW_LOW) => ({ w: v(...w), q: basis(new QT(), unit(...F), unit(...N)), c: [...c], e: unit(...e) });
const copyPose = (o, p) => { o.w.copy(p.w); o.q.copy(p.q); o.e.copy(p.e); for (let i = 0; i < 6; i++) o.c[i] = p.c[i]; return o; };
const mixPose = (o, p, r, k) => { o.w.lerpVectors(p.w, r.w, k); o.q.slerpQuaternions(p.q, r.q, k); o.e.lerpVectors(p.e, r.e, k).normalize(); for (let i = 0; i < 6; i++) o.c[i] = lerp(p.c[i], r.c[i], k); return o; };
const OPEN = [.1, .1, .1, .06, .1, .16], LOOSE = [.3, .3, .3, .38, .5, .1], FLAT = [.05, 0, 0, -.05, -.08, .05], CLAW = [.75, .5, .5, .62, .95, .2], EDGE = [.5, .2, .2, .04, .06, 0];
const READY = pose([-25, 9, -13], [.28, .62, .73], [.75, -.35, .56], LOOSE);
const CAGE_F = [.985, -.02, -.17], LOW = 5.4; // LOW: the lowest his wrist comes while you are under the palm, which is three metres thick
const CAGE = pose([-3.9, 6.6, 1.45], CAGE_F, [0, -1, 0], CLAW, ELBOW_HIGH);
const HOVER = pose([-4.4, 15.5, 1.45], CAGE_F, [0, -1, 0], [.2, .1, .1, .12, .2, .3], ELBOW_HIGH);
// under the plate: knuckles just past the rim on your right, fingers standing up round it and curling in over it
const HELD = [.9, .6, .5, 1.35, .9, .1], PALM = pose([-2.6, -3.6, 1.2], [1, 0, -.02], [0, 1, 0], HELD), SCOOP = pose([-2.6, -3.6, 1.2], [1, 0, -.02], [0, 1, 0], OPEN);
// where each digit comes down through the plate when he takes it (thumb, index, middle, ring, little): [x, depth, z]
const STAB = [[-3.2, -.9, -3.6], [4.4, -1.2, -5.0], [5.2, -1.2, -2.2], [5.8, -1.2, 1.0], [5.9, -.3, 4.0]].map((p) => v(...p));
// how far the skin of each digit's tip stands in front of the point the solver aims (measured on the mesh with the digit down beside you, tools: mj.mjs).
// A stab is aimed so that this skin comes down through the spot you stood on: stand still and it is on you, step aside and it grazes you
const NEAR = [-.2, .1, .1, .2, .31];

// ---------------------------------------------------------------- shadows on the plate: his hand's own, and the mark of where a blow will land
const SH = { n: 8, list: [], stamp: 0 }, DARK = [.02, .015, .06], MELT = [.95, .26, .02];
function shadows(scene) {
  if (SH.scene === scene) return; SH.scene = scene; SH.list = [];
  const geo = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2);
  for (let i = 0; i < SH.n; i++) {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { uA: { value: 0 }, uK: { value: 2 }, uC: { value: new THREE.Color() } },
      vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u=position.xz; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: 'precision highp float; varying vec2 u; varying vec3 w; uniform float uA,uK; uniform vec3 uC; void main(){ vec2 q=abs(u); float d=pow(pow(q.x,uK)+pow(q.y,uK),1./uK); float a=smoothstep(1.,.55,d)*uA*smoothstep(8.15,7.9,length(w.xz)); if(a<.004) discard; gl_FragColor=vec4(uC,a); }' }));
    m.frustumCulled = false; m.renderOrder = 4; m.visible = false; m.onBeforeRender = () => { if (performance.now() - SH.stamp > 400) m.visible = false; }; scene.add(m); SH.list.push(m);
  }
}
// one blob: centre, half sizes, turn about y, darkness, squareness (2 round .. 6 boxy), colour
function blob(i, x, z, hx, hz, yaw, a, k = 2.4, col = DARK) { const m = SH.list[i]; if (!m) return; m.visible = a > .01; m.position.set(x, .02 + i * .003, z); m.rotation.y = yaw; m.scale.set(hx, 1, hz); const U = m.material.uniforms; U.uA.value = a; U.uK.value = k; U.uC.value.setRGB(col[0], col[1], col[2]); SH.stamp = performance.now(); }

// ---------------------------------------------------------------- the brain
const MINE = ['hit', 'knock', 'die', 'rage', 'core']; // the creature methods this brain replaces on purpose
BRAINS.colossus = {
  boot(g) {
    // this brain is laid over the creature, so a state named like one of the creature's own methods would replace it. Say so at once
    const own = Object.getPrototypeOf(this); for (const k in BRAINS.colossus) if (typeof own[k] === 'function' && !MINE.includes(k)) console.error('maker.js: "' + k + '" is now also a method of every creature. Rename it here');
    const P = this.B; this.need = 0; this.windDur = Infinity; this.hit0 = Object.getPrototypeOf(this).hit; this.hp0 = SPECIES.colossus.hp; this.s = this.r.s = { ...this.s, boss: 0 }; // not a boss until he wakes
    this.L1 = P.foreR.o.position.length(); this.L2 = P.handR.o.position.length(); this.p.copy(HOME); this.yaw = 0; MAKER.ground ??= STAGE.ground; MAKER.c = this;
    this.dg = [0, 1, 2, 3, 4].map((i) => { const a = P[`f${i}a`], b = P[`f${i}b`], ta = v(...a.d.tip), tb = v(...b.d.tip); return { i, a, b, la: ta.length(), lb: tb.length(), ua: ta.clone().normalize(), ub: tb.clone().normalize(), root: a.o.position.clone(), r: Math.max(b.d.h.x, b.d.h.z), alive: true, pin: null, pw: 0, tip: v(), mid: v(), heat: 0, hp: 1, max: 1, stage: 0, hole: 0 }; });
    this.flexAx = A.copy(this.dg[0].ua).cross(Z.set(0, 0, 1)).normalize().clone(); this.plates = ['plateA', 'plateB', 'plateC'].map((n) => P[n]);
    const mk = () => pose([0, 0, 0], [0, -1, 0], [0, 0, 1], OPEN); this.H = copyPose(mk(), this.rest()); this.T = copyPose(mk(), this.H); this.snap = 3;
    this.lean = this.leanW = 0; this.twist = this.twistW = 0; this.nod = this.nodW = .42; this.turn = this.turnW = 0; this.dx = this.dxW = 0; this.dz = this.dzW = 0; this.stumpA = this.stumpW = 0;
    this.kin = 0; this.fireK = .12; this.act = 0; this.ct = 0; this.fired = {}; this.k = 0; this.tough = 1; this.par = 0; this.hot = null; this.mark = null; this.still = true; this.open = 0; this.sq = 0; this.ember = this.ember0 = this.hp0;
    this.wS = v(); this.wE = v(); this.wW = v(); this.st = 'asleep'; shadows(g.fx.scene);
    STAGE.held = true; STAGE.rise = 0; STAGE.plate = 0; STAGE.ground = MAKER.ground; STAGE.asleep = false; g.pin = 0; g.warn = null;
  },
  // ---- what the rest of the game asks of a boss
  rage() {},                 // no violet walls here: his hand is the wall
  die() {},                  // he never shatters: see finish()
  left() { return clamp(this.ember / this.ember0, 0, 1); },
  maw(out) { return out.set(...CRACK).applyMatrix4(this.B.head.o.matrixWorld); },
  weak() { if (this.act === 3) { const d = this.hot && this.hot.dg || this.dg.find((x) => x.alive); return d ? d.a : this.B.fire; } return this.act === 1 ? this.plates.find((q) => q.alive) || this.B.heart : this.B.fire; },
  core() { return this.weak(); },
  glow(q) {
    const n = q.d.name; if (this.stone !== undefined) return this.seam(q); if (n === 'fire') return Math.min(1, this.fireK); if (n === 'heart') return this.act === 1 ? .55 + .25 * Math.sin(this.t * 3) : .2;
    if (n[0] === 'f' && n.length === 3) { const d = this.dg[+n[1]]; return d.alive ? Math.max(d.heat, this.hot && this.hot.arm ? this.wind * .8 : 0) : n[2] === 'a' ? .2 + .06 * Math.sin(this.t * 5 + d.i) : 0; }
    if (n === 'handR') return Math.max(this.hot && this.hot.arm ? this.wind : 0, this.seamK || 0, this.us > 0 ? 1 - this.us / .8 : 0); if (n === 'foreR') return this.hot && this.hot.arm ? this.wind * .5 : 0; if (n === 'head') return this.hot && this.hot.fire ? this.wind * .6 : 0; return 0;
  },
  // A shot that lands on his chest or his head is passed on to what is really there: a sherd, the heart behind it, the fire in the crack
  hit(o, d, len, pad) {
    const r = this.hit0(o, d, len, pad); if (!r || this.still) return r; const n = r.q.d.name, b = this.B;
    // under his hand the palm's hull swallows the roots of the fingers: a shot that lands on it beside a finger is a shot on that finger
    if (n === 'handR' && this.act === 3) { const w = A.copy(o).addScaledVector(d, r.t); let best = null, bd = 1e9; for (const g of this.dg) { if (!g.alive) continue; for (const q of [g.a, g.b]) { const m = B.copy(q.d.c).applyMatrix4(q.o.matrixWorld).distanceTo(w) - Math.max(q.d.h.x, q.d.h.y, q.d.h.z); if (m < bd) { bd = m; best = g; } } } if (best && bd < 1.5) r.q = best.a; return r; }
    if (n !== 'torso' && n !== 'head') return r;
    const p = A.copy(o).addScaledVector(d, r.t).applyMatrix4(IM.copy(r.q.o.matrixWorld).invert());
    const over = (q, m) => { if (!q.alive) return false; const c = q.d.c, h = q.d.h, at = q.o.position; return Math.abs(p.x - at.x - c.x) < h.x + m && Math.abs(p.y - at.y - c.y) < h.y + m; };
    if (n === 'torso') { if (p.z < 0) return r; for (const q of this.plates) if (over(q, .3)) { r.q = q; return r; } if (over(b.heart, 1.2)) r.q = b.heart; return r; }
    for (const q of [b.shellA, b.shellB]) if (over(q, 0) && p.z > 0) { r.q = q; return r; }
    if (p.distanceTo(B.set(...CRACK)) < (b.shellA.alive ? 3.6 : 6) && b.fire.alive) r.q = b.fire; return r;
  },
  // every shot comes here first. What it does depends on what it hit and where the fight is. 0 = it rings off him
  guard(q, k, pt) { const r = this.ward(q, k, pt), g = this.g; if (r > 0 && pt && pt.distanceTo(g.player.head) > 12) g.audio.hit(ear(g, pt, 5), 2); return r; }, // a hit 30 m away must still be heard
  // a shot shoves a pot and jolts the part it struck. He is too big to be shoved, and only a sherd or his heart may jolt
  knock(q, dir, pw) { Object.getPrototypeOf(this).knock.call(this, q, dir, pw); const J = this.jolt, n = q.d.name; J.k = 0; if (!n.startsWith('plate') && n !== 'heart') J.a = Math.min(J.a, .15); },
  ward(q, k, pt) {
    const n = q.d.name; if (this.still || this.stone !== undefined || this.st === 'wake' || this.st === 'gloat') return 0;
    if (n[0] === 'f' && n.length === 3) return this.hitDigit(this.dg[+n[1]], q, k, pt);
    if (n === 'handR' || n === 'foreR') { if (!(this.hot && (this.hot.arm || this.hot.all))) return 0; this.parry(this.hot.all ? k * .7 : k, pt); return this.soft(q, k); }
    if (n.startsWith('plate')) return this.act === 1 ? k : 0;
    if (n === 'heart') { const open = this.plates.filter((p) => !p.alive).length; if (this.act !== 1 || !open) return 0; this.bleed(k * (.4 + .2 * open) * (this.open > 0 ? 1.6 : 1), pt); return this.soft(q, k); }
    if (n === 'fire') { if (this.hot && this.hot.fire) this.parry(k, pt); this.bleed(k * (this.act === 4 ? (this.st === 'lunge' ? .85 : .45) : .3) * (this.open > 0 ? 2 : 1), pt); return this.soft(q, k); }
    return 0;
  },
  // his hull does not keep score: it cracks and rings by how much of his fire is left
  soft(q, k) { q.max = this.ember0; q.hp = this.ember + k; return k; },
  // his own fire is what you are really hurting. It cannot go out before the last act
  bleed(k, pt) {
    const g = this.g, floor = this.act === 4 ? 0 : this.act === 3 ? .30 : .68; this.ember = Math.max(this.ember0 * floor, this.ember - k); if (pt && Math.random() < .5) g.fx.burst(pt, 2, 3, .05);
    if (this.act === 4 && this.ember <= 0 && this.stone === undefined && g.state === 'play') this.finish(); // a ball still in the air after you fell must not finish him
  },
  // hits on whatever glows while he winds up: enough of them and he pulls the blow
  parry(k, pt) { if (!this.hot) return; this.par += k; if (this.par >= this.hot.need * (this.hot.all ? 1 : this.tough)) this.cracked(pt); },
  cracked(pt) {
    const g = this.g, h = this.hot; this.tough = Math.min(1.6, this.tough * (g.diff < .9 ? 1 : g.diff > 1.1 ? 1.14 : 1.08)); this.hot = null; this.par = 0; this.wind = 0; this.mark = null; g.warn = null; g.pin = 0; this.open = 3.5; this.bleed(this.ember0 * .012);
    g.parries++; g.audio.parry(ear(g, pt, 4)); g.fx.star(pt, 2.6, .2); g.fx.ring(pt, 3); g.score(150, null); g.bonus.gain(.5); g.ui.pop(pt, 'CRACKED!', '#ffc04a', 1.2); g.slow(.16); g.shake(.6); g.audio.growl(ear(g, this.maw(A)), 2.4);
    if (h.on) h.on(); else this.to('flinch');
  },
  shed(q, dir) { // a sherd over the heart comes away
    if (!q.d.name.startsWith('plate')) return; const g = this.g, at = A.copy(q.d.c).applyMatrix4(q.o.matrixWorld).clone(), near = ear(g, at, 9); g.break(this, q, dir, 1.6); this.r.remove(q); g.audio.shatter(near, 3); g.audio.boom(near); g.fx.flash(at, 14, 1, .55, .15, .35); g.fx.burst(at, 30, 14, .3, 6); g.score(800, at, true); g.shake(.8); g.slow(.3);
    this.bleed(this.ember0 * .02); cue('sherd', at); const left = this.plates.filter((p) => p.alive).length; g.ui.banner(left ? 'ARMOUR BROKEN' : 'HIS HEART IS BARE', left === 2 ? 'The fire behind it is what hurts him' : '', 2); if (this.hot) { this.hot = null; this.mark = null; g.warn = null; g.pin = 0; this.wind = 0; } if (this.st !== 'grab') this.to('flinch');
  },
  hitDigit(d, q, k, pt) {
    const g = this.g; if (this.act < 3) { if (!(this.hot && this.hot.arm)) return 0; this.parry(k, pt); q.hp = q.max + .001; return .001; } if (!d.alive || this.act !== 3 || this.st === 'flip') return 0;
    if (this.hot && (this.hot.dg === d || this.hot.all)) this.parry(k, pt); d.hp -= k; this.bleed(k * .09); const f = clamp(1 - d.hp / d.max, 0, 1), stage = Math.min(2, (f * 3) | 0); d.a.dmg = d.b.dmg = Math.max(.25, f); d.a.flash = d.b.flash = 1;
    if (stage > d.stage && d.hp > 0) { d.stage = stage; g.fx.burst(pt, 16, 6, .1, 3); g.fx.puff(pt, 3, 1.6); g.audio.shatter(pt, 1.3); g.shake(.3); g.score(100, pt); cue('crack', pt, d.i); }
    if (d.hp <= 0) { this.snapDigit(d); q.max = d.max; q.hp = k + 1; return k; } q.max = d.max; q.hp = d.hp + k; return k;
  },
  snapDigit(d) {
    const g = this.g, at = d.mid.clone(); d.alive = false; d.pin = null; d.heat = 0; g.break(this, d.b, v(at.x - .4, -2, at.z - 2.4).normalize(), 1.2); // the pieces go outward, off the plate this.r.remove(d.b); d.a.dmg = 1; d.hole = .6;
    g.audio.shatter(at, 3); g.audio.boom(at); g.fx.flash(at, 9, 1, .55, .15, .4); g.fx.burst(at, 34, 9, .16, 5); g.fx.puff(at, 8, 3); g.score(1500, at, true); g.shake(1.2); g.slow(.5); this.bleed(this.ember0 * .04); cue('digit', at, d.i);
    const n = this.dg.filter((x) => !x.alive).length; MAKER.broken = this.dg.filter((x) => !x.alive).map((x) => x.i); this.hot = null; this.mark = null; g.warn = null; g.pin = 0; this.wind = 0; this.sq = 0;
    if (n >= 3) this.to('flip'); else { g.ui.banner(n === 1 ? 'ONE FINGER DOWN' : 'ONE MORE', n === 1 ? 'Two more and his grip fails' : '', 2); this.open = 3.2; this.to('hurt'); }
  },

  // ---- small tools
  to(s) { this.st = s; this.ct = 0; this.fired = {}; },
  at(k, t) { if (this.ct >= t && !this.fired[k]) { this.fired[k] = 1; return true; } return false; },
  rest() { return pose([HOME.x - 20.5, HOME.y + 22 - 49.4 - STAGE.rise, HOME.z + 3], [0, -1, .06], [.25, 0, 1], LOOSE); },
  // hold the player's centre line and height still for an attack, so that moving early is what dodges it
  fix(g, sec) { g.pin = g.time + sec; this.cx = g.player.cx; },
  shout(g, k, s, sec) { const P = g.player; g.warn = { k, s, t: g.time + sec }; g.ui.pop(new V3(P.cx, P.tall + .12, P.head.z - 2.4), k === 'duck' ? 'DUCK!' : s > 0 ? 'GO LEFT!' : 'GO RIGHT!', '#ffb35a', 1.6); },
  arm(need, o = {}) { this.hot = { need: o.flat ? need : need * this.g.bossK / 2.2, arm: !o.dg && !o.all && !o.fire, ...o }; this.par = 0; this.wind = .001; },
  calm() { this.hot = null; this.wind = 0; this.mark = null; this.g.warn = null; },
  dust(g, x, y, z, n, s) { for (let i = 0; i < n; i++) g.fx.puff(A.set(x + rnd(-s, s), y, z + rnd(-s, s)), 1, rnd(.8, 1.6) * Math.min(3, s)); },
  // did the blow land on you? duck: your head has to be down. side: you have to be off the line, on the far side from s
  struck(g, h, k, s) { const P = g.player; return k === 'duck' ? h.y > P.tall - .22 : (h.x - this.cx) * s > -.16; },
  resolve(g, h, k, s) { if (this.struck(g, h, k, s)) { g.hurt(1, h); g.fx.flash(h, 2, 1, .5, .2, .3); } else if (g.state === 'play') g.dodged(); g.warn = null; },
  next(order) { return order[this.k++ % order.length]; },

  // ---------------------------------------------------------------- every frame
  colossus(dt, g, h) {
    const raw = dt / this.pace, tempo = (g.diff < .9 ? .88 : g.diff > 1.1 ? 1.12 : 1) * (1 - .05 * Math.min(3, g.mercy || 0)) * (g.diff < .9 ? 1 : 1 + .04 * Math.max(0, this.act - 1)), e = raw * (this.cine ? 1 : tempo); this.cine = false; this.ct += e; this.tempo = tempo;
    if (g.state === 'lost' && !this.still && this.stone === undefined && this.st !== 'gloat') { this.calm(); this.to('gloat'); }
    if (this.open > 0) this.open -= raw; this[this.st](e, g, h); if (this.rt) this.retire(e, g); this.under(e, g); this.p.set(HOME.x + this.dx, HOME.y - STAGE.rise, HOME.z + this.dz);
    const k = (r) => Math.min(1, e * r); this.lean += (this.leanW - this.lean) * k(2.2); this.twist += (this.twistW - this.twist) * k(2.2); this.nod += (this.nodW - this.nod) * k(3); this.turn += (this.turnW - this.turn) * k(3); this.dz += (this.dzW - this.dz) * k(.9); this.dx += (this.dxW - this.dx) * k(.9); this.stumpA += (this.stumpW - this.stumpA) * k(3);
    mixPose(this.H, this.H, this.T, k(this.snap)); for (const d of this.dg) { d.pw += ((d.pin ? 1 : 0) - d.pw) * k(9); d.heat += ((this.hot && (this.hot.dg === d || this.hot.all) ? this.wind : 0) - d.heat) * k(10); }
  },

  // ---- before the fight: a statue behind the tower. He is not quite still, and each round he has turned a little more toward you
  asleep(e, g) {
    copyPose(this.T, this.rest()); this.snap = .5; this.leanW = 0; this.twistW = 0; this.fireK = .10 + .04 * Math.sin(this.t * .7); const w = Math.min(2, g.wave); this.nodW = [.42, .36, .30][w]; this.turnW = [.22, .1, 0][w];
  },
  wake(e, g, h) {
    this.cine = true; const t = this.ct; this.fireK = lerp(.12, 1, ss(.2, 1.6, t)); this.nodW = lerp(.30, .12, ss(.4, 2.4, t)); this.turnW = 0; this.snap = 5;
    if (this.at('rumble', .1)) { g.audio.growl(ear(g, this.maw(A)), 3); g.shake(.7); cue('wake', this.p); }
    this.kin = ss(.5, 2.0, t); if (this.at('kindle', .5)) { const at = this.maw(v()); g.fx.flash(at, 40, 1, .7, .3, .8); g.fx.burst(at, 30, 10, .3, 6); g.audio.boom(ear(g, at, 9)); } // the statue was cold: now the fire takes in his head and behind the sherds of his chest
    const up = pose([-21, 34, -20], [.2, .9, .4], [.6, -.5, .62], OPEN), down = pose([-17, 2.4, -11], [.38, 0, .925], [0, -1, 0], [.3, .1, .1, .1, .16, .22]);
    if (t < 3.3) mixPose(this.T, this.rest(), up, ss(1.0, 3.1, t)); else { mixPose(this.T, up, down, Math.min(1, ((t - 3.3) / .42) ** 2)); this.snap = 30; }
    this.leanW = lerp(0, .14, ss(2.6, 4.6, t)); this.twistW = lerp(0, .12, ss(2.6, 4.6, t));
    if (this.at('slam', 3.72)) { const at = v(-11, .2, 0); g.audio.boom(at); g.audio.shatter(at, 3); g.shake(1.6); this.dust(g, -8, .4, 0, 16, 4); g.fx.burst(at, 30, 9, .12, 5); cue('slam', at, 1.5); }
    if (this.at('roar', 4.9)) { g.audio.growl(ear(g, this.maw(A)), 3); g.shake(1.1); this.fireK = 1.6; g.fx.burst(this.maw(v()), 50, 12, .3, 8); }
    if (t > 4.6 && t < 6.2) this.nodW = .34;
    if (t > 6.6) { this.act = 1; this.k = 0; this.to('idle'); }
  },
  gloat(e, g) { this.cine = true; this.fireK = 1.6; this.nodW = .4; if (this.at('roar', .3)) { g.audio.growl(ear(g, this.maw(A)), 3); g.shake(.6); } if (this.act < 3) { copyPose(this.T, READY); this.snap = 2; } },

  // ---------------------------------------------------------------- act 1: the tower
  idle(e, g) {
    const t = this.ct; this.snap = 2.2; copyPose(this.T, READY); this.T.w.y += Math.sin(this.t * .7) * 1.2; this.T.c[3] = .38 + .12 * Math.sin(this.t * 1.3); this.T.c[4] = .5 + .14 * Math.sin(this.t * 1.3 + .6);
    this.leanW = .10 + .02 * Math.sin(this.t * .5); this.twistW = .05; this.nodW = .3; this.turnW = 0; this.stumpW = 0; this.fireK = .8 + .15 * Math.sin(this.t * 2.3);
    if (this.left() <= .7 && t > .4) { this.to('grab'); return; }
    const gap = (g.diff > 1.1 ? 1.5 : g.diff < .9 ? 2.6 : 2.0) - .5 * this.plates.filter((p) => !p.alive).length / 3; if (t < gap) return;
    const a = this.next(['sweep', 'spew', 'chop', 'sweep', 'call', 'chop', 'spew', 'chop']); this.side = Math.random() < .5 ? 1 : -1; this.pass = 0; const gone = this.plates.filter((p) => !p.alive).length, hard = g.diff > 1.1 ? 1 : 0; this.back = a === 'sweep' && gone + hard > 0 && (gone + hard > 1 || Math.random() < .6); this.twice = a === 'chop' && g.diff >= .9 && gone + hard > 1; this.to(a);
  },
  flinch(e) { // a cracked blow: he snatches the hand back, and for a moment his fire is open
    if (this.act === 3) { this.cageBody(); copyPose(this.T, CAGE); this.T.w.y += 1.5; this.repin(e); this.nodW = -.1; } else if (this.act === 4) { this.palmBody(); this.nodW = -.2; } else { this.snap = 6; copyPose(this.T, READY); this.T.w.set(-33, 16, -24); this.leanW = -.04; this.nodW = -.12; }
    this.fireK = 2; if (this.ct > 1.7) this.to(this.act === 3 ? 'hold' : this.act === 4 ? 'stare' : 'idle');
  },
  // the open hand comes across the whole plate at the height of your head
  sweep(e, g, h) {
    const t = this.ct, P = g.player, T0 = 1.6, T1 = 2.7, dir = this.pass === 2 ? -1 : 1, yb = P.tall + 3.18, th = (k) => lerp(-.95, .85, k) * dir;
    const at = (k, o) => { const a = th(k); o.w.set(-8 + Math.sin(a) * 34, yb, -36 + Math.cos(a) * 34); basis(o.q, A.set(Math.sin(a * .8), 0, Math.cos(a * .8)), DOWN); o.e.set(...ELBOW_LOW).normalize(); for (let i = 0; i < 6; i++) o.c[i] = FLAT[i]; return o; };
    this.leanW = .16; this.twistW = .14 * dir; this.nodW = .34;
    if (t < T0) { // draw back, hand raised so that you can read it
      at(0, this.T); this.T.w.y += lerp(9, 0, ss(T0 * .55, T0, t)); if (this.pass !== 2) mixPose(this.T, READY, this.T, ss(0, T0 * .8, t)); this.snap = 4; this.wind = Math.max(.001, t / T0);
      if (this.at('arm', .2) && this.pass !== 2) { this.arm(14); g.audio.windup(h, T0, 60); g.audio.growl(ear(g, this.maw(A)), 2.4); } if (this.at('warn', T0 - 1.0)) { this.fix(g, 1.0 + T1); this.shout(g, 'duck', 0, 1.0 + T1 * .45); }
    } else if (t < T0 + T1) {
      const k0 = (t - T0) / T1; at(lerp(k0, ss(0, 1, k0), .5), this.T); this.snap = 30; this.hot = null; this.wind = 0;
      // while the hand is over you, your head must be down
      const a = th(lerp(k0, ss(0, 1, k0), .5)) * .8, x = h.x - this.T.w.x, z = h.z - this.T.w.z, u = x * Math.sin(a) + z * Math.cos(a), w = x * Math.cos(a) - z * Math.sin(a), over = u > -1 && u < 20.5 && Math.abs(w) < 6;
      if (over) { this.fired.was = 1; if (!this.fired.hit && h.y > P.tall - .22) { this.fired.hit = 1; g.hurt(1, h); g.fx.flash(h, 2, 1, .5, .2, .3); } if (Math.random() < e * 30) g.fx.puff(A.set(h.x + rnd(-3, 3), .3, h.z + rnd(-4, 2)), 1, 1.5); }
      else if (this.fired.was && !this.fired.done) { this.fired.done = 1; if (!this.fired.hit && g.state === 'play') g.dodged(); g.warn = null; }
      if (this.at('whoosh', T1 * .2)) { g.audio.blade(h); g.shake(.5); cue('sweep', h); }
    } else {
      const k = t - T0 - T1; at(1, this.T); this.T.w.y += 14 * ss(0, .9, k); this.snap = 5; g.warn = null;
      if (k > .7) { if (this.back && this.pass !== 2) { this.pass = 2; this.to('sweep'); this.ct = T0 - 1.15; } else this.to('idle'); }
    }
  },
  // the edge of the hand comes down on one half of the plate
  chop(e, g, h) {
    const t = this.ct, s = this.side, T0 = 1.75, T1 = .44; if (this.at('fix', 0)) this.fix(g, T0 + T1 + .2);
    const x = this.cx + s * (s > 0 ? 1.85 : 2.2), hi = pose( // the back of his hand is flatter than the palm: measured on the model, both sides now land on the spot you stood on
      [x + s * 3, 34, -19], [0, .62, .78], [1, 0, 0], EDGE), lo = pose([x, 5.4, -4.4], [0, -.02, 1], [1, 0, 0], EDGE); this.leanW = .2; this.twistW = .16; this.nodW = .36;
    if (t < T0) {
      mixPose(this.T, READY, hi, ss(0, T0 * .7, t)); this.snap = 5; this.wind = Math.max(.001, t / T0); if (this.at('arm', .15)) { this.arm(14); g.audio.windup(h, T0, 70); g.audio.growl(ear(g, this.maw(A)), 2.2); }
      if (this.at('warn', T0 - 1.15)) this.shout(g, 'side', s, 1.15 + T1); this.mark = { x, z: 0, hx: 2.05, hz: 8.4, a: .7 * ss(T0 - 1.3, T0, t), k: 6 };
    } else if (t < T0 + T1) { mixPose(this.T, hi, lo, ((t - T0) / T1) ** 2.2); this.snap = 40; this.hot = null; this.wind = 0; this.mark.a = .8; }
    else {
      const k = t - T0 - T1; copyPose(this.T, lo); this.snap = 40; this.mark = null;
      if (this.at('hit', 0)) { const at = v(x - s * 1.6, .2, 2); this.resolve(g, h, 'side', s); g.audio.boom(at); g.audio.shatter(at, 3); g.shake(1.7); for (let z = -6; z < 8; z += 1.6) this.dust(g, x - s * 1.6, .3, z, 2, 1.2); g.fx.burst(at, 26, 8, .1, 5); STAGE.plate = Math.min(3, (STAGE.plate || 0) + 1); cue('chop', at, s); }
      if (k > .75 && this.twice) { this.twice = false; this.side = -s; this.to('chop'); this.ct = .5; return; } // the one-two: straight back up and down on the other half
      if (k > .75) { mixPose(this.T, lo, READY, ss(.75, 2.2, k)); this.T.w.y += 12 * Math.sin(ss(.75, 2.2, k) * PI); this.snap = 5; } if (k > 2.1) this.to('idle');
    }
  },
  // fire from the broken head: shoot it out of the air
  spew(e, g, h) {
    const t = this.ct, n = (this.act === 4 ? 5 : 3) + (g.diff > 1.1 ? 1 : 0), gap = this.act === 4 ? .26 : .34, T0 = 1.15; if (this.act === 1) copyPose(this.T, READY); else if (this.act === 3) { this.cageBody(); copyPose(this.T, CAGE); this.repin(e); } else this.palmBody();
    this.nodW = (this.act === 1 ? .3 : .16) + (t < T0 ? -.3 : .12); this.fireK = t < T0 ? lerp(.9, 2, t / T0) : 1.5; if (this.at('w', .05)) g.audio.windup(ear(g, this.maw(A)), T0, 200);
    for (let i = 0; i < n; i++) if (this.at('g' + i, T0 + .2 + i * gap)) { const from = this.maw(v()); g.gob(from, this.act === 1 ? 1.9 : 1.3, 1.5, (i >> 1) * (i % 2 ? 1 : -1) * 2.6); g.audio.spit(ear(g, from)); g.fx.burst(from, 6, 8, .25, 4); }
    if (t > T0 + .2 + n * gap + .7) this.to(this.act === 4 ? 'stare' : this.act === 3 ? 'hold' : 'idle');
  },
  // flying jugs out of the stump of the other arm
  call(e, g, h) {
    const t = this.ct; if (this.act === 1) copyPose(this.T, READY); else this.palmBody(); this.stumpW = 1; this.twistW = this.act === 1 ? -.14 : this.twistW;
    for (let i = 0; i < 3; i++) if (this.at('s' + i, .9 + i * .5) && g.alive() < 6) { const s = g.spawn('swift', { a: .5 + i * .2 }), q = this.B.armL; s.p.copy(A.set(0, q.d.c.y - q.d.h.y, 0).applyMatrix4(q.o.matrixWorld)); s.v.set(-6, 5, 12); g.fx.burst(s.p, 14, 8, .2); g.audio.spit(ear(g, s.p)); }
    if (t > 2.8) this.to(this.act === 4 ? 'stare' : 'idle');
  },

  // ---------------------------------------------------------------- act 2: he takes the plate
  grab(e, g, h) {
    this.cine = true; const t = this.ct; this.act = 2; this.leanW = lerp(.12, .3, ss(0, 2, t)); this.twistW = .2; this.nodW = .4; this.fireK = 1.2; g.pin = g.time + 1;
    if (this.at('roar', .05)) { this.calm(); this.rise0 = STAGE.rise; g.audio.growl(ear(g, this.maw(A)), 3); g.shake(.8); g.ui.banner('HE REACHES FOR YOU', '', 2.6); for (const c of g.cs) if (c.kind === 'swift') c.die(true); g.gobs.length = 0; }
    if (t < 2.6) { mixPose(this.T, READY, HOVER, ss(.2, 2.4, t)); this.T.w.y += 10 * Math.sin(ss(.2, 2.4, t) * PI); this.snap = 4; }
    else if (t < 3.3) { copyPose(this.T, HOVER); this.T.c[3] = lerp(.12, .5, ss(2.6, 3.3, t)); this.T.c[4] = lerp(.2, .8, ss(2.6, 3.3, t)); this.snap = 6; }
    else { mixPose(this.T, HOVER, CAGE, ss(3.3, 4.9, t)); this.snap = 12; }
    // thumb first, then each finger: straight down through the plate around you
    this.dg.forEach((d, i) => { const at = 3.3 + i * .3; if (!d.alive || t < at - .25) return; if (!d.pin) d.pin = STAB[i].clone().setY(8); d.pin.y = lerp(8, STAB[i].y, clamp((t - at) / .16, 0, 1) ** 2);
      if (this.at('stab' + i, at + .16)) { const p = STAB[i].clone().setY(.1); d.hole = 1; g.audio.boom(p); g.audio.shatter(p, 3); g.shake(1.3); this.dust(g, p.x, .3, p.z, 7, 1.4); g.fx.burst(p, 22, 7, .09, 6); STAGE.plate = 4; cue('stab', p, i); } });
    if (this.at('has', 5.0)) { g.ui.banner('HE HAS YOU', 'Break his fingers', 3.2); g.audio.growl(ear(g, this.maw(A)), 2.6); STAGE.ground = 8.2; g.ckpt = 'hand'; cue('lift', h); }
    if (t > 5.2) { const k = ss(5.2, 11.2, t); STAGE.rise = lerp(this.rise0, LIFT, k); this.cageBody(k); if (Math.random() < e * 2) g.shake(.25); if (this.at('winch', 5.3)) g.audio.winch(); if (this.at('winch2', 8.3)) g.audio.winch(); }
    if (t > 11.5) { this.act = 3; this.k = 0; this.to('hold'); }
  },

  // ---------------------------------------------------------------- act 3: under his hand
  // how he stands while he holds you up: bent over the plate, his face in the gap between thumb and finger
  cageBody(k = 1) { this.leanW = lerp(.3, .40, k); this.twistW = lerp(.2, 0, k); this.dzW = -5 * k; this.dxW = k; this.nodW = lerp(.4, .14, k) + .03 * Math.sin(this.t * .8); this.turnW = 0; this.fireK = (this.open > 0 ? 1.8 : 1) + .15 * Math.sin(this.t * 2.3); },
  // every digit that is not busy goes back to its hole in the plate
  repin(e, skip, close = 0) { for (const d of this.dg) { if (!d.alive) { d.pin = null; continue; } if (d === skip || (this.rt && this.rt.d === d)) continue; const to = A.copy(STAB[d.i]); to.x = lerp(to.x, .6, close); to.z = lerp(to.z, 1.6, close); if (!d.pin) d.pin = to.clone().setY(4); d.pin.x = lerp(d.pin.x, to.x, Math.min(1, e * 5)); d.pin.z = lerp(d.pin.z, to.z, Math.min(1, e * 5)); d.pin.y += (to.y - d.pin.y) * Math.min(1, e * 7); } },
  // While you read his big blows, something small is always on its way too: a jug from the stump, a drop from the mend in his palm, a spit.
  // It starts once you have hurt him in each act (a sherd gone, a finger gone), never on easy, and never during a squeeze or the last lunge
  under(e, g) {
    const a = this.act, on = g.diff >= .9 && g.state === 'play' && (a === 1 ? this.plates.some((p) => !p.alive) : a === 3 ? this.dg.some((d) => !d.alive) : a === 4);
    if (!on || /wake|grab|flip|split|hurt|flinch|squeeze|lunge|call|drip|spew/.test(this.st) || this.stone !== undefined) { this.us = 0; return; }
    if (this.us > 0) { if ((this.us -= e) <= 0) { const from = this.seamAt(v()); g.gob(from, 1.25, 1.5, rnd(-.6, .6)); g.audio.spit(from); g.fx.burst(from, 8, 3, .12, 0); } return; } // the drop that the glowing mend promised
    if ((this.ut = (this.ut ?? 4) - e) > 0) return; this.ut = (a === 1 ? 7 : a === 3 ? 5.5 : 4.5) * (g.diff > 1.1 ? .75 : 1) * rnd(.85, 1.15);
    if (a === 3) { this.us = .8; return; }
    if ((a === 1 || (this.un = !this.un)) && g.alive() < 5) { const s = g.spawn('swift', { a: .6 }), q = this.B.armL; s.p.copy(A.set(0, q.d.c.y - q.d.h.y, 0).applyMatrix4(q.o.matrixWorld)); s.v.set(-6, 5, 12); g.fx.burst(s.p, 14, 8, .2); g.audio.spit(ear(g, s.p)); return; }
    const from = this.maw(v()); for (const side of [-1.6, 1.6]) g.gob(from, 1.4, 1.5, side); g.audio.spit(ear(g, from)); g.fx.burst(from, 6, 8, .25, 4);
  },
  // a digit that has struck pulls out and goes back to its hole while the hand is already doing something else
  retire(e, g) { const r = this.rt, d = r.d, to = STAB[d.i]; if (!d.alive || !d.pin || this.act !== 3 || this.st === 'flip') { this.rt = null; return; } r.u = Math.min(1, r.u + e / .95); const u = ss(0, 1, r.u); d.pin.set(lerp(r.x, to.x, u), lerp(-.6, to.y, u) + 4 * Math.sin(u * PI), lerp(r.z, to.z, u)); if (r.u >= 1) { this.rt = null; g.audio.step(to, 3); g.shake(.5); this.dust(g, to.x, .3, to.z, 4, 1); } },
  hold(e, g) {
    const t = this.ct; this.cageBody(); copyPose(this.T, CAGE); this.T.w.y += Math.sin(this.t * .9) * .2; this.snap = 4; this.repin(e);
    const gone = this.dg.filter((d) => !d.alive).length; if (t < (g.diff > 1.1 ? 1.3 : g.diff < .9 ? 2.4 : 1.8) - .25 * gone) return; this.want = 0;
    const a = this.next(['stab', 'spew', 'squeeze', 'stab', 'drip', 'stab', 'spew', 'squeeze']); this.pair = a === 'stab' && g.diff >= .9 && gone + (g.diff > 1.1 ? 1 : 0) > 0; this.to(a);
  },
  hurt(e, g) { // a finger has just gone: he rears back and the fire in his head is wide open
    this.cageBody(); copyPose(this.T, CAGE); this.T.w.y += 1.2 * Math.sin(Math.min(1, this.ct) * PI); this.repin(e); this.nodW = -.1; this.fireK = 2; if (this.at('roar', .1)) g.audio.growl(ear(g, this.maw(A)), 3); if (this.ct > 2.6) this.to('hold');
  },
  // one digit pulls out of the plate, rears, and comes down beside you. The thumb takes your left, a finger your right. The whole hand follows it down
  stab(e, g, h) {
    const t = this.ct, T0 = 1.5, T1 = .3; this.cageBody(); copyPose(this.T, CAGE); this.snap = 6;
    if (this.at('pick', 0)) { const L = this.dg[0].alive ? this.dg[0] : null, R = [3, 2, 4, 1].map((i) => this.dg[i]).find((d) => d.alive) || null, d = this.want ? (this.want < 0 ? L : R) : Math.random() < .5 ? L || R : R || L; if (!d) { this.to(this.want ? 'hold' : 'spew'); return; } this.sd = d; this.side = d.i === 0 ? -1 : 1; this.fix(g, T0 + T1 + .2); this.arm(11, { dg: d }); g.audio.windup(h, T0, 90); }
    const d = this.sd, s = this.side, to = STAB[d.i], x = this.cx + s * (NEAR[d.i] - .03), z = PLAYER_Z - .2; if (!d.alive) { this.to('hold'); return; } this.repin(e, d);
    // bring the knuckle to where the digit can reach: over the mark, a little way back toward where it came from
    const back = A.set(to.x - x, 0, to.z - z).clampLength(0, 3.2), R = B.copy(d.root).applyQuaternion(CAGE.q).add(CAGE.w), go = t < T0 ? ss(.1, T0 * .9, t) : t < T0 + T1 + .5 ? 1 : 1 - ss(T0 + T1 + .5, T0 + T1 + 1.5, t);
    this.T.w.x += (x + back.x - R.x) * go; this.T.w.z += (z + back.z - R.z) * go; this.T.w.y = lerp(CAGE.w.y, LOW, go);
    if (t < T0) { const k = ss(.15, T0 * .7, t); d.pin.set(lerp(to.x, x, k), lerp(to.y, 3.4, ss(0, T0 * .4, t)), lerp(to.z, z, k)); this.wind = Math.max(.001, t / T0); this.mark = { x: x + s * (d.r - .1), z: z + .3, hx: d.r, hz: d.r * 1.05, a: .85 * k, k: 2.2 }; if (this.at('warn', T0 - 1.05)) this.shout(g, 'side', s, 1.05 + T1); if (this.at('up', .1)) { this.dust(g, to.x, .3, to.z, 4, 1); g.audio.step(to, 3); } }
    else if (t < T0 + T1) { d.pin.set(x, lerp(3.4, -.6, ((t - T0) / T1) ** 2), z); this.wind = 1; }
    else {
      const k = t - T0 - T1; d.pin.set(x, -.6, z);
      if (this.at('hit', 0)) { const at = v(x, .1, z); this.hot = null; this.wind = 0; this.mark = null; this.resolve(g, h, 'side', s); g.audio.boom(at); g.audio.shatter(at, 2.5); g.shake(1.5); this.dust(g, x, .3, z, 8, 1.2); g.fx.burst(at, 20, 6, .08, 5); cue('stab', at, d.i); }
      // the one-two: thumb and finger, one lane then the other, while he has both. The first goes home by itself (see retire)
      if (k > .55 && this.pair && this.dg[0].alive && this.dg.some((x) => x.i && x.alive)) { this.pair = false; this.want = -s; this.rt = { d, x, z, u: 0 }; this.to('stab'); return; }
      if (k > .55) { const u = ss(.55, 1.5, k); d.pin.set(lerp(x, to.x, u), lerp(-.6, to.y, u) + 4 * Math.sin(u * PI), lerp(z, to.z, u)); if (u >= 1 && this.at('back', 0)) { g.audio.step(to, 3); g.shake(.5); this.dust(g, to.x, .3, to.z, 4, 1); } } if (k > 1.6) this.to('hold');
    }
  },
  // the whole hand closes. Any digit will do: hurt them enough and he lets go
  squeeze(e, g, h) {
    const t = this.ct, T0 = (g.diff > 1.1 ? 3.7 : g.diff < .9 ? 4.6 : 4.0) * this.tempo; // a race against the gun is timed in real seconds, whatever his tempo this.cageBody(); copyPose(this.T, CAGE); this.snap = 3; this.nodW = .3;
    if (this.at('arm', .05)) { this.arm(g.diff > 1.1 ? 28 : g.diff < .9 ? 20 : 26, { all: 1, flat: 1, // not scaled by his health: there is only so much one gun can do in four seconds
       on: () => { this.sq = 0; this.to('flinch'); } }); g.audio.windup(h, T0, 55); g.audio.growl(ear(g, this.maw(A)), 2.8); g.ui.banner('HE IS CRUSHING YOU', 'Shoot any finger', 2.4); g.warn = { k: 'shoot', s: 0, t: g.time + T0 }; cue('squeeze', h); }
    const k = Math.min(1, t / T0); this.sq = k; this.T.w.y = lerp(CAGE.w.y, LOW, ss(0, 1, k)); this.repin(e, null, .3 * k); this.wind = Math.max(.001, k); if (Math.random() < e * (4 + k * 14)) { g.shake(.12 + k * .3); if (Math.random() < .5) this.dust(g, rnd(-5, 5), 4.5 - 2.5 * k, rnd(-3, 5), 1, 1.5); }
    if (t >= T0) { this.calm(); this.sq = 0; g.shake(1.6); g.audio.boom(h); g.hurt(1, h); g.fx.flash(h, 3, 1, .4, .2, .3); this.to('hold'); }
  },
  // melt wells up in the mend of the palm and falls on you. Look up
  drip(e, g, h) {
    const t = this.ct, n = g.diff > 1.1 ? 4 : 3; this.cageBody(); copyPose(this.T, CAGE); this.repin(e); this.seamK = Math.min(1, t / .9);
    for (let i = 0; i < n; i++) if (this.at('d' + i, .9 + i * .62)) { const from = this.seamAt(v()); g.gob(from, 1.25, 1.5, rnd(-.8, .8)); g.audio.spit(from); g.fx.burst(from, 8, 3, .12, 0); }
    if (this.at('say', .2) && !MAKER.toldDrip) { MAKER.toldDrip = 1; g.ui.banner('LOOK UP', 'Shoot the melt before it lands', 2); } if (t > 1.4 + n * .62) { this.seamK = 0; this.to('hold'); }
  },
  seamAt(out) { return out.set(...SEAM).applyMatrix4(this.B.handR.o.matrixWorld); },

  // ---------------------------------------------------------------- the cage fails: he lets go, the plate falls, and his hand comes round and catches it from below
  flip(e, g, h) {
    this.cine = true; const t = this.ct; g.pin = g.time + 1; this.cageBody(); this.nodW = -.2; this.fireK = 2; this.snap = 12;
    if (this.at('howl', 0)) { this.calm(); this.sq = 0; this.seamK = 0; g.audio.growl(ear(g, this.maw(A)), 3); g.shake(1.2); g.gobs.length = 0; this.rise0 = STAGE.rise; g.ui.banner('HIS GRIP IS BROKEN', '', 2.4); cue('flip', h); }
    for (const d of this.dg) if (d.pin) { d.pin.y += e * 16; if (d.pin.y > 4.5) d.pin = null; }
    const side = pose([-19, 2, 3], [.8, -.5, -.1], [1, .2, -.1], OPEN, [-1, .2, .2]);
    if (t < .7) { copyPose(this.T, CAGE); this.T.w.y += 6 * ss(.1, .7, t); } else if (t < 1.3) mixPose(this.T, HOVER, side, ss(.7, 1.25, t)); else if (t < 1.9) mixPose(this.T, side, SCOOP, ss(1.3, 1.9, t)); else mixPose(this.T, SCOOP, PALM, ss(1.9, 2.5, t));
    // the plate hangs for a moment, drops, and lands in his palm, which gives under it
    const drop = t < 1.05 ? 0 : t < 1.95 ? .5 * 9 * (t - 1.05) ** 2 : 3.65 + 1.1 * Math.sin(Math.min(1, (t - 1.95) / .5) * PI * .5); STAGE.rise = this.rise0 - drop + (drop > 3.6 ? 5.5 * ss(2.8, 6.2, t) : 0);
    if (this.at('fall', 1.05)) cue('fall', h); if (this.at('thud', 1.95)) { g.audio.boom(h); g.audio.shatter(h, 3); g.shake(1.8); this.dust(g, 0, .2, 2, 14, 5); cue('catch', h); }
    if (t > 2.5) { this.palmBody(ss(2.5, 6.2, t)); this.snap = 6; } if (this.at('up', 2.9)) g.audio.winch();
    if (t > 6.4) { this.act = 4; this.k = 0; g.ckpt = 'palm'; this.to('split'); }
  },

  // ---------------------------------------------------------------- act 4: on his palm, face to face
  palmBody(k = 1) { this.leanW = .40; this.twistW = 0; this.dzW = lerp(-5, 2, k); this.dxW = lerp(1, 0, k); this.turnW = 0; this.nodW = .16; copyPose(this.T, PALM); this.T.w.y += Math.sin(this.t * .8) * .12; this.snap = 4; },
  split(e, g) { // the skull comes apart and the fire is open
    this.cine = true; const t = this.ct; this.palmBody(); this.nodW = t < 1.5 ? -.3 : .2; this.fireK = lerp(1, 2.4, ss(0, 1.5, t));
    if (this.at('crack', 1.5)) { for (const n of ['shellA', 'shellB']) { const q = this.B[n]; if (q.alive) { g.break(this, q, v(n === 'shellA' ? -.7 : .7, .7, -.2).normalize(), 1.2); this.r.remove(q); } } const at = this.maw(v()), near = ear(g, at); g.audio.shatter(near, 3); g.audio.boom(near); g.audio.growl(near, 3); g.fx.flash(at, 30, 1, .6, .2, .5); g.fx.burst(at, 40, 16, .4, 8); g.shake(1.4); g.slow(.5); g.ui.banner('HIS FIRE IS OPEN', 'Put it out', 3); cue('shell', at); }
    if (t > 3.2) this.to('stare');
  },
  stare(e, g) {
    const t = this.ct; this.palmBody(); this.nodW = .16 + .04 * Math.sin(this.t * .9); this.stumpW = 0; this.fireK = 1.5 + .25 * Math.sin(this.t * 3);
    if (this.left() < .15 && !this.lunged) { this.lunged = 1; this.to('lunge'); return; }
    if (t < (g.diff > 1.1 ? 1.0 : g.diff < .9 ? 2.0 : 1.4)) return; this.side = Math.random() < .5 ? 1 : -1; this.to(this.next(['pour', 'spew', 'pour', 'call', 'spew', 'pour']));
  },
  // he tips his head and a river of melt comes down on one half of the plate
  pour(e, g, h) {
    const t = this.ct, s = this.side, T0 = 1.6, T1 = 1.3, fly = .8; this.palmBody(); this.nodW = t < T0 ? lerp(.16, -.2, ss(0, T0 * .6, t)) : .42; this.fireK = t < T0 ? lerp(1.5, 2.6, t / T0) : 2.2;
    if (this.at('w', .05)) { this.fix(g, T0 + T1 + fly + .2); g.audio.windup(ear(g, this.maw(A)), T0, 120); this.arm(13, { fire: 1 }); } const x = this.cx + s * 2.05; if (this.at('warn', T0 - 1.1)) this.shout(g, 'side', s, 1.1 + fly); this.wind = t < T0 ? Math.max(.001, t / T0) : 0;
    this.mark = t > T0 - 1.2 && t < T0 + T1 + fly ? { x, z: 0, hx: 1.95, hz: 8.4, a: t < T0 + fly ? .55 * ss(T0 - 1.2, T0 + fly, t) : .9, k: 6, col: MELT } : null;
    if (t >= T0 && t < T0 + T1) { this.hot = null; const from = this.maw(v()), n = Math.round(e * 150 + Math.random() - .5); for (let i = 0; i < n; i++) { A.set(x + rnd(-1.7, 1.7), 0, rnd(-7, 7.5)).sub(from).divideScalar(fly); A.y += .5 * 9.8 * fly; g.fx.drip(B.copy(from).set(from.x + rnd(-.8, .8), from.y + rnd(-.8, .8), from.z), A, rnd(.06, .15)); } if (this.at('roar', 0)) { g.audio.growl(ear(g, from), 2.6); cue('pour', from, s); } }
    if (t > T0 + fly && t < T0 + T1 + fly) { if (!this.fired.hit && this.struck(g, h, 'side', s)) { this.fired.hit = 1; g.hurt(1, h); g.fx.flash(h, 2.5, 1, .5, .15, .3); } if (Math.random() < e * 12) { g.fx.puff(A.set(x + rnd(-1.5, 1.5), .3, rnd(-4, 6)), 1, 1.6, 1); g.shake(.2); } }
    if (this.at('end', T0 + T1 + fly)) { if (!this.fired.hit && g.state === 'play') g.dodged(); g.warn = null; } if (t > T0 + T1 + fly + .5) { this.mark = null; this.to('stare'); }
  },
  // the last thing he tries: his whole head comes at you
  lunge(e, g, h) {
    const t = this.ct, T0 = (g.diff > 1.1 ? 4.4 : 5.2) * this.tempo; this.palmBody(); this.dzW = 2 + 6 * ss(0, T0, t) ** 2; this.nodW = .16 - .1 * ss(0, T0, t); this.fireK = 2 + t * .3;
    if (this.at('arm', .05)) { this.arm(1e6, { fire: 1 }); g.audio.windup(h, T0, 50); g.audio.growl(ear(g, this.maw(A)), 3); g.ui.banner('HE COMES FOR YOU', 'Everything you have, into the fire', 3.4); g.warn = { k: 'shoot', s: 0, t: g.time + T0 }; } this.wind = Math.max(.001, Math.min(1, t / T0)); if (Math.random() < e * 8) g.shake(.2 + .4 * t / T0);
    if (t > T0) { this.calm(); g.hurt(2, h); g.shake(1.6); g.audio.boom(h); this.to('flinch'); }
  },

  // ---------------------------------------------------------------- the end: the fire goes out and he sets, still holding you up
  finish() {
    const g = this.g; this.stone = 0; this.calm(); g.gobs.length = 0; g.blades = []; g.pin = 0; for (const c of g.cs) if (c !== this && !c.dead) c.die(true); const at = this.maw(v()), near = ear(g, at);
    g.slow(2.6); g.shake(1.5); g.audio.shatter(near, 3); g.audio.boom(near); g.fx.flash(at, 60, 1, .85, .6, .9); g.fx.burst(at, 70, 13, .16, 8); g.audio.inten = 0; g.score(this.s.score, null, true); g.kills++; g.ckpt = null; cue('stone', at); this.to('set');
  },
  // seams of gold light run through him from the head down, then go dark
  seam(q) { const o = { fire: 0, head: 0, shellA: 0, shellB: 0, torso: .25, heart: .25, plateA: .3, plateB: .3, plateC: .35, hips: .5, armL: .4, armR: .4, foreR: .55, handR: .7 }[q.d.name] ?? .8, k = this.stone - o * 4; return k < 0 ? (q.d.name === 'fire' ? 1 : 0) : k < 1.2 ? k / 1.2 : Math.max(0, 1 - (k - 1.2) / 1.6); },
  set(e, g) {
    this.cine = true; const t = this.ct; this.stone = t; if (t < 5.2) { this.snap = 1.2; copyPose(this.T, PALM); this.leanW = .44; this.dzW = 2; this.dxW = 0; this.nodW = .22; this.turnW = 0; this.stumpW = 0; if (Math.random() < e * 5) g.shake(.15); }
    this.kin = 1 - ss(3.6, 5.1, t); // the fire shrinks into itself
    if (this.at('cold', 5.2)) { this.frozen = true; this.leanW = this.lean; this.dzW = this.dz; this.dxW = this.dx; this.nodW = this.nod; this.turnW = this.turn; copyPose(this.T, this.H); this.r.skin = 3; for (const q of this.r.parts) q.dmg = 0; const f = this.B.fire; if (f.alive) { g.fx.puff(this.maw(v()), 14, 6, 1); this.r.remove(f); } g.audio.sting('drop'); }
    if (this.at('done', 8.5)) { this.still = true; STAGE.far?.('bossdead'); }
  },

  // ---------------------------------------------------------------- bones
  pose3(set, t, P, G, stag) {
    const b = this.B, H = this.H, live = this.frozen ? 0 : 1, breath = Math.sin(t * .55) * .012 * live;
    // the torso leans and twists to carry the shoulder toward the wrist; the hips stay where they are
    const far = A.copy(b.armR.rest).applyEuler(EU.set(this.lean, this.twist, 0, 'YXZ')).add(this.p).distanceTo(H.w), need = clamp((far - (this.L1 + this.L2) * .92) / 30, 0, .3);
    b.torso.o.rotation.set(this.lean + need + breath + stag * .04, this.twist + need * .6, 0, 'YXZ'); const qT = Q0.copy(b.torso.o.quaternion); b.hips.o.quaternion.copy(qT).invert();
    // two bones to the wrist
    const S = this.wS.copy(b.armR.rest).applyQuaternion(qT).add(this.p), d = A.copy(H.w).sub(S), len = clamp(d.length(), Math.abs(this.L1 - this.L2) + 1, this.L1 + this.L2 - .4); d.normalize();
    const a = (this.L1 * this.L1 - this.L2 * this.L2 + len * len) / (2 * len), hgt = Math.sqrt(Math.max(0, this.L1 * this.L1 - a * a)), pole = B.copy(H.e).addScaledVector(d, -H.e.dot(d)).normalize();
    const E = this.wE.copy(S).addScaledVector(d, a).addScaledVector(pole, hgt), W = this.wW.copy(S).addScaledVector(d, len);
    const qA = basis(Q1, C.copy(E).sub(S), pole), qF = basis(Q2, C.copy(W).sub(E), pole); b.armR.o.quaternion.copy(qT).invert().multiply(qA); b.foreR.o.quaternion.copy(qA).invert().multiply(qF); b.handR.o.quaternion.copy(qF).invert().multiply(H.q);
    for (const g of this.dg) this.digit(g, H, W);
    b.head.o.rotation.set(this.nod + Math.sin(t * .6) * .015 * live, this.turn + Math.sin(t * .37) * .02 * live, stag * .1, 'YXZ');
    const kf = Math.max(.001, this.kin); b.fire.o.scale.setScalar(kf); b.heart.o.scale.setScalar(kf); // his fire: out while he sleeps, kindled as he wakes, out for good when he sets
    if (!this.frozen) this.r.skin = this.kin < 1 ? 8 + .4 * this.kin : 0; // and the melt baked into his skin with it: clinker while he sleeps (skin 8), kindling to 8.4, stone at the end (skin 3)
    b.armL.o.rotation.set(-.15 - this.stumpA * .9 + Math.sin(t * .8) * .03 * live, 0, .1 + this.stumpA * .5);
    this.shade();
  },
  // a digit: curled by the pose, or reaching for a point with its mid joint bowed away from the palm
  digit(g, H, W) {
    const c = H.c, i = g.i, qa = g.a.o.quaternion, qb = g.b.o.quaternion;
    if (i === 0) { qa.setFromAxisAngle(UP, c[0]).multiply(Q1.setFromAxisAngle(this.flexAx, c[1] * .9)); qb.setFromAxisAngle(this.flexAx, c[2] * 1.1); }
    else { const k = 1 + (i - 2.5) * .06; qa.setFromEuler(EU.set(-c[3] * k, 0, (i - 2.5) * -c[5] * .5, 'XYZ')); qb.setFromEuler(EU.set(-c[4] * k, 0, 0, 'XYZ')); }
    const R = C.copy(g.root).applyQuaternion(H.q).add(W);
    if (g.pw > .002 && g.pin) {
      const d = D.copy(g.pin).sub(R), len = clamp(d.length(), Math.abs(g.la - g.lb) + .2, g.la + g.lb - .05); d.normalize(); const a = (g.la * g.la - g.lb * g.lb + len * len) / (2 * len), h = Math.sqrt(Math.max(0, g.la * g.la - a * a));
      const out = X.set(0, 0, -1).applyQuaternion(H.q).addScaledVector(Y.set(0, -6, 0).applyQuaternion(H.q).add(W).sub(R).normalize(), -.8); out.addScaledVector(d, -out.dot(d)).normalize();
      const mid = g.mid.copy(R).addScaledVector(d, a).addScaledVector(out, h), tip = g.tip.copy(R).addScaledVector(d, len);
      const qaw = Q1.setFromUnitVectors(A.copy(g.ua).applyQuaternion(H.q), B.copy(mid).sub(R).normalize()).multiply(H.q), qbw = Q2.setFromUnitVectors(A.copy(g.ub).applyQuaternion(qaw), B.copy(tip).sub(mid).normalize()).multiply(qaw);
      const la = Q0.copy(H.q).invert().multiply(qaw); qa.slerp(la, g.pw); qb.slerp(qaw.invert().multiply(qbw), g.pw);
    } else { Q1.copy(H.q).multiply(qa); g.mid.copy(g.ua).multiplyScalar(g.la).applyQuaternion(Q1).add(R); Q1.multiply(qb); g.tip.copy(g.ub).multiplyScalar(g.lb).applyQuaternion(Q1).add(g.mid); }
  },
  // his hand's shadow straight down on the plate, darker as it comes nearer; the mark where a blow will land; the holes his fingers made
  shade() {
    let n = 0; const H = this.H, W = this.wW, m = this.mark;
    if (this.act >= 1 && this.act <= 2 && this.st !== 'gloat') { const F = A.set(0, -1, 0).applyQuaternion(H.q), N = B.set(0, 0, 1).applyQuaternion(H.q), flat = Math.abs(N.y), hgt = Math.max(0, W.y + F.y * 9.5), far = 1 + hgt * .012; blob(n++, W.x + F.x * 9.5, W.z + F.z * 9.5, lerp(2.3, 6.2, flat) * far, (10.5 + 3 * Math.hypot(F.x, F.z)) * far, Math.atan2(F.x, F.z), clamp(1.05 - hgt / 30, 0, 1) * .6, lerp(5, 3, flat)); }
    else if (this.act === 3) blob(n++, 1.5, .5, 7.6, 7.2, 0, .3 + .3 * this.sq, 2.6);
    if (m) blob(n++, m.x, m.z, m.hx, m.hz, 0, m.a, m.k, m.col || DARK);
    for (const d of this.dg) if (d.hole > 0 && n < SH.n) blob(n++, STAB[d.i].x, STAB[d.i].z, d.r * 1.5, d.r * 1.5, 0, .8 * d.hole, 2);
    for (; n < SH.n; n++) blob(n, 0, 0, 1, 1, 0, 0);
  },
  // after a fall in his hand you start again in his hand, not at the foot of the tower
  resume(g, from) {
    for (const q of this.plates) this.r.remove(q); this.act = 2; STAGE.plate = 4; STAGE.ground = 8.2; STAGE.rise = MAKER.keep || 0; this.kin = 1; this.fireK = 1; this.nod = this.nodW = .3; this.lean = this.leanW = .3; this.twist = this.twistW = .2;
    if (from === 'palm') { for (const i of MAKER.broken || [1, 2, 3]) { const d = this.dg[i]; d.alive = false; this.r.remove(d.b); d.a.dmg = 1; d.hole = .6; } for (const d of this.dg) if (d.alive) d.hole = .6; this.ember = this.ember0 * .34; STAGE.rise = LIFT + .75; this.act = 4; this.palmBody(); this.dz = this.dzW; this.dx = this.dxW; this.lean = this.leanW; copyPose(this.H, PALM); g.ckpt = 'palm'; this.to('split'); return; }
    this.ember = this.ember0 * .7; copyPose(this.T, HOVER); copyPose(this.H, HOVER); this.to('grab'); this.ct = 2.9; this.fired = { roar: 1 }; this.rise0 = STAGE.rise;
  },
};

// ---------------------------------------------------------------- the level's side of it
export const MAKER = {
  c: null, ground: undefined, keep: 0, broken: null,
  // called when a round of the last level begins: he is there from the first one, and the last one wakes him
  wave(g, i) {
    let c = g.cs.find((x) => x.kind === 'colossus' && !x.dead); if (i === 0 || !c) { MAKER.keep = c ? STAGE.rise : 0; if (c) c.vanish(); c = g.spawn('colossus', { skin: 0 }); }
    if (!g.level.waves[i].boss) return; const K = g.bossK; c.s = c.r.s = { ...c.s, boss: 1, hp: c.hp0 * K }; c.ember = c.ember0 = c.hp0 * K; for (const q of c.r.parts) q.hp = q.max = q.d.hp * K; for (const d of c.dg) { d.hp = d.max = DIGIT * K; d.stage = 0; } c.still = false;
    const from = g.mercy > 0 ? g.ckpt : null; g.ckpt = null; if (from) c.resume(g, from); else c.to('wake');
  },
};
