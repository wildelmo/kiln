// THE LINE: an experiment in not standing still. You ride a hanging deck along a pipe rail from the harbour, across the
// channel, up the face of the island and round to the foot of the kneeling giant. The fights come from every side, from
// above and from below, and parts of the world can be shot down on whatever stands under them.
//
// How it works: the player never moves. As on the lift in the drying racks, the deck stays at the origin and the world is
// carried past it, here in all three directions. Everything the game already knows (creatures on deck, shots, shards)
// keeps living in the deck's frame; things that belong to the world are "anchored": each frame they place themselves at
// their spot in the world minus where the deck has got to.
//
// Comfort rules, kept everywhere in this file:
//   - the deck only ever translates. It never turns, tilts, bobs or shakes
//   - one slow cruising speed, eased in and out; slow motion and hits never change how fast the world goes by
//   - bends are wide and the rail ahead is always in view, so the motion can be read before it happens
//   - gunwale, ropes and the carriage overhead stay still around you the whole time
import * as THREE from 'three';
import { Geo, ss, lerp, spline } from './geo.js';
import { ceramic, U } from './shader.js';
import { rng } from './textures.js';
import { STAGE, PLAYER_Z } from './stage.js';
import { LEVELS } from './levels.js';
import { PLACES } from './places.js';
import { SPECIES } from './pots.js';
import { BRAINS } from './bosses.js';
import { ART } from './art.js';

const TAU = Math.PI * 2, CREAM = '#e9e0cc', COBALT = '#0f2fa6', TERRA = '#8f3f22', BRASS = '#c08a34', GOLD = '#ffc04a', WOOD = ['#b3a084', '#a3906f', '#c2b196', '#93815f'];
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), T1 = V(), T2 = V(), T3 = V();
const HANG = 8.4;                // the rail runs this far above the deck
const CRUISE = 1.7, ACC = .34;   // metres a second, and how gently it gets there

// ---------------------------------------------------------------- the deck: a long dish, narrow enough to look down from
// |x/DA|^n + |(z-DZ)/DB|^n < 1. You stand near the stern (z = 3.4): two steps from either side, eleven metres of deck ahead.
const DA = 2.35, DB = 5.5, DZ = -.5, DN = 2.6;
const onDeck = (x, z) => Math.abs(x / DA) ** DN + Math.abs((z - DZ) / DB) ** DN < 1;
const edge = (t, k = 1) => { const c = Math.cos(t), s = Math.sin(t); return [DA * k * Math.sign(c) * Math.abs(c) ** (2 / DN), DZ + DB * k * Math.sign(s) * Math.abs(s) ** (2 / DN)]; };
const TOP = HANG - 2.2, MAST = 3.3;   // height of the carriage's ring, and of the goalpost at the stern
// what a crab can come down: the two bow ropes from the carriage, the two stern posts from their beam
const ROPES = [[-1.75, -3.6], [1.75, -3.6], [-1.15, 4.65], [1.15, 4.65]].map(([x, z]) => ({ foot: V(x, 0, z), top: z < 0 ? V(Math.sign(x) * .8, TOP, -.75) : V(x, MAST, z) }));

// ---------------------------------------------------------------- the route, in the island's own coordinates
// x, y, z of the deck. North across the channel, up beside the lava fall and over the first rim, east along the wall of
// the second terrace (broadside on: the deck never turns), and in under the giant.
const WAY = [[0, .9, 0], [.15, 1.2, -4.5], [.2, 2.4, -12], [-.6, 4.4, -23], [1.6, 6.3, -34], [6.5, 9.4, -45], [13, 14.6, -55.5], [21, 19.8, -64.5], [30, 24, -72], [42, 26.6, -77.5], [54, 28.6, -81.5], [66, 31, -83.5], [78, 33.8, -83.5], [87, 36, -84.2], [92, 36.6, -85.8]];
const PATH = (() => { const n = 900, raw = spline(WAY, n).map((p) => V(...p)), len = [0]; for (let i = 1; i <= n; i++) len.push(len[i - 1] + raw[i].distanceTo(raw[i - 1]));
  const L = len[n], step = .25, pts = []; let k = 0; for (let s = 0; s <= L; s += step) { while (k < n - 1 && len[k + 1] < s) k++; pts.push(raw[k].clone().lerp(raw[k + 1], (s - len[k]) / Math.max(1e-6, len[k + 1] - len[k]))); } pts.push(raw[n].clone());
  return { pts, step, len: (pts.length - 1) * step }; })();
export const at = (s, out = V()) => { const f = clamp(s, 0, PATH.len) / PATH.step, i = Math.min(PATH.pts.length - 2, f | 0); return out.copy(PATH.pts[i]).lerp(PATH.pts[i + 1], f - i); };
// how far along the route the deck is when it is level with a place
const along = (x, z) => { let b = 0, bd = 1e9; PATH.pts.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; b = i; } }); return b * PATH.step; };
const heading = (s) => at(Math.min(PATH.len, s + 1)).sub(at(Math.max(0, s - 1))).setY(0).normalize();
// a spot beside the route: s metres along it, off metres to the right of the way it is heading (left if negative), dy above the deck there
const beside = (s, off, dy = 0, fwd = 0) => { const p = at(s), d = heading(s); return V(p.x - d.z * off + d.x * fwd, p.y + dy, p.z + d.x * off + d.z * fwd); };
// height of what lies under a spot: the sea, or the top of one of the island's cups (x, z, radius, top: see world.js)
const CUPS = [[34, -128, 58, 16], [40, -134, 45, 31], [44, -138, 32, 44], [42, -140, 19, 51], [72, -96, 24, 18], [92, -118, 25, 36], [96, -58, 26, 22], [70, -30, 18, 13], [56, -78, 13, 7], [-14, -104, 21, 12], [2, -88, 13, 6]];
function ground(x, z) { let h = -.6; for (const [cx, cz, r, top] of CUPS) if ((x - cx) ** 2 + (z - cz) ** 2 < (r - 1.5) ** 2) h = Math.max(h, top - .6); return h; }

// ---------------------------------------------------------------- state
export const RIDE = { s: 0, v: 0, want: 0, P: at(0), dP: V(), len: PATH.len, at, along, beside, G: null, L: null, home: null, cue: 0, hold: 0, holding: 0, ht: 0, act: 0, calm: 0 };
const P = RIDE.P;
// a spot in the world, as the deck sees it right now
const seen = (w, out) => out.copy(w).sub(P);

