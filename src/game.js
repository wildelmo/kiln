// Rules, creatures' brains, waves, score.
import * as THREE from 'three';
import { Rig, SPECIES } from './pots.js';
import { ARENA_R } from './world.js';
import { ss, lerp } from './geo.js';
const rnd = (a, b) => a + Math.random() * (b - a), PI = Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), M = new THREE.Matrix4(), IM = new THREE.Matrix4(), Q = new THREE.Quaternion();
export const PLAYER_Z = 3.4;

// ---------------------------------------------------------------- flying shards
class Debris {
  constructor(g) { this.g = g; this.list = []; }
  spawn(part, scale, vel, from, power) {
    for (const s of part.d.shards) {
      if (this.list.length > 420) this.kill(this.list.shift());
      const p = new THREE.Vector3().copy(s.c).applyMatrix4(part.o.matrixWorld), c = A.copy(part.d.c).applyMatrix4(part.o.matrixWorld), q = new THREE.Quaternion().setFromRotationMatrix(M.extractRotation(part.o.matrixWorld));
      const v = p.clone().sub(c); const l = v.length() || 1; v.multiplyScalar((1.2 + Math.random() * 2.4) * power / l); v.add(vel); if (from) v.addScaledVector(from, rnd(.5, 2.6) * power); v.y += rnd(.8, 2.8) * Math.sqrt(power);
      const r = s.r || (s.r = this.g.shop.mesh.getBoundingSphereAt(s.id, new THREE.Sphere()).radius);
      this.list.push({ id: this.g.shop.add(s.id), p, q, v, w: new THREE.Vector3(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)).divideScalar(1 + r * 2), s: scale, r: r * scale, t: 0, life: rnd(2.6, 4.2) + (scale > 1.5 ? 2 : 0), heat: rnd(.2, .8), n: 0 });
    }
  }
  kill(d) { this.g.shop.drop(d.id); }
  update(dt) {
    const g = this.g, held = g.player.held;
    this.list = this.list.filter((d) => {
      if (d === held) { d.t = 0; g.shop.mat(d.id, M.compose(d.p, d.q, C.setScalar(Math.min(d.s, .16 / (d.r / d.s))))); g.shop.tint(d.id, 0, 0, .22); return true; }
      d.t += dt; if (d.t > d.life) { this.kill(d); return false; }
      if (!d.rest) {
        if (d.thrown && d.tgt && !d.tgt.dead && d.t < 1.5) { const b = d.tgt.r.parts[0], sp = d.v.length(); A.copy(b.d.c).applyMatrix4(b.o.matrixWorld).sub(d.p).normalize(); d.v.normalize().lerp(A, Math.min(1, dt * 14)).normalize().multiplyScalar(sp); } // a good throw curves home
        else d.v.y -= 9.8 * dt;
        d.p.addScaledVector(d.v, dt); const w = d.w.length(); if (w > .01) d.q.premultiply(Q.setFromAxisAngle(B.copy(d.w).divideScalar(w), w * dt));
        const inD = d.p.x * d.p.x + d.p.z * d.p.z < ARENA_R * ARENA_R, h = d.r * .35;
        if (inD && d.p.y < h && d.v.y < 0) { d.p.y = h; if (d.v.y < -1.6) g.audio.tick(d.p, d.r); if (d.v.y < -3.5 && d.r > .3 && d.n === 0) g.fx.puff(d.p, 2, d.r); d.n++; d.v.y *= -.34; d.v.x *= .66; d.v.z *= .66; d.w.multiplyScalar(.55); if (Math.abs(d.v.y) < .5 && d.v.lengthSq() < .5) d.rest = true; }
        if (!inD && d.p.y < -.6) { if (d.r > .10) g.fx.splash(d.p.x, d.p.z, clamp(d.r * 2, .3, 1.6)); this.kill(d); return false; }
      }
      const k = d.s * ss(d.life, d.life - .5, d.t); g.shop.mat(d.id, M.compose(d.p, d.q, C.setScalar(Math.max(k, .001)))); g.shop.tint(d.id, 0, 0, d.thrown ? .8 : 0); return true;
    });
  }
  nearest(o, dir) { let b = null, bs = 1e9; for (const d of this.list) { if (d.thrown || d.r < .05 || d.r > .9) continue; A.copy(d.p).sub(o); const l = A.length(); if (l > 6) continue; const s = l * (1.6 - A.dot(dir) / l); if (s < bs) { bs = s; b = d; } } return b; }
}

