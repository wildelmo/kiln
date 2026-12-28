// What firing a gun does to the hand that holds it: the kick, the blast at the muzzle and what the controllers do.
// None of it moves the aim. The shot has already left when this runs, so the gun can buck as hard as it likes.
import * as THREE from 'three';
const rnd = (a, b) => a + Math.random() * (b - a), V = new THREE.Vector3(), W = new THREE.Vector3(), E = new THREE.Euler(), Q = new THREE.Quaternion();

// One row a gun: pistol, blunderbuss, kettle, jar cannon.
//   up: how far the muzzle climbs (radians, at the top of the kick)   back: how far the gun is driven into the hand (metres)
//   w: how stiff the wrist is (higher = snappier)   z: how quickly it settles (1 = no bounce)   twist: sideways and roll scatter, as a share of up
//   hand, off: the controller pulses, [strength, milliseconds, wait before it in milliseconds]. A real kick is a blow and then a shudder, not one buzz.
const GUNS = [
  { up: .15, back: .026, w: 36, z: .5, twist: .22, hand: [[1, 45, 0], [.4, 45, 45]], off: [] },
  { up: .40, back: .075, w: 19, z: .55, twist: .3, hand: [[1, 80, 0], [.6, 70, 80], [.3, 110, 150]], off: [[.45, 60, 10]] },
  { up: .03, back: .006, w: 55, z: .45, twist: 1.2, hand: [[.5, 28, 0]], off: [] },
  { up: .34, back: .06, w: 16, z: .6, twist: .25, hand: [[1, 70, 0], [.5, 110, 70]], off: [[.35, 50, 10]] },
];
// the muzzle blast: [flash size, tongue of flame length, embers, smoke puffs, shock ring (off: at arm's length it read as a magic halo)]
const BLAST = [[.26, .4, 2, 1, 0], [.5, .9, 9, 5, 0], [.12, .2, .5, .34, 0], [.42, .65, 5, 4, 0]];

class Spring { // one way the gun can move: thrown by a shot, pulled back by the wrist
  constructor() { this.x = 0; this.v = 0; }
  step(dt, w, z) { this.v += (-w * w * this.x - 2 * z * w * this.v) * dt; this.x += this.v * dt; }
}

export class GunFeel {
  // pulse(hand, strength, ms): hand is 0 for the hand with the gun, 1 for the other
  constructor(fx, pulse) { this.fx = fx; this.pulse = pulse; this.up = new Spring(); this.side = new Spring(); this.roll = new Spring(); this.back = new Spring(); this.q = []; this.t = 0; this.g = GUNS[0]; this.n = 0; }
  // a shot has just left the muzzle, going along aim
  fire(gun, muzzle, aim, strong = 1) {
    const g = this.g = GUNS[gun], k = g.w * 1.83 * strong; this.up.v += g.up * k; this.back.v += g.back * k; this.side.v += g.up * g.twist * k * rnd(-1, 1); this.roll.v += g.up * g.twist * k * rnd(-1, 1);
    this.q = this.q.filter((p) => p.gun !== gun || p.h); for (const [s, ms, w] of g.hand) this.q.push({ t: this.t + w / 1000, h: 0, s, ms, gun }); for (const [s, ms, w] of g.off) this.q.push({ t: this.t + w / 1000, h: 1, s, ms, gun });
    this.blast(gun, muzzle, aim);
  }
  // Fire leaves the barrel as a tongue along the line of the shot, with a flash where it starts, sparks thrown ahead and
  // smoke rolling after. All of it is drawn with sprites that add light, never a real lamp: a lamp per shot would cost frames.
  blast(gun, p, d) {
    const fx = this.fx, [fl, len, em, sm, ring] = BLAST[gun], n = this.n++; fx.star(p, fl, .05); fx.flash(p, fl * 1.2, 1, .62, .22, .055);
    for (let i = 1; i <= 4; i++) { const f = i / 4; V.copy(p).addScaledVector(d, len * f * f); fx.glow.add({ x: V.x, y: V.y, z: V.z, vx: d.x * 5 * f, vy: d.y * 5 * f, vz: d.z * 5 * f, s0: fl * (.75 - f * .4), s1: fl * (.5 - f * .3), life: .04 + f * .035, r: 1, gr: .8 - f * .35, b: .42 - f * .32, a: .95 }); }
    for (let i = em < 1 ? (n % 2 ? 1 : 0) : em; i > 0; i--) { W.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(.28).add(d).multiplyScalar(rnd(5, 15) * (.6 + fl)); fx.drip(V.copy(p).addScaledVector(d, .05), W, rnd(.004, .011)); }
    for (let i = sm < 1 ? (n % 3 ? 0 : 1) : sm; i > 0; i--) { const c = rnd(.7, .9), u = rnd(.4, 2.6) * (.5 + fl); fx.smoke.add({ x: p.x + d.x * .08, y: p.y + d.y * .08, z: p.z + d.z * .08, vx: d.x * u + rnd(-.3, .3), vy: d.y * u + rnd(.1, .5), vz: d.z * u + rnd(-.3, .3), drag: 4, g: -.35, s0: .04 + fl * .08, s1: fl * rnd(.5, .9), life: rnd(.4, .8) * (.6 + fl * .6), k: 1, r: c, gr: c * .96, b: c * .9, a: .12 + fl * .1 }); }
    if (ring) fx.ring(V.copy(p).addScaledVector(d, .1), fl * 1.1, .12);
  }
  // a pot of size big has just been broken by the player: the other hand feels it land
  kill(big) { this.q.push({ t: this.t + .03, h: 1, s: Math.min(.7, .22 + big * .12), ms: 35 + big * 15, gun: -1 }); }
  update(dt) {
    this.t += dt; const g = this.g, h = Math.min(dt, .02); this.up.step(h, g.w, g.z); this.back.step(h, g.w, g.z); this.side.step(h, g.w * 1.3, g.z); this.roll.step(h, g.w * 1.3, g.z);
    if (this.q.length) this.q = this.q.filter((p) => { if (p.t > this.t) return true; this.pulse(p.h, p.s, p.ms); return false; });
  }
  still() { for (const s of [this.up, this.side, this.roll, this.back]) s.x = s.v = 0; this.q.length = 0; }
  // add the kick to where the gun is drawn. extra: any other tilt of the muzzle (drawing, reloading), in radians
  pose(root, aim, extra = 0) { root.quaternion.multiply(Q.setFromEuler(E.set(Math.max(-.2, this.up.x) + extra, this.side.x, this.roll.x))); const b = Math.max(-.01, this.back.x); root.position.addScaledVector(aim, -b); root.position.y += b * .3; }
}