// ---------------------------------------------------------------- building blocks
const mats = {}; const mat = (k) => (mats[k] ||= ceramic({ near: { FOGGED: 1, SHADOWED: 1 }, far: { FOGGED: 1 } }[k]));
const mesh = (g, k = 'near') => { const m = new THREE.Mesh(g.isBufferGeometry ? g : g.build(), mat(k)); m.matrixAutoUpdate = false; m.updateMatrix(); m.renderOrder = 3; return m; };
// a squared timber or block; the grain runs along its longest side
function box(g, w, h, d, x, y, z, body, { rough = .92, k = .5, glaze = COBALT, d: dr = -9, ry = 0, rz = 0, rx = 0, ao = 1 } = {}) {
  g.mat({ body, glaze, rough, uvs: 1, d: dr, ao }).at(x, y, z, rx, ry, rz); const D = [w / 2, h / 2, d / 2], L = D.indexOf(Math.max(...D));
  for (const [n, u, v] of [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]]) {
    g.grid(1, 1, (a, b) => [0, 1, 2].map((i) => (n[i] + u[i] * (a * 2 - 1) + v[i] * (b * 2 - 1)) * D[i]), { uv: (a, b, p) => { const al = p[L] + x + z, i = [0, 1, 2].filter((q) => q !== L && !n[q])[0] ?? (L + 1) % 3; return [al * k * .22 + y * .37, p[i] * k * 2.4 + x * .3 + z * .21]; } });
  }
  g.end();
}
// one thrown jar, standing on the origin
function jar(g, r, h, seed, { body = CREAM, glaze = COBALT, rough = .34, gold = .3, hot, plain, seg = 20, smooth = 16 } = {}) {
  const R = rng(seed), ph = R() * 6, k = R(); g.mat({ body, glaze, rough, uvs: .6, gold }).at(0, 0, 0, 0, R() * 6);
  g.lathe(k < .5 ? [[r * .62, 0], [r * .7, h * .05], [r, h * .32], [r * .96, h * .62], [r * .6, h * .86], [r * .56, h * .93], [r * .7, h]] : [[r * .7, 0], [r * .74, h * .06], [r * .58, h * .16], [r * .9, h * .5], [r * .98, h * .72], [r * .66, h * .92], [r * .72, h]], { seg, smooth, hot, d: plain ? undefined : (a, y) => (y - h * (.55 + .12 * Math.sin(a * 3 + ph))) / (h * .12), ao: (a, y) => lerp(.72, 1, ss(0, h * .2, y)) }).end();
}
// a column of pots standing on each other, the way everything tall is built here
function column(g, x, y0, z, y1, r, seed) { const R = rng(seed); let y = y0, i = 0; while (y < y1 - .5) { const h = Math.min(y1 - y, r * (2.6 + R() * 1.6)); g.at(x, y, z); jar(g, r * (.92 + R() * .16), h, seed * 13 + i++, { seg: 11, smooth: 7 }); g.end(); y += h; } }
// a dish on a column: somewhere for a thing to stand, at any height
function pad(g, w, r, seed) {
  column(g, w.x, ground(w.x, w.z) - 3, w.z, w.y - .3, Math.min(1.05, r * .55), seed);
  g.mat({ body: CREAM, glaze: COBALT, rough: .3, uvs: .6, gold: .4 }).at(w.x, w.y, w.z).lathe([[.05, -.66], [r * .4, -.62], [r * .86, -.36], [r, -.1], [r * .98, 0], [.05, 0]], { seg: 26, smooth: 10, d: (a, y) => (y + .3) * 6 + Math.sin(a * 9) }).end();
}
// a plank shelf from a to b on two columns
function shelf(g, a, b, wid, seed) {
  const L = Math.hypot(b.x - a.x, b.z - a.z), ry = Math.atan2(b.x - a.x, b.z - a.z), R = rng(seed), n = Math.round(wid / .5);
  g.at(a.x, a.y, a.z, 0, ry); for (let i = 0; i < n; i++) box(g, wid / n - .03, .14, L + 2.4, (i + .5) * wid / n - wid / 2, -.07, L / 2, WOOD[(R() * 4) | 0], { k: .8 }); for (const z of [0, L / 2, L]) box(g, wid + .5, .26, .3, 0, -.27, z, '#7a5230'); g.end();
  for (const t of [.12, .88]) { const x = lerp(a.x, b.x, t), z = lerp(a.z, b.z, t); column(g, x, ground(x, z) - 3, z, a.y - .4, 1.0, seed * 7 + t * 10); }
}