// ---------------------------------------------------------------- creatures
class Creature {
  constructor(g, kind, o = {}) {
    this.g = g; this.kind = kind; this.r = new Rig(g.shop, kind); this.s = this.r.s; this.p = this.r.root.position; this.v = new THREE.Vector3(); this.yaw = 0; this.t = 0; this.st = 'enter'; this.tt = 0; this.gait = Math.random() * 9; this.sp = 0; this.pose = 0; this.jaw = 0; this.wind = 0; this.hurtIn = 0; this.lame = 0; this.stun = 0; this.dead = false; this.slot = o.slot || 0; this.B = this.r.by;
    const a = o.a ?? rnd(-1, 1); this.a = a;
    if (kind === 'crab') { this.p.set(Math.sin(a) * (ARENA_R + .3), -1.3, -Math.cos(a) * (ARENA_R + .3)); g.fx.splash(this.p.x, this.p.z, .7); }
    if (kind === 'hound') { const s = a < 0 ? -1 : 1; this.p.set(s * 13.6, 0, -9.2); this.from = this.p.clone(); }
    if (kind === 'heron') { this.p.set(Math.sin(a) * 15, -3.4, -Math.cos(a) * 15 + 1); }
    if (kind === 'bull') { this.p.set(.5, 0, -15.2); this.from = this.p.clone(); g.audio.growl(this.p, 1.3); }
    if (kind === 'giant') { this.p.set(-1.5, -8.6, -15.5); g.audio.growl(this.p, 2.4); g.fx.splash(-1.5, -15.5, 4); for (const q of this.r.parts) q.dmg = .5; }
    this.face(g.player.head, 1); this.anim(0);
  }
  go(s) { this.st = s; this.tt = 0; }
  face(t, k) { const y = Math.atan2(t.x - this.p.x, t.z - this.p.z); let d = y - this.yaw; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; this.yaw += d * Math.min(1, k); this.r.root.rotation.y = this.yaw; }
  dist() { const h = this.g.player.head; return Math.hypot(h.x - this.p.x, h.z - this.p.z); }
  windup(dur, f) { this.wind = .001; this.windDur = dur; this.hurtIn = 0; this.g.audio.windup(this.p, dur, f); }
  mouth(out) { const n = this.kind === 'heron' || this.kind === 'hound' ? 'head' : 'body', q = this.B[n]; const d = { crab: [0, .3, .1], hound: [0, 0, .5], heron: [0, -.1, .4], bull: [0, -.16, 1.1], giant: [0, 0, 1.0] }[this.kind]; return out.set(...d).applyMatrix4(q.o.matrixWorld); }
  strike(n = 1) { this.g.hurt(n, this.p); }
  interrupt() { this.wind = 0; this.stun = this.kind === 'giant' ? 2.4 : 1.1; this.go('stun'); this.g.parry(this); }

  update(dt) {
    const g = this.g, h = g.player.head; this.t += dt; this.tt += dt; this.sp = 0;
    if (this.wind) this.wind = Math.min(1, this.wind + dt / this.windDur);
    this[this.kind](dt, g, h); this.gait += this.sp * dt; this.anim(dt);
    for (const q of this.r.parts) { if (q.flash > 0) q.flash = Math.max(0, q.flash - dt * 9); q.heat = this.heatOf(q); }
    this.r.sync();
  }
  heatOf(q) { if (!this.wind) return 0; const n = q.d.name, w = this.wind; if (this.kind === 'giant') return (this.fist ? n === 'fist' + this.fist || n === 'fore' + this.fist : n === 'body' ? .0 : n === 'neck') ? w : 0; if (this.kind === 'heron') return n === 'neck' || n === 'head' ? w : 0; return q.d.limb ? w * .25 : w * .7; }
  walk(x, z, sp, dt) { const dx = x - this.p.x, dz = z - this.p.z, d = Math.hypot(dx, dz), m = this.lame ? Math.max(.3, 1 - this.lame * .16) : 1; if (d < .05) return true; const k = Math.min(d, sp * m * dt); this.p.x += dx / d * k; this.p.z += dz / d * k; this.sp = sp * m; return d < .3; }
  leap(to, dur, hgt) { const k = Math.min(1, this.tt / dur); this.p.lerpVectors(this.from, to, k); this.p.y = lerp(this.from.y, to.y, k) + hgt * 4 * k * (1 - k); return k >= 1; }

