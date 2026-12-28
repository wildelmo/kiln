// Rules, creatures' brains, waves, score.
import * as THREE from 'three';
import { Rig, SPECIES } from './pots.js';
import { STAGE, PLAYER_Z } from './stage.js';
import { LEVELS } from './levels.js';
import { BRAINS } from './bosses.js';
import { ss, lerp } from './geo.js';
import { Bonus } from './bonus.js';
import { SHELL } from './more.js';
const rnd = (a, b) => a + Math.random() * (b - a), PI = Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), IM = new THREE.Matrix4(), Q = new THREE.Quaternion();

// ---------------------------------------------------------------- flying shards
class Debris {
  constructor(g) { this.g = g; this.list = []; }
  spawn(part, scale, vel, from, power, sk = 0) {
    for (const s of part.d.shards) {
      if (this.list.length > 420) this.kill(this.list.shift());
      const p = new THREE.Vector3().copy(s.c).applyMatrix4(part.o.matrixWorld), c = A.copy(part.d.c).applyMatrix4(part.o.matrixWorld), q = new THREE.Quaternion().setFromRotationMatrix(M.extractRotation(part.o.matrixWorld));
      const v = p.clone().sub(c); const l = v.length() || 1; v.multiplyScalar((1.2 + Math.random() * 2.4) * power / l); v.add(vel); if (from) v.addScaledVector(from, rnd(.5, 2.6) * power); v.y += rnd(.8, 2.8) * Math.sqrt(power);
      const r = s.r || (s.r = this.g.shop.radius(s.id));
      this.list.push({ id: this.g.shop.add(s.id), p, q, v, w: new THREE.Vector3(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)).divideScalar(1 + r * 2), s: scale, sk, r: r * scale, t: 0, life: rnd(2.6, 4.2) + (scale > 1.5 ? 2 : 0), heat: rnd(.2, .8), n: 0 });
    }
  }
  // a shot that does not break a part still knocks flakes off it: they come back out of the wound, toward whoever fired, white-hot for a moment
  chip(part, scale, pt, dir, pw, sk = 0) {
    const S = part.d.shards; if (!S || !S.length) return;
    for (let n = pw > 1.5 ? 3 : pw > .8 ? 2 : 1; n > 0; n--) {
      if (this.list.length > 420) this.kill(this.list.shift()); const s = S[(Math.random() * S.length) | 0], r = s.r || (s.r = this.g.shop.radius(s.id)), k = Math.min(scale * .6, rnd(.045, .09) * Math.pow(pw, .3) * Math.max(1, Math.sqrt(scale)) / r);
      const v = new THREE.Vector3(rnd(-1, 1), rnd(-.4, 1), rnd(-1, 1)).multiplyScalar(1.8 * Math.sqrt(pw)).addScaledVector(dir, -rnd(1.2, 3.6) * Math.sqrt(pw)); v.y += rnd(1, 2.6);
      this.list.push({ id: this.g.shop.add(s.id), p: pt.clone(), q: new THREE.Quaternion(Math.random() - .5, Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(), v, w: new THREE.Vector3(rnd(-14, 14), rnd(-14, 14), rnd(-14, 14)), s: k, sk, r: r * k, t: 0, life: rnd(1.1, 1.9), heat: 0, n: 0, hot: 1 });
    }
  }
  kill(d) { this.g.shop.drop(d.id); }
  update(dt) {
    const g = this.g;
    this.list = this.list.filter((d) => {
      d.t += dt; if (d.t > d.life) { this.kill(d); return false; }
      if (!d.rest) {
        d.v.y -= 9.8 * dt;
        d.p.addScaledVector(d.v, dt); const w = d.w.length(); if (w > .01) d.q.premultiply(Q.setFromAxisAngle(B.copy(d.w).divideScalar(w), w * dt));
        const inD = STAGE.on ? STAGE.on(d.p.x, d.p.z) : d.p.x * d.p.x + d.p.z * d.p.z < STAGE.ground * STAGE.ground, h = d.r * .35;
        if (inD && d.p.y < h && d.v.y < 0) { d.p.y = h; if (d.v.y < -1.6) g.audio.tick(d.p, d.r); if (d.v.y < -3.5 && d.r > .3 && d.n === 0) g.fx.puff(d.p, 2, d.r); d.n++; d.v.y *= -.34; d.v.x *= .66; d.v.z *= .66; d.w.multiplyScalar(.55); if (Math.abs(d.v.y) < .5 && d.v.lengthSq() < .5) d.rest = true; }
        if (!inD && d.p.y < (STAGE.sea ?? -9)) { if (d.r > .10 && STAGE.sea !== null) g.fx.splash(d.p.x, d.p.z, clamp(d.r * 2, .3, 1.6)); this.kill(d); return false; }
      }
      const k = d.s * ss(d.life, d.life - .5, d.t); g.shop.mat(d.id, M.compose(d.p, d.q, C.setScalar(Math.max(k, .001)))); g.shop.tint(d.id, 0, d.hot ? Math.max(0, 1 - d.t * 5) : 0, 0, d.sk); return true;
    });
  }
}

// ---------------------------------------------------------------- creatures
class Creature {
  constructor(g, kind, o = {}) {
    this.g = g; this.kind = kind; this.o = o; this.r = new Rig(g.shop, kind, o.size || 1); this.pace = 1; this.glaze = o.glaze ? 8 : 0; this.powder = o.powder; this.raw = o.skin ?? g.level.skin ?? 0; if (o.hp) { this.r.s = { ...this.r.s, hp: this.r.s.hp * o.hp, score: this.r.s.score * (o.boss ? 5 : 1), boss: o.boss }; for (const q of this.r.parts) { q.max = q.hp *= o.hp; } } if (!this.r.s.boss && kind !== 'plate') for (const q of this.r.parts) q.max = q.hp *= 1.2 + STAGE.i * .08; if (this.r.s.boss && kind !== 'grip') { this.r.s = { ...this.r.s, hp: this.r.s.hp * g.bossK }; for (const q of this.r.parts) q.max = q.hp *= g.bossK; } this.s = this.r.s; this.p = this.r.root.position; this.v = new THREE.Vector3(); this.yaw = 0; this.t = 0; this.st = 'enter'; this.tt = 0; this.gait = Math.random() * 9; this.sp = 0; this.pose = 0; this.jaw = 0; this.wind = 0; this.hurtIn = 0; this.lame = 0; this.stun = 0; this.dead = false; this.slot = o.slot || 0; this.B = this.r.by;
    const a = o.a ?? rnd(-1, 1); this.a = a; this.wear(); if (kind === 'heron') for (const q of this.r.parts) q.max = q.hp *= 1.35;
    if (kind === 'crab') { this.p.set(Math.sin(a) * (STAGE.R + .3), -1.3, -Math.cos(a) * (STAGE.R + .3)); g.plop(this.p.x, this.p.z, .7); }
    if (kind === 'hound') { const s = a < 0 ? -1 : 1; this.p.set(...STAGE.hound(s)); this.from = this.p.clone(); }
    if (kind === 'heron') { if (STAGE.perch) { this.post = STAGE.perch(a); this.p.set(this.post[0] + Math.sign(this.post[0]) * 2.2, this.post[1], this.post[2]); } else this.p.set(Math.sin(a) * 15, -3.4, -Math.cos(a) * 15 + 1); }
    if (kind === 'bull') { this.p.set(...STAGE.bull()); this.from = this.p.clone(); g.audio.growl(this.p, 1.3); }
    if (kind === 'giant') { this.p.set(-1.5, -8.6, -15.5); g.audio.growl(this.p, 2.4); g.plop(-1.5, -15.5, 4); for (const q of this.r.parts) q.dmg = .5; }
    if (kind === 'plate') { const d = o.side || 1; this.p.set(-d * 7.5, .6, rnd(-7, -4)); this.v.set(d * rnd(3.3, 4.2), rnd(4.6, 5.4), rnd(-.3, .5)); this.st = 'fly'; this.spin = rnd(5, 9) * d; }
    if (kind === 'swift') { this.p.set(...(STAGE.swift?.(a) || [Math.sin(a) * 26, rnd(7, 12), -Math.cos(a) * 26])); this.st = 'orbit'; this.ang = a; this.dir = a > 0 ? -1 : 1; this.h0 = rnd(2.2, 4.6); this.R = rnd(...(STAGE.fly || [7.5, 10])); }
    this.brain = o.brain || kind; if (BRAINS[this.brain]) { Object.assign(this, BRAINS[this.brain]); this.boot(g); }
    if (o.at) { this.p.set(o.at.x, kind === 'heron' ? this.p.y : 0, o.at.z); if (kind !== 'heron') this.go({ crab: 'run', hound: 'prowl', bull: 'pace' }[kind] || this.st); }
    if (o.dip) { this.st = 'hang'; this.r.skin = 3; const v = STAGE.vats[o.dip]; this.vat = v; this.p.set(v[0], 13, v[1]); }
    this.face(g.player.head, 1); this.anim(0);
  }
  go(s) { this.st = s; this.tt = 0; }
  wear() { this.r.skin = this.powder ? 2 : this.glaze > 0 ? 1 : this.quick ? 5 : this.o.blade ? 6 : this.raw; }
  core() { return this.kind === 'totem' ? this.r.parts.find((q) => q.alive) || this.r.parts[0] : this.r.parts[0]; }
  vanish() { this.dead = true; this.r.dispose(); }
  face(t, k) { const y = Math.atan2(t.x - this.p.x, t.z - this.p.z); let d = y - this.yaw; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; this.yaw += d * Math.min(1, k); this.r.root.rotation.y = this.yaw; }
  dist() { const h = this.g.player.head; return Math.hypot(h.x - this.p.x, h.z - this.p.z); }
  windup(dur, f) { this.wind = .001; this.windDur = dur; this.hurtIn = 0; this.g.audio.windup(this.p, dur / this.pace, f); }
  mouth(out) { if (this.maw) return this.maw(out); const n = this.kind === 'heron' || this.kind === 'hound' ? 'head' : 'body', q = this.B[n]; const d = { crab: [0, .3, .1], hound: [0, 0, .5], heron: [0, -.1, .4], bull: [0, -.16, 1.1], giant: [0, 0, 1.0], swift: [0, 0, .3], plate: [0, 0, 0] }[this.kind] || [0, 0, .6]; return out.set(...d).applyMatrix4(q.o.matrixWorld); }
  strike(n = 1) { this.g.hurt(n, this.p); }
  interrupt() { this.wind = 0; this.stun = this.kind === 'giant' ? 2.4 : 1.1; if (this.s.boss) { this.cracks = (this.cracks || 0) + 1; this.tough = Math.min(2.6, (this.tough || 1) * (this.g.diff < .9 ? 1 : this.g.diff > 1.1 ? 1.32 : 1.16)); } this.go('stun'); this.g.parry(this); }

