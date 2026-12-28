// The five creatures. Each is a jointed set of thrown, pulled and snapped clay parts, authored facing +Z.
import * as THREE from 'three';
import { Geo, ss, lerp } from './geo.js';
import { rng } from './textures.js';
import { COLOSSUS } from './colossus_rig.js';
const PI = Math.PI, TAU = PI * 2;
const BONE = '#d9ccb0', CREAM = '#e9dfca', COBALT = '#1230a4', TERRA = '#8f3f22', CEL = '#7f9a80', OX = '#5a0f0c';

// ---- kit
const joint = (g, x, y, z, r) => g.mat({ body: BONE, rough: .55, uvs: 3 }).at(x, y, z).ball(r, { seg: 12, rows: 8 }).end();
function teeth(g, n, f, { len = .2, w = .1, th = .05, body = '#e8dcc0', glaze = COBALT, hot = .22, seed = 1 } = {}) { // f(t)-> {p,rx,ry,rz}
  const R = rng(seed); for (let i = 0; i < n; i++) { const q = f((i + .5) / n, i), k = .65 + R() * .7; g.mat({ body, glaze, rough: .4, uvs: 3, d: R() < .3 ? 9 : -9 }).at(...q.p, q.rx || 0, q.ry || 0, (q.rz || 0) + (R() - .5) * .35).shard(len * k * (q.s || 1), w * (.8 + R() * .5) * (q.s || 1), th, { bend: .15, hot0: hot, hot1: 0 }).end(); }
}
// a leg segment: bulged tube from origin toward (0,-L,0) with a ball at the top
function limb(g, L, r0, r1, m, { ball = r0 * .82, d, bulge = 1.15, collar = true, seg = 12 } = {}) {
  joint(g, 0, 0, 0, ball);
  g.mat(m).lathe([[r1 * .5, -L], [r1, -L * .985], [r1 * 1.04, -L * .93], [r1 * .92, -L * .86], [lerp(r0, r1, .5) * bulge, -L * .5], [r0 * 1.02, -L * .24], [r0 * .92, -L * .13], [r0 * 1.06, -L * .09], [r0 * 1.02, -L * .03], [r0 * .6, -L * .02]].reverse().map(([r, y]) => [r, y]).reverse(), { seg, smooth: 18, d: d || ((a, y) => Math.max((y + L * .30) / (L * .35), collar ? (.035 - Math.abs(y + L * .9)) * 40 : -9)), gold: (a, y) => (Math.sin(a + y * 5) > .75 ? .6 : 0) });
}
function handle(g, pts, r, m, o = {}) { g.mat(m).tube(pts.map((p) => [...p, r]), { seg: 12, sub: 26, ...o }); }

const S = {};
// part(name,parent,[x,y,z],hp,build,{limb,vital})
function species(name, scale, info, fn) { const parts = []; fn((n, parent, pos, hp, build, o = {}) => { const g = new Geo(); build(g); parts.push({ name: n, parent: parts.findIndex((p) => p.name === parent), pos, hp, geo: g.build(), ...o }); }); S[name] = { name, scale, parts, ...info }; }

species('crab', 1.25, { hp: 3, score: 50, radius: .5 }, (part) => {
  const m = { body: TERRA, glaze: '#e4d6bb', rough: .45, uvs: 2.2 };
  part('body', null, [0, .46, 0], 3, (g) => {
    g.mat(m).lathe([[0, -.27], [.13, -.27], [.24, -.21], [.325, -.08], [.34, .04], [.30, .14], [.27, .18], [.30, .22], [.275, .225], [.24, .17], [.22, .08]], { seg: 40, smooth: 34, wob: (a, y) => 1 + (y > .16 ? .06 * Math.sin(a * 7) : 0), d: (a, y) => (y - .13) / .20, gold: (a, y) => (Math.sin(a * 2 + 2) > .35 ? .8 : 0) });
    g.mat({ hot: .92, uvs: 2 }).at(0, .10, 0).lathe([[.25, 0], [.14, .035], [0, .05]], { seg: 24 }).end();
    teeth(g, 15, (t) => { const a = t * TAU; return { p: [Math.sin(a) * .275, .20, Math.cos(a) * .275], ry: a, rx: -.10 + .28 * Math.cos(a), s: 1 + .35 * Math.cos(a) }; }, { len: .17, w: .10, th: .05, body: '#a34a26', seed: 4, hot: .3 });
    for (const s of [-1, 1]) handle(g, [[s * .30, .10, -.04], [s * .43, .13, -.06], [s * .45, 0, -.06], [s * .33, -.08, -.04]], .035, { ...m, d: 9 });
  }, { vital: 1 });
  part('lid', 'body', [0, .20, -.24], 2, (g) => {
    g.at(0, .02, .25).mat(m).lathe([[.20, -.02], [.27, -.03], [.295, 0], [.28, .035], [.20, .10], [.09, .135], [.05, .15], [.045, .175], [.08, .20], [.07, .235], [0, .25]], { seg: 36, smooth: 26, wob: (a, y) => 1 + (y < .02 ? .05 * Math.sin(a * 6 + 1) : 0), d: (a, y) => (y - .04) / .12, gold: .5 });
    g.mat({ hot: .75, uvs: 2 }).lathe([[0, .06], [.15, .035], [.255, -.02]], { seg: 24 });
    teeth(g, 13, (t) => { const a = t * TAU; return { p: [Math.sin(a) * .255, .0, Math.cos(a) * .255], ry: a, rx: PI - .12, s: 1 + .45 * Math.cos(a) }; }, { len: .13, w: .085, th: .045, body: '#a34a26', seed: 9, hot: .3 }); g.end();
  });
  for (let i = 0; i < 6; i++) {
    const s = i < 3 ? -1 : 1, k = i % 3, a = s * (1.0 + k * .62) - 0, x = Math.sin(a) * .27, z = Math.cos(a) * .27;
    part('leg' + i, 'body', [x, -.08, z], 1, (g) => { g.at(0, 0, 0, 0, a).at(0, 0, 0, -2.05).mat({}); limb(g, .29, .062, .05, { ...m, body: TERRA }, { d: (aa, y) => (y + .10) / .10 }); g.end().end(); }, { limb: 1, ang: a });
    part('shin' + i, 'leg' + i, [Math.sin(a) * .29 * Math.sin(2.05), -.29 * Math.cos(2.05), Math.cos(a) * .29 * Math.sin(2.05)], 1, (g) => {
      g.at(0, 0, 0, 0, a).at(0, 0, 0, -.30); joint(g, 0, 0, 0, .046); g.mat(m).lathe([[0, -.54], [.018, -.44], [.045, -.22], [.052, -.10], [.036, -.03], [.02, -.02]], { seg: 10, smooth: 14, d: (aa, y) => (y + .12) / .1, gold: .4 }); g.end().end();
    }, { limb: 1 });
  }
});

