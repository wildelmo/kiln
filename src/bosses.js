// Brains for the big ones. Each entry is mixed into its Creature.
import * as THREE from 'three';
import { STAGE, PLAYER_Z } from './stage.js';
import { ss, lerp } from './geo.js';
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), PI = Math.PI;
const V = () => new THREE.Vector3(), A = V(), B = V();

export const BRAINS = {};
// ---------------------------------------------------------------- the totem: five pots in a stack. Knock any of them out and the rest drop.
BRAINS.totem = {
  boot(g) { this.p.set(0, 16, -2.6); this.vy = 0; this.go('fall'); this.H = .98 * this.s.scale; this.r.parts.forEach((q, i) => { q.y = i * this.H; q.vy = 0; q.spin = 0; q.max = q.hp; }); this.need = 5; },
  order() { return this.r.parts.filter((q) => q.alive); },
  left() { return this.r.parts.reduce((n, q) => n + (q.alive ? Math.max(0, q.hp) / q.max : 0), 0) / this.r.parts.length; },
  glow(q) { return this.wind && (q === this.hotq || this.all) ? this.wind : 0; },
  maw(out) { const q = this.hotq || this.core(); return out.set(0, .5, .5).applyMatrix4(q.o.matrixWorld); },
  totem(dt, g, h) {
    const seg = this.order(), n = seg.length, fast = 1 + (5 - n) * .13; this.face(h, dt * 1.5);
    seg.forEach((q, i) => { const y = i * this.H; if (q.y > y) { q.vy -= dt * 18; q.y += q.vy * dt; if (q.y <= y) { q.y = y; if (q.vy < -2.5) { g.audio.step(this.p, 3); g.shake(.25); } q.vy = 0; } } });
    const drop = (to, then) => { this.vy -= dt * 22; this.p.y += this.vy * dt; if (this.p.y <= to) { this.p.y = to; this.vy = 0; then(); } };
    if (this.st === 'fall') drop(0, () => { this.quake(1.4); g.audio.growl(this.p, 2); this.go('idle'); });
    else if (this.st === 'idle') { this.hotq = null; this.all = 0; if (this.tt > .8 / fast) { this.k = (this.k || 0) + 1; if (this.k % 4 === 0) { this.go('hop'); this.all = 0; this.hotq = seg[0]; this.windup(1.5 / fast, 90); } else { this.shots = Math.min(n, 1 + this.k % 3); this.next3(seg, g, fast); } } }
    else if (this.st === 'spit') { if (this.wind >= 1) { const q = this.hotq; this.wind = 0; if (q.alive) { const at = this.maw(V()); g.gob(at, 1.25 / Math.sqrt(fast), 1, rnd(-.5, .5)); if (n < 4) g.gob(at, 1.5 / Math.sqrt(fast), 1, rnd(-1.4, 1.4)); g.audio.spit(at); } if (--this.shots > 0) this.next3(seg, g, fast); else this.go('idle'); } }
    else if (this.st === 'hop') { if (this.wind < 1) this.squash = this.wind; else if (!this.up) { this.up = 1; this.vy = 8.5; this.hx = clamp(this.p.x + rnd(-2.6, 2.6), -2.4, 2.4); g.audio.toss(this.p); } else { this.squash = 0; this.p.x += (this.hx - this.p.x) * Math.min(1, dt * 3); this.p.y += .001; drop(0, () => { this.up = 0; this.wind = 0; this.quake(1.1); g.wave3(A.copy(this.p).setY(.1)); if (n < 5 && g.alive() < 4) for (const a of [-.7, .7]) g.spawn('swift', { a }); this.go('idle'); }); } }
    else if (this.st === 'stun') { this.up = 0; this.squash = 0; if (this.p.y > 0) drop(0, () => {}); if (this.tt > 1.2) this.go('idle'); }
  },
  next3(seg, g, fast) { let q; do q = seg[(Math.random() * seg.length) | 0]; while (seg.length > 1 && q === this.hotq); this.hotq = q; this.go('spit'); this.windup(1.0 / fast, 160 + 60 * seg.indexOf(q)); },
  pose3(set, t, P, G, stag, dt) { this.order().forEach((q, i) => { const hot = q === this.hotq && this.wind, w = Math.sin(t * 1.4 + i * 1.7) * .5 * (hot ? .1 : 1); q.spin += (w - q.spin) * Math.min(1, dt * 7); q.o.position.set(Math.sin(t * 1.1 + i * .9) * .05 * i + stag * .3, q.y / this.s.scale - (this.squash || 0) * .06 * i, 0); q.o.rotation.set(0, q.spin, Math.sin(t * 1.3 + i) * .03 * (1 + i * .3) + stag * (i % 2 ? 1 : -1)); }); },
  shed(q, dir) { const g = this.g; A.copy(q.d.c).applyMatrix4(q.o.matrixWorld); const at = A.clone(); g.break(this, q, dir, 1.4); this.r.remove(q); g.fx.flash(at, 3, 1, .5, .12, .3); g.audio.shatter(at, 2.4); g.shake(.5); g.score(400, at, true); this.hurtIn = 0; if (q === this.hotq) this.interrupt(); if (!this.order().length) this.die(false, dir); else g.slow(.25); },
};
// ---------------------------------------------------------------- Big Blue: a huge bull that goes back to the vat whenever its armour is gone
BRAINS.dipbull = {
  boot() { this.need = 9; this.bare = 0; this.r.parts.forEach((q) => { q.max = q.hp; }); },
  dipbull(dt, g, h) {
    if (this.st === 'plunge') { this.pose = .3; if (this.leap(this.to, .9, 3)) { g.dye(this.vat, 'blue'); g.shake(.6); this.go('under'); } }
    else if (this.st === 'under') { this.p.y = -4; if (this.tt > 1.1) { this.glaze = 10; this.wear(); this.bare = 0; g.dye(this.vat, 'blue'); g.audio.growl(this.p, 2); this.from = new THREE.Vector3(this.vat[0], -.6, this.vat[1]); this.to = new THREE.Vector3(this.vat[0] * .4, 0, this.vat[1] * .55); this.go('vault'); g.ui.pop(A.set(this.vat[0], 2.5, this.vat[1]), 'REGLAZED!', '#8fc0ff', 1.6); } }
    else { if (this.glaze <= 0) this.bare += dt; if (this.bare > 9 && this.st === 'pace') { this.from = this.p.clone(); this.to = new THREE.Vector3(this.vat[0], -.8, this.vat[1]); this.wind = 0; g.audio.growl(this.p, 1.6); this.go('plunge'); return; } if (this.st === 'pace' && !this.called && this.left() < .5) { this.called = 1; for (const a of [-.6, .6]) g.spawn('crab', { a, dip: a < 0 ? 'green' : 'red' }); } this.bull(dt, g, h); }
  },
  left() { const b = this.r.parts[0]; return Math.max(0, b.hp / b.max); },
};
// ---------------------------------------------------------------- the phoenix: a kiln-black heron the size of a boat. Dies once, then does it again.
BRAINS.phoenix = {
  boot(g) { this.need = 9; this.life = 1; this.r.parts.forEach((q) => { q.max = q.hp; }); this.p.set(0, -7, -15); this.ang = 0; this.dir = 1; this.go('rise'); g.audio.growl(this.p, 2); },
  left() { const b = this.B.body; return Math.max(0, b.hp / b.max) * .5 + this.life * .5; },
  glow(q) { return this.wind ? (this.st === 'climb' || this.st === 'swoop' ? this.wind : /neck|head/.test(q.d.name) ? this.wind : 0) : 0; },
  phoenix(dt, g, h) {
    const orbit = () => { this.ang += this.dir * dt * .32; if (Math.abs(this.ang) > .75 && this.ang * this.dir > 0) this.dir *= -1; return A.set(Math.sin(this.ang) * 12, 1.6 + Math.sin(this.t * .9) * .9, PLAYER_Z - Math.cos(this.ang) * 13.5); };
    if (this.st !== 'swoop') this.face(h, dt * 3); if (Math.random() < dt * 16) { A.set(rnd(-1.4, 1.4), rnd(0, 1.5), rnd(-1, .2)).multiplyScalar(this.s.scale * .5).add(this.p); A.y += 4; g.fx.glow.add({ x: A.x, y: A.y, z: A.z, vy: -1.4, vx: rnd(-.5, .5), s0: .14, s1: .02, life: 1, r: 1, gr: .45, b: .06, a: .9 }); }
    if (Math.random() < dt * 3) g.audio.flap(this.p);
    if (this.st === 'rise') { this.p.lerpVectors(A.set(0, -7, -15), B.set(0, 2, -10), ss(0, 2.4, this.tt)); if (Math.random() < dt * 10) g.plop(this.p.x + rnd(-3, 3), -14, 1.5); if (this.tt > 2.5) this.go('glide'); }
    else if (this.st === 'glide') { this.pose = lerp(this.pose, 0, dt * 3); this.p.lerp(orbit(), Math.min(1, dt * 1.6)); if (this.tt > (this.life ? 1.7 : 1.1)) { this.k = (this.k || 0) + 1; if (this.k % 3 === 0) { this.go('climb'); this.windup(1.9, 110); g.audio.growl(this.p, 1.8); } else if (this.k % 4 === 2 && g.alive() < 4) { this.go('eggs'); this.n = 0; } else { this.go('wind'); this.windup(1.3, 300); } } }
    else if (this.st === 'wind') { this.p.lerp(orbit(), dt); this.pose = lerp(this.pose, 1, dt * 4); if (this.wind >= 1) { this.wind = 0; this.pose = -1; const n = this.life ? 3 : 5; for (let i = 0; i < n; i++) g.gob(this.mouth(new THREE.Vector3()), 1.6 + Math.abs(i - (n - 1) / 2) * .12, 1, (i - (n - 1) / 2) * 1.9); g.audio.spit(this.p); this.go('glide'); } }
    else if (this.st === 'eggs') { this.p.lerp(orbit(), dt * 1.5); if (this.tt > .35 * this.n) { this.n++; A.copy(this.p); g.hearts.push({ p: new THREE.Vector3(rnd(-3.5, 3.5), rnd(1, 2.2), rnd(-4.5, -1.5)), r: .2, t: 0, life: 3.6, kind: this.n % 2 ? 'crab' : 'hound' }); g.audio.spit(this.p); if (this.n > 2) this.go('glide'); } }
    else if (this.st === 'climb') { this.pose = lerp(this.pose, 1, dt * 3); this.p.lerp(A.set(0, 6.5, -13), dt * 2); if (this.wind >= 1) { this.go('swoop'); this.from = this.p.clone(); this.to = new THREE.Vector3(h.x, -.4, h.z - 3.2); g.audio.toss(this.p); g.audio.growl(this.p, 1.5); } }
    else if (this.st === 'swoop') { this.pose = -1; if (this.leap(this.to, 1.0, -.6)) { if (Math.abs(h.x - this.to.x) < .45 && h.y > g.player.tall - .3) this.strike(); else g.dodged(); this.wind = 0; g.shake(1); this.from = this.p.clone(); this.to = new THREE.Vector3(0, 5, -13); this.go('up'); } }
    else if (this.st === 'up') { this.pose = lerp(this.pose, 0, dt * 4); if (this.leap(this.to, 1.3, 1)) this.go('glide'); }
    else if (this.st === 'stun') { this.pose = lerp(this.pose, .3, dt * 5); this.p.y = Math.max(-1.5, this.p.y - dt * 3); if (this.tt > 1.6) this.go('glide'); }
    else if (this.st === 'ash') { this.p.set(0, -30, -10); if (Math.random() < dt * 30) g.fx.glow.add({ x: rnd(-2, 2), y: -1, z: -10 + rnd(-2, 2), vy: rnd(3, 8), s0: .3, s1: .05, life: 1.2, r: 1, gr: .4, b: .05, a: .9 }); if (this.tt > 2.6) { for (const q of this.r.parts) { q.hp = q.max; q.dmg = .5; if (!q.alive) { q.alive = true; q.id = g.shop.add(q.d.id); } } const b = this.B.body; b.hp = b.max * .7; g.ui.pop(A.set(0, 4, -8), 'AGAIN!', '#ff7a3a', 2.4); this.p.set(0, -7, -15); this.go('rise'); g.audio.growl(this.p, 2.6); } }
  },
  guard(q, k) { const b = this.B.body; if (/neck|head/.test(q.d.name)) { b.hp -= k * .7; if (b.hp <= 0) { this.die(false); return 0; } } return k; },
  shed(q, dir) { const g = this.g, b = this.B.body; if (/neck|head/.test(q.d.name)) { q.hp = q.max * .6; q.dmg = 1; } else { for (const s of this.r.subtree(q)) { g.break(this, s, dir, 1); this.r.remove(s); } } b.hp -= b.max * .07; A.copy(q.d.c).applyMatrix4(q.o.matrixWorld); g.score(150, A); if (b.hp <= 0) this.die(false, dir); },
  last(dir) { if (!this.life) return false; this.life = 0; const g = this.g; g.heal(2); for (const q of this.r.parts) if (q.alive) { g.break(this, q, dir, 1.3); this.r.remove(q); } g.fx.flash(this.p, 8, 1, .5, .1, .5); g.audio.shatter(this.p, 3); g.audio.boom(this.p); g.slow(1); g.shake(1); this.wind = 0; this.go('ash'); return true; },
  pose3(set, t, P, G, stag) {
    const c = Math.max(0, P), f = Math.max(0, -P), dive = this.st === 'swoop' ? 1 : 0, w = Math.sin(t * (dive ? 3 : 4.6)) * (dive ? .1 : .5), b = this.B; b.body.o.position.y = 1.95 - w * .12; b.body.o.rotation.set(-c * .25 + dive * .5 + stag, 0, 0); set('neck', -c * .5 + f * .7 + Math.sin(t * 1.3) * .08, Math.sin(t * .8) * .15 * (1 - c)); set('head', c * .4 - f * .5 + .08); set('jaw', .15 + c * .5 + f * .4);
    set('wingL', .5, 0, -1.45 - w); set('wingR', .5, 0, 1.45 + w); for (const n of ['L', 'R']) { set('leg' + n, .9 + Math.sin(t * 2) * .1); set('shin' + n, .4); }
  },
};
// ---------------------------------------------------------------- the maker
const HEART = new THREE.Vector3(0, .5, .6);
BRAINS.marble = {
  boot(g) { this.need = 8; this.r.parts.forEach((q) => { if (q.d.name === 'body') { q.hp *= 1.3; q.d.c.set(0, .05, 0); q.d.h.set(1.25, 1.35, .75); } q.max = q.hp; }); this.p.set(2, -36, -19); this.phase = 1; this.base = -9.2; this.z = -16.5; this.arm = [-.1, 0, -.1, -.2]; this.go('wake'); g.audio.growl(A.set(0, 0, -14), 2.8); g.shake(1); g.level.wake?.(); },
  left() { const b = this.B.body; return Math.max(0, b.hp / b.max); },
  maw(out) { return out.set(.27, 1.08, .5).applyMatrix4(this.B.head.o.matrixWorld); },
  heart(out) { return out.copy(HEART).applyMatrix4(this.B.body.o.matrixWorld); },
  glow(q) { const n = q.d.name; if (this.phase === 3 && n === 'body') return .25; return this.wind ? (this.st === 'raise' ? (/fore|hand/.test(n) ? this.wind : 0) : n === 'head' ? this.wind * .8 : 0) : 0; },
  weak() { return this.st === 'raise' ? this.B.foreL : this.st === 'puff' ? this.B.head : this.B.body; },
  guard(q, k, pt) { if (this.st === 'wake' || this.st === 'scoop' || this.st === 'fallen') return 0; if (q !== this.B.body) return k * (q.d.name === 'head' ? .7 : 1); return pt.distanceTo(this.heart(A)) < 3.4 ? k * (this.phase === 3 ? (this.st === 'puff' || this.st === 'spew' ? 1.2 : 2.0) : 1) : k * .12; },
  shed(q, dir) { const g = this.g, b = this.B.body; q.hp = q.max * .7; q.dmg = 1; b.hp -= 9; A.copy(q.d.c).applyMatrix4(q.o.matrixWorld); g.fx.burst(A, 24, 5, .06); g.audio.shatter(A, 2.4); g.score(300, A, true); if (this.st === 'raise' || this.st === 'puff') this.interrupt(); if (b.hp <= 0) this.die(false, dir); },
  marble(dt, g, h) {
    const sway = (k) => { this.p.x += (Math.sin(this.t * .45) * 1.6 - this.p.x) * Math.min(1, dt * k); this.p.y += (this.base + Math.sin(this.t * .8) * .18 - this.p.y) * Math.min(1, dt * k); this.p.z += (this.z - this.p.z) * Math.min(1, dt * k); this.face(h, dt * 1.5); }, b = this.B.body;
    if (this.st === 'wake') { const k = ss(0, 4.2, this.tt); this.p.set(lerp(2, 0, k), lerp(-36, this.base, k), lerp(-19, this.z, k)); this.face(h, 1); if (Math.random() < dt * 14) g.fx.puff(A.set(this.p.x + rnd(-6, 6), -1, -11 + rnd(-2, 1)), 2, 2.4); if (Math.random() < dt * 3) { g.shake(.4); g.audio.step(A.set(rnd(-5, 5), 0, -10), 3); } if (this.tt > 4.6) { g.audio.growl(this.p, 2.8); g.shake(1); this.go('idle'); } }
    else if (this.st === 'idle') {
      sway(1.6); if (this.phase === 1 && b.hp < b.max * .65) { this.go('scoop'); this.wind = 0; g.shake(1.2); g.audio.growl(this.p, 2.8); g.audio.boom(this.p); g.ui.banner('HE HAS YOU', 'Shoot his fingers off before he squeezes', 3.4); STAGE.stop = 1; g.heal(2); this.grip = g.spawn('grip', { skin: 0 }); this.grip.maker = this; return; }
      if (this.tt > [0, .9, 1.2, .5][this.phase]) { this.n = (this.n || 0) + 1; if (this.phase === 1 && this.n % 2) { this.go('raise'); this.windup(2.5, 70); g.audio.growl(this.p, 2.2); } else if (this.n % 4 === 0 && g.alive() < 3) { this.go('call'); this.k = 0; } else { this.go('puff'); this.windup(1.4, 180); } }
    }
    else if (this.st === 'raise') { sway(1); if (this.wind >= 1) this.go('slam'); }
    else if (this.st === 'slam') { if (this.tt > .26 && !this.hitd) { this.hitd = 1; this.wind = 0; A.set(-1, .1, -4.5); g.audio.boom(A); g.shake(1.4); g.wave3(A); for (let i = 0; i < 14; i++) g.fx.puff(B.set(A.x + rnd(-1.6, 1.6), .2, A.z + rnd(-1.6, 1.6)), 1, 1.2); } if (this.tt > 1.3) { this.hitd = 0; this.go('idle'); } }
    else if (this.st === 'puff') { sway(1); if (this.wind >= 1) { this.wind = 0; this.k = 0; this.go('spew'); } }
    else if (this.st === 'spew') { sway(1); const n = this.phase + 3; if (this.tt > this.k * (this.phase === 3 ? .24 : .3)) { this.k++; g.gob(this.maw(new THREE.Vector3()), 1.3, 1.5, (this.k >> 1) * (this.k % 2 ? 1 : -1) * 2.8); g.audio.spit(this.p); } if (this.k >= n) { if (this.phase > 1 && g.diff > .9) g.blade(this.maw(new THREE.Vector3()), Math.random() < .5 ? 'duck' : 'side', Math.random() < .5 ? 1 : -1); this.go('idle'); } }
    else if (this.st === 'call') { sway(1); if (this.tt > this.k * .5) { this.k++; const s = g.spawn('swift', { a: .5 }); s.p.copy(A.set(.06, -.5, 0).applyMatrix4(this.B.stump.o.matrixWorld)); s.v.set(rnd(1, 4), 4, 5); g.fx.burst(s.p, 14, 4, .05); g.audio.spit(s.p); } if (this.k >= (this.phase === 3 ? 2 : 3)) this.go('idle'); }
    else if (this.st === 'scoop') { this.base = -16.5; this.z = -15; sway(1.1); if (this.tt > 5) { this.phase = 2; this.go('idle'); } }
    else if (this.st === 'fallen') { this.base = -11.2; this.z = -14.5; sway(1.4); if (this.tt > 3.5) { this.phase = 3; g.ui.banner('HIS HEART', 'It is open. Give it everything', 3); this.go('idle'); } }
    else if (this.st === 'stun') { sway(.6); if (this.tt > 1.8) this.go('idle'); }
  },
  // the fingers are gone: the hand comes apart and you drop back to the terrace
  freed(dir) { const g = this.g; for (const n of ['handL', 'foreL']) for (const s of this.r.subtree(this.B[n])) if (s.alive) { g.break(this, s, dir, 1.4); this.r.remove(s); } STAGE.stop = 0; g.heal(1); this.wind = 0; g.shake(1.4); g.audio.growl(this.p, 2.8); g.slow(1.2); this.go('fallen'); },
  pose3(set, t, P, G, stag, dt) {
    const s = this.st, W = this.wind || 0, want = this.phase === 2 || s === 'scoop' ? [-.95, 0, .22, -.25] : s === 'raise' ? [-2.5 * ss(0, .8, W) - .2, 0, .1, -.75] : s === 'slam' ? [-1.12, 0, .30, -.12] : s === 'stun' ? [-.3, 0, -.45, -.5] : [-.62 + Math.sin(t) * .05, 0, -.10, -.95]; const k = Math.min(1, dt * (s === 'slam' ? 14 : 3.5)); for (let i = 0; i < 4; i++) this.arm[i] += (want[i] - this.arm[i]) * k;
    this.B.body.o.rotation.set((s === 'slam' ? .16 : s === 'puff' ? -.10 * W : s === 'spew' ? .12 : s === 'stun' ? .20 : .03) + stag * .3, Math.sin(t * .5) * .04, Math.sin(t * .7) * .02 + stag * .3); set('head', Math.sin(t * .8) * .04 + (s === 'spew' ? .14 : s === 'puff' ? -.22 * W : 0) + (this.phase > 1 ? .10 : .22), Math.sin(t * .37) * .10, stag); const a = this.arm; set('armL', a[0], a[1], a[2]); set('foreL', a[3], 0, .05); set('handL', s === 'slam' ? -.5 : -.15); set('stump', Math.sin(t * 1.1) * .12, 0, .18 + Math.sin(t * .9) * .06);
  },
};
BRAINS.grip = {
  // aim at the curled knuckle you can see over the rim, not the middle of the whole finger, which is under the plate
  boot(g) { this.need = 0; this.r.parts.forEach((q) => { q.max = q.hp; const d = q.d.pos, l = Math.hypot(d[0], d[2]); q.d.c.set(-d[0] / l * .5, 2, -d[2] / l * .5); q.d.h.set(1.5, 1.6, 1.5); }); this.p.set(0, -4, 0); this.go('curl'); this.yaw = 0; },
  left() { return this.maker?.left() ?? 1; },
  glow() { return this.wind || 0; },
  core() { return this.r.parts.find((q) => q.alive) || this.r.parts[0]; },
  weak() { return this.core(); },
  maw(out) { const q = this.core(); return out.copy(q.d.c).applyMatrix4(q.o.matrixWorld); },
  grip(dt, g, h) {
    this.r.root.rotation.set(0, 0, 0); if (this.maker.dead) return this.vanish();
    if (this.st === 'curl') { this.p.y = lerp(-4, 0, ss(1, 4, this.tt)); if (this.tt > 6) { this.go('hold'); } }
    else if (this.st === 'hold') { this.squeeze = Math.max(0, (this.squeeze || 0) - dt * 2); if (this.tt > 2.2) { this.go('crush'); this.hurtIn = 0; this.windup(2.6, 60); g.audio.growl(this.maker.p, 2.6); } }
    else if (this.st === 'crush') { this.squeeze = this.wind * .5; if (Math.random() < dt * 8) g.shake(.15 + this.wind * .3); if (this.hurtIn >= 18) { this.wind = 0; g.parry(this); this.go('hold'); } else if (this.wind >= 1) { this.squeeze = 1.2; this.wind = 0; g.shake(1.4); g.audio.boom(h); g.hurt(1, h); this.go('hold'); } }
  },
  pose3(set) { const k = this.squeeze || 0; this.r.parts.forEach((q) => { const d = q.d.pos, l = Math.hypot(d[0], d[2]); q.o.position.set(d[0] * (1 - k * .14), d[1] - k * .5, d[2] * (1 - k * .14)); q.o.rotation.set(-d[2] / l * k * -.12, 0, d[0] / l * k * .12); }); },
  shed(q, dir) { const g = this.g; A.copy(q.d.c).applyMatrix4(q.o.matrixWorld); const at = A.clone(); g.break(this, q, dir, 1.8); this.r.remove(q); g.audio.shatter(at, 2.4); g.fx.flash(at, 3, 1, .5, .12, .3); g.score(500, at, true); g.shake(.5); if (this.st === 'crush') { this.wind = 0; this.go('hold'); g.parry(this); } if (this.r.parts.filter((p) => p.alive).length <= 2) { const m = this.maker; for (const p of this.r.parts) if (p.alive) { g.break(this, p, dir, 1.4); this.r.remove(p); } this.vanish(); m.freed(dir); } },
};