  update(dt) {
    const g = this.g, h = g.player.head; this.pace = this.s.boss ? Math.pow(g.pace, .8) * (1.1 - .07 * Math.min(3, g.mercy || 0)) * (this.kind !== 'grip' && g.bossHp() < .3 ? 1.25 : 1) : g.pace * (this.quick ? 1.3 : 1); dt *= this.pace; this.t += dt; this.tt += dt; this.sp = 0; this.mx = this.p.x; this.mz = this.p.z;
    if (this.wind) this.wind = Math.min(1, this.wind + dt / this.windDur);
    if (this.st === 'hang' || this.st === 'vault') this.dipped(dt, g, h); else this[this.brain](dt, g, h); if (this.dead) return; this.rage(dt, g); this.vs = (this.vs || 0) + (this.sp - (this.vs || 0)) * Math.min(1, dt * 10); this.sp = this.vs; this.gait += this.sp * dt; this.anim(dt);
    for (const q of this.r.parts) { if (q.flash > 0) q.flash = Math.max(0, q.flash - dt * 9); q.heat = this.heatOf(q); }
    this.reel(dt);
  }
  // Being shot shoves a pot back and jolts the part that was struck, and both spring back. It is drawn (and can be hit) where it
  // reels to, but where it stands in the fight does not move: a shove never slows an attack down.
  knock(q, dir, pw) { const J = this.jolt ||= { d: new THREE.Vector3(), k: 0, a: 0, q: null, s: 1 }; J.d.copy(dir); J.d.y *= .3; J.k = Math.min(1.8, J.k + pw); J.a = Math.min(1.5, (J.q === q ? J.a : 0) + pw); J.q = q; J.s = Math.random() < .5 ? -1 : 1; }
  reel(dt) {
    const J = this.jolt; if (!J || J.k + J.a < .01 || this.dead) return this.r.sync(); J.k *= Math.exp(-dt * 10); J.a *= Math.exp(-dt * 8);
    const m = .075 / Math.max(.8, (this.s.radius || 1) * (this.s.boss ? 2.5 : 1)), o = J.q && J.q.alive ? J.q.o : null, ax = J.a * (this.s.boss ? .05 : .16), az = ax * .5 * J.s;
    this.p.addScaledVector(J.d, J.k * m); if (o) { o.rotation.x -= ax; o.rotation.z += az; } this.r.sync(); this.p.addScaledVector(J.d, -J.k * m); if (o) { o.rotation.x += ax; o.rotation.z -= az; }
  }
  // every boss also throws violet blades, more of them as it gets hurt. They cannot be shot, only dodged
  rage(dt, g) {
    if (!this.s.boss || this.kind === 'grip' || g.state !== 'play' || /enter|wake|fall|rise|ash|scoop|fallen|stun|under|plunge|hang|vault/.test(this.st)) return; this.bt = (this.bt ?? 4) - dt; if (this.bt > 0) return;
    const f = 1 - Math.max(0, g.bossHp()); if (f > .5 && !this.helped && g.alive() < 4) { this.helped = 1; const k = ['doll', 'urn', 'doll', 'lob', 'urn'][STAGE.i] || 'doll'; g.spawn(k, { a: Math.random() < .5 ? .7 : -.7 }); g.ui.banner('HELP ARRIVES', { doll: 'Break them all the way down', urn: 'Keep an eye on the jars', lob: 'Shoot the bombs back' }[k], 2.6); }
    const n = Math.min(4, (f > .6 ? 3 : f > .3 ? 2 : 1) + (g.diff > 1.1 ? 1 : 0) + (STAGE.i > 2 ? 1 : 0)), s = Math.random() < .5 ? 1 : -1, pat = [[Math.random() < .5 ? 'duck' : 'side'], ['side', 'duck'], ['side', 'duck', 'side'], ['side', 'side', 'duck', 'side']][n - 1];
    pat.forEach((k, i) => g.soon.push({ t: i * .7, f: () => { if (!this.dead && g.state === 'play') g.blade(this.mouth(new THREE.Vector3()), k, i % 2 ? -s : s, 1.2); } })); g.audio.growl(this.p, 2); this.bt = 4.4 - f * 1.6 + n * .7;
  }
  heatOf(q) { if (this.glow) return this.glow(q); if (!this.wind) return 0; const n = q.d.name, w = this.wind; if (this.kind === 'giant') return (this.fist ? n === 'fist' + this.fist || n === 'fore' + this.fist : n === 'body' ? .0 : n === 'neck') ? w : 0; if (this.kind === 'heron') return n === 'neck' || n === 'head' ? w : 0; return q.d.limb ? w * .25 : w * .7; }
  walk(x, z, sp, dt) { const dx = x - this.p.x, dz = z - this.p.z, d = Math.hypot(dx, dz), m = this.lame ? Math.max(.3, 1 - this.lame * .16) : 1; if (d < .05) return true; const k = Math.min(d, sp * m * dt); this.p.x += dx / d * k; this.p.z += dz / d * k; this.sp = sp * m; return d < .3; }
  // lowered on a crane, dunked in a vat of glaze, and out the other side with whatever it does to a pot
  dipped(dt, g, h) {
    const v = this.vat, t = this.tt, H = { crab: 1.2, hound: 2.1, heron: 5.2, bull: 2.9 }[this.kind] * (this.o.size || 1), rt = this.r.root;
    if (this.st === 'hang') {
      const y = t < 2 ? lerp(13, 4.6 + H * .5, ss(0, 2, t)) : t < 3.6 ? 4.6 + H * .5 : lerp(4.6 + H * .5, -1.2, ss(3.6, 4.6, t)); this.p.set(v[0], y, v[1]); rt.rotation.set(0, Math.sin(this.t * 1.3) * .5 + (v[0] > 0 ? -.6 : .6), PI + Math.sin(this.t * 2.1) * .06); this.jaw = .5 + .3 * Math.sin(this.t * 6); this.pose = 0; this.sp = 1.2;
      if (t < 4.3) g.ropes.push([v[0], y - .15, v[1]]); if (!this.dunk && t > 4.3) { this.dunk = 1; g.dye(v, this.o.dip); }
      if (t > 5.2) { if (this.o.dip === 'blue') this.glaze = 8; if (this.o.dip === 'red') this.powder = 1; if (this.o.dip === 'green') this.quick = 1; this.wear(); g.dye(v, this.o.dip); const k = STAGE.R * .72 / Math.hypot(v[0], v[1]); this.from = new THREE.Vector3(v[0], -.6, v[1]); this.to = new THREE.Vector3(v[0] * k, 0, v[1] * k); if (this.kind === 'heron') { this.a = Math.atan2(v[0], -(v[1] - .6)); this.to.set(v[0], -.9, v[1]); this.post = [v[0], -.9, v[1]]; } this.yaw = Math.atan2(h.x - v[0], h.z - v[1]); rt.rotation.set(0, this.yaw, 0); this.go('vault'); }
    } else { this.pose = this.kind === 'hound' ? -1 : 0; this.face(h, dt * 4); if (this.leap(this.to, .8, 2.2)) { this.pose = 0; this.ang = undefined; g.audio.step(this.p, 2); if (this.kind === 'bull') this.quake(.7); this.go({ crab: 'run', hound: 'prowl', heron: 'stalk', bull: 'pace' }[this.kind]); } }
  }
  plate(dt, g) { this.v.y -= 3.1 * dt; this.p.addScaledVector(this.v, dt); this.r.root.rotation.set(this.t * this.spin * .3, this.t * this.spin, .5); if (this.p.y < -1.2 && this.v.y < 0) this.vanish(); }
  swift(dt, g, h) {
    const to = A; if (Math.random() < dt * 5 && this.st !== 'dive') g.audio.flap(this.p);
    if (this.st === 'orbit') { this.ang += this.dir * dt * .75; if (Math.abs(this.ang) > 1.15 && this.ang * this.dir > 0) this.dir *= -1; to.set(Math.sin(this.ang) * this.R, this.h0 + Math.sin(this.t * 1.7) * .7, PLAYER_Z - Math.cos(this.ang) * this.R); this.v.lerp(B.copy(to).sub(this.p).multiplyScalar(1.6).clampLength(0, 9), Math.min(1, dt * 3)); this.p.addScaledVector(this.v, dt); this.jaw = 0; if (this.tt > (this.next ||= rnd(2.2, 4.5)) && this.p.distanceTo(h) < 14 && g.token(this)) { this.next = rnd(2, 4); this.go('wind'); this.windup(1, 520); } B.copy(this.p).add(this.v); this.face(B, dt * 6); }
    else if (this.st === 'wind') { this.v.multiplyScalar(Math.exp(-4 * dt)); this.v.y += dt * 1.4; this.p.addScaledVector(this.v, dt); this.face(h, dt * 9); if (this.tt > 1) { this.go('dive'); this.v.copy(h).sub(this.p).normalize().multiplyScalar(9); g.audio.toss(this.p); } }
    else if (this.st === 'dive') { this.v.lerp(B.copy(h).sub(this.p).normalize().multiplyScalar(9), Math.min(1, dt * 1.6)); this.p.addScaledVector(this.v, dt); if (this.p.distanceTo(h) < .65) { this.strike(); return this.die(true); } if (this.tt > 2) this.go('orbit'); }
    else if (this.st === 'stun') { this.v.y -= dt * 5; this.p.addScaledVector(this.v, dt); if (this.p.y < .4) return this.die(false); if (this.tt > .8) this.go('orbit'); }
    if (this.st !== 'wind') this.wind = this.st === 'dive' ? 1 : 0; this.r.root.rotation.x = this.st === 'dive' ? .35 : this.st === 'wind' ? -.5 : clamp(-this.v.y * .08, -.5, .5); this.r.root.rotation.z = clamp(this.v.x * .03, -.4, .4);
  }
  leap(to, dur, hgt) { const k = Math.min(1, this.tt / dur); this.p.lerpVectors(this.from, to, k); this.p.y = lerp(this.from.y, to.y, k) + hgt * 4 * k * (1 - k); return k >= 1; }

