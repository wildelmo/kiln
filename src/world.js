// The harbour: a floating plate in turquoise water below a mountain of broken cups.
import * as THREE from 'three';
import { Geo, ss, lerp } from './geo.js';
import { ceramic, waterMat, U } from './shader.js';
import { rng, waterNormals } from './textures.js';

export const ARENA_R = 8.2;
const TAU = Math.PI * 2;
const CREAM = '#e9e0cc', COBALT = '#0f2fa6', ROCK = '#8d8271';

export function cup(g, x, y, z, r, h, seed, { drip = h * .35, flare = .16, seg = 56, rim = 1, glaze = COBALT, top = '#7f9a4a' } = {}) {
  // a terrace built like a giant thick-walled cup, broken and settled into the hill
  const R = rng(seed), p1 = R() * 6, p2 = R() * 6, k1 = 3 + (R() * 3 | 0), chips = Array.from({ length: 7 }, () => [R() * TAU, .08 + R() * .16, .03 + R() * .10]);
  const Q = rng(seed + 77), k2 = 4 + (Q() * 4 | 0), p3 = Q() * 6, bites = Array.from({ length: 5 + (Q() * 4 | 0) }, () => [Q() * TAU, .10 + Q() * .16, .10 + Q() * .22]);
  // a thrown wall is never a clean drum: slumped panels, a fine tremor, and bites out of the rim
  const wob = (a, yy) => { let w = 1 + .045 * Math.sin(a * k1 + p1) + .02 * Math.sin(a * 11 + p2); if (yy === undefined) return w; const tt = Math.max(0, Math.min(1.1, yy / h));
    w += .034 * (Math.abs(Math.sin(a * k2 + p3 + tt * 1.4)) - .6) * (1 - tt * .4) + .010 * Math.sin(a * 23 + tt * 9 + p1);
    for (const c of bites) { const d = Math.abs(Math.atan2(Math.sin(a - c[0]), Math.cos(a - c[0]))); if (d < c[1]) w -= .055 * (1 - d / c[1]) * ss(1 - c[2], 1, tt); } return w; };
  g.mat({ body: CREAM, glaze, rough: .38, uvs: .11 }).at(x, y, z);
  const lip = Math.min(1.6, h * .07);
  g.lathe([[r * (1 - flare), 0], [r * (1 - flare * .8), h * .2], [r * (1 - flare * .45), h * .5], [r * (1 - flare * .15), h * .8], [r, h - lip * 1.5], [r * 1.012 + lip * .3, h - lip], [r * 1.012 + lip * .3, h], [r * 1.0, h + lip * .25], [r * .965, h], [r * .95, h - lip * .5]], {
    seg, smooth: 26, wob, d: (a, yy) => (yy - (h - drip * (.55 + .4 * Math.sin(a * 2 + p2) * Math.sin(a * 5 + p1)))) / (drip * .85), gold: (a, yy) => (Math.sin(a * 3 + p1 + yy * .08) > .82 ? .5 : 0), ao: (a, yy) => lerp(.55, 1, ss(0, h * .3, yy)),
  });
  g.mat({ body: '#9a9a5c', rough: .95, uvs: .1 }).lathe([[r * .96, h - lip * .55], [r * .5, h - lip * .3], [0, h - lip * .2]], { seg, wob });
  g.end(); return { x, y: y + h - lip * .5, z, r: r * .93, y0: y, h, R: r, flare, wob };
}
export function house(g, x, y, z, s, ry, dome) {
  g.at(x, y, z, 0, ry); g.mat({ body: '#f6f0e2', glaze: COBALT, rough: .7, uvs: .3 });
  const box = (w, h, d, ox = 0, oy = 0, oz = 0, bd) => { const o = { body: bd }; for (const [n, u, v] of [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]]]) { const D = [w / 2, h / 2, d / 2]; g.grid(1, 1, (a, b) => [0, 1, 2].map((k) => (n[k] + u[k] * (a * 2 - 1) + v[k] * (b * 2 - 1)) * D[k] + [ox, oy + h / 2, oz][k]), { uv: (a, b) => [a * w * .3, b * h * .3], attr: () => o }); } };
  box(s, s * .9, s); const dark = [.02, .04, .12]; box(s * .22, s * .4, .06, 0, 0, s / 2, dark); box(s * .14, s * .18, .06, s * .3, s * .45, s / 2, dark); box(s * .14, s * .18, .06, -s * .3, s * .45, s / 2, dark); box(.06, s * .18, s * .14, s / 2, s * .45, 0, dark); box(.06, s * .18, s * .14, -s / 2, s * .45, 0, dark);
  if (dome) g.at(0, s * .9, 0).mat({ glaze: '#0c34c0', d: 9, uvs: .3 }).lathe([[s * .42, 0], [s * .42, s * .1], [s * .36, s * .3], [s * .2, s * .43], [.03, s * .48], [.03, s * .65], [0, s * .66]], { seg: 14 }).end();
  g.end();
}
export function cypress(g, x, y, z, h, s) { g.mat({ body: s % 3 < 1 ? '#2c4a2b' : '#35552c', rough: .9, uvs: .5 }).at(x, y, z).lathe([[.02 * h, 0], [.03 * h, h * .06], [h * .12, h * .14], [h * .125, h * .35], [h * .08, h * .7], [0, h]], { seg: 9, smooth: 9, wob: (a, yy) => 1 + .22 * Math.sin(a * 4 + yy * 3 + s) + .22 * Math.sin(yy * 9 / h * 3 + s * 2 + a) * (yy / h) , ao: (a, yy) => lerp(.30, 1, yy / h) * (.8 + .2 * Math.sin(a * 4 + yy * 3 + s)) }).end(); }
export function bush(g, x, y, z, r, s) { g.mat({ body: s % 2 ? '#3f5f26' : '#56752c', rough: .95, uvs: .8 }).at(x, y, z).ball(r, { seg: 9, rows: 6, sy: .75, wob: (a, yy) => 1 + .22 * Math.sin(a * 3 + s + yy * 4), ao: (a, yy) => lerp(.4, 1, yy / r * .5 + .5) }).end(); }
export function rock(g, x, y, z, r, h, seed, crock) { // faceted crag: every quad keeps its own normal
  const R = rng(seed), P = [], S = 9, V = 7, lean = [(R() - .5) * .5, (R() - .5) * .5];
  for (let j = 0; j <= V; j++) { const t = j / V, tw = R() * .25; for (let i = 0; i < S; i++) { const a = (i + tw + (R() - .5) * .5) / S * TAU, rr = r * (1.05 - Math.pow(t, 1.5)) * (.72 + R() * .55) * (j % 2 ? 1.12 : .86); P.push([Math.cos(a) * rr + lean[0] * h * t, h * (t * 1.15 - .15 + (R() - .5) * .10 * (j < V ? 1 : 0)), Math.sin(a) * rr + lean[1] * h * t]); } }
  g.mat(crock ? { body: CREAM, glaze: COBALT, rough: .3, uvs: .3, gold: .25 } : { body: ROCK, rough: .9, uvs: .3 }).at(x, y, z);
  for (let j = 0; j < V; j++) for (let i = 0; i < S; i++) { const a = P[j * S + i], b = P[j * S + (i + 1) % S], c = P[(j + 1) * S + i], d = P[(j + 1) * S + (i + 1) % S]; g.grid(1, 1, (u, v) => (v < .5 ? (u < .5 ? b : a) : (u < .5 ? d : c)), { uv: (u, v, p) => [(p[0] + p[2]) * .3, p[1] * .3], attr: (u, v, p) => (crock ? { ao: lerp(.55, 1, ss(-h * .1, h * .6, p[1])), d: Math.sin(p[1] * 1.9 + p[0] * 1.1 + seed * 2.3) * 5 - 1 } : { ao: lerp(.55, 1, ss(-h * .1, h * .6, p[1])) }) }); }
  g.end();
}
export function plate(g, r, h, seg, { drip = .5, body = CREAM, uvs = .5, top = true } = {}) {
  g.mat({ body, glaze: COBALT, rough: .36, uvs });
  g.lathe([[r * .55, -h * 1.5], [r * .62, -h], [r * .82, -h * .72], [r * .97, -h * .25], [r * 1.015, -h * .02], [r * 1.015, h * .10], [r * .995, h * .16], [r * .97, h * .13], [r * .955, 0]], { seg, smooth: 20, d: (a, y) => (y + h * .28) / drip, gold: (a) => (Math.sin(a * 2.3 + 1) > .8 ? .6 : 0), ao: (a, y) => lerp(.5, 1, ss(-h, 0, y)) });
  if (top) g.lathe([[r * .955, 0], [r * .8, -h * .03], [r * .4, -h * .05], [0, -h * .05]], { seg, smooth: 8, d: (a, y, p, v) => { const q = 1 - v; return Math.max((q - .93) * 40, (.03 - Math.abs(q - .72)) * 40) - .9; }, gold: .5 });
}
export function rope(g, a, b, sag, r = .07) { const pts = []; for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t), r]); } g.mat({ body: '#a77f4c', rough: .9, uvs: 6 }).tube(pts, { seg: 7, sub: 26 }); }
export function bottle(g, s) { // the great kiln
  const seams = (a, y) => (Math.abs(Math.sin(y * 9.0 / s * .5)) < .06 ? .8 : 0);
  g.mat({ body: '#16309a', glaze: '#0d2796', rough: .2, d: 9, uvs: .22 }).lathe([[.92, -.1], [1, .1], [1.06, .5], [1.02, 1.0], [.86, 1.42], [.56, 1.78], [.36, 2.05], [.30, 2.35], [.31, 2.62], [.40, 2.74], [.43, 2.82], [.38, 2.88], [.31, 2.84], [.26, 2.6]].map((q) => [q[0] * s, q[1] * s]), { seg: 60, smooth: 44, gold: .45, cav: { a: -.35, y: .34 * s, wa: .34, hy: .36 * s, depth: .32 }, hot: (a, y) => ss(2.80 * s, 2.9 * s, y) });
  g.mat({ hot: 1, uvs: .3 }).at(0, 2.72 * s, 0).lathe([[.32 * s, 0], [0, .02 * s]], { seg: 24 }).end();
}
export function giant(g) { // the maker asleep on his hill: kneeling, head bowed, glaze poured over his shoulders, one arm lost
  const m = { body: '#efe9dc', glaze: '#e4dcc9', rough: .5, uvs: .8, gold: .3 }, DR = { ...m, glaze: COBALT, rough: .28 }, PI = Math.PI, S = 4.3;
  const T = (pts, o = {}) => g.mat(m).tube(pts, { seg: 16, sub: 14, ...o });
  const pour = (a, y) => (y - (1.0 - .62 * Math.max(0, Math.sin(a * 7 + .5)) ** 4 - .08 * Math.sin(a * 3 + 1))) * 14, cap = (a, y) => (y + .08 + .16 * Math.sin(a * 5)) * 12;
  g.at(0, 2.75 * S, 0, 0, 0, 0, S);
  // hips, thighs forward along the ground, shins folded back under
  g.mat(m).at(0, -1.25, -.1).lathe([[0, -1.5], [1.0, -1.45], [1.15, -.8], [.85, -.1], [.6, .12], [0, .15]], { seg: 30, smooth: 22, squash: .8 }).end();
  for (const s of [-1, 1]) { T([[s * .5, -1.5, .1, .52], [s * .66, -1.85, .95, .5], [s * .72, -2.2, 1.7, .46]]); g.mat(m).at(s * .72, -2.25, 1.75).ball(.5, { seg: 16, rows: 10 }).end(); T([[s * .72, -2.4, 1.6, .4], [s * .8, -2.5, .4, .36], [s * .85, -2.55, -.9, .3]]); }
  // torso leaning forward
  g.at(0, 0, 0, .2);
  g.mat(DR).lathe([[0, -1.25], [.80, -1.22], [.86, -.95], [.78, -.45], [.82, 0], [1.0, .42], [1.20, .80], [1.12, 1.04], [.68, 1.22], [.38, 1.32], [.32, 1.36]], { seg: 56, smooth: 40, squash: .62, d: pour });
  for (const s of [-1, 1]) g.mat(m).at(s * .50, .72, .40, .1, s * .35).ball(.42, { seg: 16, rows: 10, sy: .7, squash: .5 }).end();
  // head bowed, the crack only faintly lit
  g.at(0, 1.32, .04, .42); T([[0, -.12, -.02, .33], [0, .14, .02, .27], [0, .34, .07, .25]], { cap: false });
  g.mat(m).at(0, .74, .12).lathe([[0, -.54], [.17, -.52], [.29, -.41], [.39, -.18], [.44, .10], [.42, .34], [.32, .52], [.16, .61], [0, .63]], { seg: 36, smooth: 30, squash: 1.04, gold: (a, y) => (Math.abs(a - .75 - Math.sin(y * 9) * .12) < .5 && y > .1 ? 1 : .1) }).end(); g.end();
  // the arm he kept, hand resting on his knee
  g.at(-1.24, .90, 0); g.mat(DR).ball(.46, { seg: 18, rows: 12, d: cap }); T([[0, -.05, 0, .38], [-.06, -.6, .35, .36], [-.1, -1.15, .8, .28]]); g.mat(m).at(-.1, -1.15, .8).ball(.29, { seg: 12, rows: 8 }).end(); T([[-.1, -1.15, .8, .27], [.1, -1.75, 1.25, .30], [.3, -2.35, 1.6, .22]]);
  g.mat(m).at(.36, -2.62, 1.72, .9).ball(.38, { seg: 16, rows: 10, sy: 1.05, squash: .5 }).end(); for (let k = 0; k < 4; k++) T([[.36 + (k - 1.5) * .2, -2.75, 1.95, .11], [.36 + (k - 1.5) * .22, -3.0, 2.25, .11], [.36 + (k - 1.5) * .23, -3.3, 2.32, .09]], { seg: 8, sub: 6 }); g.end();
  // the arm he lost
  g.at(1.24, .90, 0); g.mat(DR).ball(.46, { seg: 18, rows: 12, d: cap }); g.mat(m).tube([[0, -.05, 0, .38], [.04, -.32, .02, .37], [.06, -.52, 0, .33]], { seg: 16, sub: 8, cap: false }); g.mat({ body: '#2a1a14', rough: .9 }).at(.06, -.44, 0).ball(.31, { seg: 10, rows: 6, sy: .3 }).end();
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; g.mat(m).at(.06 + Math.sin(a) * .31, -.52, Math.cos(a) * .31, PI, a, 0).shard(.07 + (i % 3) * .03, .17, .05).end(); } g.end();
  // the house somebody built on his shoulder
  g.at(-.78, 1.20, -.04, 0, .3, .10, 1.25); g.mat({ body: '#6f7d3a', rough: .95, uvs: 2 }).ball(.30, { seg: 12, rows: 6, sy: .22 }); g.mat({ body: '#fdf6e6', rough: .7, uvs: 3 }).lathe([[.11, .02], [.11, .17], [0, .18]], { seg: 12, smooth: 4 }); g.mat({ body: COBALT, rough: .2, uvs: 3 }).at(0, .17, 0).ball(.115, { seg: 12, rows: 8 }).end(); g.end();
  g.end(); g.end();
}