  crab(dt, g, h) {
    if (this.st === 'enter') { this.p.y += dt * 1.9; this.face(h, dt * 6); this.sp = 3; if (this.p.y >= 0) { this.p.y = 0; this.go('run'); } }
    else if (this.st === 'run') { this.face(h, dt * 5); const w = Math.sin(this.t * 1.9 + this.slot * 2) * 1.6, tx = h.x + Math.cos(this.yaw) * w * .5 + (this.slot % 3 - 1) * 1.1, tz = h.z - 1.9; this.walk(tx, tz, 2.0 + g.wave * .12, dt); this.jaw = .15 + .15 * Math.sin(this.t * 9); if (this.dist() < 2.5) { this.go('wind'); this.windup(.85, 300); } }
    else if (this.st === 'wind') { this.face(h, dt * 8); this.jaw = lerp(this.jaw, 1.0, dt * 8); this.pose = lerp(this.pose, 1, dt * 7); if (this.tt > .85) { this.go('leap'); this.from = this.p.clone(); this.to = h.clone(); this.to.y -= .45; } }
    else if (this.st === 'leap') { this.pose = -1; if (this.leap(this.to, .42, .35)) { if (this.p.distanceTo(h) < 1.0) this.strike(); this.die(true); } }
    else if (this.st === 'stun') { this.pose = lerp(this.pose, 0, dt * 6); if (this.tt > this.stun) this.go('run'); }
  }
  hound(dt, g, h) {
    if (this.st === 'enter') { this.face(h, 1); this.to2 ||= new THREE.Vector3(Math.sign(this.p.x) * 5.2, 0, -4.6 + rnd(-1, 1)); if (this.tt > .35 && this.leap2(this.to2, .95, 2.4, .35)) { this.go('prowl'); g.audio.step(this.p, 1.6); g.fx.puff(this.p, 3, .5); } }
    else if (this.st === 'prowl') { this.dir ||= this.p.x < 0 ? 1 : -1; const ang = Math.atan2(this.p.x, -(this.p.z - PLAYER_Z)) + this.dir * dt * .62; if (Math.abs(ang) > 1.05) this.dir = -Math.sign(ang); const R = 5.6 + Math.sin(this.t) * .5; const x = Math.sin(ang) * R, z = PLAYER_Z - Math.cos(ang) * R; this.walk(x, z, 3.6, dt); this.face(A.set(x + (x - this.p.x) * 9 + h.x * .3, 0, z + 2), dt * 5); this.jaw = .15 + .1 * Math.sin(this.t * 7); if (this.tt > (this.next ||= rnd(1.6, 3.2)) && g.token(this)) { this.next = rnd(1.8, 3.4); this.go('wind'); this.windup(.95, 150); g.audio.growl(this.p, .8); } }
    else if (this.st === 'wind') { this.face(h, dt * 10); this.pose = lerp(this.pose, 1, dt * 8); this.jaw = lerp(this.jaw, .85, dt * 6); if (this.tt > .95) { this.go('lunge'); this.from = this.p.clone(); A.copy(this.p).sub(h).setY(0).normalize(); this.to = h.clone().addScaledVector(A, .75); this.to.y = Math.max(0, h.y - 1.25); g.audio.growl(this.p, .6); } }
    else if (this.st === 'lunge') { this.pose = -1; if (this.leap(this.to, .5, .55)) { this.strike(); this.wind = 0; this.from = this.p.clone(); A.copy(this.p).sub(h).setY(0).normalize(); this.to = new THREE.Vector3(h.x, 0, h.z).addScaledVector(A, 4.6); this.go('back'); } }
    else if (this.st === 'back') { this.pose = lerp(this.pose, 0, dt * 5); if (this.leap(this.to, .7, 1.0)) { this.p.y = 0; this.go('prowl'); } }
    else if (this.st === 'stun') { this.pose = lerp(this.pose, .7, dt * 6); this.p.y = Math.max(0, this.p.y - dt * 5); if (this.tt > this.stun) this.go('prowl'); }
  }
  leap2(to, dur, hgt, del) { const k = clamp((this.tt - del) / dur, 0, 1); this.p.lerpVectors(this.from, to, k); this.p.y = hgt * 4 * k * (1 - k) + lerp(this.from.y, to.y, k); this.pose = k > 0 && k < 1 ? -1 : 0; return k >= 1; }
  heron(dt, g, h) {
    const base = -.62; if (this.st === 'enter') { this.p.y = lerp(this.p.y, base, dt * 2.2); if (this.tt < .1) g.fx.splash(this.p.x, this.p.z, 1.2); this.face(h, dt * 4); if (this.tt > 1.6) this.go('stalk'); }
    else if (this.st === 'stalk') { this.face(h, dt * 3); this.tx ??= this.a; if (Math.abs(this.tx - this.a) < .03) this.tx = clamp(this.a + rnd(-.5, .5), -1.05, 1.05); this.a += clamp(this.tx - this.a, -dt * .14, dt * .14); const x = Math.sin(this.a) * 9.9, z = -Math.cos(this.a) * 9.9 + .6; this.walk(x, z, 1.7, dt); this.p.y = base + Math.sin(this.t * 1.4) * .05; this.jaw = .1; if (this.tt > (this.next ||= rnd(1.2, 2.6)) && g.token(this)) { this.next = rnd(1.8, 3); this.go('wind'); this.windup(1.05, 420); } }
    else if (this.st === 'wind') { this.face(h, dt * 5); this.pose = lerp(this.pose, 1, dt * 5); this.jaw = lerp(this.jaw, .8, dt * 5); if (this.tt > 1.05) { this.wind = 0; this.pose = -1; g.gob(this.mouth(new THREE.Vector3()), 1.45, 1); g.audio.spit(this.p); this.go('rec'); } }
    else if (this.st === 'rec') { this.pose = lerp(this.pose, 0, dt * 4); this.jaw = lerp(this.jaw, .1, dt * 4); if (this.tt > .6) this.go('stalk'); }
    else if (this.st === 'stun') { this.pose = lerp(this.pose, .3, dt * 6); if (this.tt > this.stun) this.go('stalk'); }
  }
  bull(dt, g, h) {
    if (this.st === 'enter') { this.face(h, 1); this.land ||= new THREE.Vector3(.2, 0, -4.2); this.pose = this.tt < .7 ? ss(0, .7, this.tt) : 0; if (this.leap2(this.land, 1.0, 2.6, .7)) { this.quake(1.1); this.go('pace'); } }
    else if (this.st === 'pace') { this.tx ??= rnd(-3.4, 3.4); if (this.walk(this.tx, -3.4, 1.7, dt)) this.tx = rnd(-3.4, 3.4); this.face(h, dt * 3); if (this.tt > (this.next ||= 2.2) && g.token(this)) { this.next = rnd(2, 3.4); this.go('wind'); this.windup(1.35, 90); g.audio.growl(this.p, 1.5); } }
    else if (this.st === 'wind') { this.face(h, dt * 6); this.pose = lerp(this.pose, 1, dt * 4); if (Math.random() < dt * 7) g.fx.puff(A.set(this.p.x + rnd(-.6, .6), .1, this.p.z), 1, .5); if (this.tt > 1.35) this.go('charge'); }
    else if (this.st === 'charge') { this.face(h, dt * 2.5); const sp = 7.6 * Math.min(1, this.tt * 3); this.walk(h.x, h.z, sp, dt); this.sp *= .6; this.pose = .4; if (Math.random() < dt * 20) g.fx.puff(A.set(this.p.x, .1, this.p.z), 1, .5); if (this.dist() < 2.45) { this.strike(); this.quake(.7); this.wind = 0; this.go('back'); this.from = this.p.clone(); } }
    else if (this.st === 'back') { this.pose = lerp(this.pose, 0, dt * 4); this.face(h, dt * 3); if (this.tt > .4 && this.walk(this.p.x * .9, -3.4, 2.6, dt)) this.go('pace'); }
    else if (this.st === 'stun') { this.pose = lerp(this.pose, -.6, dt * 6); if (this.tt > this.stun) { this.wind = 0; this.go('back'); } }
  }
  quake(s) { this.g.audio.boom(this.p); for (let i = 0; i < 9; i++) this.g.fx.puff(A.set(this.p.x + rnd(-1.4, 1.4), .15, this.p.z + rnd(-1, 1.2)), 1, .8 * s); this.g.shake(.5 * s); }
  giant(dt, g, h) {
    const base = -1.35, arms = ['L', 'R'].filter((s) => this.B['fist' + s].alive);
    if (Math.random() < dt * 5 && this.B.neck.alive) { A.set(0, .85, 0).applyMatrix4(this.B.neck.o.matrixWorld); g.fx.puff(A, 1, 1.3, 1, .6); }
    if (this.st === 'enter') { this.p.y = lerp(-8.6, base, ss(0, 3.4, this.tt)); this.p.x = lerp(-1.5, 0, ss(0, 4, this.tt)); this.p.z = lerp(-16.5, -12.2, ss(1, 4.4, this.tt)); this.sp = 1; if (Math.random() < dt * 9) g.fx.splash(this.p.x + rnd(-2, 2), this.p.z + rnd(-1, 2), 2); if (!this.roar && this.tt > 3.2) { this.roar = 1; g.audio.growl(this.p, 3); g.shake(1); } if (this.tt > 4.6) this.go('idle'); }
    else if (this.st === 'idle') { this.fist = null; this.sway = Math.sin(this.t * .5) * 2.0; this.p.x = lerp(this.p.x, this.sway, dt); this.sp = .7; this.face(h, dt * 2); const rage = this.B.body.hp < this.s.hp * .45 || !arms.length; if (this.tt > (rage ? 1.0 : 1.7)) { this.n = (this.n || 0) + 1; if (arms.length && this.n % 3 !== 0) { this.fist = arms[(Math.random() * arms.length) | 0]; this.go('raise'); this.windup(rage ? 1.75 : 2.1, 70); g.audio.growl(this.p, 2); } else { this.volley = rage ? 5 : 3; this.go('puff'); this.windup(1.2, 200); } } }
    else if (this.st === 'raise') { this.face(h, dt * 2); this.pose = lerp(this.pose, 1, dt * 3); if (this.wind >= 1) { this.go('slam'); } }
    else if (this.st === 'slam') { this.pose = lerp(this.pose, -1, dt * 14); if (this.tt > .22 && !this.hitd) { this.hitd = 1; this.wind = 0; A.set(this.fist === 'L' ? -2.4 : 2.4, .1, -6.6); g.audio.boom(A); g.shake(1.2); g.wave3(A); for (let i = 0; i < 12; i++) g.fx.puff(B.set(A.x + rnd(-1, 1), .2, A.z + rnd(-1, 1)), 1, 1); } if (this.tt > 1.1) { this.hitd = 0; this.go('idle'); } }
    else if (this.st === 'puff') { this.face(h, dt * 2); this.lean = 1; if (this.wind >= 1) { this.wind = 0; this.go('spew'); this.k = 0; } }
    else if (this.st === 'spew') { if (this.tt > this.k * .42) { this.k++; g.gob(this.mouth(new THREE.Vector3()), 1.7, 1.5, (this.k - this.volley / 2) * .5); g.audio.spit(this.p); } if (this.k >= this.volley) { if (g.alive() < 4 && this.n % 2) g.spawn('crab', { a: rnd(-1, 1) }); this.go('idle'); } }
    else if (this.st === 'stun') { this.pose = lerp(this.pose, 0, dt * 4); this.fist = null; if (this.tt > this.stun) this.go('idle'); }
  }