  crab(dt, g, h) {
    if (this.st === 'enter') { this.p.y += dt * 1.9; this.face(h, dt * 6); this.sp = 3; if (this.p.y >= 0) { this.p.y = 0; this.go('run'); } }
    else if (this.st === 'run') { this.face(h, dt * 5); const w = Math.sin(this.t * 1.9 + this.slot * 2) * 1.6, tx = h.x + Math.cos(this.yaw) * w * .5 + (this.slot % 3 - 1) * 1.1, tz = h.z - 1.9; this.walk(tx, tz, 2.3 + g.wave * .1, dt); this.jaw = .15 + .15 * Math.sin(this.t * 9); if (this.dist() < 2.5) { this.go('wind'); this.windup(.85, 300); } }
    else if (this.st === 'wind') { this.face(h, dt * 8); this.jaw = lerp(this.jaw, 1.0, dt * 8); this.pose = lerp(this.pose, 1, dt * 7); if (this.tt > .85) { this.go('leap'); this.from = this.p.clone(); this.to = h.clone(); this.to.y -= .45; } }
    else if (this.st === 'leap') { this.pose = -1; if (this.leap(this.to, .42, .35)) { if (this.p.distanceTo(h) < 1.0) this.strike(); this.die(true); } }
    else if (this.st === 'stun') { this.pose = lerp(this.pose, 0, dt * 6); if (this.tt > this.stun) this.go('run'); }
  }
  hound(dt, g, h) {
    if (this.st === 'enter') { this.face(h, 1); this.to2 ||= new THREE.Vector3(Math.sign(this.p.x) * 5.2, 0, -4.6 + rnd(-1, 1)); if (this.tt > .35 && this.leap2(this.to2, .95, 2.4, .35)) { this.go('prowl'); g.audio.step(this.p, 1.6); g.fx.puff(this.p, 3, .5); } }
    else if (this.st === 'prowl') {
      if (this.ang === undefined) { this.ang = Math.atan2(this.p.x, PLAYER_Z - this.p.z); this.R = Math.hypot(this.p.x, PLAYER_Z - this.p.z); this.dir = this.ang < 0 ? 1 : -1; this.turn = this.dir; }
      if (Math.abs(this.ang) > 1.0 && this.ang * this.dir > 0) this.dir *= -1; this.turn += clamp(this.dir - this.turn, -dt * 2.2, dt * 2.2); // ease through the about-turn
      const v = this.turn * 3.3 * (this.lame ? Math.max(.4, 1 - this.lame * .16) : 1); this.ang += v / this.R * dt; this.R += clamp(5.6 + Math.sin(this.t * .8) * .5 - this.R, -dt * 1.6, dt * 1.6);
      this.p.set(Math.sin(this.ang) * this.R, 0, PLAYER_Z - Math.cos(this.ang) * this.R); this.sp = Math.abs(v); this.pose = lerp(this.pose, 0, Math.min(1, dt * 7));
      this.face(A.set(this.p.x + Math.cos(this.ang) * this.turn * 3, 0, this.p.z + Math.sin(this.ang) * this.turn * 3).lerp(h, .28), dt * 6); this.jaw = .15 + .1 * Math.sin(this.t * 7);
      if (this.tt > (this.next ||= rnd(1.6, 3.2)) && g.token(this)) { this.next = rnd(1.8, 3.4); this.go('wind'); this.windup(.95, 150); g.audio.growl(this.p, .8); } }
    else if (this.st === 'wind') { this.face(h, dt * 10); this.pose = lerp(this.pose, 1, dt * 8); this.jaw = lerp(this.jaw, .85, dt * 6); if (this.tt > .95) { this.go('lunge'); this.from = this.p.clone(); A.copy(this.p).sub(h).setY(0).normalize(); this.to = h.clone().addScaledVector(A, .75); this.to.y = Math.max(0, h.y - 1.25); g.audio.growl(this.p, .6); } }
    else if (this.st === 'lunge') { this.pose = -1; if (this.leap(this.to, .5, .55)) { this.strike(); this.wind = 0; this.from = this.p.clone(); A.copy(this.p).sub(h).setY(0).normalize(); this.to = new THREE.Vector3(h.x, 0, h.z).addScaledVector(A, 4.6); this.go('back'); } }
    else if (this.st === 'back') { this.pose = lerp(this.pose, 0, dt * 5); if (this.leap(this.to, .7, 1.0)) { this.p.y = 0; this.ang = undefined; this.go('prowl'); } }
    else if (this.st === 'stun') { this.pose = lerp(this.pose, .7, dt * 6); this.p.y = Math.max(0, this.p.y - dt * 5); if (this.tt > this.stun) { this.ang = undefined; this.go('prowl'); } }
  }
  leap2(to, dur, hgt, del) { const k = clamp((this.tt - del) / dur, 0, 1); this.p.lerpVectors(this.from, to, k); this.p.y = hgt * 4 * k * (1 - k) + lerp(this.from.y, to.y, k); this.pose = k > 0 && k < 1 ? -1 : 0; return k >= 1; }
  heron(dt, g, h) {
    const base = -.62; if (this.post && (this.st === 'enter' || this.st === 'stalk')) { this.p.lerp(A.set(...this.post), Math.min(1, dt * 2.5)); this.face(h, dt * 3); this.jaw = .1; if (this.st === 'enter') { if (this.tt > 1.4) this.go('stalk'); } else if (this.tt > (this.next ||= rnd(1, 2.4)) && g.token(this)) { this.next = rnd(1.8, 3); this.go('wind'); this.windup(1.05, 420); } }
    else if (this.st === 'enter') { this.p.y = lerp(this.p.y, base, dt * 2.2); if (this.tt < .1) g.plop(this.p.x, this.p.z, 1.2); this.face(h, dt * 4); if (this.tt > 1.6) this.go('stalk'); }
    else if (this.st === 'stalk') { this.face(h, dt * 3); this.tx ??= this.a; if (Math.abs(this.tx - this.a) < .03) this.tx = clamp(this.a + rnd(-.5, .5), -1.05, 1.05); this.a += clamp(this.tx - this.a, -dt * .30, dt * .30); const x = Math.sin(this.a) * 9.9, z = -Math.cos(this.a) * 9.9 + .6, fx = x - this.p.x, fz = z - this.p.z, far = Math.hypot(fx, fz), m = Math.min(far, 3.4 * dt) / (far || 1); this.p.x += fx * m; this.p.z += fz * m; this.sp = far > .02 || Math.abs(this.tx - this.a) > .03 ? 1.4 : 0; this.p.y = base + Math.sin(this.t * 1.4) * .05; this.jaw = .1; if (this.tt > (this.next ||= rnd(1.0, 2.0)) && g.token(this)) { this.next = rnd(1.2, 2.2); this.go('wind'); this.windup(1.05, 420); } }
    else if (this.st === 'wind') { this.face(h, dt * 5); this.pose = lerp(this.pose, 1, dt * 5); this.jaw = lerp(this.jaw, .8, dt * 5); if (this.tt > 1.05) { this.wind = 0; this.pose = -1; this.k = 0; if (this.o.blade) { g.blade(this.mouth(new THREE.Vector3()), Math.random() < .5 ? 'duck' : 'side', Math.random() < .5 ? 1 : -1); g.audio.spit(this.p); } this.go('spit'); } }
    else if (this.st === 'spit') { // a burst, fanned across you: shoot them down or get out of the way
      this.face(h, dt * 5); this.jaw = .8; const n = this.o.blade ? 1 : g.diff < .9 ? 2 : 3; if (this.tt > (this.o.blade ? .55 : 0) + this.k * .24) { g.gob(this.mouth(new THREE.Vector3()), 1.35 + this.k * .08, 1, [0, -1, 1][this.k] * 1.6); g.audio.spit(this.p); this.pose = -1; this.k++; } if (this.k >= n) this.go('rec'); }
    else if (this.st === 'rec') { this.pose = lerp(this.pose, 0, dt * 4); this.jaw = lerp(this.jaw, .1, dt * 4); if (this.tt > .6) this.go(this.post ? 'stalk' : 'dive'); }
    else if (this.st === 'dive') { // under the water and up again somewhere else
      if (this.tt < .05) g.plop(this.p.x, this.p.z, 1.2); this.p.y = lerp(this.p.y, -4.4, dt * 3.2); if (this.tt > 1.25) { this.a = clamp(this.a + (Math.random() < .5 ? -1 : 1) * rnd(.5, 1.0), -1.05, 1.05); this.tx = this.a; this.p.x = Math.sin(this.a) * 9.9; this.p.z = -Math.cos(this.a) * 9.9 + .6; this.go('enter'); this.tt = .6; g.plop(this.p.x, this.p.z, 1.2); } }
    else if (this.st === 'stun') { this.pose = lerp(this.pose, .3, dt * 6); if (this.tt > this.stun) this.go('stalk'); }
  }
  bull(dt, g, h) {
    if (this.st === 'enter') { this.face(h, 1); this.land ||= new THREE.Vector3(.2, 0, -4.2); this.pose = this.tt < .7 ? ss(0, .7, this.tt) : 0; if (this.leap2(this.land, 1.0, 2.6, .7)) { this.quake(1.1); this.go('pace'); } }
    else if (this.st === 'pace') { this.tx ??= rnd(-3.4, 3.4); if (this.walk(this.tx, -3.4, 1.7, dt)) this.tx = rnd(-3.4, 3.4); this.face(h, dt * 3); if (this.tt > (this.next ||= 2.2) && g.token(this)) { this.next = rnd(2, 3.4); this.go('wind'); this.windup(1.35, 90); g.audio.growl(this.p, 1.5); } }
    else if (this.st === 'wind') { this.face(h, dt * 6); this.pose = lerp(this.pose, 1, dt * 4); if (Math.random() < dt * 7) g.fx.puff(A.set(this.p.x + rnd(-.6, .6), .1, this.p.z), 1, .5); if (this.tt > 1.35) this.go('charge'); }
    else if (this.st === 'charge') { const B = this.s.boss; if (B && this.tt < .05) this.cx = h.x; this.face(h, dt * 2.5); const sp = 7.6 * Math.min(1, this.tt * 3); this.walk(B ? this.cx : h.x, h.z, sp, dt); this.sp *= .6; this.pose = .4; if (Math.random() < dt * 20) g.fx.puff(A.set(this.p.x, .1, this.p.z), 1, .5); if (B ? this.p.z > h.z - 2.45 : this.dist() < 2.45) { if (!B || Math.abs(h.x - this.cx) < .42) this.strike(); else g.dodged(); this.quake(.7); this.wind = 0; this.go('back'); this.from = this.p.clone(); } }
    else if (this.st === 'back') { this.pose = lerp(this.pose, 0, dt * 4); this.face(h, dt * 3); if (this.tt > .4 && this.walk(this.p.x * .9, -3.4, 2.6, dt)) this.go('pace'); }
    else if (this.st === 'stun') { this.pose = lerp(this.pose, -.6, dt * 6); if (this.tt > this.stun) { this.wind = 0; this.go('back'); } }
  }
  quake(s) { this.g.audio.slam(this.p, s); for (let i = 0; i < 9; i++) this.g.fx.puff(A.set(this.p.x + rnd(-1.4, 1.4), .15, this.p.z + rnd(-1, 1.2)), 1, .8 * s); this.g.shake(.5 * s); }
  giant(dt, g, h) {
    const base = -1.35, arms = ['L', 'R'].filter((s) => this.B['fist' + s].alive);
    if (Math.random() < dt * 5 && this.B.neck.alive) { A.set(0, .85, 0).applyMatrix4(this.B.neck.o.matrixWorld); g.fx.puff(A, 1, 1.3, 1, .6); }
    if (this.st === 'enter') { this.p.y = lerp(-8.6, base, ss(0, 3.4, this.tt)); this.p.x = lerp(-1.5, 0, ss(0, 4, this.tt)); this.p.z = lerp(-16.5, -12.2, ss(1, 4.4, this.tt)); this.sp = 1; if (Math.random() < dt * 9) g.plop(this.p.x + rnd(-2, 2), this.p.z + rnd(-1, 2), 2); if (!this.roar && this.tt > 3.2) { this.roar = 1; g.audio.growl(this.p, 3); g.shake(1); } if (this.tt > 4.6) this.go('idle'); }
    else if (this.st === 'idle') { this.fist = null; this.sway = Math.sin(this.t * .5) * 2.0; this.p.x = lerp(this.p.x, this.sway, dt); this.sp = .7; this.face(h, dt * 2); const rage = this.B.body.hp < this.s.hp * .45 || !arms.length; if (this.tt > (rage ? 1.0 : 1.7)) { this.n = (this.n || 0) + 1; if (arms.length && this.n % 3 !== 0) { this.fist = arms[(Math.random() * arms.length) | 0]; this.go('raise'); this.windup(rage ? 1.75 : 2.1, 70); g.audio.growl(this.p, 2); } else { this.volley = rage ? 5 : 3; this.go('puff'); this.windup(1.2, 200); } } }
    else if (this.st === 'raise') { this.face(h, dt * 2); this.pose = lerp(this.pose, 1, dt * 3); if (this.wind >= 1) { this.go('slam'); } }
    else if (this.st === 'slam') { this.pose = lerp(this.pose, -1, dt * 14); if (this.tt > .22 && !this.hitd) { this.hitd = 1; this.wind = 0; A.set(this.fist === 'L' ? -2.4 : 2.4, .1, -6.6); g.audio.slam(A, 1.6); g.shake(1.2); g.wave3(A); for (let i = 0; i < 12; i++) g.fx.puff(B.set(A.x + rnd(-1, 1), .2, A.z + rnd(-1, 1)), 1, 1); } if (this.tt > 1.1) { this.hitd = 0; this.go('idle'); } }
    else if (this.st === 'puff') { this.face(h, dt * 2); this.lean = 1; if (this.wind >= 1) { this.wind = 0; this.go('spew'); this.k = 0; } }
    else if (this.st === 'spew') { if (this.tt > this.k * .42) { this.k++; g.gob(this.mouth(new THREE.Vector3()), 1.7, 1.5, (this.k - this.volley / 2) * .5); g.audio.spit(this.p); } if (this.k >= this.volley) { if (g.alive() < 4 && this.n % 2) g.spawn('crab', { a: rnd(-1, 1) }); this.go('idle'); } }
    else if (this.st === 'stun') { this.pose = lerp(this.pose, 0, dt * 4); this.fist = null; if (this.tt > this.stun) this.go('idle'); }
  }

