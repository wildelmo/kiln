// What the player earns: jars that drop from kills, upgrades to pick between waves, and the boomerang.
import * as THREE from 'three';
import { Geo } from './geo.js';
import { Panel, text, CRM, INK } from './fx.js';
import { PLAYER_Z } from './stage.js';
import { pistolGeo, kettleGeo, mortarGeo } from './gear.js';
import { ART } from './art.js';
const rnd = (a, b) => a + Math.random() * (b - a), PI = Math.PI, A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

export const DROPS = {
  kettle: { name: 'KETTLE GUN', tip: 'Hold the trigger down', col: '#e8872a', gun: 2, w: 3 },
  mortar: { name: 'JAR CANNON', tip: 'Six big bangs', col: '#1f8a5a', gun: 3, w: 3 },
  fan: { name: 'TRIPLE SHOT', tip: 'Three bullets at once', col: '#c22a14', time: 15, w: 2 },
  trio: { name: 'THREE BOOMERANGS', tip: 'Always charged', col: '#1230a4', time: 18, w: 2 },
  shield: { name: 'SHIELD', tip: 'Soaks up two hits', col: '#5fb4e8', w: 1.5 },
  slow: { name: 'SLOW TIME', tip: 'For them, not for you', col: '#7a4fc0', time: 7, w: 2 },
  heart: { name: 'EXTRA LIFE', tip: '', col: '#f2a531', w: 0 },
};
export const PERKS = {
  tank: { name: 'BIGGER TANK', tip: 'More shots before reloading', col: '#1230a4', max: 3 },
  hot: { name: 'HOTTER GLAZE', tip: 'Every bullet hits harder', col: '#c22a14', max: 3 },
  quick: { name: 'QUICK HANDS', tip: 'Shoot and reload faster', col: '#e8872a', max: 2 },
  wide: { name: 'WIDER THROW', tip: 'Boomerang hits one more, and harder', col: '#1f8a5a', max: 2 },
  spin: { name: 'QUICK CHARGE', tip: 'The boomerang charges twice as fast', col: '#7a4fc0', max: 1 },
  twin: { name: 'SECOND BOOMERANG', tip: 'Throw two at once', col: '#5fb4e8', max: 1 },
  life: { name: 'THICKER CLAY', tip: 'One more life, and full health', col: '#f2a531', max: 2 },
  luck: { name: 'LUCKY KILN', tip: 'Power-ups drop sooner', col: '#7a4fc0', max: 2 },
  pop: { name: 'SHRAPNEL', tip: 'Some broken pots blow up others', col: '#6d1512', max: 2 },
};

export class Bonus {
  constructor(g) { this.g = g; this.perks = {}; this.jars = []; this.time = {}; this.rangs = [0, 1, 2].map((i) => ({ i, st: 'held', p: new THREE.Vector3(), v: new THREE.Vector3(), spin: 0, hits: new Set() })); this.hand = new THREE.Vector3(-.25, 1.1, PLAYER_Z - .3); this.reset(); }
  reset() { this.perks = {}; this.meter = 3; this.last = ''; this.first = true; this.pops = 0; this.charge = 1; this.clear(); }
  clear() { this.jars = []; this.time = {}; this.shield = 0; for (const r of this.rangs) { r.st = 'held'; r.hits.clear(); } }
  n(k) { return this.perks[k] || 0; }
  on(k) { return (this.time[k] || 0) > 0; }
  get arms() { return this.on('trio') ? 3 : this.n('twin') ? 2 : 1; }