  anim(dt) {
    const b = this.B, t = this.t, G = this.gait, P = this.pose, set = (n, x, y = 0, z = 0) => { const q = b[n]; if (q) q.o.rotation.set(x, y, z); }, stag = this.st === 'stun' ? Math.sin(t * 34) * .12 * Math.max(0, 1 - this.tt) : 0;
    if (this.kind === 'crab') {
      b.body.o.position.y = .46 + Math.sin(G * 9) * .025 - Math.max(0, P) * .16; b.body.o.rotation.set(-Math.max(0, P) * .25 + stag, 0, Math.sin(G * 4.5) * .07); b.lid.o.rotation.x = -.25 - this.jaw * .75;
      for (let i = 0; i < 6; i++) { const ph = G * 9 + (i % 2) * PI + (i > 2 ? PI : 0), l = Math.max(0, Math.sin(ph)) * .4, sw = Math.cos(ph) * .32 * Math.min(1, this.sp), a = b['leg' + i].d.ang; if (P < 0) { b['leg' + i].o.rotation.set(0, 0, 0); b['leg' + i].o.quaternion.setFromAxisAngle(A.set(Math.cos(a), 0, -Math.sin(a)), -.8); } else { b['leg' + i].o.quaternion.setFromAxisAngle(A.set(Math.cos(a), 0, -Math.sin(a)), -l - Math.max(0, P) * .35).premultiply(Q.setFromAxisAngle(B.set(0, 1, 0), sw)); } const kk = b['shin' + i]; kk.o.quaternion.setFromAxisAngle(A.set(Math.cos(a), 0, -Math.sin(a)), Math.max(0, P) * .45); }
    } else if (this.kind === 'hound') {
      const run = Math.min(1, this.sp / 3), c = Math.max(0, P), f = P < 0 ? 1 : 0; b.body.o.position.y = 1.0 - c * .30 + Math.abs(Math.sin(G * 2.2)) * .06 * run; b.body.o.rotation.set(c * .20 - f * .25 + Math.sin(G * 4.4) * .06 * run + stag, 0, stag);
      set('neck', -.12 - c * .1 + f * .35 + Math.sin(t * 2) * .05, 0); set('head', .30 - c * .25 + f * .1 - Math.sin(t * 2) * .05, Math.sin(t * 1.3) * .1 * (1 - c)); set('jaw', .06 + this.jaw * .75 + f * .5); set('tail', Math.sin(t * 5) * .12, Math.sin(t * 4) * .2);
      for (let i = 0; i < 4; i++) { const fr = i < 2, ph = G * 4.4 + (i === 0 || i === 3 ? 0 : PI) + (fr ? 0 : .5), s = Math.sin(ph) * .62 * run; if (f) { set('leg' + i, fr ? -1.15 : 1.0); set('shin' + i, fr ? .3 : .25); } else { set('leg' + i, s + (fr ? -.55 : .45) * c); set('shin' + i, Math.max(0, Math.cos(ph)) * .8 * run + (fr ? .95 : -.85) * c); } }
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
    const c = A.copy(this.p); c.y += this.s.radius * this.s.scale; if (this.kind === 'heron') c.y += 1; const rad = this.s.scale * (this.kind === 'giant' ? 3.2 : 1.9) + pad; B.copy(c).sub(o); const tm = clamp(B.dot(d), 0, len); if (C.copy(o).addScaledVector(d, tm).distanceToSquared(c) > rad * rad) return null;
    let best = null, bt = len;
    for (const q of this.r.parts) {
      if (!q.alive) continue; IM.copy(q.o.matrixWorld).invert(); A.copy(o).applyMatrix4(IM).sub(q.d.c); B.copy(d).transformDirection(IM); const sc = this.s.scale, h = q.d.h, px = h.x * 1.02 + pad / sc, py = h.y * 1.02 + pad / sc, pz = h.z * 1.02 + pad / sc;
      A.set(A.x / px, A.y / py, A.z / pz); B.set(B.x / px / sc, B.y / py / sc, B.z / pz / sc); const a = B.dot(B), b = A.dot(B), cc = A.dot(A) - 1, D = b * b - a * cc; if (D < 0) continue; let t = (-b - Math.sqrt(D)) / a; if (t < 0) { if (cc < 0) t = 0; else continue; } if (t < bt) { bt = t; best = q; }
    }
    return best ? { c: this, q: best, t: bt } : null;
  }
  damage(q, n, pt, dir) {
    if (this.dead || !q.alive) return; const g = this.g, body = this.r.parts[0]; let k = n; if (this.kind === 'giant') { if (q === body) { A.copy(pt); this.mouth(B); k *= A.distanceTo(B) < 1.7 ? 1.25 : .3; } if (q.d.hp > 90) k = 0; }
    if (q.d.crit) k *= 1.3; q.hp -= k; q.flash = 1; const mx = q === body && this.kind === 'giant' ? this.s.hp : q.d.hp; q.dmg = Math.max(q.dmg, clamp(1 - q.hp / mx, .25, 1)); g.audio.hit(pt, 3 * (1 - q.hp / mx));
    if (this.wind) { this.hurtIn += k; const need = { crab: 0, hound: 3, heron: 2.5, bull: 7, giant: 8 }[this.kind]; const right = this.kind !== 'giant' || this.fist && /fist|fore|arm/.test(q.d.name) || !this.fist; if (this.kind !== 'crab' && right && this.hurtIn >= need && this.st !== 'stun') this.interrupt(); }
    if (q.hp <= 0) { if (q.d.vital) this.die(false, dir, pt); else this.lose(q, dir); }
  }
  lose(q, dir) {
    const g = this.g; for (const s of this.r.subtree(q)) { g.break(this, s, dir, 1); this.r.remove(s); }
    if (/leg|shin|foot/.test(q.d.name)) this.lame++; const body = this.r.parts[0];
    if (this.kind === 'giant') { body.hp -= 8; body.dmg = Math.min(1, body.dmg + .12); if (body.hp <= 0) return this.die(false, dir, q.o.getWorldPosition(new THREE.Vector3())); if (/arm|fore|fist/.test(q.d.name) && this.fist) { this.interrupt(); } }
    else if (q.d.crit || /neck/.test(q.d.name)) { this.die(false, dir); return; } else { body.hp -= 1; if (body.hp <= 0) { this.die(false, dir); return; } }
    if ({ crab: 3, hound: 2, heron: 1, bull: 3 }[this.kind] <= this.lame) { this.die(false, dir); return; }
    A.copy(q.d.c).applyMatrix4(q.o.matrixWorld); g.score(20, A);
  }
  die(silent, dir) {
    if (this.dead) return; this.dead = true; const g = this.g; A.copy(this.r.parts[0].d.c).applyMatrix4(this.r.parts[0].o.matrixWorld); const at = A.clone();
    for (const q of this.r.parts) if (q.alive) g.break(this, q, dir, q.d.vital ? 1.35 : 1); this.r.dispose();
    const big = { crab: .8, hound: 1, heron: 1.1, bull: 2.2, giant: 4 }[this.kind]; g.audio.shatter(at, big); g.fx.burst(at, 10 + big * 14, 2.5 + big, .03 + big * .012); g.fx.flash(at, big * 1.9, 1, .5, .12, .28); g.fx.ring(at, big * 1.7, .35); if (big > 2) { g.audio.boom(at); g.fx.puff(at, 10, big); }
    if (!silent) { g.kills++; g.score(this.s.score, at, true); if (big > 2) g.slow(this.kind === 'giant' ? 1.8 : .45); }
  }
}

// ---------------------------------------------------------------- the match
export const WAVES = [
  { name: 'GREENWARE', tip: 'Shoot whatever glows before it bites', list: [['crab', 0, -.2], ['crab', 1.8, .4], ['crab', 4.4, -.7], ['crab', 7, .1], ['crab', 8, .8], ['crab', 9.6, -.4], ['crab', 13, .5], ['crab', 13.6, -.6], ['crab', 14.2, 0]] },
  { name: 'BISQUE', tip: 'Break the head and the rest follows', list: [['hound', 0, -1], ['crab', 3, .3], ['crab', 4, -.3], ['hound', 8, 1], ['crab', 11, .7], ['crab', 11.6, -.8], ['hound', 16, -1], ['hound', 16.8, 1], ['crab', 21, 0], ['crab', 22, -.5], ['crab', 23, .5], ['hound', 25, 1]] },
  { name: 'CELADON', tip: 'Hit a glowing throat to choke the shot', list: [['heron', 0, -.5], ['crab', 4, .2], ['heron', 7, .55], ['hound', 11, 1], ['crab', 14, -.6], ['crab', 14.6, 0], ['heron', 19, .05], ['hound', 21, -1], ['heron', 27, -.8], ['heron', 28, .8], ['crab', 31, .2], ['hound', 33, 1]] },
  { name: 'COBALT', tip: 'Blunderbuss earned. Switch guns with A or X', gun: 1, list: [['bull', 0, 0], ['crab', 8, -.8], ['crab', 9, .8], ['heron', 14, .7], ['bull', 20, 0], ['hound', 27, -1], ['crab', 29, .4], ['heron', 33, -.4], ['hound', 36, 1], ['bull', 42, 0], ['crab', 48, -.5], ['crab', 48.6, .5]] },
  { name: 'THE FIRING', tip: 'Break the glowing fist. Then the mouth', list: [['giant', 0, 0]] },
];
export class Game {
  constructor(L, shop, audio, fx, ui) { Object.assign(this, { L, shop, audio, fx, ui }); this.cs = []; this.bolts = []; this.gobs = []; this.rings = []; this.debris = new Debris(this); this.player = { head: new THREE.Vector3(0, 1.6, PLAYER_Z), hp: 5, held: null }; this.state = 'title'; this.wave = 0; this.pts = 0; this.combo = 1; this.chain = 0; this.chainT = 0; this.scale = 1; this.slowT = 0; this.kills = 0; this.shots = 0; this.hits = 0; this.parries = 0; this.best = +(localStorageGet('kiln-best') || 0); this.shakeV = 0; this.hurtV = 0; this.time = 0; this.gunsUnlocked = 1; this.tokT = 0; this.title(); }
  title() { this.state = 'title'; const t = this.target = new Creature(this, 'crab', { a: 0 }); this.cs.push(t); t.p.set(0, 0, -.6); t.st = 'pose'; t.crab = (dt) => { t.face(this.player.head, dt * 3); t.jaw = .5 + .35 * Math.sin(t.t * 2.2); t.pose = .15 + .15 * Math.sin(t.t * 1.6); }; this.audio.inten = 0; }
  start() { this.state = 'play'; this.pts = 0; this.combo = 1; this.chain = 0; this.kills = 0; this.shots = 0; this.hits = 0; this.parries = 0; this.player.hp = 5; this.gunsUnlocked = 1; this.runT = 0; this.maxCombo = 1; this.ui.onStart?.(); this.begin(0); }
  begin(i) { this.wave = i; this.wt = -2.6; this.q = WAVES[i].list.map((x) => [...x]); this.n = 0; if (WAVES[i].gun) { this.gunsUnlocked = 2; this.ui.onGun?.(); } this.ui.banner(WAVES[i].name, WAVES[i].tip, i === 4 ? 4 : 3.2); this.audio.sting('wave'); this.audio.inten = [1, 1.5, 2, 2.5, 3][i]; }
  alive() { return this.cs.filter((c) => !c.dead).length; }
  token(c) { if (this.time < this.tokT) return false; this.tokT = this.time + (.95 - this.wave * .08); return true; }
  spawn(k, o) { this.cs.push(new Creature(this, k, { slot: this.n++, ...o })); }
  shake(s) { this.shakeV = Math.max(this.shakeV, s); this.ui.rumble?.(s); }
  slow(t) { this.slowT = t; }
  score(n, at, kill) { if (this.state !== 'play') return; const v = n * this.combo; this.pts += v; this.chain += kill ? 2 : 1; this.chainT = 3.6; const c = Math.min(8, 1 + (this.chain / 5 | 0)); if (c > this.combo) { this.combo = c; this.maxCombo = Math.max(this.maxCombo, c); } if (at) { A.copy(at); A.y += kill ? .3 : 0; this.ui.pop(A, (kill || n > 20 ? '' : '+') + v, kill ? '#fdf6e6' : '#f2a531', kill ? 1.25 : .7); } }
  parry(c) { this.parries++; this.audio.parry(c.p); c.mouth(A); this.fx.star(A, 1.3, .2); this.fx.ring(A, 1.4); this.score(150, null); this.ui.pop(A, 'CRACKED!', '#ffc04a', 1.2); this.slow(.16); }
  break(c, q, dir, pw) { const at = B.copy(q.d.c).applyMatrix4(q.o.matrixWorld).clone(); this.debris.spawn(q, c.s.scale, c.st === 'charge' || c.st === 'lunge' ? A.set(Math.sin(c.yaw) * 2, 0, Math.cos(c.yaw) * 2).clone() : new THREE.Vector3(), dir, pw * (c.s.boss ? 1.7 : 1)); const r = q.d.h.length() * c.s.scale; this.fx.burst(at, Math.min(12, 2 + r * 9), 2.2, .02 + r * .012); this.audio.shatter(at, clamp(r * 1.1, .25, 2)); this.fx.puff(at, 1, r * 1.2); }
  hurt(n, from) { if (this.state !== 'play') return; this.player.hp -= n; this.hurtV = 1; this.combo = 1; this.chain = 0; this.audio.hurt(); this.shake(1); this.ui.rumble?.(1); if (this.player.hp <= 0) this.end(false); }
  end(win) { this.state = win ? 'won' : 'lost'; this.endT = 0; const acc = this.shots ? Math.min(1, this.hits / this.shots) : 0; if (win) this.pts += this.player.hp * 1000; this.rank = win ? (acc > .7 && this.player.hp >= 4 ? 'S' : acc > .55 ? 'A' : acc > .4 ? 'B' : 'C') : 'D'; this.acc = acc; if (this.pts > this.best) { this.best = this.pts; localStorageSet('kiln-best', this.pts); this.rec = true; } else this.rec = false; this.audio.inten = 0; this.audio.sting(win ? 'win' : 'lose'); if (!win) for (const c of this.cs) if (!c.dead) c.die(true); this.gobs.length = 0; this.rings.length = 0; }
  // bend the shot a little toward the nearest part near the crosshair
  assist(o, d, cone = .055, k = .7) { let best = cone, tgt = null; for (const c of this.cs) if (!c.dead) for (const q of c.r.parts) { if (!q.alive || q.d.hp > 90) continue; A.copy(q.d.c).applyMatrix4(q.o.matrixWorld).sub(o); const l = A.length(), a = A.angleTo(d) - (q.heat > .1 ? .015 : 0); if (a < best) { best = a; tgt = A.clone().divideScalar(l); } } for (const b of this.gobs) { A.copy(b.p).sub(o).normalize(); const a = A.angleTo(d) - .02; if (a < best) { best = a; tgt = A.clone(); } } return tgt ? d.clone().lerp(tgt, k).normalize() : d.clone(); }
  fire(o, d, gun) {
    if (this.state === 'play') this.shots++; const shot = { hit: false };
    if (gun === 0) this.bolts.push({ p: o.clone(), d: this.assist(o, d), sp: 52, dmg: 2, t: 0, r: .02, pad: .035, shot });
    else for (let i = 0; i < 10; i++) { const e = d.clone(); e.x += (Math.random() - .5) * .15; e.y += (Math.random() - .5) * .13; e.z += (Math.random() - .5) * .15; this.bolts.push({ p: o.clone(), d: e.normalize(), sp: rnd(40, 50), dmg: 1.35, t: 0, r: .015, pad: .05, shot, life: .42 }); }
  }
  throwShard(d, v) { d.thrown = true; d.v.copy(v); d.w.set(rnd(-14, 14), rnd(-14, 14), 0); d.life = 2.5; d.t = 0; d.rest = false; this.audio.toss(d.p); A.copy(v).normalize(); let best = .6; d.tgt = null; for (const c of this.cs) { B.copy(c.r.parts[0].d.c).applyMatrix4(c.r.parts[0].o.matrixWorld).sub(d.p); const a = B.angleTo(A); if (!c.dead && a < best) { best = a; d.tgt = c; } } }
  gob(from, dur, dmg, side = 0) { const h = this.player.head, to = A.set(h.x + side * .35, h.y - .12, h.z), v = to.clone().sub(from).divideScalar(dur); v.y += .5 * 5.2 * dur; this.gobs.push({ p: from.clone(), v, t: 0, dur, r: .13 * (dmg > 1 ? 1.5 : 1.15), dmg: 1 }); this.fx.flash(from, .9); }
  wave3(at) { this.rings.push({ p: at.clone(), r: .5, hit: false }); }