// ---------------------------------------------------------------- the deck you stand on, and what it hangs from
function deck() {
  const fixed = new THREE.Group(), R = rng(5); let g = new Geo(); const NP = 11, w = DA * 2 / NP, half = (x) => DB * (1 - Math.min(.9995, Math.abs(x / DA)) ** DN) ** (1 / DN);
  for (let i = 0; i < NP; i++) { const x0 = -DA + i * w, x1 = x0 + w; g.mat({ body: WOOD[(R() * 4) | 0], rough: .9, uvs: 1 }).grid(1, 8, (a, b) => { const x = a ? x1 - .012 : x0 + .012, L = half(a ? x1 : x0); return [x, -.003 * (i % 3), DZ + lerp(-L, L, b)]; }, { uv: (a, b, p) => [p[2] * .176 + i * .37, p[0] * 1.9 + i * .21], flip: true }); }
  g.mat({ body: '#2a2218', rough: 1, uvs: 1 }).grid(40, 3, (u, v) => { const [x, z] = edge(u * TAU, 1 - v * .999); return [x, -.03, z]; }, { wrap: true, flip: true });
  // the gunwale: a rolled rim, and the glazed hull falling away under it
  g.mat({ body: CREAM, glaze: COBALT, rough: .3, uvs: .7, gold: .5 }).tube(Array.from({ length: 73 }, (_, i) => { const [x, z] = edge(i / 72 * TAU + Math.PI / 2, 1.0); return [x, .05, z, .12]; }), { seg: 8, sub: 216, cap: false, d: (t) => Math.sin(t * TAU * 34) * 3 });
  g.mat({ body: CREAM, glaze: COBALT, rough: .3, uvs: .5, gold: .3 }).grid(96, 3, (u, v) => { const [x, z] = edge(u * TAU, lerp(1.035, .78, v * v)); return [x, lerp(.06, -.62, v), z]; }, { wrap: true, attr: (u, v) => ({ d: (v - .42) * 5 + Math.sin(u * TAU * 12) * .8 }) });
  // a rope rail round the stern half, where you stand; the bow is left open for whatever comes aboard
  const rail = []; for (let i = 0; i <= 14; i++) { const t = -.42 + i / 14 * (Math.PI + .84), [x, z] = edge(t, .975); rail.push([x, .92, z]); g.mat({ body: CREAM, glaze: COBALT, rough: .34, uvs: 2, gold: .3 }).at(x, 0, z).lathe([[.07, 0], [.05, .1], [.035, .5], [.05, .8], [.03, .86], [.06, .92], [0, .97]], { seg: 8, smooth: 6, d: (a, y) => (y - .55) * 9 }).end(); }
  g.mat({ body: '#cbbb9d', rough: .95, uvs: 6 }).tube(rail.map((p, i) => [p[0], p[1] - (i % 1 ? .04 : 0), p[2], .022]), { seg: 5, sub: 84, cap: false });
  const floor = mesh(g); fixed.add(floor);
  // four ropes up to a spreader ring, a bell-shaped carriage above it, and the wheel that rides the rail
  g = new Geo();
  // (the stern ropes go up from a goalpost behind your shoulders, so that nothing slants across the view to either side)
  for (const r of ROPES) { const f = r.foot, t = r.top, aft = f.z > 0; if (aft) { box(g, .11, MAST, .11, f.x, MAST / 2, f.z, '#a3906f'); g.mat({ body: '#cbbb9d', rough: .95, uvs: 5 }).tube([[f.x * .9, MAST, f.z, .05], [lerp(f.x, Math.sign(f.x) * .8, .5), lerp(MAST, TOP, .5), lerp(f.z, .95, .5), .05], [Math.sign(f.x) * .8, TOP, .95, .05]], { seg: 6, sub: 10 }); }
    else g.mat({ body: '#cbbb9d', rough: .95, uvs: 5 }).tube([[f.x, -.05, f.z, .05], [lerp(f.x, t.x, .5), TOP * .5, lerp(f.z, t.z, .5), .05], [t.x, TOP, t.z, .05]], { seg: 6, sub: 12 });
    g.mat({ body: BRASS, metal: 1, rough: .3, uvs: 5 }).at(f.x, 0, f.z).lathe([[.17, 0], [.17, .05], [.09, .1], [.08, .26], [0, .28]], { seg: 12, smooth: 8 }).end(); }
  box(g, 2.7, .14, .14, 0, MAST, 4.65, '#a3906f');
  g.mat({ body: '#8a6038', rough: .9, uvs: .9 }).at(0, TOP, .1).tube(Array.from({ length: 13 }, (_, i) => [Math.cos(i / 12 * TAU) * 1.2, 0, Math.sin(i / 12 * TAU) * 1.25, .11]), { seg: 7, sub: 36, cap: false }).end();
  g.mat({ body: CREAM, glaze: COBALT, rough: .3, uvs: .8, gold: .5 }).at(0, TOP - .2, .1).lathe([[1.1, 0], [1.16, .1], [.9, .45], [.5, .9], [.34, 1.35], [.4, 1.5], [.26, 1.6], [.2, 1.95]], { seg: 28, smooth: 22, d: (a, y) => (y - .5) / .3 + Math.sin(a * 6) * .4 }).end();
  g.mat({ body: BRASS, metal: 1, rough: .3, uvs: 2 }).at(0, HANG - .42, .1).ball(.34, { seg: 14, rows: 9 }).end();
  const rig = mesh(g); fixed.add(rig);
  return { fixed, casters: [floor, rig] };
}

// ---------------------------------------------------------------- the rail and what holds it up
// gallows: a column of pots beside the route with an arm out over the rail. side: -1 left of the way you are heading, 1 right
const POSTS = [[16, -1], [36, -1], [60, -1], [84, 1], [108, 1], [131, 1], [PATH.len - .4, 1]].map(([s, side]) => { const p = at(s), d = heading(s), off = 7, nx = d.z * side, nz = -d.x * side, x = p.x - nx * off, z = p.z - nz * off, top = p.y + HANG + 1.5; return { s, side, x, z, top, nx, nz, off, arm: V(x + nx * off * .5, top + .36, z + nz * off * .5) }; });
function rail(home, casters) {
  const N = Math.ceil(PATH.len / 30);
  for (let c = 0; c < N; c++) { // the pipe itself, in lengths, with a gilt collar every few metres
    const g = new Geo(), s0 = c * PATH.len / N, s1 = (c + 1) * PATH.len / N, pts = []; for (let i = 0; i <= 12; i++) { const p = at(lerp(s0, s1, i / 12)); pts.push([p.x, p.y + HANG, p.z, .15]); }
    g.mat({ body: CREAM, glaze: COBALT, rough: .3, uvs: .6, gold: .3 }).tube(pts, { seg: 8, sub: 40, cap: false, d: (t) => Math.sin(t * 40) * 3 });
    for (let s = Math.ceil(s0 / 5) * 5; s < s1; s += 5) { const p = at(s), q = at(s + .5).sub(p).normalize(); g.mat({ body: BRASS, metal: 1, rough: .3, uvs: 2 }).at(p.x, p.y + HANG, p.z, 0, Math.atan2(q.x, q.z), 0).at(0, 0, 0, Math.PI / 2 - Math.asin(q.y)).lathe([[.19, -.14], [.23, -.1], [.23, .1], [.19, .14]], { seg: 10 }).end().end(); }
    const m = mesh(g); home.add(m); casters.push(m);
  }
  for (const q of POSTS) { const g = new Geo(); column(g, q.x, ground(q.x, q.z) - 3, q.z, q.top, 1.05, q.s * 7 + 3);
    g.at(q.x, q.top, q.z, 0, Math.atan2(-q.nz, q.nx)); box(g, q.off + 1.2, .5, .5, (q.off + 1.2) / 2 - .6, .1, 0, '#8a6038'); box(g, 4.2, .34, .34, 1.8, -1.6, 0, '#7a5230', { rz: .78 });
    g.mat({ body: '#cbbb9d', rough: .95, uvs: 5 }).tube([[q.off, 0, 0, .05], [q.off, -.7, 0, .05], [q.off, -1.3, 0, .05]], { seg: 6, sub: 4 }); g.mat({ body: CREAM, glaze: COBALT, rough: .3, uvs: 1, d: 9 }).at(0, .1, 0).lathe([[1.15, 0], [1.3, .2], [.8, .7], [.3, 1.2], [.34, 1.5], [0, 1.7]], { seg: 16, smooth: 12 }).end(); g.end();
    const m = mesh(g); home.add(m); casters.push(m); }
}