species('hound', 1.18, { hp: 6, score: 100, radius: .7 }, (part) => {
  const m = { body: CREAM, glaze: COBALT, rough: .38, uvs: 1.6 };
  const dr = (line, len) => (a, y, p) => (p[2] === undefined ? 0 : (-p[2] - line) / len); // lathe laid on its side: local -Z is up
  part('body', null, [0, 1.0, 0], 5, (g) => {
    g.at(0, 0, 0, PI / 2).mat(m).lathe([[0, -.62], [.13, -.62], [.20, -.55], [.225, -.44], [.20, -.30], [.18, -.22], [.215, -.12], [.275, .06], [.30, .24], [.285, .40], [.22, .50], [.18, .55], [.20, .60], [.14, .62], [0, .62]], { seg: 32, smooth: 44, swap: true, d: (a, y, p) => Math.max(dr(.02, .22)(a, y, p), (.03 - Math.abs(y + .24)) * 40, (.028 - Math.abs(y - .52)) * 40), gold: (a, y) => (Math.sin(a * 2 + y * 6) > .35 ? .8 : 0), cav: { a: 1.5, y: .16, wa: .55, hy: .17, depth: .30 } }).end();
    g.mat({}); teeth(g, 9, (t) => { const a = t * TAU; return { p: [.25, -.02 + Math.sin(a) * .13, .16 + Math.cos(a) * .17], rz: -PI / 2 + .3 * Math.sin(a), ry: 0, rx: Math.cos(a) * .5 }; }, { len: .10, w: .08, th: .04, seed: 3 });
  }, { vital: 1 });
  part('tail', 'body', [0, .16, -.52], 1, (g) => handle(g, [[0, 0, 0], [0, .26, -.14], [0, .50, -.05], [0, .52, .16], [0, .34, .26], [0, .12, .20]], .058, m, { d: (t) => (Math.sin(t * 7) > -.2 ? 3 : -3) }));
  part('neck', 'body', [0, .10, .55], 2, (g) => { joint(g, 0, 0, 0, .15); g.at(0, 0, 0, .95).mat(m).lathe([[.12, .02], [.165, .05], [.15, .10], [.135, .20], [.15, .30], [.17, .34], [.12, .36]], { seg: 20, smooth: 18, d: (a, y) => Math.max((.03 - Math.abs(y - .06)) * 40, (y - .24) / .12), gold: .5 }).end(); });
  part('head', 'neck', [0, .20, .30], 3, (g) => {
    joint(g, 0, 0, 0, .125);
    g.at(0, .05, .02, PI / 2 + .12).mat(m).lathe([[0, -.18], [.10, -.17], [.165, -.08], [.175, .04], [.145, .18], [.105, .36], [.075, .56], [.045, .74], [.012, .86], [0, .87]], { seg: 28, smooth: 34, squash: .62, swap: true, arc: PI * 1.25, a0: PI - PI * .625, d: (a, y, p) => Math.max((-p[2] - .035) / .10, (.10 - y) * 6), gold: (a, y) => (Math.sin(y * 13) > .7 ? .7 : 0) }).end();
    g.mat({ hot: .8, uvs: 3 }).at(0, .015, .02, PI / 2 + .12).lathe([[.12, -.06], [.13, .1], [.09, .36], [.035, .72], [0, .82]], { seg: 14, smooth: 14, squash: .3, arc: PI, a0: PI / 2 }).end();
    teeth(g, 18, (t, i) => { const s = i % 2 ? 1 : -1, k = (i >> 1) / 8; return { p: [s * lerp(.135, .025, k), .0 - k * .085, .12 + k * .68], rx: PI - .15, ry: s * .9 }; }, { len: .12, w: .06, th: .035, seed: 11 });
    for (const s of [-1, 1]) { handle(g, [[s * .10, .10, -.04], [s * .15, .27, -.10], [s * .12, .36, .03], [s * .07, .26, .12], [s * .07, .12, .12]], .030, { ...m, d: 9 }); g.mat({ hot: 1, uvs: 3 }).at(s * .118, .115, .17, .2, s * .5, s * -.5).ball(.032, { seg: 8, rows: 5, sy: .5 }).end(); }
  }, { crit: 1 });
  part('jaw', 'head', [0, -.03, .0], 1, (g) => {
    g.at(0, 0, 0, PI / 2 + .02).mat(m).lathe([[.02, -.10], [.12, -.06], [.135, .06], [.10, .26], [.07, .48], [.035, .66], [0, .72]], { seg: 20, smooth: 22, squash: .45, swap: true, arc: PI * 1.1, a0: -PI * .55, d: (a, y, p) => (p[2] - .0) * 8 - .7 + (y < .06 ? 2 : 0) }).end();
    g.mat({ hot: .85, uvs: 3 }).at(0, .005, 0, PI / 2 + .02).lathe([[.10, -.02], [.115, .08], [.07, .36], [0, .66]], { seg: 14, smooth: 12, squash: -.14, arc: PI, a0: -PI / 2 }).end();
    teeth(g, 14, (t, i) => { const s = i % 2 ? 1 : -1, k = (i >> 1) / 6; return { p: [s * lerp(.115, .025, k), .005, .12 + k * .52], rx: -.1, ry: s * .9 }; }, { len: .11, w: .055, th: .03, seed: 12 });
  });
  [[-1, .40], [1, .40], [-1, -.42], [1, -.42]].forEach(([s, z], i) => {
    part('leg' + i, 'body', [s * .21, -.06, z], 2, (g) => { g.at(0, 0, 0, i < 2 ? .28 : -.34); limb(g, .44, .10, .068, m, { bulge: 1.2 }); g.end(); }, { limb: 1 });
    part('shin' + i, 'leg' + i, [0, -.44 * Math.cos(i < 2 ? .28 : .34), i < 2 ? -.44 * Math.sin(.28) : .44 * Math.sin(.34)], 1, (g) => {
      g.at(0, 0, 0, i < 2 ? -.18 : .30); limb(g, .42, .068, .052, m); g.at(0, -.45, 0, i < 2 ? .18 : -.30); joint(g, 0, .01, 0, .05); for (let k = -1; k <= 1; k++) g.mat({ ...m, d: k ? -9 : 9 }).at(k * .045, -.035, .055, PI / 2 + .2, k * .3).ball(.045, { seg: 8, rows: 6, sy: 1.7 }).end(); g.end().end();
    }, { limb: 1 });
  });
});

species('heron', 1.4, { hp: 7, score: 150, radius: .8 }, (part) => {
  const m = { body: '#a9b79a', glaze: '#5f8268', rough: .28, uvs: 1.5 };
  const feather = (g, x, y, z, rx, ry, rz, L, w, i) => { g.mat({ body: i % 3 ? '#8ea78c' : '#6d8d74', glaze: '#4d7159', rough: .25, uvs: 1.5, d: i % 2 ? 9 : -9, gold: .25 }).at(x, y, z, rx, ry, rz).shard(L, w, .05, { bend: -.10 }).end(); };
  part('body', null, [0, 1.95, 0], 5, (g) => {
    g.at(0, 0, 0, PI / 2 - .5).mat({ ...m, d: 2 }).lathe([[0, -.70], [.09, -.62], [.24, -.40], [.345, -.10], [.35, .14], [.27, .34], [.16, .47], [.13, .52], [0, .53]], { seg: 32, smooth: 30, gold: (a, y) => (Math.sin(a * 3 + y * 5) > .2 ? .8 : 0), cav: { a: .15, y: .20, wa: .75, hy: .22, depth: .4 } }).end();
    teeth(g, 12, (t) => { const a = t * TAU; return { p: [Math.sin(a) * .235, .11 + Math.cos(a) * .15, .37 - Math.cos(a) * .10], rx: PI / 2 - Math.cos(a) * .9, ry: 0, rz: -Math.sin(a) * .9 }; }, { len: .16, w: .11, th: .05, body: '#8ea78c', seed: 5, hot: .3 });
    for (let i = 0; i < 9; i++) feather(g, (i - 4) * .045, .02 - Math.abs(i - 4) * .02, -.50, -2.25 - Math.abs(i - 4) * .04, (i - 4) * .11, 0, .62, .13, i);
  }, { vital: 1 });
  for (const s of [-1, 1]) part(s < 0 ? 'wingL' : 'wingR', 'body', [s * .29, .20, .10], 2, (g) => {
    let i = 0; for (let row = 0; row < 3; row++) for (let k = 0; k < 7; k++) feather(g, s * (.05 + row * .012), .05 - row * .10 - k * .035, .16 - k * .115, -2.35 - k * .05, s * .22, s * (.10 - .03 * k), .36 + row * .11, .15, i++);
    g.mat({ ...m, d: 9 }).at(0, .04, 0, PI / 2 - .5).ball(.16, { sy: 2.0, seg: 14, rows: 10, squash: .8 }).end();
  }, { limb: 1 });
  part('neck', 'body', [0, .24, .40], 3, (g) => {
    g.mat({ ...m, d: 3, glaze: '#6b8d70' }).tube([[0, -.05, -.02, .15], [0, .14, .14, .12], [0, .40, .16, .092], [0, .66, .02, .080], [0, .90, -.04, .078], [0, 1.08, .06, .082], [0, 1.13, .16, .085]], { seg: 16, sub: 40, gold: (t) => (Math.sin(t * 17) > .1 ? .8 : 0) });
    handle(g, [[0, .52, .02], [0, .60, -.20], [0, .84, -.26], [0, .92, -.10]], .026, { ...m, d: 9 });
  }, { crit: 1 });
  part('head', 'neck', [0, 1.10, .13], 2, (g) => {
    joint(g, 0, 0, 0, .075);
    g.at(0, .03, .04, PI / 2 + .42).mat({ ...m, d: 3 }).lathe([[0, -.12], [.07, -.10], [.105, 0], [.095, .10], [.062, .22], [.038, .42], [.016, .62], [0, .68]], { seg: 20, smooth: 24, squash: .85, arc: PI * 1.25, a0: PI - PI * .625, gold: .5 }).end();
    g.mat({ hot: .9, uvs: 3 }).at(0, .01, .04, PI / 2 + .42).lathe([[.08, -.04], [.08, .1], [.045, .32], [0, .60]], { seg: 10, smooth: 10, squash: .3, arc: PI, a0: PI / 2 }).end();
    for (const s of [-1, 1]) g.mat({ hot: 1, uvs: 3 }).at(s * .088, .055, .10).ball(.02, { seg: 8, rows: 5 }).end();
    for (let i = 0; i < 5; i++) feather(g, 0, .08 + i * .012, -.02 - i * .025, -1.0 - i * .22, 0, (i - 2) * .16, .30 - i * .02, .055, i);
    teeth(g, 12, (t, i) => { const s = i % 2 ? 1 : -1, k = (i >> 1) / 5; return { p: [s * lerp(.068, .02, k), -.02 - k * .20, .13 + k * .42], rx: PI - .5, ry: s }; }, { len: .06, w: .04, th: .02, body: '#8ea78c', seed: 2 });
  }, { crit: 1 });
  part('jaw', 'head', [0, -.03, .02], 1, (g) => {
    g.at(0, 0, 0, PI / 2 + .55).mat({ ...m, d: 3 }).lathe([[.02, -.06], [.07, -.02], [.075, .07], [.042, .26], [.018, .46], [0, .54]], { seg: 14, smooth: 16, squash: .5, arc: PI * 1.1, a0: -PI * .55 }).end();
    g.mat({ hot: .95, uvs: 3 }).at(0, .005, 0, PI / 2 + .55).lathe([[.05, 0], [.06, .08], [.03, .28], [0, .5]], { seg: 10, squash: -.2, arc: PI, a0: -PI / 2 }).end();
  });
  for (const s of [-1, 1]) {
    const n = s < 0 ? 'L' : 'R';
    part('leg' + n, 'body', [s * .15, -.24, -.04], 2, (g) => { g.at(0, 0, 0, -.12); limb(g, .82, .085, .05, { ...m, body: '#c8c3a4', gold: .3 }, { d: (a, y) => (y + .42) / .2, bulge: .8 }); g.end(); }, { limb: 1 });
    part('shin' + n, 'leg' + n, [0, -.814, .098], 2, (g) => { g.at(0, 0, 0, .10); limb(g, .80, .056, .05, { ...m, body: '#c8c3a4' }, { d: (a, y) => (y + .3) / .2, bulge: .7 }); g.at(0, -.83, 0, -.10); joint(g, 0, .02, 0, .055); for (let k = -1; k <= 2; k++) g.mat({ ...m, d: 3 }).at(0, -.02, 0, 0, k === 2 ? PI : k * .55).tube([[0, 0, 0, .042], [0, .015, .12, .036], [0, -.03, .26, .012]], { seg: 8, sub: 8 }).end(); g.end().end(); }, { limb: 1 });
  }
});

