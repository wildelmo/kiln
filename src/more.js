// More kinds of pot, each asking something different of the player, and the shell game.
//   cup   a thief: ignores you, takes a gold pot and runs for the edge
//   urn   only moves while you are not looking at it
//   doll  break it and two smaller ones jump out, twice over
//   lob   bulletproof, throws bombs; a bomb you shoot flies back to it
import * as THREE from 'three';
import { BRAINS } from './bosses.js';
import { STAGE, PLAYER_Z } from './stage.js';
import { ss, lerp } from './geo.js';
const rnd = (a, b) => a + Math.random() * (b - a), A = new THREE.Vector3();
// how far the floor goes from where the player stands, looking a radians off straight ahead
const rim = (a) => PLAYER_Z * Math.cos(a) + Math.sqrt(Math.max(0, STAGE.R ** 2 - (PLAYER_Z * Math.sin(a)) ** 2));

BRAINS.cup = {
  boot() { const a = this.a * 1.25, R = STAGE.R + .25; this.p.set(Math.sin(a) * R, -1.3, -Math.cos(a) * R); this.out = new THREE.Vector3(Math.sin(a) * (R + .4), 0, -Math.cos(a) * (R + .4)); this.need = 0; },
  cup(dt, g) {
    if (this.st === 'enter') { this.p.y += dt * 2.6; this.sp = 3; this.face(A.set(0, 0, 1.3), dt * 8); if (this.p.y >= 0) { this.p.y = 0; this.go('run'); } }
    else if (this.st === 'run') {
      let w = this.ware; if (!w || w.st !== 'home') w = this.ware = g.wares.filter((x) => x.st === 'home' && !g.cs.some((c) => c !== this && !c.dead && c.ware === x)).sort((x, y) => x.p.distanceTo(this.p) - y.p.distanceTo(this.p))[0] || g.wares.find((x) => x.st === 'home');
      if (!w) { this.go('flee'); return; }
      const zig = Math.sin(this.t * 5 + this.slot) * 1.2 * Math.min(1, Math.max(0, this.p.distanceTo(w.p) - .6) / 3); A.set(w.p.x + zig, 0, w.p.z - .2); this.face(A, dt * 9); if (this.walk(A.x, A.z, 3.3, dt)) { this.go('grab'); this.windup(.55, 420); }
    }
    else if (this.st === 'grab') { const w = this.ware; if (this.tt > .55) { this.wind = 0; if (w && w.st === 'home') { w.st = 'held'; w.by = this; g.audio.grab(); } this.go('flee'); } }
    else if (this.st === 'flee') { const has = this.ware && this.ware.by === this && this.ware.st === 'held'; this.face(this.out, dt * 9); if (this.walk(this.out.x, this.out.z, has ? 2.6 : 3.8, dt)) { if (has) g.stolen(this.ware); g.plop(this.p.x, this.p.z, .7); this.vanish(); } }
    else if (this.st === 'stun') { if (this.tt > this.stun) this.go('run'); }
  },
  pose3(set, t, P, G, stag) { const b = this.B.body.o, k = Math.min(1, this.sp); b.position.y = .34 + Math.abs(Math.sin(G * 4)) * .05 * k; b.rotation.set(.18 * k + stag + (this.wind || 0) * .5, 0, Math.sin(G * 4) * .14 * k); set('legL', Math.sin(G * 4) * .9 * k); set('legR', -Math.sin(G * 4) * .9 * k); },
};