  // ---- drops
  kill(c, at) {
    if (this.g.state !== 'play') return; this.meter += { crab: 1, swift: 1, hound: 1.4, heron: 1.8, bull: 3, plate: .3, cup: 1, urn: 1.8, doll: .5, lob: 2.2 }[c.kind] || 0;
    if (this.n('pop') && c.kind !== 'plate' && ++this.pops >= 6 - this.n('pop') * 2) { this.pops = 0; this.g.blast(at.clone(), 2.6, true); }
    if (this.meter < 11 - this.n('luck') * 2.2 || this.jars.length) return; this.meter = 0; const hp = this.g.player.hp;
    let k = hp <= 2 && Math.random() < .55 ? 'heart' : this.first ? 'kettle' : ''; this.first = false;
    if (!k) { const pool = Object.keys(DROPS).filter((d) => d !== this.last && !this.on(d)); let r = Math.random() * pool.reduce((s, d) => s + DROPS[d].w, 0); k = pool.find((d) => (r -= DROPS[d].w) < 0) || 'fan'; }
    this.last = k; this.put(k, DROPS[k], at, A.set(Math.max(-2.3, Math.min(2.3, at.x * .4)), rnd(1.5, 2.1), PLAYER_Z - rnd(3.6, 4.4)), 11);
  }
  // the boomerang is earned: landed shots, dodges, cracked attacks and returned bombs fill it
  gain(x) { if (this.charge >= 1) return; this.charge = Math.min(1, this.charge + x * (1 + this.n('spin'))); if (this.charge >= 1) { this.g.audio.grab(); this.g.ui.caught?.(); } }
  gift(at) { const pool = ['kettle', 'mortar', 'fan', 'shield', 'slow'].filter((d) => d !== this.last && !this.on(d)), k = pool[(Math.random() * pool.length) | 0]; this.last = k; this.put(k, DROPS[k], at, A.set(at.x * .4, 1.8, PLAYER_Z - 3.8), 12); }
  put(k, d, from, to, life, perk) { this.jars.push({ k, d, p: from.clone(), to: to.clone(), t: 0, life, perk, r: .24 }); this.g.audio.sting('drop'); }
  // three upgrades to choose from. Shooting one takes it, and the other two fall
  offer() {
    const pool = Object.keys(PERKS).filter((k) => this.n(k) < PERKS[k].max), pick = []; while (pick.length < 3 && pool.length) pick.push(pool.splice((Math.random() * pool.length) | 0, 1)[0]); if (!pick.length) return false;
    this.jars = []; pick.forEach((k, i) => this.put(k, PERKS[k], A.set((i - (pick.length - 1) / 2) * 1.5, -.6, PLAYER_Z - 3.6), B.set((i - (pick.length - 1) / 2) * 1.5, 1.25, PLAYER_Z - 3.5), 16, true)); this.g.ui.banner('PICK ONE', 'Shoot the upgrade you want to keep', 4); return true;
  }
  choosing() { return this.jars.some((j) => j.perk); }
  take(j) {
    const g = this.g; if (!this.jars.includes(j)) return; g.fx.burst(j.p, 22, 4, .03); g.fx.flash(j.p, 1.8, 1, .7, .3, .3); g.fx.ring(j.p, 1.4); g.audio.shatter(j.p, .9); g.audio.sting('up'); g.ui.rumble?.(.6);
    g.ui.pop(j.p.clone().setY(j.p.y + .35), j.d.name + '!', '#ffc04a', 1.7);
    if (j.perk) { this.perks[j.k] = this.n(j.k) + 1; this.jars = []; if (j.k === 'life') g.player.hp = g.maxHp; g.ui.onPerk?.(j.k); return; }
    this.jars.splice(this.jars.indexOf(j), 1); if (j.d.time) this.time[j.k] = j.d.time; if (j.d.gun) g.ui.arm?.(j.d.gun); if (j.k === 'shield') this.shield = 2; if (j.k === 'heart') g.player.hp = Math.min(g.maxHp + 1, g.player.hp + 1);
  }
  // nearest jar along a shot
  struck(o, d, len, pad = .1) { let b = null, bt = len; for (const j of this.jars) { if (j.t < .35) continue; const t = Math.max(0, Math.min(len, A.copy(j.p).sub(o).dot(d))); if (t <= bt && B.copy(o).addScaledVector(d, t).distanceTo(j.p) < j.r + pad) { b = j; bt = t; } } return b && { j: b, t: bt }; }