species('bull', 1.22, { hp: 16, score: 400, radius: 1.15 }, (part) => {
  const m = { body: CREAM, glaze: COBALT, rough: .34, uvs: 1.0 };
  part('body', null, [0, 1.35, 0], 20, (g) => {
    g.mat(m).lathe([[0, -.92], [.36, -.90], [.72, -.72], [.98, -.32], [1.04, .08], [.92, .48], [.62, .78], [.42, .86], [.40, .92], [.44, .96], [.30, .96], [.28, .84]], { seg: 84, smooth: 60, squash: 1.12, d: (a, y) => Math.max((y - .42) / .42, (.10 - Math.abs(y - .20 - .04 * Math.sin(a * 3))) * 7, (.05 - Math.abs(y + .74)) * 20), gold: (a, y) => (Math.sin(a * 2.0 + y * 2.2 + 1) > .30 ? .85 : 0), cav: { a: 0, y: -.16, wa: .86, hy: .40, depth: .36 } });
    const R = (a, y) => { const r = Math.sqrt(Math.max(.1, 1 - Math.pow((y - .06) / 1.02, 2))) * 1.03; return [Math.sin(a) * r, y, Math.cos(a) * r * 1.12]; };
    teeth(g, 17, (t) => { const a = (t - .5) * 2 * .82, y = -.16 + .40 * Math.sqrt(Math.max(0, 1 - Math.pow(a / .86, 2))) * .98; return { p: R(a, y), ry: a, rx: PI - .10, s: 1.05 - .5 * Math.abs(t - .5) }; }, { len: .40, w: .19, th: .10, seed: 21 });
    teeth(g, 16, (t) => { const a = (t - .5) * 2 * .80, y = -.16 - .40 * Math.sqrt(Math.max(0, 1 - Math.pow(a / .86, 2))) * .98; return { p: R(a, y), ry: a, rx: .12, s: 1.05 - .5 * Math.abs(t - .5) }; }, { len: .36, w: .19, th: .10, seed: 22 });
    for (const s of [-1, 1]) { g.mat({ hot: 1, uvs: 2 }).at(...R(s * .42, .36), -.35, s * .42, s * .45).ball(.075, { seg: 12, rows: 6, sy: .30 }).end(); g.mat({ ...m, d: 9 }).at(...R(s * .40, .43), -.35, s * .42, s * .55).at(0, 0, 0, 0, 0, PI / 2).ball(.10, { seg: 10, rows: 8, sy: 2.3 }).end().end(); }
  }, { vital: 1 });
  part('lid', 'body', [0, .93, 0], 3, (g) => { g.mat({ ...m, d: 9, glaze: '#0f2580' }).lathe([[.30, -.02], [.40, 0], [.41, .04], [.30, .10], [.12, .14], [.09, .18], [.15, .24], [.13, .30], [0, .32]], { seg: 28, smooth: 22, gold: .4 }); });
  part('hornL', 'body', [-.72, .52, .30], 3, (g) => { joint(g, 0, 0, 0, .17); handle(g, [[0, 0, 0], [-.34, .12, .10], [-.56, .42, .16], [-.42, .76, .18], [-.08, .80, .10], [.12, .60, -.02]], .115, m, { d: (t) => (t > .22 ? 3 : -3), sub: 34, seg: 16, gold: .4 }); }, { limb: 1 });
  part('hornR', 'body', [.72, .52, .30], 3, (g) => { joint(g, 0, 0, 0, .17); g.mat(m).tube([[0, 0, 0, .13], [.32, .10, .16, .13], [.52, .38, .34, .12], [.50, .72, .46, .085], [.36, 1.0, .52, .02]], { seg: 16, sub: 30, d: (t) => (t > .2 && t < .62 ? 3 : -3), hot: (t) => ss(.60, .70, t) * .55 * (1 - ss(.72, .9, t)) }); teeth(g, 6, (t) => { const a = t * TAU; return { p: [.52 + Math.cos(a) * .10, .56, .40 + Math.sin(a) * .10], rz: -Math.cos(a) * .5, rx: Math.sin(a) * .5 }; }, { len: .16, w: .11, th: .05, seed: 8 }); }, { limb: 1 });
  [[-1, .62], [1, .62], [-1, -.60], [1, -.60]].forEach(([s, z], i) => {
    part('leg' + i, 'body', [s * .62, -.50, z], 4, (g) => { joint(g, 0, .02, 0, .22); g.mat(m).lathe([[.17, -.42], [.25, -.40], [.27, -.30], [.265, -.12], [.29, -.04], [.27, .03], [.17, .05]], { seg: 20, smooth: 20, d: (a, y) => (.07 - Math.abs(y + .13)) * 18, gold: .45 }); }, { limb: 1 });
    part('foot' + i, 'leg' + i, [0, -.44, 0], 3, (g) => { joint(g, 0, 0, 0, .17); g.mat(m).lathe([[0, -.41], [.29, -.41], [.31, -.36], [.27, -.24], [.215, -.12], [.23, -.05], [.20, 0], [.12, .01]], { seg: 22, smooth: 20, d: (a, y) => Math.max((-.22 - y) * 9 - .5, (.03 - Math.abs(y + .05)) * 40) }); for (let k = -1; k <= 1; k++) g.mat({ body: '#cdbb98', rough: .5, uvs: 2 }).at(Math.sin(k * .55) * .27, -.35, Math.cos(k * .55) * .27, .2, k * .55).ball(.075, { seg: 8, rows: 6 }).end(); }, { limb: 1 });
  });
});