BRAINS.urn = {
  boot() { this.raw = 0; this.wear(); this.ang = this.a * 1.45; this.far = rim(this.ang) - .7; this.R = this.far; this.p.y = -3; this.need = 4; this.place(); },
  place() { this.p.x = Math.sin(this.ang) * this.R; this.p.z = PLAYER_Z - Math.cos(this.ang) * this.R; },
  glow() { return this.wind ? this.wind : this.moving ? .3 : 0; },
  urn(dt, g, h) {
    A.copy(this.p).setY(this.p.y + 1.6).sub(h).normalize(); const seen = A.dot(g.player.gaze) > .78; this.moving = 0;
    if (this.st === 'enter') { this.p.y = Math.min(0, this.p.y + dt * 2.4); this.face(h, 1); if (Math.random() < dt * 8) g.fx.puff(A.set(this.p.x, .1, this.p.z), 1, .6); if (this.p.y >= 0) this.go('creep'); }
    else if (this.st === 'creep') { if (!seen) { this.R -= 2.0 * dt; this.moving = 1; this.sp = 2; this.face(h, dt * 6); if (Math.random() < dt * 5) g.audio.step(this.p, 1.3); } if (this.R < 2.7) { this.go('wind'); this.windup(.9, 240); g.audio.growl(this.p, .9); } }
    else if (this.st === 'wind') { this.face(h, dt * 8); if (this.tt > .9) { this.strike(); this.wind = 0; this.go('back'); } }
    else if (this.st === 'back') { this.R += 7 * dt; this.moving = 1; if (this.R >= Math.min(this.far, 7.5)) this.go('creep'); }
    else if (this.st === 'stun') { this.R = Math.min(this.far, this.R + dt * 2.5); if (this.tt > this.stun) this.go('creep'); }
    this.place();
  },
  pose3(set, t, P, G, stag) { const w = this.wind || 0, m = this.moving; this.B.body.o.rotation.set(stag + w * .22, 0, m ? Math.sin(t * 11) * .07 : 0); for (const [n, s] of [['armL', -1], ['armR', 1]]) set(n, -w * 2.3, 0, s * w * .3); },
};

BRAINS.doll = {
  boot() { const n = this.gen = this.o.gen || 0; this.need = 3; for (const q of this.r.parts) q.max = q.hp *= [1, .55, .3][n]; this.next = rnd(.2, .5); if (!this.o.at) { const R = STAGE.R + .3; this.p.set(Math.sin(this.a) * R, -1.6, -Math.cos(this.a) * R); } else this.st = 'sit'; },
  doll(dt, g, h) {
    this.face(h, dt * 5);
    if (this.st === 'enter') { this.p.y += dt * 2.4; if (this.p.y >= 0) { this.p.y = 0; this.go('sit'); } }
    else if (this.st === 'sit') {
      this.pose = lerp(this.pose, .6, dt * 6); if (this.tt < this.next) return; this.next = .38;
      if (this.dist() < 2.8) { if (g.time > (g.dollT || 0) && g.token(this)) { g.dollT = g.time + 2; this.at = h.clone(); this.go('wind'); this.windup(.8 + this.gen * .12, 200 + this.gen * 120); } else this.next = .2; return; }
      this.from = this.p.clone(); A.copy(h).sub(this.p).setY(0); const d = A.length(), step = Math.min(d - 2.3, 1.9 - this.gen * .3); A.multiplyScalar(step / d); this.to = this.p.clone().add(A); this.to.x += rnd(-.5, .5); this.to.y = 0; this.go('hop');
    }
    else if (this.st === 'hop') { this.pose = -1; if (this.leap(this.to, .42, .5)) { this.p.y = 0; g.audio.step(this.p, 2 - this.gen * .6); if (!this.gen) g.fx.puff(this.p, 3, .6); this.go('sit'); } }
    else if (this.st === 'wind') { this.pose = lerp(this.pose, 1, dt * 7); if (this.tt > .8) { this.from = this.p.clone(); this.to = this.at.clone(); this.to.y -= .3; this.go('slam'); } } // it jumps at where you were when it crouched: step away
    else if (this.st === 'slam') { this.pose = -1; if (this.leap(this.to, .4, .4)) { if (this.p.distanceTo(h) < .62) this.strike(); else g.dodged(); this.wind = 0; this.from = this.p.clone(); A.copy(this.p).sub(h).setY(0).normalize(); this.to = new THREE.Vector3(h.x, 0, h.z).addScaledVector(A, 4); this.go('hopback'); } }
    else if (this.st === 'hopback') { if (this.leap(this.to, .6, .8)) { this.p.y = 0; this.next = 2.4 + this.gen * .5; this.go('sit'); } }
    else if (this.st === 'stun') { this.pose = lerp(this.pose, 0, dt * 6); this.p.y = Math.max(0, this.p.y - dt * 6); if (this.tt > this.stun) this.go('sit'); }
  },
  last() { const g = this.g; if (this.gen < 2 && g.state === 'play') { for (const s of [-1, 1]) g.spawn('doll', { gen: this.gen + 1, size: [.66, .44][this.gen], at: { x: this.p.x + s * .55, z: this.p.z }, a: this.a }); if (!this.gen) g.ui.pop(A.copy(this.p).setY(1.6).clone(), 'TWO MORE!', '#ffc04a', 1.3); } return false; },
  pose3(set, t, P, G, stag) { const c = Math.max(0, P), f = Math.max(0, -P), b = this.B.body.o; b.scale.set(1 + c * .1, 1 - c * .14 + f * .1, 1 + c * .1); b.rotation.set(stag, 0, stag); set('top', -(this.wind || 0) * .8 - .06 - .05 * Math.sin(t * 5 + this.slot)); },
};