  // ---- boomerang: always there, always comes back
  ready() { return this.rangs[0].st === 'held'; }
  toss(dir) {
    if (!this.ready()) return false; const g = this.g, n = this.arms; let sent = 0; if (this.charge < 1) { g.audio.dry(); return false; }
    for (let i = 0; i < n; i++) { const r = this.rangs[i]; if (r.st !== 'held') continue; const a = (n === 2 ? [-.14, .14] : [0, -.3, .3])[i]; r.st = 'out'; r.t = 0; r.left = 2 + this.n('wide'); r.hits.clear(); r.p.copy(this.hand); r.v.copy(dir).applyAxisAngle(UP, a).normalize().multiplyScalar(19); r.side = i % 2 ? 1 : -1; r.tgt = this.seek(r, r.v, .55, 17); r.tt = 0; sent++; }
    if (sent) { g.audio.toss(this.hand); this.charge = this.on('trio') ? 1 : 0; } return sent > 0;
  }
  aimOf(x) { if (x.p && !x.r?.parts) return A.copy(x.p); const q = x.core(); return A.copy(q.d.c).applyMatrix4(q.o.matrixWorld); }
  // solid blue pots first, then whatever is closest to the line of the throw
  seek(r, dir, cone, far) {
    const g = this.g, d = B.copy(dir).normalize().clone(); let best = 1e9, tgt = null; const taken = this.rangs.filter((x) => x !== r && x.st === 'out').map((x) => x.tgt);
    for (const x of [...g.cs, ...g.gobs, ...g.hearts, ...this.jars.filter((j) => !j.perk)]) { if (x.dead || r.hits.has(x) || x.kind === 'grip' && !x.r.parts.some((q) => q.alive)) continue; const v = this.aimOf(x).sub(r.p), l = v.length(); if (l > far) continue; const a = v.angleTo(d); if (a > cone) continue; const s = a * 6 + l * .12 - (x.glaze > 0 ? 2.5 : 0) + (taken.includes(x) ? 2 : 0); if (s < best) { best = s; tgt = x; } } return tgt;
  }
  gone(x) { const g = this.g; return !x || x.dead || !(g.cs.includes(x) || g.gobs.includes(x) || g.hearts.includes(x) || this.jars.includes(x)); }
  fly(r, dt) {
    const g = this.g; r.t += dt; r.tt += dt; r.spin += dt * 26; const back = r.st === 'back';
    if (back) { B.copy(this.hand).sub(r.p); const l = B.length(), sp = 16 + r.t * 9; if (l < Math.max(.3, sp * dt * 1.2) || r.t > 5) { r.st = 'held'; g.audio.grab(); g.ui.caught?.(); return; } r.v.lerp(B.multiplyScalar(sp / l), Math.min(1, dt * (5 + r.t * 9))); }
    else {
      if (this.gone(r.tgt) || r.tt > 1) { if (r.tgt) r.hits.add(r.tgt); r.tgt = r.left > 0 ? this.seek(r, r.v, r.hits.size ? 2.4 : .5, r.hits.size ? 7 : 14) : null; r.tt = 0; }
      if (r.tgt) { this.aimOf(r.tgt).sub(r.p).normalize().multiplyScalar(19); r.v.lerp(A, Math.min(1, dt * 11)); } else r.v.applyAxisAngle(UP, r.side * dt * 1.6);
      if (r.t > 2.4 || r.left <= 0 || (!r.tgt && (r.t > .6 || r.hits.size))) { r.st = 'back'; r.t = 0; for (const x of [...r.hits]) if (x.s?.boss) r.hits.delete(x); }
    }
    const len = r.v.length() * dt, dir = B.copy(r.v).normalize().clone();
    if (Math.random() < dt * 60) g.fx.glow.add({ x: r.p.x, y: r.p.y, z: r.p.z, s0: .16, s1: .02, life: .28, r: .45, gr: .7, b: 1, a: .5 });
    for (const list of [g.gobs, g.hearts]) for (const b of [...list]) if (B.copy(b.p).sub(r.p).length() < .55 + len) { if (b.bomb) { if (!r.hits.has(b)) { r.hits.add(b); g.swat(b); } continue; } list.splice(list.indexOf(b), 1); r.hits.add(b); g.fx.burst(b.p, 14, 3); g.fx.flash(b.p, 1); g.audio.hit(b.p, 5); g.score(60, b.p); }
    const j = this.struck(r.p, dir, len, .3); if (j && !j.j.perk) this.take(j.j);
    for (const c of g.cs) { if (c.dead || r.hits.has(c)) continue; const h = c.hit(r.p, dir, Math.max(.05, len), .3); if (!h) continue; r.hits.add(c); r.left--; const pt = r.p.clone().addScaledVector(dir, h.t); g.fx.star(pt, .8, .12); g.fx.burst(pt, 8, 3); g.audio.shatter(pt, .6); const was = c.glaze > 0; c.damage(c.s.boss ? h.q : c.core(), 4 + this.n('wide') * 2, pt, dir, 'rang'); if (!was) g.score(40, null); if (r.st === 'out') r.tt = 9; break; }
    r.p.addScaledVector(r.v, dt);
  }
  update(dt, live) {
    for (const r of this.rangs) if (r.st !== 'held') this.fly(r, dt); if (!live) return;
    for (const k in this.time) if (this.time[k] > 0) this.time[k] -= dt; if (this.on('trio')) this.charge = 1; else this.gain(dt * .012);
    for (const j of [...this.jars]) { j.t += dt; j.p.lerp(A.copy(j.to).setY(j.to.y + Math.sin(j.t * 2.2) * .07), Math.min(1, dt * 3.2)); if (j.t > .5 && !j.perk && j.p.distanceTo(this.hand) < .45) this.take(j); else if (j.t > j.life) { if (j.perk) { this.take(j); break; } this.jars.splice(this.jars.indexOf(j), 1); } }
  }
}