species('giant', 2.5, { hp: 90, score: 5000, radius: 1.6, boss: 1 }, (part) => {
  const m = { body: '#6d1a10', glaze: OX, rough: .22, uvs: .95, d: 3 };
  const veins = (a, y) => .9;
  part('body', null, [0, 2.0, 0], 90, (g) => {
    g.mat(m).lathe([[0, -1.02], [.42, -1.0], [.78, -.80], [1.04, -.36], [1.10, .10], [1.0, .52], [.74, .84], [.50, 1.0], [.42, 1.08], [.46, 1.14], [.40, 1.16]], { seg: 96, smooth: 68, gold: veins, cav: { a: 0, y: -.02, wa: .72, hy: .58, depth: .46 }, wob: (a, y) => { const f = ss(.75, 1.5, Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))); return 1 + f * (.06 * Math.sin(a * 2 + y * 2.5 + 1) + .035 * Math.sin(a * 5 - y * 6) - .10 * ss(.35, 1.0, y) * Math.max(0, 1 - Math.abs(Math.atan2(Math.sin(a - 1.15), Math.cos(a - 1.15))) / .6)); } });
    { const RC = rng(47); for (let i = 0; i < 9; i++) { const a = 1.15 + (RC() - .5) * .9, y = .55 + RC() * .45, r = Math.sqrt(Math.max(.1, 1 - Math.pow((y - .02) / 1.12, 2))) * 1.02; g.mat({ body: '#6d1a10', glaze: OX, rough: .3, uvs: 2.5, d: RC() < .5 ? 9 : -9 }).at(Math.sin(a) * r, y, Math.cos(a) * r, .9 - RC() * .5, a, (RC() - .5) * 1.2).shard(.28 + RC() * .22, .16, .07, { bend: .2, hot0: .5 }).end(); } g.mat({ hot: 1, uvs: 1.6 }).at(Math.sin(1.15) * .74, .76, Math.cos(1.15) * .74).ball(.24, { seg: 12, rows: 8 }).end(); }
    const R = (a, y) => { const r = Math.sqrt(Math.max(.1, 1 - Math.pow((y - .02) / 1.12, 2))) * 1.10; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
    const RR = rng(31); for (let i = 0; i < 26; i++) { const q = i / 26 * TAU, a = Math.sin(q) * .70, y = -.02 + Math.cos(q) * .56, L = (.15 + RR() * .15) * (.7 + .5 * Math.abs(Math.cos(q))); g.mat({ body: '#e6d8b8', rough: .4, uvs: 2.5 }).at(...R(a, y), 0, a).at(0, 0, .02, 0, 0, PI - q).at(0, 0, 0, .14).shard(L, .15 + RR() * .06, .10, { bend: -.25, hot0: .2 }).end().end().end(); }
    g.mat({ hot: 1, uvs: 1.4 }).at(0, -.06, .42).ball(.30, { seg: 20, rows: 14 }).end();
  }, { vital: 1, armored: 1 });
  part('neck', 'body', [0, 1.10, 0], 10, (g) => { g.mat(m).lathe([[.40, 0], [.36, .16], [.31, .42], [.33, .60], [.44, .72], [.47, .78], [.41, .82], [.30, .76]], { seg: 32, smooth: 28, gold: .9, wob: (a, y) => 1 + (y > .7 ? .05 * Math.sin(a * 7) : 0) + .06 * Math.sin(a + 2) * ss(.1, .6, y) - (y > .55 ? .22 * ss(.55, .8, y) * Math.max(0, 1 - Math.abs(Math.atan2(Math.sin(a + 1.2), Math.cos(a + 1.2))) / .7) : 0) }); g.mat({ hot: 1, uvs: 2 }).at(0, .72, 0).lathe([[.34, 0], [0, .05]], { seg: 20 }).end(); const RN = rng(53); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + RN(); g.mat({ body: '#6d1a10', glaze: OX, rough: .3, uvs: 2.5, d: -9 }).at(Math.sin(a) * .43, .76, Math.cos(a) * .43, -.25 - RN() * .3, a, (RN() - .5) * .6).shard(.16 + RN() * .2, .11, .05, { bend: .15, hot0: .45 }).end(); } }, { limb: 1 });
  for (const s of [-1, 1]) {
    const n = s < 0 ? 'L' : 'R';
    part('handle' + n, 'body', [s * .62, .82, -.05], 6, (g) => handle(g, [[0, 0, 0], [s * .36, .22, 0], [s * .68, .06, 0], [s * .66, -.36, 0], [s * .42, -.58, 0]], .115, m, { sub: 30, seg: 14, gold: .8 }), { limb: 1 });
    part('arm' + n, 'body', [s * 1.16, .46, .06], 14, (g) => { joint(g, 0, 0, 0, .27); g.mat(m).lathe([[.20, -.80], [.30, -.76], [.40, -.56], [.43, -.34], [.36, -.12], [.38, -.05], [.28, 0]], { seg: 26, smooth: 26, gold: .8 }); g.at(0, .10, 0).lathe([[.34, -.02], [.42, .02], [.36, .18], [.16, .30], [0, .32]], { seg: 22, smooth: 14, gold: .7 }).end(); }, { limb: 1 });
    part('fore' + n, 'arm' + n, [0, -.86, 0], 12, (g) => { joint(g, 0, 0, 0, .23); g.mat(m).lathe([[.24, -.84], [.40, -.80], [.47, -.60], [.44, -.34], [.32, -.12], [.34, -.05], [.22, 0]], { seg: 26, smooth: 26, gold: .8 }); }, { limb: 1 });
    part('fist' + n, 'fore' + n, [0, -.92, .02], 14, (g) => { joint(g, 0, .02, 0, .22); g.mat(m).at(0, -.28, 0).ball(.38, { seg: 22, rows: 16, sy: .85, gold: .8 }).end(); for (let k = 0; k < 4; k++) { g.mat({ ...m, d: k % 2 ? 9 : -9 }).at((k - 1.5) * .185, -.34, .24, .35, 0, 0).tube([[0, .20, 0, .10], [0, .06, .16, .115], [0, -.16, .13, .11], [0, -.22, -.04, .09]], { seg: 10, sub: 14, gold: .6 }).end(); } g.mat(m).at(s * -.36, -.30, .1, .5, 0, s * .5).ball(.14, { sy: 1.6, seg: 10 }).end(); }, { limb: 1 });
    part('leg' + n, 'body', [s * .52, -.86, 0], 99, (g) => { joint(g, 0, .02, 0, .26); g.mat(m).lathe([[.22, -.54], [.32, -.50], [.38, -.30], [.36, -.10], [.30, 0]], { seg: 22, smooth: 18, gold: .7 }); });
    part('foot' + n, 'leg' + n, [0, -.58, 0], 99, (g) => { joint(g, 0, 0, 0, .22); g.mat(m).lathe([[0, -.56], [.42, -.56], [.44, -.48], [.36, -.28], [.30, -.08], [.20, -.02]], { seg: 24, smooth: 20, gold: .7 }); for (let k = -1; k <= 1; k++) g.mat({ ...m, d: -9 }).at(Math.sin(k * .6) * .38, -.47, Math.cos(k * .6) * .38).ball(.11, { seg: 10, rows: 7 }).end(); });
  }
});
// five pots standing on each other's heads
species('totem', 1.45, { hp: 75, score: 4000, radius: 2.6, boss: 1, reach: 4 }, (part) => {
  const M = [['#8f3f22', '#e4d6bb'], [CREAM, COBALT], ['#a9b79a', '#3f6d52'], ['#6d1a10', OX], [CREAM, '#b4561f']], W = [.98, .86, .92, .78, .66];
  M.forEach(([body, glaze], i) => part('seg' + i, null, [0, i * .98, 0], 20, (g) => {
    const m = { body, glaze, rough: .3, uvs: 1.3 }, w = W[i];
    g.mat(m).lathe([[0, .02], [w * .62, .02], [w * .86, .12], [w, .38], [w * .98, .60], [w * .80, .84], [w * .62, .92], [w * .64, .98], [w * .5, .98], [0, .96]], { seg: 60, smooth: 44, d: (a, y) => Math.max((y - .62) / .2, (.03 - Math.abs(y - .16)) * 30), gold: (a, y) => (Math.sin(a * 2 + i + y * 4) > .3 ? .8 : 0), cav: { a: 0, y: .50, wa: .62, hy: .24, depth: .30 } });
    const R = (a, y) => [Math.sin(a) * w * 1.0, y, Math.cos(a) * w * 1.0];
    teeth(g, 11, (t) => { const a = (t - .5) * 1.16; return { p: R(a, .50 + .23 * Math.sqrt(Math.max(0, 1 - (a / .62) ** 2))), ry: a, rx: PI - .1 }; }, { len: .22, w: .13, th: .06, seed: 41 + i, glaze }); teeth(g, 9, (t) => { const a = (t - .5) * 1.1; return { p: R(a, .50 - .23 * Math.sqrt(Math.max(0, 1 - (a / .62) ** 2))), ry: a, rx: .1 }; }, { len: .18, w: .13, th: .06, seed: 51 + i, glaze });
    for (const s of [-1, 1]) { g.mat({ hot: 1, uvs: 2 }).at(Math.sin(s * .5) * w * .93, .82, Math.cos(s * .5) * w * .93, -.4, s * .5, s * .4).ball(.075, { seg: 10, rows: 6, sy: .5 }).end(); if (i % 2) handle(g, [[s * w * .9, .7, 0], [s * (w + .30), .78, 0], [s * (w + .32), .40, 0], [s * w * .92, .28, 0]], .075, { ...m, d: 9 }); else handle(g, [[s * w * .85, .72, -.1], [s * (w + .25), .98, -.05], [s * (w + .2), 1.25, .15]], .075, m, { d: 3 }); }
    if (i === 4) { g.mat({ ...m, d: 9 }).at(0, .96, 0).lathe([[.42, 0], [.46, .04], [.30, .16], [.10, .22], [.14, .32], [0, .38]], { seg: 24, smooth: 16 }).end(); teeth(g, 9, (t) => { const a = t * TAU; return { p: [Math.sin(a) * .42, 1.0, Math.cos(a) * .42], ry: a, rx: .5 }; }, { len: .34, w: .13, th: .06, seed: 66, body: '#a34a26' }); }
  }));
});
// the maker: the bisque statue from the hill, awake. One arm, mended in gold, a furnace where the heart goes
species('marble', 7.5, { hp: 130, score: 12000, radius: 1.6, boss: 1, reach: 3.4 }, (part) => {
  const m = { body: '#efe9dc', glaze: '#e4dcc9', rough: .5, uvs: .8, gold: .3 }, DR = { ...m, glaze: COBALT, rough: .28 }, T = (g, p, o = {}) => g.mat(m).tube(p, { seg: 18, sub: 18, ...o });
  // glaze poured over the shoulders, running down in long drips
  const pour = (a, y) => (y - (1.02 - .95 * Math.max(0, Math.sin(a * 9 + .5)) ** 6 - .08 * Math.sin(a * 3 + 1))) * 14;
  part('body', null, [0, 1.2, 0], 130, (g) => {
    const mus = (a, y) => 1 + .04 * Math.cos(a * 2) * ss(.2, .8, y) - (Math.abs(Math.sin(a)) < .06 && Math.cos(a) > 0 && y < .35 ? .03 : 0) + (Math.cos(a) > .3 && y < .25 && y > -.7 ? .02 * Math.cos(y * 19) : 0);
    g.mat(DR).lathe([[0, -1.25], [.62, -1.22], [.72, -.95], [.60, -.45], [.68, 0], [.96, .42], [1.20, .80], [1.12, 1.04], [.68, 1.22], [.38, 1.32], [.32, 1.36]], { seg: 84, smooth: 60, squash: .58, wob: mus, d: pour, gold: (a, y) => (Math.hypot(a > PI ? a - TAU : a, (y - .52) * 1.2) < .8 ? 1 : .2), cav: { a: 0, y: .50, wa: .26, hy: .24, depth: .42 } });
    for (const s of [-1, 1]) g.mat(DR).at(s * .50, .72, .40, .1, s * .35).ball(.42, { seg: 22, rows: 12, sy: .7, squash: .5, d: (a, y) => (y - .30 + .2 * Math.max(0, Math.sin(a * 5)) ** 3) * 14 }).end();
    teeth(g, 12, (t) => { const a = t * TAU; return { p: [Math.sin(a) * .25, .50 + Math.cos(a) * .25, .56 - Math.abs(Math.sin(a)) * .04], rz: PI - a, rx: .25, s: .7 }; }, { len: .07, w: .13, th: .05, body: '#efe9dc', glaze: '#efe9dc', seed: 71 }); g.mat({ hot: 1, uvs: 1.6 }).at(0, .50, .34).ball(.17, { seg: 16, rows: 10 }).end();
    // he kneels: hips, one thigh forward and the knee up
    g.mat(m).at(0, -1.15, -.1).lathe([[0, -1.5], [1.0, -1.45], [1.15, -.8], [.85, -.1], [.6, .12], [0, .15]], { seg: 40, smooth: 30, squash: .8, gold: .3 }).end();
    T(g, [[.5, -1.15, .1, .50], [.72, -1.0, .75, .50], [.85, -.95, 1.25, .46]], { seg: 22 }); g.mat(m).at(.86, -.95, 1.32).ball(.50, { seg: 22, rows: 12, gold: .6 }).end(); T(g, [[.86, -1.0, 1.32, .44], [.84, -1.9, 1.2, .40], [.82, -2.6, 1.15, .36]], { seg: 20 });
    // somebody built a house up here while he slept
    g.at(-.78, 1.20, -.04, 0, .3, .10, 1.25); g.mat({ body: '#6f7d3a', rough: .95, uvs: 2 }).ball(.30, { seg: 16, rows: 8, sy: .22 }); g.mat({ body: '#fdf6e6', rough: .7, uvs: 3 }).lathe([[.11, .02], [.11, .17], [0, .18]], { seg: 16, smooth: 4 }); g.mat({ body: COBALT, rough: .2, uvs: 3 }).at(0, .17, 0).ball(.115, { seg: 16, rows: 10 }).end(); g.mat({ hot: 1, uvs: 2 }).at(.02, .07, .10).ball(.028, { seg: 8, rows: 6 }).end();
    for (const [x, z, k] of [[-.19, .05, 1], [.17, -.10, .8], [-.10, -.16, .9]]) { g.mat({ body: '#5b3a22', rough: .9 }).tube([[x, .02, z, .014], [x + .02, .14 * k, z, .010]], { seg: 6, sub: 4 }); g.mat({ body: '#7c8a2e', rough: .95, uvs: 4 }).at(x + .02, .19 * k, z).ball(.075 * k, { seg: 9, rows: 6, sy: .75 }).end(); } g.end();
  }, { vital: 1 });
  // no face: a smooth egg, broken open at the brow with the fire showing
  part('head', 'body', [0, 1.32, .04], 60, (g) => {
    T(g, [[0, -.12, -.02, .33], [0, .14, .02, .27], [0, .34, .07, .25]], { cap: false });
    g.mat(m).at(0, .74, .12).lathe([[0, -.54], [.17, -.52], [.29, -.41], [.39, -.18], [.44, .10], [.42, .34], [.32, .52], [.16, .61], [0, .63]], { seg: 56, smooth: 48, squash: 1.04, gold: (a, y) => (Math.sin(a * 2 + y * 5) > .55 ? .9 : .12), cav: { a: .75, y: .38, wa: .70, hy: .34, depth: .5 } }).end();
    g.mat({ hot: 1, uvs: 1.4 }).at(.20, 1.06, .30).ball(.20, { seg: 16, rows: 10 }).end();
    g.mat({ hot: 1, uvs: 2 }).tube([[.25, .92, .47, .035], [.26, .78, .52, .028], [.26, .62, .53, .024], [.26, .52, .53, .05]], { seg: 8, sub: 10 });
    teeth(g, 9, (t) => { const a = t * TAU; return { p: [.27 + Math.cos(a) * .22, 1.10 + Math.sin(a) * .24, .40 - Math.cos(a) * .10], rz: a - PI / 2, rx: .5, s: 1 }; }, { len: .05, w: .14, th: .04, body: '#efe9dc', glaze: '#efe9dc', seed: 72 });
    for (const [x, y, z, r, l] of [[.62, 1.52, .22, .5, .26], [.80, 1.30, .12, 1.4, .20], [.44, 1.70, .10, -.4, .16]]) g.mat({ ...m, gold: .8 }).at(x, y, z, .4, r, r * .7).shard(l, l * .55, .035, { bend: .5 }).end();
  }, { limb: 1 });
  part('armL', 'body', [-1.24, .90, 0], 40, (g) => { g.mat(DR).ball(.46, { seg: 24, rows: 14, d: (a, y) => (y + .08 + .16 * Math.sin(a * 5)) * 12 }); T(g, [[0, -.05, 0, .38], [0, -.42, .02, .37], [0, -.82, 0, .29], [0, -1.08, 0, .27]], { seg: 22 }); }, { limb: 1 });
  part('foreL', 'armL', [0, -1.10, 0], 34, (g) => { g.mat(m).ball(.28, { seg: 16, rows: 10, gold: .7 }); T(g, [[0, 0, 0, .27], [0, -.30, .02, .32], [0, -.72, 0, .25], [0, -.98, 0, .22]], { seg: 22 }); }, { limb: 1 });
  part('handL', 'foreL', [0, -1.02, 0], 34, (g) => {
    g.mat(m).at(0, -.34, 0).ball(.40, { seg: 24, rows: 14, sy: 1.05, squash: .5, gold: .7 }).end();
    for (let k = 0; k < 4; k++) { const x = (k - 1.5) * .21, l = k === 0 || k === 3 ? .88 : 1; T(g, [[x, -.60, 0, .115], [x * 1.12, -.60 - .34 * l, .05, .12], [x * 1.18, -.60 - .62 * l, .16, .105], [x * 1.2, -.60 - .84 * l, .34, .09]], { seg: 12, sub: 12 }); }
    T(g, [[.30, -.22, .04, .13], [.56, -.42, .14, .125], [.66, -.66, .28, .10]], { seg: 12, sub: 10 });
  }, { limb: 1 });
  part('stump', 'body', [1.24, .90, 0], 40, (g) => { g.mat(DR).ball(.46, { seg: 24, rows: 14, d: (a, y) => (y + .08 + .16 * Math.sin(a * 5)) * 12 }); g.mat({ ...m, gold: .8 }).tube([[0, -.05, 0, .38], [.04, -.32, .02, .37], [.06, -.52, 0, .33]], { seg: 22, sub: 14, cap: false }); g.mat({ body: '#2a1a14', rough: .9, uvs: 2 }).at(.06, -.44, 0).ball(.31, { seg: 14, rows: 8, sy: .3 }).end(); g.mat({ hot: 1, uvs: 1.6 }).at(.06, -.36, 0).ball(.12, { seg: 12, rows: 8 }).end(); teeth(g, 12, (t) => { const a = t * TAU; return { p: [.06 + Math.sin(a) * .31, -.52, Math.cos(a) * .31], ry: a, rx: PI + .05 }; }, { len: .16, w: .17, th: .05, body: '#efe9dc', glaze: '#efe9dc', seed: 73 }); }, { limb: 1 });
});
// four fingers and a thumb, closing over the edge of the plate you stand on
species('grip', 1, { hp: 60, score: 800, radius: 9, boss: 1, reach: 1.4 }, (part) => {
  const m = { body: '#efe9dc', glaze: '#e4dcc9', rough: .5, uvs: .5, gold: .8 };
  [-1.18, -.78, .78, 1.18, .36].forEach((a, i) => part('fing' + i, null, [Math.sin(a) * 8.5, -1, -Math.cos(a) * 8.5], 10, (g) => { g.at(0, 0, 0, 0, -a); const k = i === 4 ? 1.15 : 1; g.mat(m).tube([[0, -3, -1.3, 1.0 * k], [0, .3, -1.35, .92 * k], [0, 2.3, -.85, .90 * k], [0, 2.75, .55, .80 * k], [0, 1.75, 1.75, .74 * k], [0, .95, 2.25, .58 * k]], { seg: 20, sub: 26 }); for (const [y, z] of [[2.62, -.2]]) g.mat({ body: '#c08a34', metal: 1, rough: .3, uvs: 1 }).at(0, y, z, .9).lathe([[.8 * k, -.1], [.95 * k, -.08], [.95 * k, .08], [.8 * k, .1]], { seg: 22, smooth: 6 }).end(); g.mat({ body: '#f6f1e4', rough: .3, uvs: 1 }).at(0, 1.95, 2.25, 1.0).ball(.44 * k, { seg: 14, rows: 8, sy: .3 }).end(); g.end(); }, { limb: 1 }));
});
// the Maker as he really is: a colossus 170 m tall whose hand is as big as the plate. The skeleton (names, pivots, boxes, tips) is generated
// by art/colossus.py into colossus_rig.js; until his baked art is loaded each part is drawn as a plain shape that fills its box
species('colossus', 1, { hp: 400, score: 20000, radius: 15, boss: 1, reach: 0, rig: COLOSSUS }, (part) => {
  const m = { body: '#efe9dc', glaze: '#e4dcc9', rough: .5, uvs: .2, gold: .3 }, hot = { hot: 1, uvs: .4 };
  for (const p of COLOSSUS) part(p.name, p.parent, p.pos, p.hp, (g) => { const c = p.min.map((v, i) => (v + p.max[i]) / 2), h = p.min.map((v, i) => (p.max[i] - v) / 2); g.mat(/fire|heart/.test(p.name) ? hot : m).at(c[0], c[1], c[2], 0, 0, 0, h).ball(1, { seg: 14, rows: 8 }).end(); }, { tip: p.tip, vital: p.name === 'torso' ? 1 : 0 });
});
// a dinner plate, thrown for sport
species('plate', 1, { hp: 1, score: 75, radius: .3 }, (part) => {
  part('body', null, [0, 0, 0], 1, (g) => g.at(0, 0, 0, PI / 2).mat({ body: CREAM, glaze: COBALT, rough: .3, uvs: 3, gold: .3 }).lathe([[0, -.03], [.14, -.03], [.16, -.05], [.18, -.03], [.27, .01], [.30, .03], [.29, .045], [.26, .03], [.17, 0], [0, 0]], { seg: 28, smooth: 20, d: (a, y, p) => { const q = Math.hypot(p[0], p[2]); return Math.max((q - .25) * 40, (.02 - Math.abs(q - .13)) * 40); } }).end(), { vital: 1 });
});
// a little jug that learned to fly on its own broken pieces
species('swift', 1.15, { hp: 2, score: 80, radius: .45 }, (part) => {
  const m = { body: '#e2c9a0', glaze: '#b4561f', rough: .4, uvs: 2.4 };
  part('body', null, [0, 0, 0], 2, (g) => {
    g.at(0, 0, 0, PI / 2 - .2).mat(m).lathe([[0, -.34], [.07, -.32], [.17, -.20], [.215, -.04], [.18, .10], [.105, .19], [.09, .24], [.125, .30], [.11, .31], [.07, .22]], { seg: 28, smooth: 28, gold: .5, d: (a, y) => (y + .02) / .12 });
    g.mat({ hot: 1, uvs: 2 }).at(0, .20, 0).lathe([[.09, 0], [0, .02]], { seg: 14 }).end(); teeth(g, 9, (t) => { const a = t * TAU; return { p: [Math.sin(a) * .105, .29, Math.cos(a) * .105], ry: a, rx: .25 }; }, { len: .12, w: .06, th: .03, seed: 6, body: '#e2c9a0', glaze: '#b4561f' }); g.end();
    for (const s of [-1, 1]) g.mat({ hot: 1, uvs: 3 }).at(s * .11, .10, .16).ball(.028, { seg: 8, rows: 5 }).end();
    handle(g, [[0, .15, .10], [0, .30, .02], [0, .30, -.16], [0, .14, -.18]], .028, { ...m, d: 9 }); for (let i = -1; i <= 1; i++) g.mat({ ...m, d: i ? -9 : 9 }).at(i * .04, .02, -.30, -1.9, i * .35).shard(.30, .11, .035, { bend: .1 }).end();
  }, { vital: 1 });
  for (const s of [-1, 1]) part(s < 0 ? 'wingL' : 'wingR', 'body', [s * .16, .06, -.02], 1, (g) => { joint(g, 0, 0, 0, .05); for (let i = 0; i < 5; i++) g.mat({ ...m, d: i % 2 ? 9 : -9, gold: .4 }).at(s * .03, i * .012, -.02 - i * .055, 0, s * -(.10 + i * .20), s * -(PI / 2 - .10)).shard(.62 - i * .075, .15, .035, { bend: -.12 }).end(); }, { limb: 1 });
});
// a teacup on two feet that has no interest in you, only in what you are guarding
species('cup', 1.05, { hp: 3, score: 120, radius: .35 }, (part) => {
  const m = { body: CREAM, glaze: '#c98a2c', rough: .3, uvs: 2.6 };
  part('body', null, [0, .34, 0], 3, (g) => {
    g.mat(m).lathe([[0, -.20], [.10, -.20], [.13, -.17], [.10, -.14], [.17, -.06], [.24, .08], [.27, .22], [.285, .25], [.26, .25], [.22, .10]], { seg: 32, smooth: 26, d: (a, y) => (y - .02 - .05 * Math.sin(a * 3 + 1)) / .1, gold: (a, y) => (y > .2 || Math.sin(a * 2 + y * 9) > .8 ? .9 : 0), wob: (a, y) => 1 + .05 * Math.sin(a + 2.2) * ss(-.1, .25, y) - (y > .12 ? .30 * ss(.12, .25, y) * Math.max(0, 1 - Math.abs(Math.atan2(Math.sin(a - 2.2), Math.cos(a - 2.2))) / .55) : 0), cav: { a: 0, y: .03, wa: .72, hy: .10, depth: .36 } });
    for (let k = 0; k < 3; k++) g.mat({ body: CREAM, glaze: '#c98a2c', rough: .4, uvs: 3, d: 9 }).at(Math.sin(2.2 + (k - 1) * .42) * .25, .19 + k % 2 * .03, Math.cos(2.2 + (k - 1) * .42) * .25, -.3, 2.2 + (k - 1) * .42, (k - 1) * .5).shard(.09 + k * .02, .05, .02, { bend: .2, hot0: .3 }).end();
    g.mat({ hot: .9, uvs: 2 }).at(0, .12, 0).lathe([[.22, 0], [0, .03]], { seg: 20 }).end();
    handle(g, [[0, .20, -.24], [0, .23, -.42], [0, .02, -.44], [0, -.05, -.20]], .032, { ...m, d: 9 });
    teeth(g, 9, (t) => { const a = (t - .5) * 1.25; return { p: [Math.sin(a) * .212, .115, Math.cos(a) * .212], ry: a, rx: PI - .2, s: 1 + .5 * Math.cos(a * 2.2) }; }, { len: .10, w: .042, th: .026, seed: 81, glaze: '#c98a2c' });
    teeth(g, 6, (t) => { const a = (t - .5) * 1.0; return { p: [Math.sin(a) * .205, -.045, Math.cos(a) * .205], ry: a, rx: -.25, s: .8 + .4 * Math.cos(a * 2.2) }; }, { len: .07, w: .04, th: .024, seed: 83, glaze: '#c98a2c' });
  }, { vital: 1 });
  for (const s of [-1, 1]) part(s < 0 ? 'legL' : 'legR', 'body', [s * .09, -.18, 0], 1, (g) => { limb(g, .15, .036, .026, m, { collar: false }); for (let k = -1; k <= 1; k++) g.mat({ body: BONE, rough: .5, uvs: 3 }).at(k * .022, -.15, .01, 1.25, k * .5, 0).shard(.075, .026, .018, { bend: .3 }).end(); }, { limb: 1 });
});
// a tall jar that stands perfectly still for as long as you are looking at it
species('urn', 1.5, { hp: 9, score: 250, radius: .9 }, (part) => {
  const m = { body: '#cfc6b4', glaze: '#34424c', rough: .5, uvs: 1.4 };
  part('body', null, [0, 0, 0], 9, (g) => {
    g.mat(m).lathe([[0, 0], [.20, 0], [.22, .04], [.15, .10], [.20, .30], [.33, .62], [.36, .90], [.30, 1.14], [.17, 1.30], [.13, 1.42], [.19, 1.52], [.17, 1.54], [.10, 1.44]], { seg: 36, smooth: 40, d: (a, y) => Math.max((.05 - Math.abs(y - .60)) * 30, (y - 1.22) / .1, (.03 - Math.abs(y - .12)) * 30), gold: (a, y) => (Math.sin(a * 3 + y * 4) > .5 ? .7 : 0), cav: { a: 0, y: .96, wa: .52, hy: .12, depth: .34 } });
    for (const s of [-1, 1]) g.mat({ hot: 1, uvs: 3 }).at(s * .105, 1.17, .255, -.35, s * .35).ball(.034, { seg: 8, rows: 5, sy: .55 }).end();
    teeth(g, 8, (t) => { const a = (t - .5) * .95; return { p: [Math.sin(a) * .33, 1.045, Math.cos(a) * .33], ry: a, rx: PI - .1, s: 1 - Math.abs(t - .5) }; }, { len: .13, w: .07, th: .035, seed: 83, body: '#cfc6b4', glaze: '#34424c' });
    teeth(g, 7, (t) => { const a = (t - .5) * .9; return { p: [Math.sin(a) * .34, .875, Math.cos(a) * .34], ry: a, rx: .1, s: 1 - Math.abs(t - .5) }; }, { len: .11, w: .07, th: .035, seed: 84, body: '#cfc6b4', glaze: '#34424c' });
  }, { vital: 1 });
  for (const s of [-1, 1]) part(s < 0 ? 'armL' : 'armR', 'body', [s * .27, 1.16, 0], 3, (g) => { joint(g, 0, 0, 0, .07); handle(g, [[0, 0, 0], [s * .24, .05, .02], [s * .31, -.22, .05], [s * .21, -.48, .10]], .05, m, { d: (t) => (t > .55 ? 3 : -3) }); for (let i = -1; i <= 1; i++) g.mat({ ...m, d: i ? -9 : 9 }).at(s * .21 + i * .045, -.50, .10, PI - .25, 0, i * .3).shard(.20, .06, .03, { bend: .2 }).end(); }, { limb: 1 });
});
// a pot inside a pot inside a pot
species('doll', 1.6, { hp: 8, score: 150, radius: .6 }, (part) => {
  const m = { body: CREAM, glaze: '#b4561f', rough: .32, uvs: 1.6 };
  part('body', null, [0, 0, 0], 6, (g) => {
    g.mat(m).lathe([[0, 0], [.22, 0], [.34, .10], [.42, .32], [.40, .52], [.36, .58], [.38, .61], [.31, .60], [.28, .50]], { seg: 40, smooth: 30, d: (a, y) => (.07 - Math.abs(y - .30 - .04 * Math.sin(a * 6))) * 20, gold: .5, wob: (a, y) => 1 + .07 * Math.sin(a + .8) * ss(0, .5, y) + .03 * Math.sin(a * 3 + y * 7) });
    g.mat({ hot: .9, uvs: 2 }).at(0, .52, 0).lathe([[.30, 0], [0, .03]], { seg: 20 }).end();
    teeth(g, 14, (t) => { const a = t * TAU; return { p: [Math.sin(a) * .345, .59, Math.cos(a) * .345], ry: a, rx: -.12, s: 1 + .4 * Math.cos(a) }; }, { len: .11, w: .08, th: .04, seed: 86, glaze: '#b4561f' });
  }, { vital: 1 });
  part('top', 'body', [0, .64, -.30], 3, (g) => {
    g.at(0, 0, .30).mat(m).lathe([[.31, .10], [.37, .0], [.385, .03], [.36, .12], [.30, .30], [.22, .44], [.24, .56], [.20, .68], [.10, .76], [0, .78]], { seg: 40, smooth: 30, d: (a, y) => (y - .40 - .08 * Math.sin(a * 2 + 1)) / .1, gold: (a, y) => (Math.sin(a * 4 + y * 3) > .3 ? .8 : 0), wob: (a, y) => 1 + .09 * Math.sin(a - 1.1) * ss(.1, .6, y) + .035 * Math.sin(a * 3 - y * 8), cav: { a: .12, y: .33, wa: .50, hy: .15, depth: .42 } });
    g.mat({ hot: 1, uvs: 2 }).at(.03, .33, .13).ball(.13, { seg: 12, rows: 8 }).end();
    teeth(g, 9, (t) => { const q = t * TAU; return { p: [.035 + Math.sin(q) * .135, .33 + Math.cos(q) * .125, .245 - .05 * Math.abs(Math.sin(q))], rz: PI - q, rx: .5, s: .8 + .5 * Math.abs(Math.cos(q * 1.5)) }; }, { len: .085, w: .05, th: .03, seed: 88, glaze: '#b4561f' });
    for (let k = 0; k < 4; k++) g.mat({ body: CREAM, glaze: '#b4561f', rough: .4, uvs: 3, d: k % 2 ? 9 : -9 }).at(Math.sin(k * 1.7 + 2) * .13, .70 + (k % 2) * .03, Math.cos(k * 1.7 + 2) * .13, (k - 1.5) * .25, k * 1.7, .3).shard(.16 + k * .03, .06, .03, { bend: .2, hot0: .25 }).end();
    g.mat({ hot: .8, uvs: 2 }).lathe([[0, .12], [.20, .09], [.33, .01]], { seg: 20 });
    teeth(g, 13, (t) => { const a = t * TAU; return { p: [Math.sin(a) * .345, .01, Math.cos(a) * .345], ry: a, rx: PI + .12, s: 1 + .4 * Math.cos(a) }; }, { len: .10, w: .08, th: .04, seed: 87, glaze: '#b4561f' }); g.end();
  }, { limb: 1 });
});
// a squat black mortar that lobs bombs
species('lob', 1.35, { hp: 10, score: 300, radius: .8 }, (part) => {
  const m = { body: '#4a4f5c', glaze: '#141821', rough: .3, uvs: 1.4 };
  part('body', null, [0, .55, 0], 10, (g) => {
    g.at(0, 0, 0, .55).mat(m).lathe([[0, -.40], [.30, -.40], [.46, -.24], [.50, 0], [.42, .26], [.30, .40], [.34, .48], [.38, .51], [.31, .50], [.26, .36]], { seg: 36, smooth: 30, d: (a, y) => Math.max((.06 - Math.abs(y - .02)) * 30, (y - .40) * 20), gold: (a, y) => (y > .44 ? 1 : Math.sin(a * 5) > .6 ? .6 : 0) });
    g.mat({ hot: 1, uvs: 2 }).at(0, .36, 0).lathe([[.27, 0], [0, .02]], { seg: 18 }).end();
    teeth(g, 12, (t) => { const a = t * TAU; return { p: [Math.sin(a) * .34, .50, Math.cos(a) * .34], ry: a, rx: -.2 }; }, { len: .12, w: .09, th: .04, seed: 88, body: '#8a8f9c', glaze: '#141821' }); g.end();
    for (const s of [-1, 1]) g.mat({ hot: 1, uvs: 3 }).at(s * .17, .0, .49, 0, s * .35).ball(.045, { seg: 8, rows: 5, sy: .5 }).end();
  }, { vital: 1 });
  [[-.34, .22], [.34, .22], [0, -.36]].forEach(([x, z], i) => part('leg' + i, 'body', [x, -.26, z], 2, (g) => { limb(g, .27, .10, .08, m, { collar: false }); g.mat(m).at(0, -.27, .04).ball(.10, { seg: 10, rows: 6, sy: .5 }).end(); }, { limb: 1 }));
});
export const SPECIES = S;