BRAINS.lob = {
  boot() { const a = this.a * 1.1, R = STAGE.R + .3, r = STAGE.R - 1.5; this.p.set(Math.sin(a) * R, -1.6, -Math.cos(a) * R); this.post = new THREE.Vector3(Math.sin(a) * r, 0, -Math.cos(a) * r); this.glaze = 8; this.wear(); this.need = 5; },
  maw(out) { return out.set(0, .50, .42).applyMatrix4(this.B.body.o.matrixWorld); },
  lob(dt, g, h) {
    this.face(h, dt * 4);
    if (this.st === 'enter') { this.p.y += dt * 2.2; this.sp = 2; if (this.p.y >= 0) { this.p.y = 0; this.go('walk'); } }
    else if (this.st === 'walk') { if (this.walk(this.post.x, this.post.z, 1.8, dt)) this.go('idle'); }
    else if (this.st === 'idle') { this.pose = lerp(this.pose, 0, dt * 4); if (this.tt > (this.next ||= rnd(1.0, 2.2)) && g.token(this)) { this.next = rnd(3.4, 4.8); this.go('wind'); this.windup(1.2, 110); } }
    else if (this.st === 'wind') { this.pose = lerp(this.pose, 1, dt * 4); if (this.tt > 1.2) { this.wind = 0; this.pose = -1; g.bomb(this.mouth(new THREE.Vector3()), this); this.go('idle'); } }
    else if (this.st === 'stun') { if (this.tt > this.stun) this.go('idle'); }
  },
  pose3(set, t, P, G, stag) { const c = Math.max(0, P), f = Math.max(0, -P), b = this.B.body.o; b.position.y = .55 - c * .12 + Math.abs(Math.sin(G * 3)) * .04; b.rotation.set(-c * .3 + f * .3 + stag, 0, Math.sin(G * 3) * .05); b.scale.setScalar(1 + f * .08); for (let i = 0; i < 3; i++) set('leg' + i, Math.sin(G * 3 + i * 2.1) * .4 * Math.min(1, this.sp)); },
};