// ---------------------------------------------------------------- things that break: new kinds of pot
// Made as "creatures" so that shots, damage, shards and sound all work on them as they do on everything else.
function kind(name, scale, info, fn) { const parts = []; fn((n, parent, pos, hp, build, o = {}) => { const g = new Geo(); build(g); const geo = g.build(); geo.computeBoundingBox(); geo.computeBoundingSphere(); parts.push({ name: n, parent: parts.findIndex((p) => p.name === parent), pos, hp, geo, ...o }); }); SPECIES[name] = { name, scale, parts, ...info }; }
const JH = 2.0, JR = .95, NJ = 5, TH = JH * NJ + .9;   // a tower: five jars and a lid on one cracked jar
const LL = 4.4, LK = 1.1, LJ = 2.94;                   // a hanging load: length of rope, the sling under the knot, height of the jar
function kinds() {
  const cracks = (a, y) => Math.max(0, 1 - Math.abs(y - JH * (.5 + .16 * Math.sin(a * 4))) / .2, 1 - Math.abs(Math.sin(a * 2.5 + y * 1.2)) * 7);
  kind('stack', 1, { hp: 99, score: 0, radius: 5.6, reach: 6.8 }, (part) => {
    part('body', null, [0, 0, 0], 99, (g) => g.mat({ body: '#8a8f9c', glaze: '#3a3f4c', rough: .5, uvs: .8, d: 9 }).lathe([[.05, 0], [1.2, 0], [1.25, .1], [1.1, .5], [1.0, .6], [.05, .6]], { seg: 20, smooth: 4 }), { vital: 1 });
    part('weak', 'body', [0, .6, 0], 5, (g) => jar(g, JR * 1.04, JH, 3, { body: TERRA, glaze: '#3a1408', rough: .7, gold: 0, plain: 1, hot: cracks }), { crit: 1 });
    for (let i = 1; i < NJ; i++) part('j' + i, 'weak', [0, JH * i, 0], 99, (g) => jar(g, JR * (1 - i * .035), JH, 10 + i));
    part('cap', 'weak', [0, JH * NJ, 0], 99, (g) => g.mat({ body: CREAM, glaze: COBALT, rough: .3, uvs: .8, gold: .5, d: 9 }).lathe([[.7, 0], [.8, .12], [.5, .5], [.16, .7], [.24, .86], [0, .92]], { seg: 18, smooth: 12 }));
  });
  kind('load', 1, { hp: 99, score: 0, radius: -(LL + LK + LJ) / 2, reach: (LL + LK + LJ) / 2 + 1.4 }, (part) => {
    part('body', null, [0, 0, 0], 99, (g) => g.mat({ body: '#cbbb9d', rough: .95, uvs: 5 }).tube([[0, 0, 0, .07], [0, -LL * .5, 0, .07], [0, -LL + .3, 0, .07]], { seg: 6, sub: 8 }), { vital: 1 });
    part('knot', 'body', [0, -LL, 0], 4, (g) => { g.mat({ body: BRASS, metal: 1, rough: .3, uvs: 2, hot: .7 }).ball(.36, { seg: 14, rows: 9 }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5; g.mat({ body: '#cbbb9d', rough: .95, uvs: 5 }).tube([[0, -.2, 0, .05], [Math.cos(a) * .5, -LK * .55, Math.sin(a) * .5, .05], [Math.cos(a) * .78, -LK - .12, Math.sin(a) * .78, .05]], { seg: 5, sub: 8 }); } }, { crit: 1 });
    part('jar', 'knot', [0, -LK - LJ, 0], 99, (g) => { jar(g, 1.55, LJ - .44, 41, { body: TERRA, glaze: '#5a0f0c', rough: .5, gold: .5 }); g.mat({ body: TERRA, glaze: '#5a0f0c', rough: .4, uvs: .8, gold: .6, d: 9 }).at(0, LJ - .44, 0).lathe([[1.1, 0], [1.2, .1], [.7, .34], [.2, .42], [0, .44]], { seg: 18, smooth: 10 }).end(); });
  });
}
// whatever stands near the line from a to b is broken by what came down on it
function crush(g, me, a, b, r, say) {
  let n = 0; const dir = b.clone().sub(a).setY(-.4).normalize(), ab = b.clone().sub(a), l2 = Math.max(1e-6, ab.lengthSq());
  for (const c of [...g.cs]) { if (c.dead || c.prop || c === me || c === g.target) continue; const q = c.core(), pt = V().copy(q.d.c).applyMatrix4(q.o.matrixWorld), t = clamp(T1.copy(pt).sub(a).dot(ab) / l2, 0, 1); if (T1.copy(a).addScaledVector(ab, t).distanceTo(pt) > r + Math.abs(c.s.radius) * .4) continue; c.glaze = 0; c.damage(q, 999, pt, dir, 'blast'); if (c.dead) n++; }
  const h = g.player.head, at = h.clone().add(T1.copy(say).sub(h).normalize().multiplyScalar(3.2));
  if (n) { g.ui.pop(at, n > 1 ? 'CRUSHED ×' + n : 'CRUSHED!', GOLD, 2.2); g.score(250 * n, null); g.bonus.gain(.2 * n); g.slow(.5); g.audio.sting('drop'); } else g.ui.pop(at, 'TIMBER!', '#fdf6e6', 1.4);
  return n;
}
// a word in front of you, on the way to the thing it is about
const hint = (g, toward, text, col = GOLD, size = 1.9) => { const h = g.player.head; g.ui.pop(h.clone().add(T1.copy(toward).sub(h).normalize().multiplyScalar(2.8)), text, col, size); };
const passed = (c, by = 34) => RIDE.s > c.s0 + by;   // left well behind: it can go