// ---------------------------------------------------------------- fracture
// Splits a part's skin into thick curved shards: outer glaze, scorched inner face, raw broken edge.
export function fracture(geo, k, th, seed, swatch) {
  const R = rng(seed), P = geo.attributes.position, N = geo.attributes.normal, I = geo.index, uv = geo.attributes.uv, A = geo.attributes.aA, B = geo.attributes.aB, C = geo.attributes.aC, nt = I.count / 3;
  const cen = [], sd = [], v = (i) => [P.getX(i), P.getY(i), P.getZ(i)];
  for (let t = 0; t < nt; t++) { const a = v(I.getX(t * 3)), b = v(I.getX(t * 3 + 1)), c = v(I.getX(t * 3 + 2)); cen.push([0, 1, 2].map((q) => (a[q] + b[q] + c[q]) / 3)); }
  sd.push(cen[(R() * nt) | 0]);
  while (sd.length < k) { let best, bd = -1; for (let i = 0; i < 14; i++) { const c = cen[(R() * nt) | 0], d = Math.min(...sd.map((s) => (s[0] - c[0]) ** 2 + (s[1] - c[1]) ** 2 + (s[2] - c[2]) ** 2)); if (d > bd) { bd = d; best = c; } } sd.push(best); }
  const size = geo.boundingSphere.radius, own = cen.map((c) => { let b = 0, bd = 1e9; sd.forEach((s, i) => { const w = size * .12 * Math.sin((c[0] * 7 + c[1] * 9 + i * 2) / size) * Math.sin((c[2] * 8 - c[1] * 6) / size + i); const d = Math.hypot(s[0] - c[0], s[1] - c[1], s[2] - c[2]) + w; if (d < bd) { bd = d; b = i; } }); return b; });
  const key = (i) => `${Math.round(P.getX(i) * 2e3)},${Math.round(P.getY(i) * 2e3)},${Math.round(P.getZ(i) * 2e3)}`;
  const out = [];
  for (let s = 0; s < k; s++) {
    const tris = []; for (let t = 0; t < nt; t++) if (own[t] === s) tris.push(t); if (tris.length < 2) continue;
    const c = new THREE.Vector3(); for (const t of tris) c.add(new THREE.Vector3(...cen[t])); c.divideScalar(tris.length);
    const g = new Geo(), map = new Map(), edges = new Map();
    // baked art has no vertex paint: broken faces point at a swatch of scorched clay in the atlas, offset by 2 so the shader knows
    const put = (i, inner) => { const id = i * 2 + inner; let q = map.get(id); if (q === undefined) { const n = [N.getX(i), N.getY(i), N.getZ(i)], p = v(i).map((x, j) => x - n[j] * th * inner); q = g.p.length / 3; map.set(id, q); g.p.push(...p); g.n.push(...(inner ? n.map((x) => -x) : n));
      if (swatch) { if (inner) g.u.push(swatch[0] + 2, swatch[1]); else g.u.push(uv.getX(i), uv.getY(i)); return q; }
      g.u.push(uv.getX(i), uv.getY(i)); const wasHot = C.getZ(i);
      if (inner) { g.a.push(.42, .20, .12, .5); g.b.push(.2, .1, .1, .75); g.c.push(-9, 0, .33, 1); } else { g.a.push(A.getX(i), A.getY(i), A.getZ(i), A.getW(i)); g.b.push(B.getX(i), B.getY(i), B.getZ(i), B.getW(i)); g.c.push(C.getX(i), C.getY(i), wasHot, 1); } } return q; };
    for (const t of tris) { const [a, b, d] = [0, 1, 2].map((q) => I.getX(t * 3 + q)); g.i.push(put(a, 0), put(b, 0), put(d, 0), put(a, 1), put(d, 1), put(b, 1)); for (const [x, y] of [[a, b], [b, d], [d, a]]) { const kx = key(x), ky = key(y); if (kx === ky) continue; const e = ky + '|' + kx; if (edges.has(e)) edges.delete(e); else edges.set(kx + '|' + ky, [x, y]); } }
    for (const [x, y] of edges.values()) { const px = new THREE.Vector3(...v(x)), py = new THREE.Vector3(...v(y)), nx = new THREE.Vector3(N.getX(x), N.getY(x), N.getZ(x)), ny = new THREE.Vector3(N.getX(y), N.getY(y), N.getZ(y)); const e = py.clone().sub(px).cross(nx).normalize(), q0 = g.p.length / 3; for (const [p, n, inn] of [[px, nx, 0], [py, ny, 0], [py, ny, 1], [px, nx, 1]]) { const w = p.clone().addScaledVector(n, -th * inn); g.p.push(w.x, w.y, w.z); g.n.push(e.x, e.y, e.z);
      if (swatch) { g.u.push(swatch[0] + 2, swatch[1]); continue; }
      g.u.push(w.x * 3, w.y * 3); g.a.push(.80, .66, .50, .5); g.b.push(.5, .3, .2, .85); g.c.push(-9, 0, .10 + inn * .35, 1); } g.i.push(q0, q0 + 2, q0 + 1, q0, q0 + 3, q0 + 2); }
    out.push({ geo: swatch ? bare(g, c) : g.build(c), c });
  }
  return out;
}
function bare(g, c) { // position, normal, uv only: the layout baked models use
  const o = new THREE.BufferGeometry(); for (let i = 0; i < g.p.length; i += 3) { g.p[i] -= c.x; g.p[i + 1] -= c.y; g.p[i + 2] -= c.z; }
  o.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2)); o.setIndex(new THREE.BufferAttribute(new Uint32Array(g.i), 1)); o.computeBoundingBox(); o.computeBoundingSphere(); return o;
}