  anim(dt) {
    const b = this.B, t = this.t, G = this.gait, P = this.pose, set = (n, x, y = 0, z = 0) => { const q = b[n]; if (q) q.o.rotation.set(x, y, z); }, stag = this.st === 'stun' ? Math.sin(t * 34) * .12 * Math.max(0, 1 - this.tt) : 0;
    if (this.kind === 'plate') return; if (this.pose3) return this.pose3(set, t, P, G, stag, dt);
    if (this.kind === 'swift') { const w = this.st === 'dive' ? .9 + Math.sin(t * 40) * .06 : Math.sin(t * 17) * .75; set('wingL', 0, this.st === 'dive' ? .7 : 0, -w); set('wingR', 0, this.st === 'dive' ? -.7 : 0, w); return; }
    if (this.kind === 'crab') {
      b.body.o.position.y = .46 + Math.sin(G * 9) * .025 - Math.max(0, P) * .16; b.body.o.rotation.set(-Math.max(0, P) * .25 + stag, 0, Math.sin(G * 4.5) * .07); b.lid.o.rotation.x = -.25 - this.jaw * .75;
      for (let i = 0; i < 6; i++) { const ph = G * 9 + (i % 2) * PI + (i > 2 ? PI : 0), l = Math.max(0, Math.sin(ph)) * .4, sw = Math.cos(ph) * .32 * Math.min(1, this.sp), a = b['leg' + i].d.ang; if (P < 0) { b['leg' + i].o.rotation.set(0, 0, 0); b['leg' + i].o.quaternion.setFromAxisAngle(A.set(Math.cos(a), 0, -Math.sin(a)), -.8); } else { b['leg' + i].o.quaternion.setFromAxisAngle(A.set(Math.cos(a), 0, -Math.sin(a)), -l - Math.max(0, P) * .35).premultiply(Q.setFromAxisAngle(B.set(0, 1, 0), sw)); } const kk = b['shin' + i]; kk.o.quaternion.setFromAxisAngle(A.set(Math.cos(a), 0, -Math.sin(a)), Math.max(0, P) * .45); }
    } else if (this.kind === 'hound') {
      const run = Math.min(1, this.sp / 3), c = Math.max(0, P), f = Math.max(0, -P); b.body.o.position.y = 1.0 - c * .30 + Math.abs(Math.sin(G * 2.2)) * .06 * run; b.body.o.rotation.set(c * .20 - f * .25 + Math.sin(G * 4.4) * .06 * run + stag, 0, stag);
      set('neck', -.12 - c * .1 + f * .35 + Math.sin(t * 2) * .05, 0); set('head', .30 - c * .25 + f * .1 - Math.sin(t * 2) * .05, Math.sin(t * 1.3) * .1 * (1 - c)); set('jaw', .06 + this.jaw * .75 + f * .5); set('tail', Math.sin(t * 5) * .12, Math.sin(t * 4) * .2);
      for (let i = 0; i < 4; i++) { const fr = i < 2, ph = G * 4.4 + (i === 0 || i === 3 ? 0 : PI) + (fr ? 0 : .5), s = Math.sin(ph) * .62 * run; set('leg' + i, lerp(s + (fr ? -.55 : .45) * c, fr ? -1.15 : 1.0, f)); set('shin' + i, lerp(Math.max(0, Math.cos(ph)) * .8 * run + (fr ? .95 : -.85) * c, fr ? .3 : .25, f)); }
    } else if (this.kind === 'heron') {
      const c = Math.max(0, P), f = Math.max(0, -P), w = Math.min(1, this.sp); b.body.o.position.y = 1.95 + Math.sin(G * 4) * .04; b.body.o.rotation.set(-c * .2 + f * .2 + stag, 0, 0); set('neck', -c * .62 + f * .75 + Math.sin(t * 1.7) * .06, Math.sin(t * .9) * .15 * (1 - c)); set('head', c * .42 - f * .55 + Math.sin(t * 1.7 + 1) * .08 + .08, 0); set('jaw', this.jaw * .55); const fl = c * .55 + f * .5 + (this.st === 'enter' ? .6 : 0); set('wingL', 0, 0, -.05 - fl - Math.sin(t * 9) * fl * .25); set('wingR', 0, 0, .05 + fl + Math.sin(t * 9) * fl * .25);
      for (const [n, ph] of [['L', 0], ['R', PI]]) { const s = Math.sin(G * 2.2 + ph); set('leg' + n, -s * .42 * w); set('shin' + n, Math.max(0, Math.cos(G * 2.2 + ph)) * .8 * w); }
    } else if (this.kind === 'bull') {
      const c = Math.max(0, P), d = Math.max(0, -P), air = this.st === 'enter' && this.tt > .7, w = Math.min(1, this.sp); b.body.o.position.y = 1.35 - c * .16 + Math.abs(Math.sin(G * 1.9)) * .09 * w; b.body.o.rotation.set((this.st === 'charge' ? .24 : -c * .20) + d * .3 + stag * .7 + (air ? -.15 : 0), 0, Math.sin(G * 1.9) * .06 * w + d * .2); set('lid', 0, t * .3, Math.sin(t * 22) * .05 * (c + w));
      for (let i = 0; i < 4; i++) { const fr = i < 2, ph = G * 1.9 + (i === 0 || i === 3 ? 0 : PI), paw = this.st === 'wind' && i === 1 ? Math.max(0, Math.sin(t * 9)) * .8 : 0; set('leg' + i, air ? (fr ? -.6 : .6) : Math.sin(ph) * .5 * w - paw * .7 + (fr ? c * .15 : -c * .1)); set('foot' + i, air ? .3 : Math.max(0, Math.cos(ph)) * .6 * w + paw); }
    } else {
      b.body.o.position.y = 2.0 + Math.sin(t * 1.3) * .05; b.body.o.rotation.set((this.st === 'puff' ? -.22 * this.wind : this.st === 'spew' ? .16 : 0) + .06 + (this.st === 'stun' ? .22 : 0) + stag * .4, 0, Math.sin(G * 1.5) * .05);
      for (const n of ['L', 'R']) { const s = n === 'L' ? -1 : 1, me = this.fist === n, c = me ? Math.max(0, P) : 0, d = me ? Math.max(0, -P) : 0, idle = Math.sin(t * 1.1 + s) * .09; set('arm' + n, -c * 2.35 - d * 1.05 + idle - .15, 0, s * (.24 + c * .12) - d * s * .2); set('fore' + n, -.45 - c * .55 + d * .15 + idle, 0, 0); set('fist' + n, c * .4, 0, 0); set('leg' + n, Math.sin(G * 1.5 + (s > 0 ? PI : 0)) * .2); }
    }
  }