BRAINS.stack = {
  boot() { this.prop = 1; this.w = this.o.w.clone(); this.s0 = along(this.w.x, this.w.z); this.f = V(this.o.fall[0], 0, this.o.fall[1]).normalize(); this.axis = V(this.f.z, 0, -this.f.x); this.st = 'stand'; this.ang = 0; this.av = 0; this.need = 0; seen(this.w, this.p); },
  pose3() {},
  glow(q) { return q === this.B.weak && this.st === 'stand' ? .5 + .4 * Math.sin(this.t * 5) : 0; },
  guard(q, k) { return q === this.B.weak && this.st === 'stand' ? k : 0; },
  stack(dt, g, h) {
    seen(this.w, this.p); this.r.root.rotation.y = this.yaw = 0;
    if (this.st === 'stand') { if (!RIDE.toldStack && this.p.distanceTo(h) < 30) { RIDE.toldStack = 1; hint(g, T2.copy(this.p).setY(this.p.y + 2), 'SHOOT THE GLOWING JAR'); } }
    else if (this.st === 'fall') { this.av += (1.7 * Math.sin(this.ang) + .12) * dt; this.ang += this.av * dt; this.B.weak.o.quaternion.setFromAxisAngle(this.axis, this.ang); if (Math.random() < dt * 16) g.fx.puff(T1.copy(this.p).setY(this.p.y + 1), 1, 1.2); if (this.ang >= (this.o.lie ?? 1.46)) this.crash(g); }
    if (passed(this, 46)) this.vanish();
  },
  shed(q, dir) { const g = this.g; g.break(this, q, dir, 1.3); this.r.remove(q); this.st = 'fall'; this.ang = .05; this.av = .3; g.audio.boom(this.p); g.score(100, T1.copy(this.p).setY(this.p.y + 1.6)); },
  crash(g) {
    this.st = 'down'; const pv = this.B.weak.o.getWorldPosition(V()), up = V(0, 1, 0).applyAxisAngle(this.axis, this.ang), tip = pv.clone().addScaledVector(up, TH), mid = pv.clone().lerp(tip, .5);
    for (const p of this.r.parts) if (p.alive && p !== this.r.parts[0]) { g.break(this, p, this.f, 1.5); this.r.remove(p); }
    g.audio.boom(mid); g.shake(.5); for (let i = 0; i < 12; i++) g.fx.puff(T1.copy(pv).lerp(tip, Math.random()), 2, 1.8); crush(g, this, pv, tip, this.o.crush || 2.6, mid);
  },
};
BRAINS.load = {
  boot() { this.prop = 1; this.w = this.o.w.clone(); this.s0 = along(this.w.x, this.w.z); this.st = 'hung'; this.vy = 0; this.fell = 0; this.need = 0; seen(this.w, this.p); },
  pose3() {},
  glow(q) { return q === this.B.knot && this.st === 'hung' ? .55 + .45 * Math.sin(this.t * 6) : 0; },
  guard(q, k) { return q === this.B.knot && this.st === 'hung' ? k : 0; },
  load(dt, g, h) {
    seen(this.w, this.p); this.yaw = 0; this.r.root.rotation.set(0, 0, this.st === 'hung' ? Math.sin(this.t * .9 + this.slot) * .035 : 0);
    if (this.st === 'hung') { if (!RIDE.toldLoad && this.p.distanceTo(h) < 26) { RIDE.toldLoad = 1; hint(g, T2.copy(this.p).setY(this.p.y - LL), 'SHOOT THE KNOT'); } }
    else if (this.st === 'fall') { this.vy += 9.8 * dt; this.fell += this.vy * dt; const j = this.B.jar; j.o.position.y = j.rest.y - this.fell; if (this.w.y - LL - LK - LJ - this.fell <= this.o.floor) this.crash(g); }
    if (passed(this, 46)) this.vanish();
  },
  shed(q, dir) { const g = this.g; g.break(this, q, dir, 1); this.r.remove(q); this.st = 'fall'; g.audio.clang(this.p); g.score(100, T1.copy(this.p).setY(this.p.y - LL)); },
  crash(g) {
    this.st = 'down'; const j = this.B.jar, at = j.o.getWorldPosition(V()); at.y += .4; g.break(this, j, null, 1.7); this.r.remove(j);
    g.fx.flash(at, 5, 1, .5, .12, .3); g.fx.ring(at, 4.6, .4); g.audio.boom(at); g.shake(.5); for (let i = 0; i < 10; i++) g.fx.puff(T1.set(at.x + rnd(-2, 2), at.y + .3, at.z + rnd(-2, 2)), 2, 1.6); crush(g, this, at, T2.copy(at).setY(at.y + .2).clone(), this.o.crush || 3.4, at);
  },
};

// ---------------------------------------------------------------- the old pots, taught to live in a world that moves
// a long-neck that stands on the scenery and spits as you go by
BRAINS.roost = {
  boot() { this.w = this.o.w.clone(); this.s0 = along(this.w.x, this.w.z); this.reach = this.o.reach || 23; this.post = [0, 0, 0]; this.st = 'stalk'; this.next = rnd(.5, 1.5); this.far = true; seen(this.w, this.p); },
  roost(dt, g, h) {
    const q = seen(this.w, T3); if (passed(this)) return this.vanish(); this.far = q.distanceTo(h) > this.reach;
    if (this.far && this.st === 'stalk') { this.p.copy(q); this.face(h, dt * 3); this.jaw = .1; this.pose = lerp(this.pose, 0, dt * 4); this.tt = 0; return; }
    this.post[0] = q.x; this.post[1] = q.y; this.post[2] = q.z; this.heron(dt, g, h); if (!this.dead) this.p.copy(seen(this.w, T3));
  },
};
// a bomb-thrower on the scenery. Bulletproof, as ever: send its bombs back
BRAINS.mortar = {
  boot(g) { BRAINS.lob.boot.call(this, g); this.w = this.o.w.clone(); this.s0 = along(this.w.x, this.w.z); this.reach = this.o.reach || 26; this.st = 'idle'; this.far = true; seen(this.w, this.p); },
  maw(out) { return BRAINS.lob.maw.call(this, out); }, pose3(...a) { return BRAINS.lob.pose3.apply(this, a); },
  mortar(dt, g, h) {
    const q = seen(this.w, T3); if (passed(this)) return this.vanish(); this.far = q.distanceTo(h) > this.reach; this.p.copy(q);
    if (this.far && this.st === 'idle') { this.face(h, dt * 4); this.tt = 0; return; }
    BRAINS.lob.lob.call(this, dt, g, h); if (!this.dead) this.p.copy(seen(this.w, T3));
  },
};
// a hound or a bull that waits on the scenery and springs aboard as the deck comes level
BRAINS.lurk = {
  boot() { this.w = this.o.w.clone(); this.s0 = along(this.w.x, this.w.z); this.st = 'lurk'; this.far = true; seen(this.w, this.p); this.from = this.p.clone(); const t = this.o.to || [rnd(-1.2, 1.2), rnd(-4.6, -3.2)]; if (this.kind === 'hound') this.to2 = V(t[0], 0, t[1]); else this.land = V(t[0], 0, t[1]); },
  lurk(dt, g, h) {
    if (this.st === 'lurk') { seen(this.w, this.p); this.face(h, dt * 4); this.pose = lerp(this.pose, .55, dt * 3); this.jaw = .12 + .1 * Math.sin(this.t * 5); this.tt = 0;
      if (this.jump || RIDE.s >= (this.o.go ?? 1e9)) { this.far = false; this.from = this.p.clone(); this.go('enter'); g.audio.growl(this.p, this.kind === 'bull' ? 1.5 : .9); } else if (passed(this, 26)) this.vanish(); return; }
    if (this.st === 'enter') seen(this.w, this.from);   // it springs from the world, and the world keeps moving
    if (this.kind === 'hound') { if (this.st === 'prowl') return this.tread(dt, g, h); this.hound(dt, g, h); if (this.st === 'back' && this.to) { this.to.x = clamp(this.to.x, -1.6, 1.6); this.to.z = clamp(this.to.z, -5, 1.4); } return; }
    this.bull(dt, g, h); if (this.tx !== undefined) this.tx = clamp(this.tx, -1.2, 1.2);
  },
  // the deck is too narrow to circle on: it paces the bow instead
  tread(dt, g, h) {
    if (this.px === undefined || this.walk(this.px, this.pz, 3.1, dt)) { this.px = rnd(-1.5, 1.5); this.pz = rnd(-4.6, -1.6); }
    this.p.y = 0; this.pose = lerp(this.pose, 0, Math.min(1, dt * 7)); this.face(T1.set(this.px, 0, this.pz).lerp(h, .5), dt * 6); this.jaw = .15 + .1 * Math.sin(this.t * 7);
    if (this.tt > (this.next ||= rnd(1.6, 3.2)) && g.token(this)) { this.next = rnd(1.8, 3.4); this.go('wind'); this.windup(.95, 150); g.audio.growl(this.p, .8); }
  },
};
// a crab that comes down one of the deck's own ropes
BRAINS.slider = {
  boot() { this.line = ROPES[this.o.rope % 4]; this.k = 0; this.st = 'slide'; this.p.copy(this.line.top); },
  slider(dt, g, h) {
    if (this.st !== 'slide') return this.crab(dt, g, h);
    this.k = Math.min(1, this.k + dt / 3); this.p.lerpVectors(this.line.top, this.line.foot, this.k ** 1.4); this.p.y -= .3 * (1 - this.k); this.face(h, dt * 6); this.sp = 2.5; this.jaw = .3 + .3 * Math.sin(this.t * 9); this.pose = .35;
    if (this.k >= 1) { this.p.y = 0; this.pose = 0; g.audio.step(this.p, 1); this.go('run'); }
  },
};
// a swift that wheels round any side of you, not only the front. mid: 0 ahead, PI behind
BRAINS.wheel = {
  boot() { const a = (this.mid = this.o.mid || 0) + this.a; this.p.set(Math.sin(a) * 30, rnd(8, 13), PLAYER_Z - Math.cos(a) * 30); },
  wheel(dt, g, h) {
    if (this.st !== 'orbit') return this.swift(dt, g, h);
    if (Math.random() < dt * 5) g.audio.flap(this.p); this.ang += this.dir * dt * .75; if (Math.abs(this.ang) > 1.15 && this.ang * this.dir > 0) this.dir *= -1;
    const a = this.ang + this.mid; T1.set(Math.sin(a) * this.R, this.h0 + Math.sin(this.t * 1.7) * .7, PLAYER_Z - Math.cos(a) * this.R); this.v.lerp(T2.copy(T1).sub(this.p).multiplyScalar(1.6).clampLength(0, 9), Math.min(1, dt * 3)); this.p.addScaledVector(this.v, dt); this.jaw = 0; this.wind = 0;
    T2.copy(this.p).add(this.v); this.face(T2, dt * 6); this.r.root.rotation.x = clamp(-this.v.y * .08, -.5, .5); this.r.root.rotation.z = clamp(this.v.x * .03, -.4, .4);
    if (this.tt > (this.next ||= rnd(2.2, 4.5)) && this.p.distanceTo(h) < 14 && g.token(this)) { this.next = rnd(2, 4); this.go('wind'); this.windup(1, 520); }
  },
};