// ---------------------------------------------------------------- one batched mesh holds every creature part and every shard
const K = 1 << 20; // handles carry the sub-mesh in their high bits
export class PotShop {
  // material draws every species still made in code; art: { species: { geo: { part: geometry }, mat, swatch } } gives a species baked models, each set in a batch of its own
  constructor(material, max = 900, art = {}) {
    this.subs = []; this.c = new THREE.Vector4(); this.stats = { nv: 0, tris: 0 }; const sph = new THREE.Sphere(); this._s = sph;
    const make = (list, mat, cap, swatch) => {
      let nv = 0, ni = 0; const all = [], si = this.subs.length;
      for (const s of list) s.parts.forEach((p, pi) => {
        const r = p.geo.boundingSphere.radius, k = Math.max(3, Math.min(s.boss ? 18 : 17, Math.round(r * (s.boss ? 13 : 14)))); p.shards = fracture(p.geo, k, Math.min(.06, .02 + r * .035), pi * 31 + s.name.length, swatch); all.push(p, ...p.shards);
        const bb = p.geo.boundingBox; p.c = bb.getCenter(new THREE.Vector3()); p.h = bb.getSize(new THREE.Vector3()).multiplyScalar(.5);
      });
      for (const q of all) { nv += q.geo.attributes.position.count; ni += q.geo.index.count; }
      const m = new THREE.BatchedMesh(cap, nv, ni, mat); m.frustumCulled = false; m.perObjectFrustumCulled = false; m.sortObjects = false; this.stats.nv += nv; this.stats.tris += ni / 3;
      for (const q of all) { q.id = si * K + m.addGeometry(q.geo); delete q.geo; }
      m.setColorAt(m.addInstance(0), this.c); m.deleteInstance(0); this.subs.push(m);
    };
    make(Object.values(S).filter((s) => !art[s.name]), material, max);
    for (const [name, a] of Object.entries(art)) { const s = S[name]; for (const p of s.parts) { if (!a.geo[p.name]) throw new Error('no model for ' + name + '.' + p.name); if (!p.geo.boundingBox) p.geo.computeBoundingBox(); p.h0 = p.geo.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(.4); p.geo = a.geo[p.name]; } make([s], a.mat, a.max || 600, a.swatch || [.5, .5]); for (const p of s.parts) p.h.max(p.h0); if (s.rig) for (const p of s.parts) { const r = s.rig.find((x) => x.name === p.name); p.c.set(r.min[0] + r.max[0], r.min[1] + r.max[1], r.min[2] + r.max[2]).multiplyScalar(.5); p.h.set(r.max[0] - r.min[0], r.max[1] - r.min[1], r.max[2] - r.min[2]).multiplyScalar(.5); } s.art = 1; } // a new part is never a smaller target than four fifths of the old one
    this.mesh = this.subs[0]; this.meshes = this.subs; this.crumb = S.crab.parts[0].shards[0];
  }
  add(id) { const m = this.subs[id >> 20], i = m.addInstance(id & (K - 1)); m.setColorAt(i, this.c.set(0, 0, 0, 0)); return (id >> 20) * K + i; }
  drop(h) { this.subs[h >> 20].deleteInstance(h & (K - 1)); }
  mat(h, m) { this.subs[h >> 20].setMatrixAt(h & (K - 1), m); }
  tint(h, dmg, flash, heat, skin = 0) { this.subs[h >> 20].setColorAt(h & (K - 1), this.c.set(dmg, flash, heat, skin)); } // skin: see SKINS in shader.js
  radius(id) { return this.subs[id >> 20].getBoundingSphereAt(id & (K - 1), this._s).radius; }
  show(v) { for (const m of this.subs) m.visible = v; }
  count() { let n = 0; for (const m of this.subs) n += m.instanceCount || 0; return n; }
}