  // ray (o, dir, len) -> closest part
  hit(o, d, len, pad) {
    if (this.kind === 'plate') pad += .16; if (this.brain === 'ball') pad += .28;
    const c = A.copy(this.p); if (this.kind !== 'grip') c.y += this.s.radius * this.s.scale; if (this.kind === 'heron') c.y += 1; const rad = this.s.scale * (this.s.reach || (this.kind === 'giant' ? 3.2 : 1.9)) + pad + (this.kind === 'grip' ? 12 : 0); B.copy(c).sub(o); const tm = clamp(B.dot(d), 0, len); if (C.copy(o).addScaledVector(d, tm).distanceToSquared(c) > rad * rad) return null;
    let best = null, bt = len;
    for (const q of this.r.parts) {
      if (!q.alive) continue; IM.copy(q.o.matrixWorld).invert(); A.copy(o).applyMatrix4(IM).sub(q.d.c); B.copy(d).transformDirection(IM); const sc = this.s.scale, h = q.d.h, px = h.x * 1.02 + pad / sc, py = h.y * 1.02 + pad / sc, pz = h.z * 1.02 + pad / sc;
      A.set(A.x / px, A.y / py, A.z / pz); B.set(B.x / px / sc, B.y / py / sc, B.z / pz / sc); const a = B.dot(B), b = A.dot(B), cc = A.dot(A) - 1, D = b * b - a * cc; if (D < 0) continue; let t = (-b - Math.sqrt(D)) / a; if (t < 0) { if (cc < 0) t = 0; else continue; } if (t < bt) { bt = t; best = q; }
    }
    return best ? { c: this, q: best, t: bt } : null;
  }
  strip(at) { this.glaze = 0; this.wear(); const g = this.g; g.fx.ring(at, 1.5, .3); g.fx.burst(at, 14, 3.5, .03); g.audio.shatter(at, 1.7); g.score(100, null); g.ui.pop(at, 'CRACKED OPEN!', '#8fc0ff', 1.2); if (!this.s.boss || this.brain === 'dipbull') { this.wind = 0; this.stun = this.s.boss ? 2 : .8; if (this.st !== 'hang') this.go('stun'); } }
  // pw: how hard the shot lands (1 = a pistol ball). It sets how far the pot reels, how many chips fly, and how far the pieces go if it breaks.
  damage(q, n, pt, dir, src = 'bolt', pw = 1) {
    if (this.dead || !q.alive) return; const g = this.g, body = this.r.parts[0]; let k = n;
    if (this.glaze > 0 && !(q.heat > .3)) { if (src === 'rang' || src === 'blast') return this.strip(pt.clone()); if (src === 'pellet' && (this.glaze -= n) <= 0) return this.strip(pt.clone()); g.audio.clang(pt); g.deflected(pt); return; }
    if (this.guard && (k = this.guard(q, k, pt, src)) <= 0) { if (!this.dead) g.audio.clang(pt); return; } if (this.kind === 'giant') { if (q === body) { A.copy(pt); this.mouth(B); k *= A.distanceTo(B) < 1.7 ? 1.25 : .3; } if (q.d.hp > 90) k = 0; }
    if (q.d.crit) k *= 1.3; q.hp -= k; q.flash = 1; const mx = q.max || (q === body && this.kind === 'giant' ? this.s.hp : q.d.hp); q.dmg = Math.max(q.dmg, clamp(1 - q.hp / mx, .25, 1)); g.audio.hit(pt, 3 * (1 - q.hp / mx));
    this.force = src === 'pellet' ? 1.5 : src === 'blast' ? 1.6 : clamp(.75 + .4 * pw, .85, 1.7); if (dir && k > 0) { this.knock(q, dir, pw); if (q.hp > 0 && pt) g.debris.chip(q, this.s.scale || 1, pt, dir, pw, this.r.skin); }
    if (this.wind) { this.hurtIn += k; const need = this.need ?? { crab: 0, hound: 3, heron: 2.5, bull: 7, giant: 8, swift: 0, plate: 0 }[this.kind]; const right = this.hotq ? q === this.hotq : this.kind !== 'giant' || this.fist && /fist|fore|arm/.test(q.d.name) || !this.fist; if (need > 0 && right && this.hurtIn >= need * (this.tough || 1) && this.st !== 'stun') this.interrupt(); }
    if (q.hp <= 0) { if (q.d.vital) this.die(false, dir, pt); else this.lose(q, dir); }
  }
  lose(q, dir) {
    if (this.shed) return this.shed(q, dir); const g = this.g; for (const s of this.r.subtree(q)) { g.break(this, s, dir, this.force || 1); this.r.remove(s); }
    if (/leg|shin|foot/.test(q.d.name)) this.lame++; const body = this.r.parts[0];
    if (this.kind === 'giant') { body.hp -= 8; body.dmg = Math.min(1, body.dmg + .12); if (body.hp <= 0) return this.die(false, dir, q.o.getWorldPosition(new THREE.Vector3())); if (/arm|fore|fist/.test(q.d.name) && this.fist) { this.interrupt(); } }
    else if (q.d.crit || /neck/.test(q.d.name)) { this.die(false, dir); return; } else { body.hp -= 1; if (body.hp <= 0) { this.die(false, dir); return; } }
    if ({ crab: 3, hound: 2, heron: 1, bull: this.s.boss ? 9 : 3 }[this.kind] <= this.lame) { this.die(false, dir); return; }
    A.copy(q.d.c).applyMatrix4(q.o.matrixWorld); g.score(20, A);
  }
  die(silent, dir) {
    if (this.dead) return; if (!silent && this.last && this.last(dir)) return; this.dead = true; const g = this.g; A.copy(this.r.parts[0].d.c).applyMatrix4(this.r.parts[0].o.matrixWorld); const at = A.clone();
    for (const q of this.r.parts) if (q.alive) g.break(this, q, dir, (q.d.vital ? 1.35 : 1) * (this.force || 1)); this.r.dispose();
    const big = this.s.boss ? 4 : { crab: .8, hound: 1, heron: 1.1, bull: 2.2, swift: .6, plate: .5 }[this.kind] || 1; g.audio.shatter(at, big); g.fx.burst(at, 10 + big * 14, 2.5 + big, .03 + big * .012); g.fx.flash(at, big * 1.9, 1, .5, .12, .28); g.fx.ring(at, big * 1.7, .35); if (big > 2) { g.audio.boom(at); g.fx.puff(at, 10, big); }
    if (!silent && g.state === 'play' && !g.q.length && !this.s.boss && this.kind !== 'plate' && g.alive() === 0) g.slow(.4); // the last pot of a round goes in slow motion
    if (!silent) { g.kills++; g.ui.felt?.(big); g.heat = Math.min(1, g.heat + .035); if (this.kind === 'plate') g.smashed++; g.bonus.kill(this, at); g.score(this.s.score, at, true); if (big > 2) g.slow(this.s.boss ? 1.8 : .45); if (this.st === 'hang') g.ui.pop(at, 'UNDIPPED!', '#fdf6e6', 1.1); g.fallen(this, at); }
    if (this.powder) g.blast(at, 2.6);
  }
}