// a gold cup that crosses the floor once a level. It is worth a present
BRAINS.goldie = {
  boot(g) { const s = Math.random() < .5 ? 1 : -1, z = rnd(-4.5, -1.5), R = Math.sqrt(Math.max(1, STAGE.R ** 2 - z * z)); this.p.set(-s * R, 0, z); this.out = new THREE.Vector3(s * (R + .3), 0, z + rnd(-1, 1)); this.need = 0; this.st = 'run'; g.audio.sting('drop'); g.ui.pop(new THREE.Vector3(-s * R * .8, 1.7, z), 'GOLD ONE!', '#ffc04a', 1.6); },
  goldie(dt, g) { this.face(this.out, dt * 9); this.p.y = Math.abs(Math.sin(this.t * 9)) * .4; if (Math.random() < dt * 30) g.fx.glow.add({ x: this.p.x + rnd(-.2, .2), y: this.p.y + rnd(.2, .7), z: this.p.z + rnd(-.2, .2), vy: .8, s0: .12, s1: .02, life: .5, r: 1, gr: .78, b: .25, a: .9 }); if (this.walk(this.out.x, this.out.z, 4.0, dt)) this.vanish(); },
  last() { const g = this.g, at = this.p.clone().setY(1.2); g.bonus.gift(at); g.score(500, null); g.ui.pop(at.clone().setY(1.8), 'JACKPOT!', '#ffc04a', 1.8); return false; },
  pose3(...a) { return BRAINS.cup.pose3.apply(this, a); },
};

// keep it up: one gold cup, and every shot bats it back into the air. It gets heavier. The floor ends the round
BRAINS.ball = {
  boot(g) { this.need = 0; this.st = 'up'; this.p.set(0, 2.2, -2.8); this.v.set(0, 0, 0); this.hang = 2.2; this.hitsN = 0; this.left = g.w.juggle || 20; this.said = Math.ceil(this.left); g.jug = { ok: false, n: 0 }; },
  ball(dt, g) {
    this.spin = (this.spin || 0) + dt * (2 + this.v.length()); this.r.root.rotation.set(Math.sin(this.spin) * .25, this.spin, 0); if (this.hang > 0) { this.hang -= dt; this.p.y = 2.2 + Math.sin(this.t * 4) * .06; if (this.hang > 0) return; g.ui.pop(new THREE.Vector3(0, 3.2, -2.8), 'SHOOT IT!', '#ffc04a', 1.6); }
    const G = 2.2 + this.hitsN * .1; this.v.y -= G * dt; this.p.addScaledVector(this.v, dt);
    if (Math.abs(this.p.x) > 3.4) { this.p.x = Math.sign(this.p.x) * 3.4; this.v.x *= -.8; } if (this.p.z < -5.5 || this.p.z > -1.2) { this.p.z = Math.max(-5.5, Math.min(-1.2, this.p.z)); this.v.z *= -.8; } if (this.p.y > 6.5) this.v.y = Math.min(this.v.y, 0);
    this.left -= dt; if (Math.ceil(this.left) < this.said && this.left > 0) { this.said = Math.ceil(this.left); if (this.said <= 5 || this.said % 5 === 0) g.ui.pop(new THREE.Vector3(0, 3.6, -4), '' + this.said, '#fdf6e6', 2); }
    if (Math.random() < dt * 25) g.fx.glow.add({ x: this.p.x + rnd(-.2, .2), y: this.p.y + rnd(-.1, .4), z: this.p.z, vy: -.5, s0: .14, s1: .02, life: .5, r: 1, gr: .78, b: .25, a: .9 });
    g.fx.glow.add({ x: this.p.x, y: this.p.y + .75, z: this.p.z, s0: 1.1, s1: 1.0, life: .06, r: 1, gr: .7, b: .2, a: .3 });
    if (this.left <= 0) { g.jug.ok = true; g.jug.n = this.hitsN; this.die(true); } else if (this.p.y < .35 && this.v.y < 0) { g.jug.n = this.hitsN; g.audio.sting('lose'); this.die(true); }
  },
  guard(q, k, pt) { const g = this.g; if (this.hang > 0 || g.time - (this.batT || 0) < .12) return 0; this.batT = g.time; this.hitsN++; this.v.set(rnd(-1.6, 1.6) - this.p.x * .25, 3.6 + Math.min(1.2, this.hitsN * .06), rnd(-1, 1) - (this.p.z + 3.2) * .3); g.fx.star(pt, .9, .14); g.fx.burst(pt, 8, 3); g.score(50 + this.hitsN * 10, pt); g.bonus.gain(.04); return 0; },
  pose3() {},
};

