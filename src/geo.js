// Procedural pottery: everything is thrown on a wheel (lathe), pulled (tube) or snapped (shard).
import * as THREE from 'three';
const _c = new THREE.Color();
export const hex = (h) => { _c.set(h); return [_c.r, _c.g, _c.b]; };
export const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;

export function spline(pts, n) { // catmull-rom through arrays of any dimension
  const out = [], m = pts.length - 1;
  for (let i = 0; i <= n; i++) {
    const f = i / n * m, k = Math.min(m - 1, f | 0), t = f - k, a = pts[Math.max(0, k - 1)], b = pts[k], c = pts[k + 1], d = pts[Math.min(m, k + 2)];
    out.push(b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
  }
  return out;
}

export class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.a = []; this.b = []; this.c = []; this.i = []; this.st = [new THREE.Matrix4()]; this.mat({}); }
  mat({ body = '#e6dcc8', glaze = '#1433a8', metal = 0, rough = .42, paint = 0, uvs = 2, gold = 0, ao = 1, hot = 0, d = -9 }) { this.m = { body: hex(body), glaze: hex(glaze), w: metal ? .5 + metal * .5 : paint ? 0 : .5, rough, uvs, gold, ao, hot, d }; return this; }
  at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
    this.st.push(this.st[this.st.length - 1].clone().multiply(m)); return this;
  }
  end() { this.st.pop(); return this; }
  vert(p, n, u, v, o = {}) {
    const m = this.m; this.p.push(...p); this.n.push(...n); this.u.push(u, v);
    const bd = o.body || m.body, gl = o.glaze || m.glaze;
    this.a.push(bd[0], bd[1], bd[2], m.w); this.b.push(gl[0], gl[1], gl[2], m.rough);
    this.c.push(o.d ?? m.d, o.gold ?? m.gold, o.hot ?? m.hot, o.ao ?? m.ao); return this.p.length / 3 - 1;
  }
  // grid of points, f(u,v)->[x,y,z], attr(u,v,p)->overrides
  grid(nu, nv, f, { wrap = false, attr, uv, flip = false } = {}) {
    const M = this.st[this.st.length - 1], nm = new THREE.Matrix3().getNormalMatrix(M), P = [], v3 = new THREE.Vector3(), base = this.p.length / 3;
    const neg = M.determinant() < 0; if (neg) flip = !flip;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv));
    const W = nu + 1, A = new THREE.Vector3(), B = new THREE.Vector3();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const g = (ii, jj) => { if (wrap) ii = (ii + nu) % nu; else ii = Math.max(0, Math.min(nu, ii)); return P[Math.max(0, Math.min(nv, jj)) * W + ii]; };
      const l = g(i - 1, j), r = g(i + 1, j), d = g(i, j - 1), t = g(i, j + 1), p = P[j * W + i];
      A.set(r[0] - l[0], r[1] - l[1], r[2] - l[2]); B.set(t[0] - d[0], t[1] - d[1], t[2] - d[2]);
      if (A.lengthSq() < 1e-10) { // pole: borrow the tangent of the neighbouring ring
        const jj = j === 0 ? 1 : nv - 1, l2 = g(i - 1, jj), r2 = g(i + 1, jj); A.set(r2[0] - l2[0], r2[1] - l2[1], r2[2] - l2[2]);
      }
      v3.crossVectors(A, B); if (flip !== neg) v3.negate(); v3.applyMatrix3(nm).normalize(); if (!isFinite(v3.x) || v3.lengthSq() < .5) v3.set(0, 1, 0);
      const n = v3.toArray(), o = attr ? attr(i / nu, j / nv, p) : undefined; const [uu, vv] = uv ? uv(i / nu, j / nv, p) : [i / nu, j / nv];
      v3.set(...p).applyMatrix4(M); this.vert(v3.toArray(), n, uu, vv, o);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * W + i, b = a + 1, c = a + W, d = c + 1; if (flip) this.i.push(a, c, b, b, c, d); else this.i.push(a, b, c, b, d, c);
    }
    return this;
  }
  // prof: [[r,y],...]; angle 0 faces +Z. cav: molten mouth pushed into the wall.
  lathe(prof, { seg = 32, smooth = 0, wob, d, gold, hot, ao, swap = false, cav, arc = TAU, a0 = 0, squash = 1, body } = {}) {
    if (smooth) prof = spline(prof, smooth);
    const n = prof.length - 1, len = [0]; let rm = 0;
    for (let i = 1; i <= n; i++) len.push(len[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
    for (const q of prof) rm = Math.max(rm, q[0]);
    const s = this.m.uvs, reps = Math.max(1, Math.round(arc * rm * s));
    const cs = (a, y) => { if (!cav) return -1; let da = a - cav.a; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU; const e = Math.hypot(da / cav.wa, (y - cav.y) / cav.hy); return 1 - e; };
    const cum = (v) => { const f = v * n, k = Math.min(n - 1, f | 0); return [lerp(prof[k][0], prof[k + 1][0], f - k), lerp(prof[k][1], prof[k + 1][1], f - k), lerp(len[k], len[k + 1], f - k)]; };
    return this.grid(seg, n, (u, v) => {
      const a = a0 + u * arc, q = cum(v); let r = q[0]; if (wob) r *= wob(a, q[1]); const c = cs(a, q[1]); if (c > 0) r *= 1 - cav.depth * ss(0, .32, c); else if (c > -.22) r *= 1 + .05 * (1 + c / .22);
      return [Math.sin(a) * r, q[1], Math.cos(a) * r * squash];
    }, {
      wrap: arc > 6.28, uv: (u, v) => swap ? [cum(v)[2] * s, u * reps] : [u * reps, cum(v)[2] * s],
      attr: (u, v, p) => {
        const a = a0 + u * arc, y = cum(v)[1], c = cs(a, y), o = { body };
        if (d) o.d = d(a, y, p, v); if (gold !== undefined) o.gold = typeof gold === 'function' ? gold(a, y, v) : gold;
        if (hot !== undefined) o.hot = typeof hot === 'function' ? hot(a, y, v) : hot; if (ao) o.ao = ao(a, y, v);
        if (c > -.12) { o.hot = Math.max(o.hot || 0, ss(-.02, .22, c)); if (c > 0) { o.d = -9; o.gold = 0; } }
        return o;
      },
    });
  }
  ball(r, o = {}) { const n = o.rows || 10, pr = []; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI; pr.push([Math.cos(a) * r, Math.sin(a) * r * (o.sy || 1)]); } return this.lathe(pr, { seg: o.seg || 14, ...o }); }
  tube(pts, { seg = 10, sub = 20, cap = true, d, gold, hot, flat = 1, closed = false } = {}) { // pts: [x,y,z,r]
    const q = spline(pts, sub), T = [], N = [], v = (a) => new THREE.Vector3(a[0], a[1], a[2]);
    for (let i = 0; i <= sub; i++) T.push(v(q[Math.min(sub, i + 1)]).sub(v(q[Math.max(0, i - 1)])).normalize());
    let nr = new THREE.Vector3(0, 1, 0); if (Math.abs(T[0].y) > .9) nr.set(1, 0, 0); nr.cross(T[0]).normalize();
    for (let i = 0; i <= sub; i++) { nr = nr.clone().addScaledVector(T[i], -nr.dot(T[i])).normalize(); N.push(nr); }
    let L = 0; const len = [0]; for (let i = 1; i <= sub; i++) len.push(L += v(q[i]).distanceTo(v(q[i - 1])));
    const s = this.m.uvs, rm = Math.max(...q.map((x) => x[3])), reps = Math.max(1, Math.round(TAU * rm * s)), ext = cap ? 2 : 0, nv = sub + ext * 2;
    const ring = (j) => { let i = j - ext, k = 1, off = 0; if (i < 0) { const e = -i / ext; k = Math.sqrt(1 - e * e); off = -e; i = 0; } else if (i > sub) { const e = (i - sub) / ext; k = Math.sqrt(Math.max(0, 1 - e * e)); off = e; i = sub; } return [i, k, off]; };
    return this.grid(seg, nv, (u, vv) => {
      const [i, k, off] = ring(Math.round(vv * nv)), a = u * TAU, r = q[i][3], B = new THREE.Vector3().crossVectors(T[i], N[i]), ca = Math.cos(a) * r * k, sa = Math.sin(a) * r * k * flat;
      return [q[i][0] + N[i].x * ca + B.x * sa + T[i].x * off * r * .7, q[i][1] + N[i].y * ca + B.y * sa + T[i].y * off * r * .7, q[i][2] + N[i].z * ca + B.z * sa + T[i].z * off * r * .7];
    }, { wrap: true, uv: (u, vv) => [len[ring(Math.round(vv * nv))[0]] * s, u * reps], attr: (u, vv, p) => { const t = ring(Math.round(vv * nv))[0] / sub, o = {}; if (d !== undefined) o.d = typeof d === 'function' ? d(t, p) : d; if (hot) o.hot = hot(t); if (gold !== undefined) o.gold = typeof gold === 'function' ? gold(t) : gold; return o; } });
  }
  // a snapped piece of pot: faceted, curved, sharp. Points along +Y from the origin.
  shard(len, w, th, { bend = 0, hot0 = 0, hot1 = 0, skew = 0, d } = {}) {
    const M = this.st[this.st.length - 1], nm = new THREE.Matrix3().getNormalMatrix(M), s = this.m.uvs, neg = M.determinant() < 0;
    const R = [0, .55, 1].map((t) => { const k = [1, .66, .03][Math.round(t * 2)] * .5, z = bend * t * t * len, x = skew * t * len; return [[-w * k + x, t * len, z], [x * 1, t * len, z + th * k * 2 * .7], [w * k + x, t * len, z], [x, t * len, z - th * k * 2 * .45]].map((p) => [p, t]); });
    for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) {
      const q = [R[j][i], R[j][(i + 1) % 4], R[j + 1][(i + 1) % 4], R[j + 1][i]].map(([p, t]) => [new THREE.Vector3(...p), t]);
      const n = new THREE.Vector3().subVectors(q[1][0], q[0][0]).cross(new THREE.Vector3().subVectors(q[3][0], q[0][0])).applyMatrix3(nm).normalize().toArray();
      const id = q.map(([p, t]) => { const u = p.x * s + .3, v = p.y * s; const w3 = p.clone().applyMatrix4(M); return this.vert(w3.toArray(), n, u, v, { hot: t < .1 ? hot0 : hot1, d }); });
      if (neg) this.i.push(id[0], id[2], id[1], id[0], id[3], id[2]); else this.i.push(id[0], id[1], id[2], id[0], id[2], id[3]);
    }
    return this;
  }
  build(center) {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n), u8 = (a) => new THREE.BufferAttribute(Uint8Array.from(a, (x) => Math.max(0, Math.min(255, Math.round(x * 255)))), 4, true);
    if (center) for (let i = 0; i < this.p.length; i += 3) { this.p[i] -= center.x; this.p[i + 1] -= center.y; this.p[i + 2] -= center.z; }
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('aA', u8(this.a)); g.setAttribute('aB', u8(this.b)); g.setAttribute('aC', f(this.c, 4));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.i), 1)); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
  }
}