function rangGeo() { // a bent, flattened, glazed wing
  const g = new Geo(); g.mat({ body: '#fdf6e6', glaze: '#1230a4', rough: .2, uvs: 7, gold: .5 }).at(0, 0, 0, 0, 0, 0, [1, .30, 1]);
  g.tube([[-.200, 0, .100, .014], [-.150, 0, .070, .030], [-.075, 0, .012, .037], [0, 0, -.028, .040], [.075, 0, .012, .037], [.150, 0, .070, .030], [.200, 0, .100, .014]], { seg: 16, sub: 44, d: (t) => { const x = Math.abs(t - .5) * 2; return Math.max((x - .80) * 14, (.13 - x) * 14, x > .25 && x < .68 ? Math.sin(x * 58) * .6 : -1); } }).end();
  g.mat({ body: '#c08a34', metal: 1, rough: .28, uvs: 6 }); for (const s of [-1, 1]) g.at(s * .150, 0, .070, 0, s * -.65, PI / 2, [.38, 1, 1.0]).lathe([[.030, -.010], [.034, 0], [.030, .010]], { seg: 16, smooth: 6 }).end(); return g.build();
}
function jarGeo(col) { const g = new Geo(); g.mat({ body: '#fdf6e6', glaze: col, rough: .18, uvs: 5, gold: .4 }).lathe([[0, -.16], [.07, -.16], [.075, -.145], [.06, -.13], [.12, -.05], [.135, .03], [.10, .10], [.055, .13], [.055, .16], [.075, .175], [.06, .18], [.04, .15], [0, .14]], { seg: 26, smooth: 22, d: (a, y) => (.055 - Math.abs(y - .02)) * 60 }); for (const s of [-1, 1]) g.tube([[s * .06, .15, 0, .012], [s * .15, .14, 0, .012], [s * .165, .06, 0, .012], [s * .125, .0, 0, .012]], { seg: 8, sub: 14 }); return g.build(); }