export function buildWorld(scene) {
  // two layers: `home` is the harbour platform and what floats near it, `isle` is the island seen from every level
  const out = { static: [], home: new THREE.Group(), isle: new THREE.Group() }; let into = out.home; scene.add(out.home, out.isle);
  const near = ceramic({ FOGGED: 1, SHADOWED: 1, WATERBOUNCE: 1 }), far = ceramic({ FOGGED: 1, WATERBOUNCE: 1, DRIPX: '.26' });
  const add = (g, m) => { const o = new THREE.Mesh(g.build(), m); o.matrixAutoUpdate = false; into.add(o); out.static.push(o); return o; };
  const R = rng(4242);

  // ---- arena plate
  let g = new Geo(); plate(g, ARENA_R, 1.0, 120, { top: false, uvs: .5, drip: .55 }); add(g, near);
  g = new Geo(); g.mat({ body: '#eee5d2', glaze: '#0f2fa6', rough: .24 }).lathe([[ARENA_R * .957, 0], [ARENA_R * .7, 0], [ARENA_R * .35, 0], [0, 0]], { seg: 96 });
  const uv = g.u; for (let i = 0; i < g.p.length / 3; i++) { uv[i * 2] = g.p[i * 3] / (ARENA_R * .957) * .5 + .5; uv[i * 2 + 1] = g.p[i * 3 + 2] / (ARENA_R * .957) * .5 + .5; }
  out.floor = add(g, ceramic({ FLOOR: 1, SHADOWED: 1 }));

  // ---- stepping plates, mooring posts, ropes
  g = new Geo(); out.steps = [[0.5, -15.2, 3.4], [-1.0, -23.2, 2.7], [-2.5, -30, 2.3], [-13.5, -9.5, 2.7], [14, -8.5, 2.6]];
  for (const [x, z, r] of out.steps) { g.at(x, -.12, z, .03 * Math.sin(x), x, .02); plate(g, r, .7, 64, { uvs: .7, drip: .38 }); g.end(); }
  const post = (x, z, s) => { g.mat({ body: CREAM, glaze: COBALT, rough: .34, uvs: .9 }).at(x, -1.6, z, 0, x, 0, s).lathe([[.62, 0], [.6, 1.6], [.66, 2.2], [.72, 2.5], [.60, 2.62], [.46, 2.7], [.44, 2.82], [.68, 3.0], [.78, 3.3], [.74, 3.7], [.52, 3.95], [.44, 4.02], [.50, 4.12], [.44, 4.22], [.2, 4.32], [.12, 4.36], [.17, 4.5], [0, 4.6]], { seg: 30, smooth: 44, d: (a, y) => Math.max((y - 3.55) / .5, (.10 - Math.abs(y - 2.5)) * 9, (.05 - Math.abs(y - 3.05)) * 14, (y > .9 && y < 2.2) ? (y - 1.75) / .5 : -9), gold: (a, y) => (Math.sin(a * 2 + y) > .7 ? .5 : 0) }).end();
    for (let k = 0; k < 4; k++) g.mat({ body: '#a77f4c', rough: .9, uvs: 5 }).at(x, -1.6 + (1.35 + k * .15) * s, z, .06 * (k % 2 ? 1 : -1)).tube(Array.from({ length: 13 }, (_, i) => [Math.cos(i / 12 * TAU) * .7 * s, 0, Math.sin(i / 12 * TAU) * .7 * s, .085 * s]), { seg: 6, sub: 30, cap: false }).end(); };
  post(-7.4, -6.6, 1); post(8.0, -5.4, .92); post(-9.6, 1.2, 1.05); post(9.7, 2.2, 1);
  rope(g, [-7.0, .6, -7.2], [-2.2, .1, -13.2], .7); rope(g, [7.5, .5, -6.0], [3.4, .1, -13.4], .7); rope(g, [-.6, .1, -18.6], [-1, .1, -20.6], .2, .05); rope(g, [1.8, .1, -18.4], [.6, .1, -20.8], .2, .05); rope(g, [-7.9, .5, -6.8], [-11.6, .1, -8.0], .5);
  // drowned crockery
  for (let i = 0; i < 46; i++) { const a = R() * TAU, d = 10 + R() * 17, x = Math.cos(a) * d, z = Math.sin(a) * d - 5, s = .7 + R() * 1.5; g.at(x, -.9 - R() * 1.3, z, R() * 2 - 1, R() * 6, R() * 1.4 - .7); if (i % 3) g.mat({ body: CREAM, glaze: COBALT, uvs: .6, d: i % 2 ? .5 : -9 }).lathe([[s, 0], [s * 1.05, s * .5], [s * .9, s * 1.2]], { seg: 9, arc: 1 + R() * 1.6, smooth: 6 }); else plate(g, s, .3, 24, { uvs: .6, drip: .2 }); g.end(); }
  add(g, near);

  // ---- wrecked teapot, a cave you could row into
  g = new Geo(); g.at(-15.5, -1.6, -39, 0, .42, .10, 1);
  const pot = [[3.2, 0], [5.6, 1.2], [7.3, 3.6], [7.6, 5.6], [6.8, 8.0], [5.0, 9.6], [3.6, 10.2], [3.3, 10.6], [3.7, 10.9], [3.2, 11.2], [2.0, 11.7], [.6, 12.1], [.5, 12.5], [.9, 13.0], [.6, 13.5], [0, 13.6]];
  g.mat({ body: CREAM, glaze: COBALT, rough: .3, paint: 1, uvs: .17 }).lathe(pot, { seg: 84, smooth: 64, d: (a, y) => Math.max((y - 12.3) / 1.2, (.35 - Math.abs(y - 10.3)) * 3), gold: (a, y) => (Math.sin(a * 2.1 + .6 + y * .16) > .45 ? .75 : 0), wob: (a, y) => { let da = a - .15; const e = Math.hypot(da / .62, (y - 3.9) / 3.5); return e < 1 ? 1 - .50 * ss(0, .3, 1 - e) : 1 + .06 * Math.max(0, 1 - Math.abs(e - 1.04) * 9); }, ao: (a, y) => { const e = Math.hypot((a - .15) / .62, (y - 3.9) / 3.5); return e < 1 ? lerp(1, .06, ss(.0, .4, 1 - e)) : 1; }, hot: (a, y) => { const e = Math.hypot((a - .15) / .4, (y - 1.6) / 1.2); return e < 1 ? .55 * (1 - e) : 0; } });
  g.mat({ body: CREAM, glaze: COBALT, rough: .3, uvs: .25 }).tube([[-6.2, 9.0, 0, .85], [-10.2, 11.5, 0, 1.0], [-12.6, 8.6, 0, 1.05], [-10.8, 4.4, 0, .95], [-6.8, 2.6, 0, .8]], { seg: 18, sub: 40, d: (t) => Math.cos(t * 5 + 1) * 2.2 });
  g.tube([[6.2, 3.4, 0, 1.7], [9.4, 4.6, 0, 1.3], [11.6, 7.8, 0, .95], [13.2, 9.4, 0, .85]], { seg: 20, sub: 30, cap: false, d: (t) => (t - .74) * 9, gold: .6 }); g.end();
  for (const [x, z, r, h] of [[-24, -31, 2.2, 4.4], [-9, -33, 1.5, 1.9], [-27, -38, 2.6, 5.5], [-5, -40, 1.6, 2.5], [7.5, -34, 1.2, 1.7], [20, -30, 1.7, 2.4], [26, -36, 2, 3.8], [-20, -22, 1.0, 1.4], [17.5, -23, .9, 1.1], [31, -18, 1.8, 3.2], [-26, -12, 1.4, 2.6], [22, 6, 1.6, 2.4], [-21, 13, 1.8, 3], [9, 24, 2, 3.6], [-8, 26, 1.4, 2]]) rock(g, x, -.6, z, r, h, (x * 7 + z * 13) | 0, true);
  // giant handle rising from the sea
  g.mat({ body: CREAM, glaze: COBALT, rough: .28, uvs: .3 }).at(20, -1.2, -25, 0, -.35).tube([[-5.6, -1, 0, 1.35], [-5.1, 3.4, 0, 1.3], [-1.6, 7.0, 0, 1.25], [3.2, 6.2, 0, 1.3], [5.6, 1.6, 0, 1.4], [5.8, -1.5, 0, 1.5]], { seg: 22, sub: 48, d: (t, p) => (p[1] - 4.6) / 1.7, gold: (t) => (Math.sin(t * 23) > .5 ? .6 : 0) }).end();
  add(g, near).userData.noShadow = 1;

  // ---- the mountain
  into = out.isle; g = new Geo(); const T = []; const C = (...a) => { const t = cup(g, ...a); T.push(t); return t; };
  C(34, -4, -128, 58, 20, 1, { drip: 5 }); C(40, 14, -134, 45, 17, 2, { drip: 4.4 }); C(44, 29, -138, 32, 15, 3, { drip: 4 }); C(42, 42, -140, 19, 9, 4, { drip: 5 });
  C(-14, -4, -104, 21, 16, 5, { drip: 6 }); C(2, -4, -88, 13, 10, 6, { drip: 4.5 }); C(72, -4, -96, 24, 22, 7, { drip: 8 }); C(92, 6, -118, 25, 30, 8, { drip: 9 }); C(56, -4, -78, 13, 11, 9, { drip: 4 }); C(26, -4, -76, 10, 6, 21, { drip: 3 });
  // walls of the harbour mouth
  C(-56, -5, -66, 22, 34, 10, { drip: 10 }); C(-46, -5, -36, 11, 21, 11, { drip: 8 }); C(-72, -5, -30, 26, 44, 12, { drip: 12 }); C(-40, -5, -90, 12, 15, 13, { drip: 5 });
  C(70, -5, -30, 18, 18, 14, { drip: 7 }); C(96, -5, -58, 26, 27, 15, { drip: 9 }); C(-62, -5, 26, 22, 20, 16, { drip: 8 }); C(58, -5, 38, 22, 24, 17, { drip: 9 }); C(0, -5, 88, 40, 18, 18, { drip: 7 }); C(-44, -5, 74, 20, 30, 19, { drip: 9 });
  add(g, far);
  g = new Geo(); g.at(42, 49, -140); bottle(g, 12.5); g.end();
  { const m = new Geo(); m.at(93, 35, -116, 0, -.72, 0, 1.55); giant(m); out.statue = add(m, far); }
  // lava steps down the terraces, clinging to each cup's outer wall
  const pour = (t, a, w) => g.mat({ hot: 1, uvs: .16 }).at(t.x, t.y0, t.z).grid(10, 22, (u, v) => {
    const y = -1 + v * (t.h + 1.6), over = ss(t.h - .4, t.h + .9, y), rr = lerp(t.R * lerp(1 - t.flare * .9, 1.03, Math.sqrt(Math.max(0, Math.min(1, y / t.h)))), t.R * .90, over) * t.wob(a) + .9 * (1 - Math.pow(Math.abs(u * 2 - 1), 2)), b = a + (u - .5) * w / t.R * (1 + .25 * Math.sin(v * 8 + t.R)); return [Math.sin(b) * rr, y, Math.cos(b) * rr];
  }, { uv: (u, v) => [u * w * .16, v * t.h * .06], attr: (u) => ({ hot: 1 - Math.pow(Math.abs(u * 2 - 1), 6) * .45 }) }).end();
  pour(T[3], -.42, 5); pour(T[2], -.38, 5.5); pour(T[1], -.40, 6.5); pour(T[0], -.36, 7.5);
  add(g, far);
  g = new Geo();
  T.forEach((t, k) => { const n = Math.round(t.r * 1.5); for (let i = 0; i < n; i++) { const a = R() * TAU, q = t.r * (.78 + R() * .2), x = t.x + Math.sin(a) * q, z = t.z + Math.cos(a) * q; if (Math.cos(a) * -t.z + Math.sin(a) * -t.x < -t.r * .35 && t.z < 20) continue; const kd = R(); if (T.some((o) => o !== t && o.y > t.y + 1 && Math.hypot(o.x - x, o.z - z) < o.r * 1.08)) continue; if (kd < .30) house(g, x, t.y - .3, z, 2.4 + R() * 2.2, Math.atan2(-x, -z) + (R() - .5) * .8, R() < .55); else if (kd < .66) cypress(g, x, t.y - .3, z, 4 + R() * 4.5, i); else bush(g, x, t.y - .2, z, 1 + R() * 1.5, i); } });
  for (let i = 0; i < 38; i++) { const a = -2.2 + R() * 3.6, d = 46 + R() * 50; rock(g, Math.sin(a) * d, -1, -Math.cos(a) * d, 2 + R() * 3, 3 + R() * 7, i + 300); }
  // aqueducts
  const arches = (x0, z0, x1, z1, n, h) => { const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0); g.mat({ body: CREAM, glaze: COBALT, rough: .6, uvs: .1 }).at(x0, -4, z0, 0, ry); const w = L / n; for (let i = 0; i <= n; i++) g.at(i * w, 0, 0).lathe([[1.5, 0], [1.25, h * .7], [1.6, h * .78]], { seg: 10 }).end(); for (let i = 0; i < n; i++) g.at((i + .5) * w, h * .7, 0).tube(Array.from({ length: 9 }, (_, k) => { const a = Math.PI * k / 8; return [-Math.cos(a) * w * .47, Math.sin(a) * w * .42, 0, 1.1]; }), { seg: 8, sub: 14 }).end(); g.tube([[-4, h + 2.6, 0, 1.6], [L / 2, h + 2.6, 0, 1.6], [L + 4, h + 2.6, 0, 1.6]], { seg: 8, sub: 14, d: .3 }); g.end(); };
  // crags at the foot of the cups
  T.forEach((t, k) => { if (t.y0 > 0) return; const n = Math.round(t.R * .32); for (let i = 0; i < n; i++) { const a = Math.atan2(-t.x, -t.z) + (R() - .5) * 2.6, q = t.R * (.88 + R() * .1); rock(g, t.x + Math.sin(a) * q, -1.4, t.z + Math.cos(a) * q, 1.8 + R() * 3.2, 2 + R() * 6, k * 50 + i); } });
  arches(-44, -72, -20, -106, 5, 14); arches(100, -88, 128, -66, 4, 22);
  add(g, far);

  // ---- water
  const wm = waterMat(); wm.uniforms.uNorm.value = waterNormals();
  const wg = new THREE.PlaneGeometry(900, 900, 1, 1); wg.rotateX(-Math.PI / 2); const w = new THREE.Mesh(wg, wm); w.position.y = -.62; w.renderOrder = 5; out.isle.add(w); out.water = w;
  // foam collars where pottery meets sea
  const fg = new THREE.BufferGeometry(), fp = [], fu = [], fi = []; const ring = (x, z, r0, r1) => { const b = fp.length / 3; for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU; for (const [r, v] of [[r0, 0], [r1, 1]]) { fp.push(x + Math.cos(a) * r, -.6, z + Math.sin(a) * r); fu.push(a * r0, v); } if (i < 40) { const k = b + i * 2; fi.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } };
  ring(0, 0, ARENA_R * .80, ARENA_R * .80 + 2.4); for (const [x, z, r] of out.steps) ring(x, z, r * .82, r * .82 + 1.4); ring(-15.5, -39, 5.2, 8.6); for (const [x, z] of [[-7.4, -6.6], [8, -5.4], [-9.6, 1.2], [9.7, 2.2]]) ring(x, z, .55, 1.3); ring(14.9, -26.9, 1.2, 2.6); ring(25.4, -23, 1.4, 2.8);
  fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2)); fg.setIndex(fi);
  const fm = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=uv;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'precision highp float;varying vec2 u;varying vec3 w;uniform sampler2D uTex;uniform float uTime;void main(){float n=texture2D(uTex,w.xz*.22+vec2(uTime*.01,-uTime*.013)).b, c=texture2D(uTex,w.xz*.35-uTime*.012).a;float pulse=.5+.22*sin(uTime*.9+n*7.);float f=smoothstep(pulse,.0,u.y+(n-.5)*1.1)+c*.5*(1.-u.y);gl_FragColor=vec4(vec3(.93,.99,1.),clamp(f*.75,0.,.8)*(1.-u.y)*smoothstep(0.,.03,u.y));}' });
  const foam = new THREE.Mesh(fg, fm); foam.renderOrder = 6; out.home.add(foam); out.foam = foam;
  return out;
}