// ---- the shell game: an ember goes under one cup, the cups trade places, you shoot the one you think it is
BRAINS.shellcup = {
  boot() { this.need = 0; this.st = 'sit'; },
  shellcup() { this.r.root.rotation.set(Math.PI, 0, 0); },
  guard() { const S = this.g.shell; if (S && S.ph === 2 && S.pick < 0) S.pick = S.cups.indexOf(this); return 0; },
  pose3() {},
};
export const SHELL = {
  Z: -1.4, H: 1.2,
  start(g, n) { const cups = Array.from({ length: n }, (_, i) => g.spawn('cup', { brain: 'shellcup', size: 1.9, slot: i, skin: 0 })); g.shell = { cups, n, ph: 0, t: 0, it: (Math.random() * n) | 0, swaps: 3 + n + STAGE.i, k: 0, at: cups.map((_, i) => i), pick: -1, lift: cups.map(() => 0) }; this.tick(g, 0); },
  x: (s, n) => (s - (n - 1) / 2) * 1.75,
  tick(g, dt) {
    const S = g.shell; if (!S) return; S.t += dt; const X = (s) => this.x(s, S.n), off = S.cups.map(() => [0, 0]); let ember = false;
    if (S.ph === 0) { const u = ss(.4, 1.0, S.t) - ss(2.6, 3.1, S.t); S.lift.fill(u); ember = true; if (S.t > 3.3) { S.ph = 1; S.t = 0; } }
    else if (S.ph === 1) {
      const d = Math.max(.3, .6 - S.k * .035) / Math.sqrt(g.diff); if (!S.pair) { const a = (Math.random() * S.n) | 0; let b = (Math.random() * (S.n - 1)) | 0; if (b >= a) b++; S.pair = [a, b]; S.t = 0; g.audio.toss(A.set(0, 1, this.Z)); }
      const [a, b] = S.pair, u = Math.min(1, S.t / d), e = u * u * (3 - 2 * u), xa = X(S.at[a]), xb = X(S.at[b]), bow = Math.sin(u * Math.PI) * .75; off[a] = [(xb - xa) * e, bow]; off[b] = [(xa - xb) * e, -bow];
      if (u >= 1) { [S.at[a], S.at[b]] = [S.at[b], S.at[a]]; off[a] = off[b] = [0, 0]; S.pair = null; if (++S.k >= S.swaps) { S.ph = 2; S.t = 0; g.ui.banner('WHICH CUP?', 'Shoot the one with the ember', 3); } }
    }
    else if (S.ph === 2) { if (S.t > 9 && S.pick < 0) S.pick = (S.it + 1) % S.n; if (S.pick >= 0) { S.ph = 3; S.t = 0; const right = S.pick === S.it, at = A.set(X(S.at[S.pick]), 2.3, this.Z).clone(); if (right) { g.player.hp = Math.min(g.maxHp + 1, g.player.hp + 1); g.score(1500, null); g.bonus.gain(1); g.bonus.gift(at); g.audio.sting('win'); g.ui.banner('GOT IT', 'One extra life and a present', 2.4); } else { g.audio.sting('lose'); g.ui.banner('WRONG CUP', 'It was hiding something else', 2.4); for (const s of [-1, 1]) g.spawn(STAGE.i > 2 ? 'hound' : 'crab', { at: { x: at.x + s * .6, z: this.Z } }); } } }
    else { S.lift[S.pick] = ss(0, .4, S.t); S.lift[S.it] = ss(.5, .9, S.t); ember = S.t > .5; if (S.t > 2) { for (const c of S.cups) c.die(true); g.shell = null; return; } }
    S.cups.forEach((c, i) => c.p.set(X(S.at[i]) + off[i][0], this.H + S.lift[i] * 1.15, this.Z + off[i][1]));
    if (ember && Math.random() < .7) g.fx.glow.add({ x: X(S.at[S.it]) + rnd(-.05, .05), y: .30 + rnd(0, .1), z: this.Z, vy: .4, s0: .55, s1: .2, life: .16, r: 1, gr: .42, b: .05, a: .95 });
  },
};