// ---------------------------------------------------------------- putting them into the world
const quiet = (f) => { const s = STAGE.sea; STAGE.sea = null; try { return f(); } finally { STAGE.sea = s; } };   // no splash from the sea for things that do not come out of it
const spawn = (g, k, o) => quiet(() => g.spawn(k, o));
const roost = (g, w, o) => spawn(g, 'heron', { brain: 'roost', w, ...o });
const mortar = (g, w, o) => spawn(g, 'lob', { brain: 'mortar', w, ...o });
const lurk = (g, k, w, o) => spawn(g, k, { brain: 'lurk', w, ...o });
const tower = (g, w, fall, o) => spawn(g, 'stack', { w, fall, ...o });
const hang = (g, w, floor, o) => spawn(g, 'load', { w, floor, ...o });
const slide = (g, i) => spawn(g, 'crab', { brain: 'slider', rope: i });
const behind = (g) => { if (g.time - (RIDE.saidBehind || -9) < 5) return; RIDE.saidBehind = g.time; const h = g.player.head, d = T1.copy(g.player.gaze).setY(0).normalize(); g.ui.pop(V(h.x + d.x * 2, h.y - .1, h.z + d.z * 2), 'BEHIND YOU!', '#ff7a3a', 1.6); };
// over the gunwale. t: where on the rim, 0 starboard beam, PI/2 astern, PI port beam, -PI/2 the bow
const board = (g, t) => { const [x, z] = edge(t, 1.07), c = spawn(g, 'crab', { a: 0 }); c.p.set(x, -1.3, z); g.audio.step(c.p, 1.4); if (z > 1.5) behind(g); return c; };
const swifts = (g, n, mid = 0) => { for (let i = 0; i < n; i++) spawn(g, 'swift', { brain: 'wheel', mid, a: (i - (n - 1) / 2) * .5 }); if (Math.abs(mid) > 1.6) behind(g); };

// ---------------------------------------------------------------- the show
// by(s, x, y, z): the spot that is at (x, y, z) from the middle of the deck when the deck is s metres along. The deck never
// turns, so -z is always north: ahead on the way out, the island's wall on the long run east, the giant at the end.
const by = (s, x, y, z) => at(s).add(T1.set(x, y, z));
const END = PATH.len, CUES = [], STATIC = [];
const cue = (s, till, f) => CUES.push({ s, till, f });   // f runs when the deck gets to s; after a restart further on, only if what it makes still matters (till)
const LEGS = [
  { s: 0, name: 'CAST OFF', tip: 'They come from every side. Look up. Look down' },
  { s: 52.6, name: 'THE CLIMB', tip: 'What hangs can be shot down on what waits under it' },
  { s: 100, name: 'BROADSIDE', tip: 'The wall ahead of you. The open sea behind' },
  { s: 134, name: 'END OF THE LINE', tip: 'He has been waiting' },
];
const HOLDS = [{ s: 52, name: 'AMBUSH', tip: 'The line is jammed. Hold the deck', acts: [] }, { s: END, name: 'LAST STAND', tip: 'Nowhere left to go', acts: [], last: 1 }];
function script() {
  const PI = Math.PI, W = (x, y, z) => V(x, y, z);
  // ---- leg 1: out across the channel. Spitters on dishes either side, and the first thing that can be brought down
  const A1 = by(26, 8.5, -1, 0), A2 = by(31, -9.5, -2.2, 0);
  STATIC.push((g) => { pad(g, A1, 1.7, 31); pad(g, A2, 1.7, 32); });
  cue(0, 42, (g) => roost(g, A1)); cue(5, 50, (g) => roost(g, A2));
  cue(3, 10, (g) => swifts(g, 2));
  cue(15, 19, (g) => { slide(g, 0); slide(g, 1); g.audio.winch(); });
  const TB = by(50, 10, -1.4, -1), TE = by(40, 9.4, 0, 0).setY(TB.y);
  STATIC.push((g) => shelf(g, TB, TE, 3.4, 41));
  cue(0, 80, (g) => { tower(g, TB, [TE.x - TB.x, TE.z - TB.z]); for (const k of [.36, .6, .84]) roost(g, TB.clone().lerp(TE, k)); });
  cue(30, 38, (g) => { board(g, 0); board(g, PI); });
  cue(40, 48, (g) => swifts(g, 2, -PI / 2));
  // ---- the first stop, mid-channel: boarders down the ropes and over the stern, hounds from a dish alongside, a spitter up high
  const H1 = by(52, 6.6, .2, -3.2), H2 = by(52, -5.5, 6.2, -9.5);
  STATIC.push((g) => { pad(g, H1, 2.3, 51); pad(g, H2, 1.6, 52); });
  cue(24, 53, (g) => { RIDE.h1 = [-1, 1].map((k) => lurk(g, 'hound', H1.clone().add(T1.set(k * .2, 0, k * .9)), { to: [k * 1.1, -3.6 + k * .5] })); roost(g, H2); });
  const jump = (i) => (g) => { const c = RIDE.h1?.[i]; if (c && !c.dead) c.jump = 1; };
  HOLDS[0].acts.push([.6, (g) => { slide(g, 2); slide(g, 3); behind(g); }], [3.5, (g) => { slide(g, 0); slide(g, 1); }], [6.5, jump(0)], [8, (g) => board(g, PI / 2)], [10.5, jump(1)], [12, (g) => swifts(g, 3, -PI / 2)], [16, (g) => { board(g, .2); board(g, PI - .2); }], [20, (g) => { board(g, PI / 2 - .6); board(g, PI / 2 + .6); swifts(g, 2, PI); }]);
  // ---- leg 2: up past the lava fall and over the first rim. A jar on a crane over two hounds; a bomber by the lava; a bull that jumps the gap
  const LP = by(71, -7.5, -.8, -2.5), LH = LP.clone().setY(LP.y + LL + LK + LJ + 2.7), LC = LP.clone().add(T1.set(-3.3, 0, -1.4));
  STATIC.push((g) => { pad(g, LP, 2.7, 61); column(g, LC.x, ground(LC.x, LC.z) - 3, LC.z, LH.y + .5, .9, 62); g.at(LC.x, LH.y + .5, LC.z, 0, Math.atan2(-(LP.z - LC.z), LP.x - LC.x)); box(g, 5.2, .44, .44, 2.0, .1, 0, '#8a6038'); box(g, 3.4, .3, .3, 1.4, -1.3, 0, '#7a5230', { rz: .78 }); g.end(); });
  cue(38, 78, (g) => { hang(g, LH, LP.y); lurk(g, 'hound', LP.clone().add(T1.set(.9, 0, .5)), { go: 67.5, to: [-.9, -3.8] }); lurk(g, 'hound', LP.clone().add(T1.set(-.6, 0, -.8)), { go: 69.6, to: [.8, -2.8] }); });
  cue(57, 64, (g) => swifts(g, 3, PI));
  cue(59, 63, (g) => { slide(g, 0); slide(g, 1); });
  const MP = by(81, -8.5, 2.8, -5), BP = by(91, 6.5, -.1, -4.5), C1 = by(93, -10, -4.4, -3), C2 = by(98, -10.5, -4.2, -1);
  STATIC.push((g) => { pad(g, MP, 1.6, 63); pad(g, BP, 2.5, 64); pad(g, C1, 1.6, 65); pad(g, C2, 1.6, 66); });
  cue(56, 94, (g) => mortar(g, MP)); cue(66, 96, (g) => lurk(g, 'bull', BP, { go: 88.4, to: [.2, -4.0] })); cue(72, 108, (g) => { roost(g, C1); roost(g, C2); });
  cue(77, 84, (g) => { board(g, .1); board(g, PI - .1); });
  // ---- leg 3: east along the wall of the second terrace, broadside on. A tower on the rim with a row under it; the sea side is behind you
  const T2 = W(64.5, 31.2, -97.8), f2 = [-.965, .27], on2 = (d) => W(T2.x + f2[0] * d, 31.3, T2.z + f2[1] * d);
  cue(82, 136, (g) => { tower(g, T2, f2); roost(g, on2(3.9)); mortar(g, on2(6.7), { reach: 24 }); roost(g, on2(9.5)); roost(g, W(46, 31.3, -92.5)); });
  cue(104, 112, (g) => { slide(g, 2); slide(g, 3); behind(g); });
  cue(111, 118, (g) => swifts(g, 3, PI));
  cue(119, 126, (g) => { board(g, .15); board(g, PI - .15); });
  cue(127, 133, (g) => { slide(g, 0); slide(g, 1); swifts(g, 2, PI / 2); });
  // ---- the end of the line, under the giant: a tower on his plinth over the three that are waiting for you to dock
  const T3 = W(100, 35.2, -96.2), on3 = (d) => W(T3.x - d, 35.2, T3.z), FP1 = by(END, -7, 1.6, -9), FP2 = by(END, 7.5, -1.2, 1.5), FM = by(END, 5.4, 5.4, -11.5);
  STATIC.push((g) => { pad(g, FP1, 1.6, 71); pad(g, FP2, 1.6, 72); pad(g, FM, 1.6, 73); });
  cue(110, 1e9, (g) => { tower(g, T3, [-1, 0]); RIDE.end = [lurk(g, 'hound', on3(3.6), { to: [1.2, -3.2] }), lurk(g, 'bull', on3(7.2), { to: [.1, -4.2] }), lurk(g, 'hound', on3(10.6), { to: [-1.2, -2.6] })]; roost(g, FP1); roost(g, FP2); mortar(g, FM); });
  const go = (i) => (g) => { const c = RIDE.end?.[i]; if (c && !c.dead) c.jump = 1; };
  HOLDS[1].acts.push([1, go(1)], [3, go(0)], [5, go(2)], [8, (g) => { slide(g, 0); slide(g, 1); }], [11, (g) => { board(g, PI / 2 - .5); board(g, PI / 2 + .5); swifts(g, 3, PI); }], [16, (g) => { slide(g, 2); slide(g, 3); behind(g); board(g, -.5); board(g, PI + .5); }], [22, (g) => { swifts(g, 4, 0); board(g, .3); board(g, PI - .3); }], [28, (g) => { board(g, PI / 2); slide(g, 0); slide(g, 1); swifts(g, 2, PI); }]);
  CUES.sort((a, b) => a.s - b.s);
}
// anything not a prop, not left behind and not still waiting its turn
const engaged = (g, strict = true) => g.cs.some((c) => !c.dead && !c.prop && c !== g.target && !c.far && (strict || !c.w));

// move the deck to a point on the route at once (a start, a restart from a checkpoint): always done behind the veil
function jump(g, s0) {
  const D = RIDE; for (const c of g.cs) if (!c.dead && (c !== g.target || g.state === 'play')) c.vanish(); if (g.state === 'play') g.again = false; D.s = s0; D.v = 0; at(s0, P); D.dP.set(0, 0, 0); D.holding = 0; D.calm = 0; D.offered = 0; D.hold = HOLDS.findIndex((h) => h.s >= s0 - .05); if (D.hold < 0) D.hold = HOLDS.length; D.cue = 0; if (!s0) D.toldStack = D.toldLoad = 0;
  for (const c of CUES) { if (c.s >= s0) break; D.cue++; if (c.till > s0) c.f(g); } place();
}
// a level may run itself instead of counting waves: this is what game.js calls every frame while you play
function direct(g, dt, dt0) {
  const D = RIDE; g.pace = g.diff * (1.2 + g.heat * .3);
  while (D.cue < CUES.length && CUES[D.cue].s <= D.s) CUES[D.cue++].f(g);
  if (!D.holding && g.wave < LEGS.length - 1 && D.s >= LEGS[g.wave + 1].s) { g.player.hp = Math.min(Math.max(g.maxHp, g.player.hp), g.player.hp + 1); g.begin(g.wave + 1); }   // each leg is a checkpoint, and mends one crack
  const H = HOLDS[D.hold], stop = H ? H.s : END;
  if (H && D.s >= H.s - .06 && D.v < .06) {
    if (!D.holding) { D.holding = 1; D.ht = 0; D.act = 0; D.calm = 0; g.ui.banner(H.name, H.tip, 3.2); g.audio.sting('wave'); g.audio.inten = 2.6; }
    D.ht += dt; while (D.act < H.acts.length && H.acts[D.act][0] <= D.ht) H.acts[D.act++][1](g);
    const last = H.acts[H.acts.length - 1][0];
    if (D.act >= H.acts.length && !engaged(g, D.ht < last + 45) && !g.bonus.choosing()) {
      if ((D.calm += dt0) > 1.3) {
        if (H.last) return g.end(true);
        if (!D.offered && g.bonus.offer()) { D.offered = 1; return; }
        D.holding = 0; D.offered = 0; D.calm = 0; D.hold++; g.audio.winch(); g.audio.inten = 1.6;
      }
    } else D.calm = 0;
  }
  D.want = D.holding ? 0 : Math.min(CRUISE, Math.sqrt(2 * ACC * .8 * Math.max(0, stop - D.s)) + .05);
}
function onWave(g, i) { g.twistAt = -1; if (i === 0 || Math.abs(RIDE.s - LEGS[i].s) > 4) jump(g, LEGS[i].s); if (i === 0) g.audio.winch(); }

// ---------------------------------------------------------------- the place
function build({ world }) {
  const home = new THREE.Group(), casters = []; RIDE.home = home; RIDE.world = world;
  const d = deck(); casters.push(...d.casters); rail(home, casters);
  for (const f of STATIC) { const g = new Geo(); f(g); const m = mesh(g); home.add(m); casters.push(m); }   // one mesh for each set piece, so that what is out of sight is not drawn
  world.static[0].visible = false;   // the thick body of the harbour plate is hidden under the deck at the start and under its own painted top afterwards
  return { home, fixed: d.fixed, casters, tick };
}
// put the world where the deck sees it
function place() {
  const W = RIDE.world; W.home.visible = RIDE.s < 72;   // once you are over the first rim the harbour is out of sight below it
  for (const g of [RIDE.home, W.isle, W.home]) { g.position.set(-P.x, -P.y, -P.z); g.updateMatrixWorld(true); }
  U.uOrg.value.set(-P.x, -P.y, -P.z); U.uSeaY.value = -P.y - .55; W.water.material.uniforms.uOff.value.set(-P.x, -P.z);
  STAGE.rise = P.y; if (RIDE.L) RIDE.L.at = P.y; STAGE.sea = STAGE.deep = ground(P.x, P.z) - P.y; STAGE.on = onDeck;
}
// the first frame: a few things in the game are told about a world that moves
function hook(G) {
  RIDE.G = G; RIDE.L = G.L;
  G.alive = () => G.cs.filter((c) => !c.dead && !c.prop).length + G.hearts.length;                       // towers and their stumps are not enemies
  const retry = G.retry.bind(G); G.retry = () => { G.endT = -99; G.ui.travel(0, retry); };                                   // back to the checkpoint behind the veil, never in plain sight
  const wet = G.fx.splash.bind(G.fx); G.fx.splash = (x, z, s) => { if (ground(x + P.x, z + P.z) < 0) wet(x, z, s); else G.fx.puff(T1.set(x, STAGE.sea + .3, z), 2, s); };   // what falls on land raises dust, not spray
}
// carry the world past the deck. Runs on the real clock: slow motion slows the fight, never the ride
function tick(dt, t, G) {
  if (!RIDE.G) hook(G); const D = RIDE;
  if (G.state === 'title' && D.s > 0 && !D.free) jump(G, 0);
  const want = G.state === 'play' ? D.want : 0; D.v += clamp(want - D.v, -ACC * dt, ACC * dt); if (D.s >= END) D.v = 0;
  const was = T3.copy(P); D.s = clamp(D.s + D.v * dt, 0, END); at(D.s, P); D.dP.subVectors(P, was); place();
  // smoke, sparks and shards that are off the deck belong to the world, and are left behind with it
  const d = D.dP; if (d.lengthSq() > 0) { const off = (x, y, z) => y < -.4 || !onDeck(x, z);
    for (const l of [G.fx.glow.list, G.fx.smoke.list]) for (const p of l) if (off(p.x, p.y, p.z)) { p.x -= d.x; p.y -= d.y; p.z -= d.z; }
    for (const l of [G.fx.drops, G.debris.list]) for (const p of l) if (off(p.p.x, p.p.y, p.p.z)) p.p.sub(d); }
}

const PLACE = { look: 1, sun: [-.74, .40, .30], sunC: [4.9, 3.5, 2.1], lo: [.30, .27, .25], hi: [.30, .46, .78], isle: [0, 0, 0], build, stage: { R: 5.5, sea: -.6, fly: [4.6, 6.2] } };
const LEVEL = { id: 'ride', name: 'THE LINE', track: 'terrace', won: 'END OF THE LINE', direct, onWave, waves: LEGS.map((l) => ({ name: l.name, tip: l.tip, list: [] })) };

// called once, before the world is built: this page plays the ride and nothing else
export function install() {
  LEVELS.length = 0; LEVELS.push(LEVEL); PLACES.length = 0; PLACES.push(PLACE);
  for (const k of ['giant', 'totem', 'marble', 'grip']) delete SPECIES[k];   // bosses that are not on this line: nothing to build or download for them
  ART.creatures = ART.creatures.filter((k) => SPECIES[k]); kinds(); script();
  if (new URLSearchParams(location.search).has('dev')) window.RIDE = Object.assign(RIDE, { CUES, HOLDS, LEGS, POSTS, jump, ground, onDeck });
}