// ---- everything above, drawn
export class BonusView {
  constructor(scene, mat, bonus) {
    this.b = bonus; this.mat = mat; const GA = this.GA = ART.gear || null, rg = GA ? GA.g.rang : rangGeo(), add = (o) => { o.frustumCulled = false; o.visible = false; scene.add(o); return o; }; this.rangs = bonus.rangs.map(() => add(new THREE.Mesh(rg, GA ? GA.gm : mat))); this.jm = {}; this.geos = {};
    this.wares = [0, 1, 2].map(() => add(GA ? new THREE.Mesh(GA.g.jar, this.jarMat('#f2a531')) : new THREE.Mesh(jarGeo('#f2a531'), mat)));
    const halo = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color() } }, vertexShader: 'varying vec3 n,w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: 'precision highp float;varying vec3 n,w;uniform vec3 c;void main(){float f=pow(1.-abs(dot(normalize(cameraPosition-w),normalize(n))),2.2);gl_FragColor=vec4(mix(c,vec3(1.),f*.5)*(.12+f*.95),1.);}' });
    this.wareH = this.wares.map(() => { const h = add(new THREE.Mesh(new THREE.SphereGeometry(.27, 20, 14), halo.clone())); h.renderOrder = 11; h.material.uniforms.c.value.set('#f2a531'); return h; });
    this.ready = add(new THREE.Mesh(new THREE.SphereGeometry(.27, 20, 14), halo.clone())); this.ready.renderOrder = 11; this.ready.material.uniforms.c.value.set('#8fc0ff');
    this.slots = [0, 1, 2].map(() => { const m = add(new THREE.Mesh(this.geo('heart'), mat)), h = add(new THREE.Mesh(new THREE.SphereGeometry(.27, 24, 16), halo.clone())), l = new Panel(scene, 1.4, .42, 300, 32); h.renderOrder = 11; l.m.visible = false; return { m, h, l }; });
  }
  jarMat(col) { return (this.jm[col] ||= this.GA.jar(new THREE.Color(col).convertSRGBToLinear())); }
  // new art: the pistol, boomerang and jars come from the baked gear set; the later levels' guns keep their old models for now
  look(k) { const G = this.GA; if (!G || k === 'kettle' || k === 'mortar') return [this.geo(k), this.mat]; return k === 'fan' ? [G.g.pistol, G.gm] : k === 'trio' || k === 'twin' || k === 'wide' ? [G.g.rang, G.gm] : [G.g.jar, this.jarMat((DROPS[k] || PERKS[k]).col)]; }
  geo(k) { return (this.geos[k] ||= k === 'kettle' ? kettleGeo() : k === 'mortar' ? mortarGeo() : k === 'fan' ? pistolGeo() : k === 'trio' || k === 'twin' || k === 'wide' ? rangGeo() : jarGeo((DROPS[k] || PERKS[k]).col)); }
  warm() { for (const k of [...Object.keys(DROPS), ...Object.keys(PERKS)]) this.geo(k); }
  update(head, handQ, show, t) {
    this.b.rangs.forEach((r, i) => { const m = this.rangs[i]; m.visible = show && (r.st !== 'held' || i < this.b.arms); if (!m.visible) return; if (r.st === 'held') { m.position.copy(this.b.hand).addScaledVector(A.set(0, 1, 0).applyQuaternion(handQ), i * .022); m.quaternion.copy(handQ).multiply(Q.setFromAxisAngle(A.set(0, 0, 1), PI / 2)); m.scale.setScalar(.5 + .35 * this.b.charge); } else { m.position.copy(r.p); m.quaternion.setFromAxisAngle(UP, r.spin); m.scale.setScalar(1.7); } });
    const full = show && this.b.charge >= 1 && this.b.rangs[0].st === 'held' && this.b.g.state === 'play'; this.ready.visible = full; if (full) { this.ready.position.copy(this.b.hand); this.ready.scale.setScalar(.31 + Math.sin(t * 6) * .03); }
    this.wares.forEach((m, i) => { const w = this.b.g.wares[i]; m.visible = show && !!w && w.st !== 'lost'; if (m.visible) { m.position.copy(w.p); m.rotation.set(0, t * .8 + i, w.st === 'held' ? .25 : 0); m.scale.setScalar(1.25); } const hl = this.wareH[i]; hl.visible = m.visible; if (hl.visible) { hl.position.copy(w.p); hl.scale.setScalar(1 + Math.sin(t * 3 + i) * .05); } });
    this.slots.forEach((s, i) => { const j = this.b.jars[i], on = show && !!j; s.m.visible = s.h.visible = s.l.m.visible = on; if (!on) return; const blink = !j.perk && j.life - j.t < 2.5 && Math.sin(j.t * 16) < -.2; [s.m.geometry, s.m.material] = this.look(j.k); const big = ['kettle', 'mortar', 'fan', 'trio', 'twin', 'wide'].includes(j.k) ? 1.25 : 1; s.m.scale.setScalar(big); s.m.position.copy(j.p); s.m.rotation.set(.15, t * 1.4 + i, 0); s.m.visible = !blink; s.h.position.copy(j.p); s.h.scale.setScalar(1 + Math.sin(t * 4 + i) * .04); s.h.material.uniforms.c.value.set(j.d.col);
      s.l.draw(j.d.name + this.b.n(j.k), (g, w, h) => { text(g, j.d.name, w / 2, h * .32, h * .42, { max: w * .96 }); if (j.d.tip) text(g, j.d.tip, w / 2, h * .76, h * .24, { fill: '#ffd27a', lw: .32, max: w * .96 }); }); s.l.m.position.copy(j.p); s.l.m.position.y += .46; s.l.m.lookAt(head); });
  }
}