  update(dt0) {
    this.time += dt0; if (this.slowT > 0) { this.slowT -= dt0; this.scale = lerp(this.scale, .22, .35); } else this.scale = lerp(this.scale, 1, Math.min(1, dt0 * 5)); const dt = dt0 * this.scale;
    if (this.state === 'play') {
      this.wt += dt; this.runT += dt0; if (this.chainT > 0 && (this.chainT -= dt0) <= 0) { this.combo = 1; this.chain = 0; }
      while (this.q.length && (this.q[0][1] <= this.wt || (this.wt > 1 && this.alive() === 0 && (this.quiet = (this.quiet || 0) + dt) > .9)) && this.alive() < 7) { this.quiet = 0; const s = this.q.shift(); this.spawn(s[0], { a: s[2] }); if (s[1] > this.wt) { const sh = s[1] - this.wt; for (const x of this.q) x[1] -= sh; } }
      if (!this.q.length && !this.alive() && this.wt > 0) { if (this.wave < WAVES.length - 1) { if (this.gap === undefined) this.gap = 1.6; else if ((this.gap -= dt0) <= 0) { this.gap = undefined; this.player.hp = Math.min(5, this.player.hp + 1); this.begin(this.wave + 1); } } else if ((this.gap = (this.gap ?? 2.6) - dt0) <= 0) { this.gap = undefined; this.end(true); } }
    } else if (this.state === 'title' && this.target.dead) { this.start(); }
    else if (this.state === 'won' || this.state === 'lost') { this.endT += dt0; if (!this.again && this.endT > 3.2 && !this.alive()) this.titleAgain(); if (this.again && this.target.dead) { this.again = false; this.start(); } }
    for (const c of this.cs) if (!c.dead) c.update(dt); this.cs = this.cs.filter((c) => !c.dead);
    // bolts
    this.bolts = this.bolts.filter((b) => {
      const len = b.sp * dt; let hit = null, best = len; for (const c of this.cs) { const h = c.hit(b.p, b.d, best, b.pad); if (h) { hit = h; best = h.t; } }
      let gi = -1; this.gobs.forEach((q, i) => { A.copy(q.p).sub(b.p); const t = clamp(A.dot(b.d), 0, best); if (B.copy(b.p).addScaledVector(b.d, t).distanceTo(q.p) < q.r + .14) { gi = i; best = t; hit = null; } });
      if (gi >= 0) { const q = this.gobs.splice(gi, 1)[0]; this.fx.burst(q.p, 14, 3); this.fx.flash(q.p, 1.1); this.audio.hit(q.p, 5); if (!b.shot.hit) { b.shot.hit = true; this.hits++; } this.score(40, q.p); return false; }
      if (hit) { const pt = B.copy(b.p).addScaledVector(b.d, hit.t).clone(); if (!b.shot.hit) { b.shot.hit = true; if (this.state === 'play') this.hits++; this.ui.hitmark?.(); } this.fx.flash(pt, .42); this.fx.star(pt, .3); this.fx.burst(pt, 3, 2.4, .016); hit.c.damage(hit.q, b.dmg, pt, b.d); return false; }
      b.p.addScaledVector(b.d, len); b.t += dt; if (b.p.y < .02 && b.p.x ** 2 + b.p.z ** 2 < ARENA_R ** 2) { this.fx.flash(b.p, .3); this.fx.addSplat(b.p.x, b.p.z, .12); this.fx.burst(b.p.setY(.03), 3, 1.4, .012); return false; } if (b.p.y < -.6) { this.fx.splash(b.p.x, b.p.z, .4); return false; } return b.t < (b.life || 1.6);
    });
    // gobs of glaze
    this.gobs = this.gobs.filter((q) => { q.v.y -= 5.2 * dt; q.p.addScaledVector(q.v, dt); q.t += dt; if (Math.random() < dt * 40) this.fx.glow.add({ x: q.p.x, y: q.p.y, z: q.p.z, s0: q.r * 2.6, s1: .02, life: .3, r: 1, gr: .35, b: .05, a: .5 }); if (q.t > q.dur * .97) { if (q.p.distanceTo(this.player.head) < .75) this.hurt(1, q.p); this.fx.burst(q.p, 16, 3); return false; } return true; });
    for (const r of this.rings) { r.r += dt * 6.4; const h = this.player.head; if (!r.hit && Math.hypot(h.x - r.p.x, h.z - r.p.z) < r.r) { r.hit = true; this.hurt(1, r.p); } } this.rings = this.rings.filter((r) => r.r < 13);
    this.debris.update(dt);
    for (const d of this.debris.list) if (d.thrown) for (const c of this.cs) { const l = d.v.length() * dt; A.copy(d.v).normalize(); const dir = A.clone(), h = c.hit(d.p, dir, Math.max(.05, l), .3); if (h) { d.thrown = false; d.life = 0; const pt = d.p.clone(); this.fx.star(pt, 1, .15); this.fx.burst(pt, 16, 4); this.audio.shatter(pt, 1); h.c.damage(h.c.kind === 'giant' ? h.q : h.c.r.parts[0], 9, pt, dir); this.score(75, pt); this.ui.pop(pt, 'RETURNED!', '#ffc04a', 1); break; } }
    this.fx.update(dt); this.shakeV = Math.max(0, this.shakeV - dt0 * 2.5); this.hurtV = Math.max(0, this.hurtV - dt0 * .9); return dt;
  }
  // clear the arena without a bang and go back to the opening pot
  toTitle() { this.clear(); this.player.hp = 5; this.title(); }
  restart() { this.clear(); this.start(); }
  clear() { for (const c of this.cs) if (!c.dead) { c.dead = true; c.r.dispose(); } this.cs = []; for (const d of this.debris.list) this.debris.kill(d); this.debris.list = []; this.player.held = null; this.bolts = []; this.gobs = []; this.rings = []; this.q = []; this.gap = undefined; this.again = false; this.hurtV = this.shakeV = 0; this.slowT = 0; this.scale = 1; }
  titleAgain() { this.title(); this.state = this.player.hp > 0 ? 'won' : 'lost'; this.again = true; }
}
function localStorageGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function localStorageSet(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } }
