// How each level looks and where it stands on the island. `isle` is where the shared island sits relative to the
// platform: x, y, z, turn. Only `home` moves when the platform climbs; `fixed` travels with the player.
import * as THREE from 'three';
import { Geo, ss, lerp } from './geo.js';
import { ceramic } from './shader.js';
import { rng } from './textures.js';
import { rope, plate, cup, rock, cypress, house } from './world.js';
import { ART } from './art.js';
import { HARBOUR } from './harbour.js';
import { SUMMIT } from './summit.js';
import { STAGE } from './stage.js';

const TAU = Math.PI * 2, CREAM = '#e9e0cc', COBALT = '#0f2fa6', DAY = [-.68, .62, .24];
const mats = {}; const mat = (k) => (mats[k] ||= ceramic({ near: { FOGGED: 1, SHADOWED: 1 }, far: { FOGGED: 1 }, floor: { FLOOR: 1, SHADOWED: 1 } }[k]));
const mesh = (g, k) => { const m = new THREE.Mesh(g.isBufferGeometry ? g : g.build(), mat(k)); m.matrixAutoUpdate = false; m.updateMatrix(); return m; };
// a squared timber or block; u runs along the longest side so the surface pattern reads as grain
function box(g, w, h, d, x, y, z, body, { rough = .92, k = .5, glaze = COBALT, d: dr = -9, ry = 0, rz = 0, ao = 1 } = {}) {
  g.mat({ body, glaze, rough, uvs: 1, d: dr, ao }).at(x, y, z, 0, ry, rz); const D = [w / 2, h / 2, d / 2], L = D.indexOf(Math.max(...D));
  for (const [n, u, v] of [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]]) {
    g.grid(1, 1, (a, b) => [0, 1, 2].map((i) => (n[i] + u[i] * (a * 2 - 1) + v[i] * (b * 2 - 1)) * D[i]), { uv: (a, b, p) => { const along = p[L] + x + z, i = [0, 1, 2].filter((q) => q !== L && !n[q])[0] ?? (L + 1) % 3; return [along * k * .22 + y * .37, p[i] * k * 2.4 + x * .3 + z * .21]; } });
  }
  g.end();
}
// flat wall with an arched doorway cut through it, facing +Z
function archWall(g, z, W, H, aw, ah, body, glaze, { drip = 5, len = drip * .5, seg = 40, depth = 2.4 } = {}) {
  const top = (x) => (Math.abs(x) < aw ? ah + Math.sqrt(Math.max(0, aw * aw - x * x)) : 0), at = { d: (y) => (y - (H - drip)) / len };
  g.mat({ body, glaze, rough: .55, uvs: .12, gold: .2 });
  const panel = (x0, x1, n, lo) => g.grid(n, 10, (u, v) => { const x = lerp(x0, x1, u); return [x, lerp(lo(x), H, v), z]; }, { uv: (u, v, p) => [p[0] * .16, p[1] * .16], attr: (u, v, p) => ({ d: at.d(p[1]), ao: lerp(.6, 1, ss(0, 6, p[1])) }) });
  panel(-W, -aw, 8, () => -1); panel(aw, W, 8, () => -1); panel(-aw, aw, seg, top);
  // the reveal, and a rope moulding around it
  const rim = []; for (let i = 0; i <= 24; i++) { const a = Math.PI * i / 24; rim.push([-Math.cos(a) * aw, ah + Math.sin(a) * aw]); } rim.unshift([-aw, -1]); rim.push([aw, -1]);
  g.grid(rim.length - 1, 1, (u, v) => { const p = rim[Math.round(u * (rim.length - 1))]; return [p[0], p[1], z - v * depth]; }, { uv: (u, v) => [u * 5, v * .4], attr: () => ({ d: -9, ao: .7 }), flip: true });
  g.mat({ body: CREAM, glaze, rough: .4, uvs: .5 }).tube(rim.map((p) => [p[0] * 1.03, p[1] + .1, z + .1, .34]), { seg: 8, sub: 60, d: (t) => (Math.sin(t * 60) > 0 ? 3 : -3) });
}
const cloth = (g, x0, x1, y, z, w, sag, stripe = 1, body = '#efe6d2') => g.mat({ body, glaze: '#2b4fc0', rough: .95, uvs: .4 }).grid(18, 14, (u, v) => { const k = 4 * u * (1 - u); return [lerp(x0, x1, u), y - sag * k + Math.sin(v * 9 + u * 7) * .12 * k, z + (v - .5) * w * (1 - .18 * k)]; }, { uv: (u, v) => [u * 5, v * 2], attr: (u) => ({ d: stripe && [.18, .24, .76, .82].some((q) => Math.abs(u - q) < .035) ? 3 : -9, ao: .95 }) });
// many copies of one shape, split into groups so what is out of sight is skipped
function crowd(group, geo, list, key) { if (!list.length) return;
  const by = {}; for (const m of list) (by[key(m)] ||= []).push(m);
  for (const l of Object.values(by)) { const M = new THREE.InstancedMesh(geo, mat('far'), l.length); l.forEach((m, i) => M.setMatrixAt(i, m)); M.computeBoundingSphere(); M.computeBoundingBox(); group.add(M); }
}
const place = (x, y, z, ry, s) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s));

// the same shape with fewer facets
function lod(g, far) { g.far = far; const L = g.lathe.bind(g), T = g.tube.bind(g), k = far ? .5 : .85; g.lathe = (p, o = {}) => L(p, { ...o, seg: Math.max(6, Math.round((o.seg || 12) * k)), smooth: Math.max(5, Math.round((o.smooth || 8) * k)) }); g.tube = (p, o = {}) => T(p, { ...o, seg: Math.max(4, Math.round((o.seg || 8) * k)), sub: Math.max(3, Math.round((o.sub || 8) * k)), cap: !far }); }
// ---- unfired animals and jars waiting on the shelves; low detail, there are hundreds
const RAW = { body: '#e6dac3', rough: .82, uvs: .8 };
const ware = {
  jar: (g) => { g.mat(RAW).lathe([[.22, 0], [.30, .1], [.46, .5], [.44, .85], [.26, 1.1], [.22, 1.25], [.30, 1.36], [.2, 1.3]], { seg: 14, smooth: 11 }); if (g.far) return;
    // a jagged mouth, as if it might wake
    g.mat({ body: '#241a13', rough: 1 }).at(0, .66, .345, .1).ball(.31, { seg: 10, rows: 6, sy: .42, squash: .42 }).end(); g.mat(RAW); for (let i = 0; i < 5; i++) { const x = (i - 2) * .105; g.at(x, .775 - Math.abs(x) * .22, .485 - x * x * .9, Math.PI, 0, 0).shard(.15, .1, .03).end(); if (i < 4) g.at(x + .052, .545 + Math.abs(x + .052) * .18, .48 - x * x * .9).shard(.12, .095, .03).end(); } },
  vase: (g) => { g.mat(RAW).lathe([[.18, 0], [.2, .1], [.36, .55], [.30, .95], [.13, 1.25], [.12, 1.6], [.2, 1.75], [.1, 1.7]], { seg: 14, smooth: 11 }); g.tube([[.28, .9, 0, .05], [.5, 1.2, 0, .05], [.32, 1.5, 0, .05], [.12, 1.45, 0, .05]], { seg: 6, sub: 10 }); },
  bowl: (g) => { for (let i = 0; i < 4; i++) g.mat(RAW).at(0, i * .17, 0).lathe([[.2, 0], [.36, .16], [.48, .36], [.44, .36], [.2, .1]], { seg: 14, smooth: 7 }).end(); },
  dog: (g) => { g.mat(RAW).at(0, .95, 0, Math.PI / 2).lathe([[0, -.66], [.2, -.6], [.27, -.3], [.24, 0], [.31, .35], [.22, .6], [0, .66]], { seg: 12, smooth: 12 }).end(); for (const [x, z] of [[-.17, .4], [.17, .4], [-.17, -.42], [.17, -.42]]) g.tube([[x, .9, z, .12], [x, .45, z, .085], [x, .06, z, .1]], { seg: 7, sub: 6 }); g.tube([[0, 1.1, .5, .19], [0, 1.45, .72, .15], [0, 1.6, .8, .16]], { seg: 9, sub: 7 }); g.tube([[0, 1.66, .7, .18], [0, 1.6, 1.0, .13], [0, 1.54, 1.2, .08]], { seg: 9, sub: 6 }); for (const s of [-1, 1]) g.tube([[s * .15, 1.76, .72, .05], [s * .21, 1.55, .72, .07], [s * .19, 1.42, .74, .03]], { seg: 6, sub: 5 }); g.tube([[0, 1.0, -.6, .06], [0, 1.4, -.8, .05], [0, 1.55, -.6, .05]], { seg: 6, sub: 8 }); },
  goose: (g) => { g.mat(RAW).at(0, .72, 0, Math.PI / 2 - .25).lathe([[0, -.75], [.12, -.6], [.34, -.2], [.38, .15], [.24, .45], [0, .55]], { seg: 14, smooth: 12 }).end(); g.tube([[0, .85, .35, .17], [0, 1.2, .55, .10], [0, 1.6, .48, .09], [0, 1.85, .55, .11]], { seg: 9, sub: 12 }); g.tube([[0, 1.88, .55, .12], [0, 1.84, .75, .06], [0, 1.80, .9, .03]], { seg: 8, sub: 5 }); for (const s of [-1, 1]) g.tube([[s * .14, .45, .05, .06], [s * .14, .1, .08, .05], [s * .14, .03, .2, .05]], { seg: 6, sub: 5 }); },
  ram: (g) => { g.mat(RAW).at(0, 1.05, 0, Math.PI / 2).lathe([[0, -.8], [.34, -.7], [.44, -.2], [.46, .25], [.34, .6], [0, .75]], { seg: 14, smooth: 12 }).end(); for (const [x, z] of [[-.25, .45], [.25, .45], [-.25, -.45], [.25, -.45]]) g.tube([[x, .95, z, .16], [x, .45, z, .12], [x, .08, z, .14]], { seg: 8, sub: 6 }); g.tube([[0, 1.25, .6, .28], [0, 1.45, .95, .22], [0, 1.25, 1.25, .15]], { seg: 10, sub: 8 }); for (const s of [-1, 1]) g.tube([[s * .16, 1.62, .85, .08], [s * .5, 1.8, .85, .07], [s * .62, 2.1, .95, .03]], { seg: 7, sub: 9 }); },
};

// ================================================================ 2. the drying racks
const SH = 3.6, FLOORS = [0, 7.2, 14.4, 21.6, 31.5]; // shelf spacing; where the lift stops
function racks() {
  const home = new THREE.Group(), fixed = new THREE.Group(), R = rng(77), X = 7.9, DX = 3.2, Z0 = 13, Z1 = -41, casters = [];
  const WOOD = ['#b3a084', '#a3906f', '#c2b196', '#93815f'], w = () => WOOD[(R() * 4) | 0], put = (g, k = 'near', cast) => { const m = mesh(g, k); home.add(m); if (cast) casters.push(m); return m; };
  const items = {}; for (const k in ware) items[k] = [];
  for (const s of [-1, 1]) for (const [za, zb, near] of [[Z0, -11, 1], [-11, Z1, 0]]) {
    const g = new Geo(), n = Math.round((za - zb) / 6), step = (za - zb) / n;
    for (let i = 0; i <= n; i++) { const z = za - i * step; if (i === n && !near) continue; for (const x of [X, X + DX]) { box(g, .42, 34, .42, s * x, 16.4, z, w()); } for (let L = 0; L < 9; L++) { box(g, DX + .9, .26, .22, s * (X + DX / 2), L * SH - .22, z + .3, w()); if ((i + L) % 3 === 0) g.mat({ body: '#cbbb9d', rough: .95, uvs: 6 }).at(s * X, L * SH - .2, z).lathe([[.25, -.16], [.32, -.12], [.33, .12], [.25, .16]], { seg: 9, smooth: 5 }).end(); } }
    for (let L = 0; L < 9; L++) { for (let k = 0; k < 4; k++) box(g, .74, .12, za - zb, s * (X + .2 + k * .82), L * SH - .06, (za + zb) / 2, w()); for (let i = 0; i < n; i++) if (R() < .22) box(g, .2, SH * 1.15, .16, s * (X + DX), L * SH + SH / 2, za - (i + .5) * step, w(), { rz: 0, ry: 0 }); }
    for (let k = 0; k < 26; k++) { const y = .6 + k * 1.27; if (R() < (s < 0 && near ? .34 : .12)) continue; box(g, .1, .72 + R() * .3, za - zb, s * (X + DX + .3), y, (za + zb) / 2, w(), { ao: .75 }); }   // slatted back: light comes through in bars
    put(g, 'near', near);
    for (let i = 0; i < n; i++) for (let L = 0; L < 9; L++) { const z = za - (i + .5) * step; let q = z + step / 2 - .9; const zoo = R() < .55; while (q > z - step / 2 + .6) { const k = zoo ? ['dog', 'goose', 'ram', 'goose'][(R() * 4) | 0] : ['jar', 'vase', 'bowl', 'jar'][(R() * 4) | 0], sc = (zoo ? .95 : 1.05) + R() * .35; if (near && z > -8 && z < 8 && R() < .35) { q -= 1.6; continue; } items[k].push(place(s * (X + .9 + R() * 1.0), L * SH, q, s * -Math.PI / 2 + (R() - .5) * (zoo ? .7 : 1.1), sc)); q -= zoo ? 1.35 + R() * .7 : 1.05 + R() * .5; } }
  }
  for (const k in ware) for (const far of [0, 1]) { const g = new Geo(); lod(g, far); ware[k](g); crowd(home, g.build(), items[k].filter((m) => (m.elements[14] < -11) == far), (m) => [m.elements[12] > 0, m.elements[13] / 11 | 0, m.elements[14] > -11].join()); }
  // floor of the hall, the end wall and its doorway, the wall behind
  let g = new Geo(); g.mat({ body: '#e7dcc4', glaze: COBALT, rough: .4, uvs: .3 }).grid(12, 24, (u, v) => [lerp(-12, 12, u), -.62, lerp(16, -48, v)], { uv: (u, v, p) => [p[0] * .25, p[2] * .25] });
  archWall(g, -43, 13, 38, 3.4, 8, CREAM, COBALT, { drip: 6 }); g.at(0, 0, 0, 0, Math.PI); archWall(g, -16, 13, 24, 3, 6, CREAM, COBALT); g.end();
  for (const s of [-1, 1]) { g.mat({ body: CREAM, glaze: COBALT, rough: .3, uvs: .6 }).at(s * 5.2, -.6, -40).lathe([[.7, 0], [.8, .2], [1.35, 1.6], [1.2, 2.8], [.7, 3.5], [.65, 3.8], [.9, 4.1], [.6, 4.0]], { seg: 28, smooth: 24, d: (a, y) => (y - 2.6) / .7, gold: .5 }).end(); }
  g.mat({ body: '#2546b8', glaze: COBALT, rough: .95, uvs: .4 }).grid(6, 12, (u, v) => [lerp(-1.7, 1.7, u), lerp(28, 14, v) - .5 * (1 - Math.abs(u * 2 - 1)) * v, -42.6 + Math.sin(v * 7) * .1], { attr: (u, v) => ({ body: Math.abs(u - .5) > .38 || Math.abs(v - .5) > .45 ? [.8, .72, .55] : undefined }) }); put(g);
  // sails across the hall
  g = new Geo(); for (let i = 0; i < 5; i++) { const z = -12.5 - i * 6.2, y = 26.4 + (i % 2) * 1.1; cloth(g, -X, X, y, z, 4.6, 2.2 + (i % 3) * .5); } for (const [s, z, L] of [[-1, 4.4, 3], [1, -5, 5], [-1, -9, 6], [1, 5, 1], [1, -14, 2], [-1, -17, 4]]) g.mat({ body: '#efe6d2', glaze: '#2b4fc0', rough: .95, uvs: .5 }).grid(8, 10, (u, v) => [s * (X - .28 - Math.sin(v * 5 + u * 9) * .06), L * SH - .1 - v * 2.6, z + (u - .5) * 1.8], { attr: (u, v) => ({ d: Math.abs(v - .72) < .06 || Math.abs(v - .86) < .03 ? 3 : -9 }) }); { const m = put(g); m.material = clothMat(); }
  // top storey: gantry that carries the lift
  g = new Geo(); for (const z of [-7.2, 7.2]) { box(g, 24, .6, .6, 0, 46, z, '#a3906f'); for (const s of [-1, 1]) box(g, .5, 14, .5, s * 9.4, 39.5, z, '#b3a084'); } for (const s of [-1, 1]) box(g, .5, .5, 16, s * 4.4, 46.5, 0, '#93815f'); g.mat({ body: '#b3a084', rough: .9, uvs: 1 }); for (const s of [-1, 1]) for (const z of [-4.4, 4.4]) g.at(s * 4.4, 45.4, z, 0, 0, Math.PI / 2).lathe([[.2, -.2], [.62, -.18], [.5, 0], [.62, .18], [.2, .2]], { seg: 18, smooth: 8 }).end(); put(g);

  // the lift: a round deck of planks in a glazed rim
  g = new Geo(); const Q = 6.2; for (let i = 0; i < 15; i++) { const x = -Q + (i + .5) * Q * 2 / 15, l = Math.sqrt(Q * Q - Math.min(Q * Q, (Math.abs(x) + .1) ** 2)) * 2; if (l > .6) box(g, Q * 2 / 15 - .035, .16, l, x, -.08, 0, w(), { k: .8, rough: .9 }); }
  for (const x of [-3.4, 0, 3.4]) box(g, .3, .34, Math.sqrt(Q * Q - x * x) * 2 - .3, x, -.33, 0, '#8a7858'); 
  g.mat({ body: CREAM, glaze: COBALT, rough: .3, uvs: .7 }).lathe([[Q - .12, -.42], [Q + .16, -.4], [Q + .24, -.1], [Q + .14, .07], [Q - .10, .04], [Q - .12, -.2]], { seg: 90, smooth: 12, d: (a, y) => Math.sin(a * 24) * 2 + (y + .1) * 3, gold: .5 });
  fixed.add(mesh(g, 'near')); casters.push(fixed.children[0]);
  g = new Geo(); for (const s of [-1, 1]) for (const z of [-4.4, 4.4]) { g.mat({ body: '#cbbb9d', rough: .95, uvs: 5 }).tube([[s * 4.4, -.1, z, .055], [s * 4.4, 30, z, .055], [s * 4.4, 60, z, .055]], { seg: 7, sub: 30 }); g.mat({ body: '#c08a34', metal: 1, rough: .3, uvs: 5 }).at(s * 4.4, 0, z).lathe([[.2, 0], [.2, .06], [.1, .12], [.09, .3], [0, .32]], { seg: 14, smooth: 8 }).end(); } fixed.add(mesh(g, 'near'));
  let v = 0, last = 0;
  return { home, fixed, casters, tick(dt, t, G) {
    const want = FLOORS[Math.min(FLOORS.length - 1, STAGE.stop || 0)], left = want - STAGE.rise; if (Math.abs(left) > .004) { v += Math.max(-dt * .9, Math.min(dt * .9, Math.sign(left) * Math.min(2.2, Math.sqrt(Math.abs(left) * 1.6)) - v)); STAGE.rise += v * dt; if (Math.abs(want - STAGE.rise) < .02) { STAGE.rise = want; v = 0; } if (t - last > 1.5 && Math.abs(v) > .3) { last = t; G.audio.winch(); } }
  } };
}
// ================================================================ 3. the glaze works
export const VATS = { blue: [-12.2, -6.2], green: [0, -13.9], red: [12.2, -6.2] };
const DYE = { blue: '#0a2bb8', green: '#0b6a45', red: '#8c0f0c' };
function works() {
  const home = new THREE.Group(), R = rng(311), casters = [], put = (g, k = 'near', cast) => { const m = mesh(g, k); home.add(m); if (cast) casters.push(m); return m; }, Q = 8.2, W = 22;
  let g = new Geo(); g.mat({ body: '#eee5d2', glaze: '#0f2fa6', rough: .24 }).lathe([[Q * .957, 0], [Q * .7, 0], [Q * .35, 0], [0, 0]], { seg: 96 }); for (let i = 0; i < g.p.length / 3; i++) { g.u[i * 2] = g.p[i * 3] / (Q * .957) * .5 + .5; g.u[i * 2 + 1] = g.p[i * 3 + 2] / (Q * .957) * .5 + .5; } const floor = mesh(g, 'floor'); home.add(floor);
  // rim, a tiled gutter for things to crawl out of, and the court beyond
  g = new Geo(); g.mat({ body: CREAM, glaze: COBALT, rough: .3, uvs: .6 }).lathe([[Q + .95, .0], [Q + .85, -.05], [Q + .8, -.9], [Q + .15, -.9], [Q + .1, -.05], [Q, .05], [Q * .957, 0]], { seg: 110, d: (a, y) => (y < -.2 ? 3 : -9), gold: .4 });
  g.mat({ body: '#eadfc8', glaze: COBALT, rough: .3, uvs: .22 }).lathe([[W + 1, 0], [18, 0], [13, 0], [Q + .95, 0]], { seg: 80, smooth: 10, uv: 1, d: (a, y, p) => (Math.abs(Math.hypot(p[0], p[2]) - 17.6) < .8 ? 2 : -9) });
  for (const k in VATS) { // the vats
    const [x, z] = VATS[k], m = { body: CREAM, glaze: DYE[k], rough: .28, uvs: .7 }; g.mat(m).at(x, 0, z).lathe([[3.62, .05], [3.64, .30], [3.72, .40], [4.05, .42], [4.18, .34], [4.2, .1], [4.34, 0]].reverse(), { seg: 80, smooth: 16, d: (a, y) => (y - .22) / .2 + Math.sin(a * 9) * .3, gold: .5 }); g.end();
    for (let i = 0; i < 30; i++) { const a = R() * TAU, r = 4.6 + R() * 2.2, s = .1 + R() * .34; const px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; if (Math.hypot(px, pz) < Q + 1.4) continue; g.mat({ body: DYE[k], glaze: DYE[k], rough: .1, d: 9, uvs: 1 }).at(px, .004, pz).lathe([[s, 0], [s * .6, .018], [0, .022]], { seg: 9, wob: (b) => 1 + .25 * Math.sin(b * 3 + i) }).end(); }
  }
  put(g, 'near', 1);
  g = new Geo(); for (const k in VATS) { const [x, z] = VATS[k]; g.mat({ body: DYE[k], glaze: DYE[k], rough: .05, d: 9, uvs: .25 }).at(x, .20, z).lathe([[3.7, 0], [2.6, .015], [2.5, .05], [2.4, .015], [1.5, .01], [1.4, .045], [1.3, .005], [0, 0]], { seg: 60 }).end(); } put(g, 'near');
  // the wall: sixteen bays, some open to the sea, some holding a lit urn
  g = new Geo(); const N = 16, hw = W * Math.tan(Math.PI / N) + .02, H = 9.4;
  for (let i = 0; i < N; i++) { const a = (i + .5) / N * TAU, front = Math.cos(a) > -.2, side = Math.sin(a), col = side < -.45 ? DYE.blue : side > .45 ? DYE.red : DYE.green, open = i % 2 === 0; g.at(Math.sin(a) * W, 0, -Math.cos(a) * W, 0, -a); 
    archWall(g, 0, hw, H, open ? 1.9 : 1.15, open ? 3.6 : 2.3, CREAM, col, { drip: .7 + R() * .5, len: 3.6 + R() * 1.2, seg: 14, depth: 1.2 });
    if (!open) { g.mat({ body: '#5a3c28', rough: .9, uvs: .5, ao: .5 }).grid(1, 1, (u, v) => [lerp(-1.3, 1.3, u), v * 4, -1.15]); if (front) { g.mat({ body: CREAM, glaze: col, rough: .3, uvs: .8 }).at(0, .9, -.2).lathe([[.3, 0], [.34, .1], [.62, .7], [.55, 1.2], [.3, 1.5], [.42, 1.7], [.3, 1.6]], { seg: 20, smooth: 18, d: (b, y) => (y - .8) / .35 }).end(); box(g, 1.5, .9, 1.1, 0, .45, -.2, CREAM, { glaze: col, rough: .5 }); g.mat({ hot: .95, uvs: 1 }).at(0, 2.5, -.2).lathe([[.28, 0], [.16, .35], [.06, .7], [0, .95]], { seg: 9, smooth: 6 }).end(); } }
    if (front && !open) g.mat({ body: '#2546b8', glaze: COBALT, rough: .95, uvs: .5 }).grid(4, 8, (u, v) => [hw + (u - .5) * 1.1, lerp(6.6, 3.0, v) - .35 * (1 - Math.abs(u * 2 - 1)) * v, .25], { attr: (u, v) => ({ body: Math.abs(u - .5) > .36 || v > .9 ? [.8, .6, .25] : undefined }) });
    g.mat({ body: CREAM, glaze: col, rough: .35, uvs: .5 }).tube([[-hw, H, 0, .42], [0, H, 0, .42], [hw, H, 0, .42]], { seg: 10, sub: 6, cap: false, d: 3 });
    if (i % 4 === 1) { g.mat({ body: CREAM, glaze: col, rough: .4, uvs: .4 }).at(hw, 0, .3).lathe([[1.1, 0], [1.1, .5], [.8, .8], [.74, 9], [.7, 16], [1.0, 16.6], [1.15, 17.2], [0, 17.3]], { seg: 20, smooth: 30, d: (b, y) => (y - 13.5) / 1.6, gold: .4 }).end(); }
    g.end(); }
  put(g, 'near');
  // cranes: a mast behind each vat, a jib, and a cartwheel the ropes run through
  g = new Geo(); const WOOD = '#7a5230'; const wheels = [];
  for (const k in VATS) { const [x, z] = VATS[k], l = Math.hypot(x, z), ux = x / l, uz = z / l, bx = x + ux * 5.6, bz = z + uz * 5.6, ry = Math.atan2(-uz, ux); box(g, .7, 15.4, .7, bx, 7.7, bz, WOOD, { ry }); box(g, 9.2, .55, .5, x + ux * 1.8, 15, z + uz * 1.8, '#8a6038', { ry }); g.at(bx, 11.6, bz, 0, ry, 0); box(g, 5, .4, .4, -1.7, 1.5, 0, WOOD, { rz: -.85 }); g.end();
    const w = new Geo(); w.mat({ body: '#8a6038', rough: .9, uvs: .9 }).tube(Array.from({ length: 17 }, (_, i) => [Math.cos(i / 16 * TAU) * 2.3, 0, Math.sin(i / 16 * TAU) * 2.3, .19]), { seg: 7, sub: 40, cap: false }); w.tube(Array.from({ length: 9 }, (_, i) => [Math.cos(i / 8 * TAU) * .5, 0, Math.sin(i / 8 * TAU) * .5, .15]), { seg: 6, sub: 16, cap: false }); for (let i = 0; i < 6; i++) box(w, 4.5, .2, .24, 0, .02 * i, 0, '#6d4829', { ry: i * Math.PI / 6 }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; w.mat({ body: '#b28a55', rough: .95, uvs: 4 }).tube([[Math.cos(a) * 2.3, 0, Math.sin(a) * 2.3, .05], [Math.cos(a) * 1.1, 1, Math.sin(a) * 1.1, .05], [0, 2, 0, .05]], { seg: 5, sub: 6 }); }
    const m = new THREE.Mesh(w.build(), mat('near')); m.position.set(x, 12.9, z); home.add(m); wheels.push(m); casters.push(m); }
  put(g, 'near', 1);
  g = new Geo(); cup(g, 0, -36, 0, 26, 35, 5, { drip: 9, flare: .1 }); for (let i = 0; i < 9; i++) { const a = -1.7 + i * .42, r = 24.6; cypress(g, Math.sin(a) * r, 0, -Math.cos(a) * r, 5 + R() * 4, i); } put(g, 'far');
  return { home, casters, unseen: [floor], tick(dt, t, G) { wheels.forEach((m, i) => { m.rotation.y += dt * .25 * (i % 2 ? 1 : -1) * (G.ropes.length ? 2 : .5); }); if (Math.random() < dt * 5) { const k = Object.keys(VATS)[(Math.random() * 3) | 0], [x, z] = VATS[k]; G.fx.smoke.add({ x: x + (Math.random() - .5) * 5, y: .8, z: z + (Math.random() - .5) * 5, vy: .5, s0: .4, s1: 1.3, life: 1.8, k: 1, r: .95, gr: .97, b: 1, a: .16 }); } } };
}
// ================================================================ 4. inside the kiln
function furnace() {
  const home = new THREE.Group(), R = rng(909), casters = [], put = (g, k = 'near', cast) => { const m = mesh(g, k); home.add(m); if (cast) casters.push(m); return m; }, Q = 8.2, BR = { body: '#7d3f26', glaze: '#3a1a10', rough: .8, uvs: .22 };
  let g = new Geo(); g.mat({ body: '#4a3128', glaze: '#120907', rough: .3 }).lathe([[Q * .957, 0], [Q * .7, 0], [Q * .35, 0], [0, 0]], { seg: 96 }); for (let i = 0; i < g.p.length / 3; i++) { g.u[i * 2] = g.p[i * 3] / (Q * .957) * .5 + .5; g.u[i * 2 + 1] = g.p[i * 3 + 2] / (Q * .957) * .5 + .5; } const floor = mesh(g, 'floor'); home.add(floor);
  g = new Geo(); plate(g, Q, 1.1, 110, { top: false, uvs: .5, drip: .5, body: '#6a4636' }); g.mat({ hot: 1, uvs: .12 }).at(0, -1.9, 0).lathe([[30, 0], [16, 0], [0, 0]], { seg: 40, smooth: 8 }).end();
  // stacks of kiln shelves standing in the fire, ware still on them
  const shelf = (x, z, top, r, n) => { for (let i = 0; i <= n; i++) { const y = lerp(-2.2, top, i / n); g.mat({ body: '#5a3a2c', glaze: '#2a130c', rough: .8, uvs: .6, d: i % 2 ? .1 : -9 }).at(x, y, z).lathe([[0, -.16], [r, -.16], [r + .05, 0], [r, .03], [0, .03]], { seg: 36 }).end(); if (i < n) for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + x, h = (top + 2.2) / n; box(g, .3, h, .3, x + Math.cos(a) * r * .78, y + h / 2, z + Math.sin(a) * r * .78, '#6b4433'); if (R() < .85) { const s = .45 + R() * .3; g.at(x + Math.cos(a + .8) * r * .5, y + .02, z + Math.sin(a + .8) * r * .5, 0, R() * 6, 0, [s, Math.min(s, h / 1.9), s]); const o = RAW.body; RAW.body = '#8a4a30'; lod(g, 1); ware[['jar', 'vase', 'bowl'][(R() * 3) | 0]](g); delete g.lathe; delete g.tube; RAW.body = o; g.end(); } } } };
  shelf(-13.6, -9.2, .0, 2.4, 1); shelf(13.6, -9.2, .0, 2.4, 1); shelf(-7.5, -15.5, .0, 2.3, 1); shelf(8, -17.5, 6, 2, 4); shelf(-15, -16.5, 9, 2.3, 5); shelf(17, -14, 11, 2.2, 6); shelf(-17.5, 1, 7, 2.3, 4); shelf(17.5, 2, 5, 2.3, 3); shelf(6, 17, 8, 2.4, 4); shelf(-8, 17, 6, 2.4, 3);
  put(g, 'near', 1);
  // the bottle from within: brick courses, two arcaded galleries, a round of light at the top
  g = new Geo(); const prof = [[27, -3], [27.4, 5], [27.6, 14], [25.5, 24], [20, 34], [12.5, 43], [8, 51], [7, 62]].reverse(), wall = (a, y) => .35 + .65 * ss(30, 2, y);
  g.mat(BR).lathe(prof, { seg: 96, smooth: 64, wob: (a, y) => 1 + (Math.sin(y * 5.2) > .9 ? .006 : 0), hot: (a, y) => .30 * ss(8, -3, y) + .10 * ss(.9, 1, Math.sin(a * 7 + y * .4)), ao: wall, gold: 0 });
  for (const [y, r] of [[8.6, 26.6], [18.4, 26.0]]) { g.mat({ ...BR, body: '#93502f' }).lathe([[r + 1, y - 1.1], [r - .6, y - .8], [r - 2.2, y - .3], [r - 2.4, y], [r - 2.2, y + .15], [r + 1, y + .15]], { seg: 90, d: (a, yy) => Math.sin(a * 30) * 3 }); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; g.mat({ ...BR, body: '#a65c38' }).at(Math.sin(a) * (r - 2.1), y, Math.cos(a) * (r - 2.1)).lathe([[.16, 0], [.1, .3], [.2, .7], [.1, 1.05], [.22, 1.15]], { seg: 7, smooth: 7 }).end(); } g.mat({ ...BR, body: '#a65c38' }).lathe([[r - 2.35, y + 1.15], [r - 2.4, y + 1.3], [r - 1.8, y + 1.3], [r - 1.85, y + 1.15]], { seg: 80 });
    for (let i = 0; i < 20; i++) { const a = (i + .5) / 20 * TAU, x = Math.sin(a) * (r + .45), z = -Math.cos(a) * (r + .45); g.at(x, y, z, 0, -a); g.mat({ hot: .62, uvs: .25 }).grid(8, 8, (u, v) => { const X = (u * 2 - 1) * 1.6; return [X, lerp(0, 3.4 + Math.sqrt(Math.max(0, 1.6 * 1.6 - X * X)), v), 0]; }); const rim = [[-1.7, 0, .05, .32], [-1.7, 3.4, .05, .32], [-1.2, 4.7, .05, .32], [0, 5.2, .05, .32], [1.2, 4.7, .05, .32], [1.7, 3.4, .05, .32], [1.7, 0, .05, .32]]; g.mat({ ...BR, body: '#a65c38' }).tube(rim, { seg: 6, sub: 18, cap: false });
      // something stands in every niche, waiting to be fired
      { const k = (i * 7 + (y > 10 ? 3 : 0)) % 3, s = 1.5 + ((i * 5) % 4) * .22, o = RAW.body; g.at(0, .05, 1.0, 0, i * 1.3, 0, s); RAW.body = '#150906'; lod(g, 1); ware[['jar', 'vase', 'jar'][k]](g); delete g.lathe; delete g.tube; RAW.body = o; g.mat({ body: '#150906', rough: .9 }); for (const q of [-1, 1]) { g.tube([[q * .3, .5, 0, .07], [q * .62, .75, .05, .06], [q * .7, .35, .1, .05], [q * .78, 0, .16, .04]], { seg: 5, sub: 6 }); if (k !== 1) g.tube([[q * .25, .3, .2, .06], [q * .5, .45, .4, .05], [q * .55, 0, .5, .04]], { seg: 5, sub: 5 }); } g.end(); }
      g.end(); } }
  g.mat({ hot: 1, uvs: .2 }).at(0, 61.5, 0).lathe([[0, 0], [8, 0]], { seg: 24 }).end(); put(g, 'far');
  // the fire itself
  const fire = new THREE.Group(); fire.position.set(0, -2, -20); const fg = new Geo(); fg.mat({ hot: 1, uvs: .3 }).lathe([[3.4, 0], [2.2, 1.4], [1.5, 4], [1.25, 9], [1.0, 17], [.7, 28], [.3, 40], [0, 44]], { seg: 26, smooth: 34, wob: (a, y) => 1 + .16 * Math.sin(a * 3 + y * .7) + .08 * Math.sin(a * 7 - y * 1.3), hot: (a, y) => lerp(1, .82, ss(8, 40, y)) }); const fm = new THREE.Mesh(fg.build(), mat('far')); fire.add(fm); home.add(fire);
  return { home, casters, unseen: [floor], tick(dt, t, G) { fm.rotation.y = t * .8; fm.scale.set(1 + Math.sin(t * 7) * .05, 1, 1 + Math.cos(t * 6) * .05); if (Math.random() < dt * 26) { const a = Math.random() * TAU, r = 9 + Math.random() * 12; G.fx.glow.add({ x: Math.sin(a) * r, y: -1.8, z: -Math.cos(a) * r, vx: (Math.random() - .5), vy: 1.6 + Math.random() * 3, vz: (Math.random() - .5), s0: .05 + Math.random() * .08, s1: .02, life: 2.6, r: 1, gr: .42, b: .06, a: .9 }); } if (Math.random() < dt * .8) { const a = (Math.random() - .5) * 2.6, r = 11 + Math.random() * 5; G.fx.splash(Math.sin(a) * r, -Math.cos(a) * r, 1.6); } } };
}
// ================================================================ 5. the giant's terrace, at sundown
function terrace({ world }) {
  const home = new THREE.Group(), fixed = new THREE.Group(), R = rng(512), casters = [], Q = 8.2; let g = new Geo();
  g.mat({ body: '#eee5d2', glaze: '#0f2fa6', rough: .24 }).lathe([[Q * .957, 0], [Q * .7, 0], [Q * .35, 0], [0, 0]], { seg: 96 }); for (let i = 0; i < g.p.length / 3; i++) { g.u[i * 2] = g.p[i * 3] / (Q * .957) * .5 + .5; g.u[i * 2 + 1] = g.p[i * 3 + 2] / (Q * .957) * .5 + .5; } const floor = mesh(g, 'floor'); fixed.add(floor);
  g = new Geo(); plate(g, Q, 1.0, 120, { top: false, uvs: .5, drip: .55 }); const p = mesh(g, 'near'); fixed.add(p); casters.push(p);
  // the round terrace the plate is set into, with a balustrade broken open towards the hill
  g = new Geo(); g.mat({ body: '#eadfc8', glaze: COBALT, rough: .4, uvs: .3 }).lathe([[16, -.5], [12, -.5], [9.4, -.5], [8.3, -.75], [6.5, -2.4], [0, -2.6]], { seg: 90, smooth: 14, d: (a, y, q) => (Math.abs(Math.hypot(q[0], q[2]) - 14.6) < .35 ? 2 : -9), gold: .3 });
  for (let i = 0; i < 46; i++) { const a = i / 46 * TAU, x = Math.sin(a) * 15.3, z = -Math.cos(a) * 15.3; if (Math.cos(a) > .78) { if (R() < .5) g.mat({ body: CREAM, glaze: COBALT, rough: .4, uvs: 1 }).at(x, -.5, z).lathe([[.2, 0], [.24, .1], [.16, .3]], { seg: 9 }).end(); continue; } g.mat({ body: CREAM, glaze: COBALT, rough: .4, uvs: 1 }).at(x, -.5, z).lathe([[.22, 0], [.24, .08], [.13, .25], [.24, .6], [.12, .9], [.2, 1.0]], { seg: 10, smooth: 12, d: (b, y) => (y - .72) / .2 }).end(); if (i % 6 === 0) g.at(x, -.5, z).mat({ body: CREAM, glaze: COBALT, rough: .35, uvs: .9 }).lathe([[.55, 0], [.55, 1.3], [.7, 1.4], [.4, 1.55], [.5, 1.9], [.75, 2.4], [.6, 2.8], [.3, 3], [.45, 3.2], [.3, 3.15]], { seg: 22, smooth: 26, d: (b, y) => (y - 2.1) / .4, gold: .5 }).end(); }
  const rail = []; for (let i = 0; i <= 40; i++) { const a = lerp(.68, TAU - .68, i / 40); rail.push([Math.sin(a) * 15.3, .56, -Math.cos(a) * 15.3, .2]); } g.mat({ body: CREAM, glaze: COBALT, rough: .35, uvs: .6 }).tube(rail, { seg: 8, sub: 90, d: 3 });
  const n = mesh(g, 'near'); home.add(n); casters.push(n);
  g = new Geo(); cup(g, 0, -33, 0, 17.6, 32.9, 12, { drip: 11, flare: .12 }); for (let i = 0; i < 11; i++) { const a = 1.1 + i * .42; cypress(g, Math.sin(a) * 16.8, -.8, -Math.cos(a) * 16.8, 4.5 + R() * 4, i); } for (const [a, s] of [[2.2, 3.2], [3.5, 3.8], [4.4, 3]]) house(g, Math.sin(a) * 21, -4, -Math.cos(a) * 21, s, Math.atan2(-Math.sin(a), Math.cos(a)), true); home.add(mesh(g, 'far'));
  let v = 0;
  return { home, fixed, casters, unseen: [floor], tick(dt) {
    world.statue.visible = STAGE.asleep !== false; const want = STAGE.held ? STAGE.rise : STAGE.stop ? 13 : 0, left = want - STAGE.rise; if (Math.abs(left) > .004) { const top = want ? 3 : 5; v += Math.max(-dt * 2.4, Math.min(dt * 2.4, Math.sign(left) * Math.min(top, Math.sqrt(Math.abs(left) * 4)) - v)); STAGE.rise += v * dt; if (Math.abs(want - STAGE.rise) < .03) { STAGE.rise = want; v = 0; } }
  } };
}
let clothM; const clothMat = () => (clothM ||= ceramic({ FOGGED: 1, SHADOWED: 1 }, { side: THREE.DoubleSide }));

export const PLACES = [
  { look: 1, sun: [-.74, .40, .30], sunC: [4.9, 3.5, 2.1], lo: [.30, .27, .25], hi: [.30, .46, .78], isle: [0, 0, 0], build: ({ world: w }) => ({ home: w.home, casters: w.home.children.filter((m) => m.isMesh).slice(0, 3), unseen: [w.floor] }) },
  { sun: [-.62, .70, .30], isle: [-10, -4, 14], lo: [.78, .62, .42], hi: [.80, .86, .98], build: racks,
    stage: { R: 6.2, sea: null, fly: [4.6, 6.2], stop: 0,
      hound: (s) => [s * 8.7, [-SH, 0, SH][(Math.random() * 3) | 0], -5 + Math.random() * 5], bull: () => [(Math.random() < .5 ? -1 : 1) * 8.8, SH, -4.2],
      swift: (a) => [Math.sin(a) * 6, 8, -24], perch: (a) => { const k = Math.round((Math.abs(a) * 7) % 1 * 2) - 1; return [Math.sign(a || 1) * 8.75, (STAGE.stop >= 4 || k < 0 ? -2.2 : k * SH), -1.5 - Math.abs(a) * 7]; } } },
  { sun: DAY, isle: [-34, -27, 62], build: works, stage: { sea: null, ground: 22, vats: VATS, hound: (s) => [s * 15.5, 0, -14.5], bull: () => [0, 0, -19], perch: null } },
  { sun: [-.25, .55, -.80], sunC: [4.4, 2.1, .95], lo: [.92, .34, .13], hi: [.34, .32, .56], fog: [.40, .11, .04, .9], isle: null, build: furnace, stage: { sea: -1.9, lava: true, hound: (s) => [s * 13.6, .1, -9.2], bull: () => [-7.5, .1, -15.5], swift: (a) => [Math.sin(a) * 20, 14, -20] } },
  // sunset to match the last concept painting. dusk: .55 with sunC [4.4, 2.15, .95], hi [.42, .40, .78] brings back the paler evening
  { sun: [-.70, .17, -.52], sunC: [5.2, 2.0, .62], lo: [.50, .24, .20], hi: [.26, .25, .62], fog: [.50, .20, .24, 1], dusk: 1, isle: [-80, -35, 80], build: terrace, stage: { sea: null, ground: 16, asleep: true, hound: (s) => [s * 14.6, 1, -5], bull: () => [0, -.4, -14] } },
];
const OLD_HARBOUR = PLACES[0]; if (ART.on) PLACES[0] = HARBOUR;   // the harbour rebuilt from baked art
export const oldHarbour = () => { PLACES[0] = OLD_HARBOUR; };   // if the baked art does not load, the game still starts with the old one
const OLD_TERRACE = PLACES[4]; if (ART.on) PLACES[4] = { ...SUMMIT, stage: OLD_TERRACE.stage };   // the last level rebuilt round the colossus
export const oldTerrace = () => { PLACES[4] = OLD_TERRACE; };