// ---------------------------------------------------------------- the match
export class Game {
  constructor(L, shop, audio, fx, ui) { Object.assign(this, { L, shop, audio, fx, ui }); this.cs = []; this.bolts = []; this.gobs = []; this.rings = []; this.debris = new Debris(this); this.player = { head: new THREE.Vector3(0, 1.6, PLAYER_Z), hp: 5, tall: 1.6, cx: 0, gaze: new THREE.Vector3(0, 0, -1) }; this.blades = []; this.wares = []; this.shell = null; this.fever = 0; this.state = 'title'; this.wave = 0; this.pts = 0; this.combo = 1; this.chain = 0; this.chainT = 0; this.scale = 1; this.slowT = 0; this.kills = 0; this.shots = 0; this.hits = 0; this.parries = 0; this.best = +(localStorageGet('kiln-best') || 0); this.shakeV = 0; this.hurtV = 0; this.time = 0; this.gunsUnlocked = 1; this.tokT = 0; this.level = LEVELS[0]; this.startAt = 0; this.pace = 1; this.diff = 1; this.heat = 0; this.hearts = []; this.ropes = []; this.soon = []; this.bonus = new Bonus(this); this.title(); }
  // bosses are tough, and a little less so each time one beats you
  get bossK() { return (this.diff < .9 ? 1.6 : this.diff > 1.1 ? 2.9 : 2.2) * (1 - .15 * Math.min(3, this.mercy || 0)); }
  get maxHp() { return 5 + this.bonus.n('life'); }
  title() { this.state = 'title'; const t = this.target = new Creature(this, 'crab', { a: 0, skin: 0 }); this.cs.push(t); t.p.set(0, 0, -.6); t.st = 'pose'; t.crab = (dt) => { t.face(this.player.head, dt * 3); t.jaw = .5 + .35 * Math.sin(t.t * 2.2); t.pose = .15 + .15 * Math.sin(t.t * 1.6); }; this.audio.inten = 0; this.pace = 1; this.audio.track(LEVELS[STAGE.i].track); }
  start(keep) { this.bonus.reset(); if (keep) this.bonus.perks = { ...keep }; this.pts = 0; this.combo = 1; this.chain = 0; this.kills = 0; this.shots = 0; this.hits = 0; this.parries = 0; this.player.hp = this.maxHp; this.gunsUnlocked = STAGE.i > 0 ? 2 : 1; this.runT = 0; this.maxCombo = 1; this.heat = 0; this.pts0 = 0; this.ui.onStart?.(); this.enter(); }
  // begin the level that is standing around us
  enter() { this.level = LEVELS[STAGE.i]; this.state = 'play'; this.pts0 = this.pts; this.perk0 = { ...this.bonus.perks }; this.audio.track(this.level.track); this.gold = false; this.fever = 0; this.mercy = 0; { const ok = this.level.waves.map((x, k) => (k > 0 && x.list && !x.boss && !x.heist ? k : -1)).filter((k) => k > 0); this.twistAt = ok.length ? ok[(Math.random() * ok.length) | 0] : -1; this.twist = (Math.random() * 3) | 0; this.dodges = 0; } this.bonus.charge = 1; this.begin(0); }
  begin(i) {
    const w = this.level.waves[i]; this.w = w; this.wave = i; this.n = 0; this.smashed = 0; this.offered = -1; this.wt = i === 0 ? -3.4 : -2.4; const hard = STAGE.i * .5 + i;
    this.wares = w.heist ? [-1.3, 0, 1.3].map((x) => ({ home: new THREE.Vector3(x, .22, 1.3), p: new THREE.Vector3(x, .22, 1.3), st: 'home' })) : []; this.shell = null; if (w.shell) SHELL.start(this, w.shell);
    if (w.juggle) this.spawn('cup', { brain: 'ball', size: 2.1, skin: 0 });
    this.q = w.shell || w.juggle ? [] : w.skeet ? Array.from({ length: w.skeet }, (_, k) => ['plate', k * 1.25 + (k % 3 === 2 ? -.6 : 0), 0, { side: k % 2 ? 1 : -1 }]) : w.list.flatMap((x, i) => (!w.boss && !w.solo && i % 2 === 1 && !x[3]?.dip ? [[...x], [x[0], x[1] + .9, clamp(-x[2] * .8 + .15, -1, 1), { ...(x[3]?.size ? x[3] : {}) }]] : [[...x]])).sort((a, b) => a[1] - b[1]); // the arsenal is generous, so every second pot brings a friend
    this.fast = 1; let twist = ''; if (i === this.twistAt) { const k = this.twist, soft = (x) => ['crab', 'hound', 'doll', 'swift'].includes(x[0]) && !x[3]?.dip && !x[3]?.glaze; twist = ['Twist: every small pot explodes', 'Twist: big ones, and they take more breaking', 'Twist: double time'][k]; if (k === 0) this.q.forEach((x) => { if (soft(x)) x[3] = { ...x[3], powder: 1 }; }); else if (k === 1) this.q.forEach((x) => { if (soft(x) && x[0] !== 'doll') x[3] = { ...x[3], size: (x[3]?.size || 1) * 1.3, hp: 1.6 }; }); else this.fast = 1.25; }
    if (w.gun) { this.gunsUnlocked = 2; this.ui.onGun?.(); } this.ui.banner(i === 0 && STAGE.i > 0 ? this.level.name : w.name, twist || w.tip, w.boss ? 4 : 3.2); this.audio.sting('wave'); this.audio.inten = w.boss ? 3 : w.skeet ? 1 : Math.min(2.6, 1.2 + hard * .35); this.level.onWave?.(this, i);
  }
  alive() { return this.cs.filter((c) => !c.dead && !c.still).length + this.hearts.length; } // still: scenery that is a creature, like the Maker before he wakes
  plop(x, z, s) { if (STAGE.sea !== null) this.fx.splash(x, z, s); }
  dye(v, k) { A.set(v[0], .3, v[1]); const c = { blue: [.03, .12, .75], green: [.02, .5, .28], red: [.62, .02, .02] }[k]; for (let i = 0; i < 12; i++) this.fx.smoke.add({ x: A.x + rnd(-1, 1), y: .3, z: A.z + rnd(-1, 1), vx: rnd(-1.6, 1.6), vy: rnd(2, 5.5), vz: rnd(-1.6, 1.6), g: 9, s0: .16, s1: .4, life: rnd(.6, 1.1), k: 1, r: c[0], gr: c[1], b: c[2], a: .95 }); this.audio.splash(A, 3); }
  deflected(pt) { this.fx.star(pt, .35, .08); if (this.time - (this.defT || -9) > 5) { this.defT = this.time; this.ui.pop(pt, 'BOOMERANG!', '#8fc0ff', 1.3); } }
  // an explosion that carries to its neighbours a beat later, so a chain reads as a chain
  blast(at, r, safe) { this.fx.flash(at, r * 1.5, 1, .45, .08, .35); this.fx.ring(at, r * 1.2, .35); this.fx.burst(at, 26, 6, .045); this.fx.puff(at, 5, 1.2, 1); this.audio.boom(at); this.shake(.4); if (!safe && at.distanceTo(this.player.head) < 1.7) this.hurt(1, at); this.soon.push({ t: .11, f: () => { let n = 0; for (const c of [...this.cs]) { if (c.dead) continue; const q = c.core(); A.copy(q.d.c).applyMatrix4(q.o.matrixWorld); if (A.distanceTo(at) > r + c.s.radius * .5) continue; const pt = A.clone(); c.damage(q, 9, pt, pt.clone().sub(at).normalize(), 'blast', 2); n += c.dead; } if (n > 1) this.ui.pop(at, n + ' IN ONE!', '#ffc04a', 1.5); } }); }
  // some places do not let a pot stay broken
  fallen(c, at) { if (this.level.rekindle && !c.s.boss && !c.o.reborn && !c.powder && ['crab', 'hound', 'bull'].includes(c.kind) && this.state === 'play') this.hearts.push({ p: at.clone().setY(Math.max(.7, at.y)), r: .2, t: 0, life: 4.2, kind: c.kind }); }
  bossHp() { const c = this.cs.find((c) => c.s.boss && !c.dead && c.kind !== 'grip'); return c ? (c.left ? c.left() : clamp(c.r.parts[0].hp / c.s.hp, 0, 1)) : -1; }
  token(c) { if (this.time < this.tokT) return false; this.tokT = this.time + Math.max(.28, .74 - this.wave * .06 - this.heat * .35) / this.diff * (this.diff < 1.1 && this.player.hp <= 2 ? 1.6 : 1); return true; } // on easy and normal they hold back a little when you are nearly broken
  spawn(k, o) { const c = new Creature(this, k, { slot: this.n++, ...o }); this.cs.push(c); return c; }
  shake(s) { this.shakeV = Math.max(this.shakeV, s); this.ui.rumble?.(s); }
  heal(n) { const was = this.player.hp; this.player.hp = Math.max(was, Math.min(this.maxHp, was + n)); if (this.player.hp > was) this.audio.sting('up'); }
  slow(t) { this.slowT = t; }
  score(n, at, kill) { if (this.state !== 'play') return; const v = n * this.combo; this.pts += v; this.chain += kill ? 2 : 1; this.chainT = 3.6; const c = Math.min(8, 1 + (this.chain / 5 | 0)); if (c > this.combo) { this.combo = c; this.maxCombo = Math.max(this.maxCombo, c); if (c >= 5 && this.fever <= 0 && !this.fevered) this.heatUp(); } if (at) { A.copy(at); A.y += kill ? .3 : 0; this.ui.pop(A, (kill || n > 20 ? '' : '+') + v, kill ? '#fdf6e6' : '#f2a531', kill ? 1.25 : .7); } }
  // a long enough chain lights the gun: for a few seconds shots hit twice as hard, fly fat and cost no ammunition
  heatUp() { this.fever = 7; this.fevered = true; this.audio.sting('win'); this.shake(.4); const P = this.player; this.ui.pop(new THREE.Vector3(P.cx, P.tall + .25, P.head.z - 2.2), 'WHITE HEAT!', '#ffc04a', 2.2); this.ui.rumble?.(1); }
  parry(c) { this.parries++; this.audio.parry(c.p); c.mouth(A); this.fx.star(A, 1.3, .2); this.fx.ring(A, 1.4); this.score(150, null); this.bonus.gain(.5); this.ui.pop(A, 'CRACKED!', '#ffc04a', 1.2); this.slow(.16); }
  break(c, q, dir, pw) { this.calm = 0; const at = B.copy(q.d.c).applyMatrix4(q.o.matrixWorld).clone(); this.debris.spawn(q, c.s.scale, c.st === 'charge' || c.st === 'lunge' ? A.set(Math.sin(c.yaw) * 2, 0, Math.cos(c.yaw) * 2).clone() : new THREE.Vector3(), dir, pw * (c.s.boss ? 1.7 : 1), c.r.skin); const r = q.d.h.length() * c.s.scale; this.fx.burst(at, Math.min(12, 2 + r * 9), 2.2, .02 + r * .012); this.audio.shatter(at, clamp(r * 1.1, .25, 2)); this.fx.puff(at, 1, r * 1.2); }
  hurt(n, from) { if (this.state !== 'play') return; if (this.bonus.shield > 0) { this.bonus.shield--; this.audio.parry(this.player.head); this.shake(.5); A.copy(this.player.head).setZ(this.player.head.z - .8); this.fx.ring(A, .8, .3); this.ui.pop(A.clone(), 'BLOCKED!', '#8fc0ff', 1.2); return; } this.player.hp -= n; this.heat = Math.max(0, this.heat - .35); this.hurtV = 1; this.combo = 1; this.chain = 0; this.audio.hurt(); this.shake(1); this.ui.rumble?.(1); if (this.player.hp <= 0) this.end(false); }
  end(win) { this.bossAt = this.bossHp(); this.state = win ? 'won' : 'lost'; this.endT = 0; const acc = this.shots ? Math.min(1, this.hits / this.shots) : 0; if (win) this.pts += this.player.hp * 1000; this.reached = STAGE.i; this.rank = win ? (acc > .7 && this.player.hp >= 4 ? 'S' : acc > .55 ? 'A' : acc > .4 ? 'B' : 'C') : 'D'; this.acc = acc; if (this.pts > this.best) { this.best = this.pts; localStorageSet('kiln-best', this.pts); this.rec = true; } else this.rec = false; this.audio.inten = 0; this.audio.sting(win ? 'win' : 'lose'); if (!win) for (const c of this.cs) if (!c.dead) c.die(true); this.gobs.length = 0; this.rings.length = 0; this.hearts.length = 0; this.blades = []; this.wares = []; this.shell = null; }
  // bend the shot a little toward the nearest part near the crosshair. Plates get a wider bend, aimed where they will be
  assist(o, d, sp = 150, cone = .036, k = .6) {
    let best = 1, tgt = null, pull = k; const near = (p, lim, w) => { const l = p.sub(o).length(), a = p.angleTo(d) / lim; if (a < best) { best = a; tgt = p.clone().divideScalar(l); pull = w; } };
    for (const c of this.cs) if (!c.dead && !c.still) { if (c.kind === 'plate') { A.copy(c.p); near(A.addScaledVector(c.v, A.distanceTo(o) / sp), .085, 1); continue; } for (const q of c.r.parts) { if (!q.alive || q.d.hp > 90) continue; near(A.copy(q.d.c).applyMatrix4(q.o.matrixWorld), cone + (q.heat > .1 ? .015 : 0), k); } }
    for (const b of [...this.gobs, ...this.hearts, ...this.bonus.jars]) near(A.copy(b.p), cone + .02, k); return tgt ? d.clone().lerp(tgt, pull).normalize() : d.clone();
  }
  // guns: 0 pistol, 1 blunderbuss, 2 kettle, 3 jar cannon
  fire(o, d, gun) {
    if (this.state === 'play') this.shots++; const shot = { hit: false }, fev = this.fever > 0, hot = (1 + this.bonus.n('hot') * .3) * (fev ? 2 : 1), sp = [150, 120, 150, 48][gun], aim = this.assist(o, d, sp), side = gun !== 1 && this.bonus.on('fan') ? [0, -.075, .075] : [0];
    if (gun === 1) { for (let i = 0; i < 10; i++) { const e = d.clone(); e.x += (Math.random() - .5) * .15; e.y += (Math.random() - .5) * .13; e.z += (Math.random() - .5) * .15; this.bolts.push({ p: o.clone(), d: e.normalize(), sp: sp * rnd(.85, 1), dmg: 1.35 * hot, src: 'pellet', t: 0, r: .015, pad: .05, shot, life: .18, pw: .45, gun }); } return; }
    for (const a of side) { const e = aim.clone().applyAxisAngle(UP, a); if (gun === 2) { e.x += rnd(-.012, .012); e.y += rnd(-.012, .012); e.normalize(); } this.bolts.push({ p: o.clone(), d: e, sp, dmg: [2.5, 0, 1.15, 5][gun] * hot, t: 0, r: gun === 3 ? .075 : fev ? .036 : .02, pad: gun === 3 ? .16 : fev ? .13 : .06, shot, boom: gun === 3, pw: [1, 0, .4, 2.2][gun] * (fev ? 1.3 : 1), gun }); }
  }
  gob(from, dur, dmg, side = 0) { const h = this.player.head, boss = this.cs.find((c) => c.s.boss && !c.dead && c.kind !== 'grip'), f = boss ? 1 - this.bossHp() : 0; let violet = false; if (boss && this.diff > .9 && f > (this.diff > 1.1 ? .22 : .4)) { this.gobN = (this.gobN || 0) + 1; violet = this.gobN % (this.diff > 1.1 && f > .5 ? 2 : 3) === 0; if (violet && !this.vioTold) { this.vioTold = 1; this.ui.pop(new THREE.Vector3(h.x, h.y + .25, h.z - 2), 'VIOLET: STEP ASIDE', '#d9b8ff', 2.4); } }
    if (violet) { side = 0; dur *= 1.15; } const to = A.set(h.x + side * .35, h.y - .12, h.z), v = to.clone().sub(from).divideScalar(dur); v.y += .5 * 5.2 * dur; this.gobs.push({ p: from.clone(), v, t: 0, dur, r: violet ? .19 : .13 * (dmg > 1 ? 1.5 : 1.15), dmg: 1, violet }); this.fx.flash(from, .9); }
  // a violet wall that cannot be shot. duck: get under it. side: it fills one side and the middle, so step to the other
  blade(from, k, s = 1, fast = 1) { const P = this.player, z = Math.min(from.z, -4); this.blades.push({ k, s, z, z0: z, t: 0, v: 6.2 * fast * Math.sqrt(this.diff), y: P.tall - .20, x: P.cx - s * .08 }); this.audio.blade(from); this.ui.pop(new THREE.Vector3(P.cx, P.tall + .12, P.head.z - 2.4), k === 'duck' ? 'DUCK!' : s > 0 ? 'GO LEFT!' : 'GO RIGHT!', '#d9b8ff', 1.5); }
  dodged() { this.dodges = (this.dodges || 0) + 1; this.score(100, null); this.bonus.gain(.34); this.audio.sting('drop'); const P = this.player; this.ui.pop(new THREE.Vector3(P.cx, P.tall - .1, P.head.z - 1.8), 'DODGED!', '#d9b8ff', 1.1); }
  bomb(from, by) { const h = this.player.head, dur = 2.7, v = new THREE.Vector3(h.x, .3, h.z - .5).sub(from).divideScalar(dur); v.y += .5 * 5.2 * dur; this.gobs.push({ p: from.clone(), v, t: 0, dur, r: .24, dmg: 1, bomb: 1, by }); this.fx.flash(from, 1.6); this.audio.boom(from); if (!this.told) { this.told = 1; this.ui.pop(from.clone().setY(from.y + .8), 'SHOOT IT BACK!', '#ffc04a', 1.8); } }
  // a shot or the boomerang meets something in the air. Glaze bursts; a bomb turns round and goes home
  swat(q) {
    if (!q.bomb) { const i = this.gobs.indexOf(q); if (i >= 0) this.gobs.splice(i, 1); this.fx.burst(q.p, 14, 3); this.fx.flash(q.p, 1.1); this.audio.hit(q.p, 5); this.score(40, q.p); return; }
    if (q.back) return; q.back = 1; q.t = 0; q.dur = .75; const to = q.by && !q.by.dead ? q.by.mouth(A).clone() : new THREE.Vector3(q.p.x - q.v.x, .3, q.p.z - q.v.z); q.v.copy(to).sub(q.p).divideScalar(q.dur); q.v.y += .5 * 5.2 * q.dur; this.fx.star(q.p, 1.2, .15); this.audio.clang(q.p); this.score(80, q.p);
  }
  stolen(w) { w.st = 'lost'; this.ui.pop(w.p.clone().setY(1.6), 'STOLEN!', '#ff7a3a', 1.6); if (this.wares.filter((x) => x.st === 'lost').length > 1) this.hurt(1, w.p); else { this.audio.hurt(); this.shake(.6); } } // the first one is a warning
  wave3(at) { this.rings.push({ p: at.clone(), r: .5, hit: false, f: at.clone() }); if (!this.ringTold) { this.ringTold = 1; const h = this.player.head; this.ui.pop(new THREE.Vector3(h.x, h.y - .2, h.z - 2), 'SHOOT THE WAVE', '#ffc04a', 2.4); } }