export class Rig { // scene-graph for one creature; parts only draw through the shop
  constructor(shop, name, k = 1) {
    const s = this.s = k === 1 ? S[name] : { ...S[name], scale: S[name].scale * k }; this.shop = shop; this.root = new THREE.Object3D(); this.root.scale.setScalar(s.scale); this.by = {}; this.parts = []; this.skin = 0;
    for (const d of s.parts) { const o = new THREE.Object3D(); o.position.set(...d.pos); (d.parent < 0 ? this.root : this.parts[d.parent].o).add(o); const p = { d, o, hp: d.hp, dmg: 0, flash: 0, heat: 0, alive: true, id: shop.add(d.id), rest: o.position.clone(), i: this.parts.length }; this.parts.push(p); this.by[d.name] = p; }
  }
  sync() { this.root.updateMatrixWorld(true); for (const p of this.parts) if (p.alive) { this.shop.mat(p.id, p.o.matrixWorld); this.shop.tint(p.id, p.dmg, p.flash, p.heat, this.skin); } }
  subtree(p) { const r = [p]; for (const q of this.parts) if (q.alive && q !== p && q.d.parent >= 0 && r.includes(this.parts[q.d.parent])) r.push(q); return r; }
  remove(p) { if (!p.alive) return; p.alive = false; this.shop.drop(p.id); }
  dispose() { for (const p of this.parts) this.remove(p); }
}