  update(dt0) {
    this.time += dt0; this.ropes.length = 0; for (const x of this.soon) if ((x.t -= dt0) <= 0) x.f(); this.soon = this.soon.filter((x) => x.t > 0); if (this.slowT > 0) { this.slowT -= dt0; this.scale = lerp(this.scale, .22, .35); } else this.scale = lerp(this.scale, 1, Math.min(1, dt0 * 5)); const dt = dt0 * this.scale;
    if (this.state === 'play') {
      this.wt += dt; this.runT += dt0; if (this.fever > 0) { this.fever -= dt0; this.chainT = 3.6; if (this.fever <= 0) { this.combo = 1; this.chain = 0; this.chainT = 0; } } else if (this.chainT > 0 && (this.chainT -= dt0) <= 0) { this.combo = 1; this.chain = 0; } if (this.combo < 3) this.fevered = false;
      if (this.level.direct) { this.level.direct(this, dt, dt0); return this.tail(dt, dt0); }   // a level may run its own show instead of waves (the ride)
      if (!this.gold && !this.w.boss && !this.w.shell && !this.w.skeet && this.wt > 5 && this.alive() && Math.random() < dt0 * .05) { this.gold = true; this.spawn('cup', { brain: 'goldie', size: 1.35, skin: 0 }); }
      this.pace = this.diff * (1.2 + this.heat * .3) * (this.fast || 1); while (this.q.length && (this.q[0][1] <= this.wt || (this.wt > 1 && this.alive() === 0 && (this.quiet = (this.quiet || 0) + dt) > .9)) && this.alive() < 8 + this.heat * 3) { this.quiet = 0; const s = this.q.shift(); this.spawn(s[0], { a: s[2], ...s[3] }); if (s[1] > this.wt) { const sh = s[1] - this.wt; for (const x of this.q) x[1] -= sh; } }
      this.level.onTick?.(this, dt); SHELL.tick(this, dt); const W = this.level.waves;
      if (!this.q.length && !this.alive() && this.wt > 0 && !this.bonus.choosing()) {
        if (this.gap === undefined) { this.gap = this.w.boss ? 3 : 1.3; if (this.w.skeet) { const all = this.smashed >= this.w.skeet; if (all) { this.player.hp = Math.min(this.maxHp + 1, this.player.hp + 1); this.score(1000, null); } this.ui.banner(this.smashed + ' OF ' + this.w.skeet, all ? 'Clean sweep. One extra life' : 'Keep them all in the air next time', 2.2); this.audio.sting(all ? 'up' : 'wave'); this.gap = 2.2; } else if (this.w.juggle) { const J = this.jug || {}; if (J.ok) { this.player.hp = Math.min(this.maxHp + 1, this.player.hp + 1); this.score(2000, null); this.bonus.gift(new THREE.Vector3(0, 2, -3)); } this.ui.banner(J.ok ? 'KEPT IT UP' : 'DROPPED', J.ok ? J.n + ' hits. One extra life and a present' : J.n + ' hits before it fell', 2.4); this.audio.sting(J.ok ? 'up' : 'wave'); this.gap = 2.4; } else if (this.w.heist) { const n = this.wares.filter((x) => x.st !== 'lost').length; if (n === 3) { this.player.hp = Math.min(this.maxHp + 1, this.player.hp + 1); this.score(1000, null); } this.ui.banner(n + ' OF 3 SAFE', n === 3 ? 'Nothing stolen. One extra life' : 'They got away with ' + (3 - n), 2.2); this.audio.sting(n === 3 ? 'up' : 'wave'); this.gap = 2.2; } else if (this.w.boss && STAGE.i < LEVELS.length - 1) { this.ui.banner('CLEARED', `Hit rate ${Math.round(100 * Math.min(1, this.hits / Math.max(1, this.shots)))}%   Dodged ${this.dodges || 0}   Best chain ×${this.maxCombo}`, 3.4); this.audio.sting('win'); } }
        else if ((this.gap -= dt0) <= 0) { this.gap = undefined; if (this.wave < W.length - 1) { if (this.offered !== this.wave && (this.wave === 0 || this.wave === W.length - 2) && this.bonus.offer()) { this.offered = this.wave; this.gap = .5; return this.tail(dt, dt0); } if (!this.w.skeet) this.player.hp = Math.min(Math.max(this.maxHp, this.player.hp), this.player.hp + 1); this.begin(this.wave + 1); } else if (STAGE.i < LEVELS.length - 1) { this.player.hp = Math.max(this.player.hp, Math.min(this.maxHp, this.player.hp + 2)); this.state = 'travel'; this.audio.inten = 1; this.ui.travel(STAGE.i + 1, () => this.enter()); } else this.end(true); }
      }
    } else if (this.state === 'title' && this.target.dead) { this.start(); }
    else if (this.state === 'won' || this.state === 'lost') { this.endT += dt0; if (!this.again && this.endT > 3.2 && !this.alive()) this.titleAgain(); if (this.again && this.target.dead) { this.again = false; if (this.state === 'lost') this.retry(); else this.ui.travel(0, () => this.start()); } }
    return this.tail(dt, dt0);
  }
  // everything that moves
  tail(dt, dt0) {
    const ed = this.bonus.on('slow') ? dt * .42 : dt; for (const c of this.cs) if (!c.dead) c.update(ed); this.cs = this.cs.filter((c) => !c.dead);
    // bolts
    this.bolts = this.bolts.filter((b) => {
      const len = b.sp * dt; let hit = null, best = len; for (const c of this.cs) { const h = c.hit(b.p, b.d, best, b.pad); if (h) { hit = h; best = h.t; } }
      let gi = -1; this.gobs.forEach((q, i) => { if (q.back || q.violet) return; A.copy(q.p).sub(b.p); const t = clamp(A.dot(b.d), 0, best); if (B.copy(b.p).addScaledVector(b.d, t).distanceTo(q.p) < q.r + (b.gun === 0 ? .155 : .14)) { gi = i; best = t; hit = null; } });
      let hi = -1; this.hearts.forEach((q, i) => { A.copy(q.p).sub(b.p); const t = clamp(A.dot(b.d), 0, best); if (B.copy(b.p).addScaledVector(b.d, t).distanceTo(q.p) < q.r + .13) { hi = i; best = t; hit = null; gi = -1; } });
      for (const r of this.rings) { if (r.broke || r.r < .8) continue; A.copy(r.f).sub(b.p); const t = clamp(A.dot(b.d), 0, best); if (B.copy(b.p).addScaledVector(b.d, t).distanceTo(r.f) < .5) { r.broke = true; this.fx.burst(r.f, 26, 4.5); this.fx.flash(r.f, 1.6); this.fx.ring(r.f, 1.6); this.audio.shatter(r.f, 1.6); this.score(120, r.f); this.bonus.gain(.2); this.ui.pop(r.f.clone().setY(.9), 'WAVE BROKEN!', '#ffc04a', 1.1); if (!b.shot.hit) { b.shot.hit = true; this.hits++; } return false; } }
      const jar = this.bonus.struck(b.p, b.d, best); if (jar) { if (!b.shot.hit) { b.shot.hit = true; this.hits++; } this.bonus.take(jar.j); return false; }
      if (hi >= 0) { const q = this.hearts.splice(hi, 1)[0]; this.fx.burst(q.p, 16, 3.4); this.fx.puff(q.p, 3, .6, 1); this.audio.hit(q.p, 6); if (!b.shot.hit) { b.shot.hit = true; this.hits++; } this.score(60, q.p); return false; }
      if (gi >= 0) { this.swat(this.gobs[gi]); if (!b.shot.hit) { b.shot.hit = true; this.hits++; this.bonus.gain(b.gun === 0 ? .075 : .06); } return false; }
      if (hit) { const pt = B.copy(b.p).addScaledVector(b.d, hit.t).clone(); if (!b.shot.hit) { b.shot.hit = true; if (this.state === 'play') this.hits++; this.bonus.gain(b.gun === 0 ? .075 : .06); this.ui.hitmark?.(); } this.fx.impact(pt, b.d, b.pw || 1, b.src || 'bolt'); hit.c.damage(hit.q, b.dmg, pt, b.d, b.src, b.pw); if (b.boom) this.blast(pt, 3, true); return false; }
      b.p.addScaledVector(b.d, len); b.t += dt; if (b.p.y < .02 && (STAGE.on ? STAGE.on(b.p.x, b.p.z) : b.p.x ** 2 + b.p.z ** 2 < STAGE.ground ** 2)) { this.fx.flash(b.p, .3); this.fx.addSplat(b.p.x, b.p.z, .12); this.fx.burst(b.p.setY(.03), 3, 1.4, .012); if (b.boom) this.blast(b.p.clone(), 3, true); return false; } if (b.p.y < (STAGE.deep ?? -.6)) { this.fx.splash(b.p.x, b.p.z, .4); return false; } return b.t < (b.life || 1.6);
    });
    // gobs of glaze
    this.gobs = this.gobs.filter((q) => { q.v.y -= 5.2 * ed; q.p.addScaledVector(q.v, ed); q.t += ed; if (Math.random() < dt * 40) this.fx.glow.add({ x: q.p.x, y: q.p.y, z: q.p.z, s0: q.r * 2.6, s1: .02, life: .3, r: q.violet ? .62 : 1, gr: q.violet ? .3 : .35, b: q.violet ? 1 : .05, a: .5 }); if (q.bomb && Math.random() < dt * 30) this.fx.puff(q.p, 1, .25, 1, .2); if (q.t > q.dur * .97) { if (q.bomb) { const at = q.p.clone(); if (q.back) { const c = q.by; if (c && !c.dead) { c.glaze = 0; c.wear(); c.damage(c.core(), 40, at, q.v.clone().normalize(), 'blast'); } this.blast(at, 2.6, true); this.ui.pop(at.clone().setY(at.y + .6), 'RETURNED!', '#ffc04a', 1.5); this.bonus.gain(.34); } else this.blast(at.setY(.2), 1.9); return false; } if (q.p.distanceTo(this.player.head) < (q.violet ? .42 : .6)) this.hurt(1, q.p); else if (q.violet) this.dodged(); this.fx.burst(q.p, 16, 3); return false; } return true; });
    this.hearts = this.hearts.filter((q) => { q.t += dt; const k = q.t / q.life; q.r = .15 + .09 * k + Math.sin(q.t * (6 + k * 16)) * .02; q.p.y += Math.sin(q.t * 3) * dt * .1; if (Math.random() < dt * 25) this.fx.glow.add({ x: q.p.x + rnd(-.5, .5), y: q.p.y - .4, z: q.p.z + rnd(-.5, .5), vy: 1.2, s0: .10, s1: .02, life: .4, r: 1, gr: .4, b: .05, a: .8 }); if (k < 1) return true; this.fx.flash(q.p, 1.8, 1, .5, .1, .4); this.fx.ring(q.p, 1.8); this.audio.growl(q.p, 1); this.spawn(q.kind, { at: q.p, reborn: 1 }); this.ui.pop(q.p, 'REFIRED!', '#ff7a3a', 1.1); return false; });
    for (const r of this.rings) { r.r += ed * 3.5; const h = this.player.head, d = Math.hypot(h.x - r.p.x, h.z - r.p.z) || 1; r.f.set(r.p.x + (h.x - r.p.x) / d * r.r, .3, r.p.z + (h.z - r.p.z) / d * r.r); if (!r.hit && d < r.r) { r.hit = true; this.hurt(1, r.p); } } this.rings = this.rings.filter((r) => r.r < 13 && !r.hit && !r.broke);
    const P = this.player, h = P.head; if (!this.blades.length && !(this.pin > this.time)) { P.tall += (h.y - P.tall) * Math.min(1, dt0 * (h.y > P.tall ? 4 : .15)); P.cx += (h.x - P.cx) * Math.min(1, dt0 * .6); }
    this.blades = this.blades.filter((b) => { const z = b.z; b.z += b.v * ed; b.t += ed; if (z < h.z && b.z >= h.z) { if (b.k === 'duck' ? h.y > b.y - .08 : (h.x - b.x) * b.s > -.10) { this.hurt(1, h); this.fx.flash(h, 2, .6, .3, 1, .3); } else if (this.state === 'play') this.dodged(); } return b.z < h.z + 2.5; });
    for (const w of this.wares) { if (w.st === 'held') { if (!w.by || w.by.dead) w.st = 'home'; else w.p.copy(w.by.p).setY(w.by.p.y + .78); } else if (w.st === 'home') w.p.lerp(w.home, Math.min(1, dt * 5)); }
    this.debris.update(dt);
    this.bonus.update(dt, this.state === 'play');
    { let n = 0, w = 0, boss = 0; for (const c of this.cs) if (!c.dead) { n++; if (c.wind > 0) w++; if (c.s.boss) boss = 1; } this.audio.act = this.state === 'play' ? Math.min(1, n * .15 + w * .25 + boss * .55 + (this.fever > 0 ? .3 : 0) + this.hurtV * .3 + this.gobs.length * .08 + this.blades.length * .15) : this.state === 'travel' ? .3 : .12; }
    this.fx.update(dt); this.shakeV = Math.max(0, this.shakeV - dt0 * 2.5); this.hurtV = Math.max(0, this.hurtV - dt0 * 1.3); return dt;
  }
  // clear the arena without a bang and go back to the opening pot
  toTitle() { this.clear(); this.player.hp = 5; this.title(); }
  restart() { this.clear(); this.start(); }
  // after a loss the level starts over, with the score you walked in with
  // and at the round you fell in, with the upgrades you had
  retry() { const p = this.pts0 || 0, w = this.wave, k = { ...this.bonus.perks }, m = (this.mercy || 0) + 1; this.start(k); this.mercy = m; this.pts = this.pts0 = p; if (w > 0) this.begin(w); }
  clear() { for (const c of this.cs) if (!c.dead) { c.dead = true; c.r.dispose(); } this.cs = []; for (const d of this.debris.list) this.debris.kill(d); this.debris.list = []; this.bonus.clear(); this.bolts = []; this.gobs = []; this.rings = []; this.hearts = []; this.blades = []; this.wares = []; this.shell = null; this.soon = []; this.ropes = []; this.q = []; this.gap = undefined; this.again = false; this.hurtV = this.shakeV = 0; this.slowT = 0; this.scale = 1; }
  titleAgain() { const s = this.state; this.title(); this.state = s; this.again = true; }
}
function localStorageGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function localStorageSet(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } }
