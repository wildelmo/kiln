import * as THREE from 'three';
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// distance to nearest cell border, tileable
function voronoiEdge(size, cells, seed, jitter = 0.9) {
  const r = rng(seed), px = [], py = [];
  for (let i = 0; i < cells * cells; i++) { px.push(0.5 + (r() - 0.5) * jitter); py.push(0.5 + (r() - 0.5) * jitter); }
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fx = x / size * cells, fy = y / size * cells, ix = Math.floor(fx), iy = Math.floor(fy);
    let bd = 9, bx = 0, by = 0, bi = 0, bj = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const k = ((iy + j + cells) % cells) * cells + (ix + i + cells) % cells;
      const dx = ix + i + px[k] - fx, dy = iy + j + py[k] - fy, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; bx = dx; by = dy; bi = i; bj = j; }
    }
    let e = 9;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const jj = bj + j, ii = bi + i; if (i === 0 && j === 0) continue;
      const k = ((iy + jj + cells * 2) % cells) * cells + (ix + ii + cells * 2) % cells;
      const dx = ix + ii + px[k] - fx, dy = iy + jj + py[k] - fy;
      const ax = dx - bx, ay = dy - by, l = Math.hypot(ax, ay); if (l < 1e-5) continue;
      const d = ((bx + dx) * ax + (by + dy) * ay) * 0.5 / l; if (d < e) e = d;
    }
    out[y * size + x] = e;
  }
  return out;
}
function noiseTile(size, seed, octs, base) {
  const out = new Float32Array(size * size); let amp = 0.5, tot = 0;
  for (let o = 0; o < octs; o++) {
    const c = base << o, r = rng(seed + o * 77), g = Float32Array.from({ length: c * c }, r);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const fx = x / size * c, fy = y / size * c, ix = fx | 0, iy = fy | 0; let u = fx - ix, v = fy - iy; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      const a = g[iy * c + ix], b = g[iy * c + (ix + 1) % c], d = g[((iy + 1) % c) * c + ix], e = g[((iy + 1) % c) * c + (ix + 1) % c];
      out[y * size + x] += amp * (a + (b - a) * u + (d - a) * v + (a - b - d + e) * u * v);
    }
    tot += amp; amp *= 0.55;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
export function surfaceTexture(size = 512) {
  const a = voronoiEdge(size, 4, 11), b = voronoiEdge(size, 13, 5), n = noiseTile(size, 3, 6, 4), c = voronoiEdge(size, 7, 23, 1), w = noiseTile(size, 91, 4, 6);
  const S = (x, y) => ((y + size * 4) % size) * size + (x + size * 4) % size;
  const d = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, wx = Math.round((w[i] - .5) * 46), wy = Math.round((n[i] - .5) * 46), j = S(x + wx, y + wy);
    d[i * 4] = Math.min(255, a[j] * 510); d[i * 4 + 1] = Math.min(255, b[j] * 400);
    d[i * 4 + 2] = Math.max(0, Math.min(255, ((n[i] - .5) * 1.7 + .5) * 255));
    d[i * 4 + 3] = 255 * Math.pow(Math.max(0, 1 - c[j] * 3.4), 3);
  }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export function dripTexture(size = 1024) {
  const r = rng(8), d = new Uint8Array(size * 4), v = new Float32Array(size);
  let x = 0; while (x < size) { const w = 14 + r() * 34, len = Math.pow(r(), 2.2) * .85 + .1, e = Math.min(size, x + w); for (let i = Math.floor(x); i < e; i++) { const k = ((i - x) / w) * 2 - 1; v[i] = Math.max(0, len * Math.sqrt(Math.max(0, 1 - k * k * k * k)) - .02) + .03 * Math.sin(i * .02); } x = e; }
  for (let i = 0; i < size; i++) d[i * 4] = Math.max(0, Math.min(255, v[i] * 255));
  const t = new THREE.DataTexture(d, size, 1); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export function waterNormals(size = 256) {
  const h = noiseTile(size, 41, 5, 5), d = new Uint8Array(size * size * 4), at = (x, y) => h[((y + size) % size) * size + (x + size) % size];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = (y * size + x) * 4; d[i] = 127.5 + (at(x + 1, y) - at(x - 1, y)) * 1500; d[i + 1] = 127.5 + (at(x, y + 1) - at(x, y - 1)) * 1500; }
  for (let i = 0; i < d.length; i++) d[i] = Math.max(0, Math.min(255, d[i]));
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function petal(g, x, y, a, l, w) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(w, -l * .3, w * .9, -l * .8, 0, -l); g.bezierCurveTo(-w * .9, -l * .8, -w, -l * .3, 0, 0); g.fill(); g.restore(); }
function blossom(g, x, y, r, n) {
  for (let i = 0; i < n; i++) petal(g, x, y, i / n * 6.283, r, r * .3);
  g.save(); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n; i++) { petal(g, x + Math.sin(i / n * 6.283) * r * .3, y - Math.cos(i / n * 6.283) * r * .3, i / n * 6.283, r * .5, r * .07); } g.beginPath(); g.arc(x, y, r * .2, 0, 7); g.fill(); g.restore();
  g.beginPath(); g.arc(x, y, r * .12, 0, 7); g.fill();
}
export function paintTexture() {
  const S = 1024, [c, g] = cv(S, S); g.fillStyle = '#fff'; g.strokeStyle = '#fff';
  const each = (f) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { g.save(); g.translate(ox, oy); f(); g.restore(); } };
  blossom(g, 512, 512, 215, 8); each(() => blossom(g, 0, 0, 165, 6));
  g.lineWidth = 15; g.lineCap = 'round';
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    g.save(); g.translate(512, 512); g.scale(sx, sy); g.beginPath(); g.moveTo(175, 175); g.bezierCurveTo(300, 200, 250, 390, 400, 370); g.stroke();
    g.beginPath(); g.moveTo(255, 250); g.bezierCurveTo(340, 190, 420, 200, 410, 100); g.stroke();
    for (const [x, y, a, l] of [[300, 235, 2, 90], [262, 330, 3.6, 80], [410, 130, .3, 90], [360, 205, 1.3, 70], [330, 372, 2.6, 70], [205, 195, 5.2, 60], [430, 340, 1, 60]]) petal(g, x, y, a, l, l * .28); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
// the arena plate: R cobalt, G gold mends, B warm wear, A height (chips and tile joints)
export function floorTexture() {
  const S = 2048, m = S / 2, R = m - 4;
  const [cr, r] = cv(S, S), [cg, g] = cv(S, S), [cb, b] = cv(S, S), [ca, a] = cv(S, S), rn = rng(77);
  for (const x of [r, g, b, a]) { x.fillStyle = '#000'; x.fillRect(0, 0, S, S); }
  r.fillStyle = r.strokeStyle = '#fff'; r.translate(m, m);
  const ring = (rad, w) => { r.lineWidth = w; r.beginPath(); r.arc(0, 0, rad * R, 0, 7); r.stroke(); };
  ring(.965, 58); ring(.90, 9); ring(.715, 34); ring(.67, 7); ring(.35, 20); ring(.32, 5);
  for (let i = 0; i < 40; i++) { r.save(); r.rotate(i / 40 * 6.2832); r.translate(0, -R * .81); r.beginPath(); r.moveTo(-44, 62); r.quadraticCurveTo(-48, -40, 0, -66); r.quadraticCurveTo(48, -40, 44, 62); r.quadraticCurveTo(0, 14, -44, 62); r.fill(); r.restore(); }
  for (let i = 0; i < 12; i++) { r.save(); r.rotate(i / 12 * 6.2832); petal(r, 0, -R * .375, 0, R * .265, R * .062); r.rotate(Math.PI / 12); petal(r, 0, -R * .40, 0, R * .13, R * .022); r.lineWidth = 9; r.beginPath(); r.arc(0, -R * .57, R * .04, 0, 7); r.stroke(); r.restore(); }
  r.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 12; i++) { r.save(); r.rotate(i / 12 * 6.2832); petal(r, 0, -R * .42, 0, R * .17, R * .018); r.restore(); }
  r.globalCompositeOperation = 'source-over'; for (let i = 0; i < 8; i++) petal(r, 0, 0, i / 8 * 6.2832, R * .28, R * .062);
  for (let i = 0; i < 8; i++) { r.save(); r.rotate((i + .5) / 8 * 6.2832); petal(r, 0, -R * .1, 0, R * .16, R * .02); r.restore(); }
  // tile joints: concentric courses with broken radial cuts
  a.fillStyle = '#fff'; a.fillRect(0, 0, S, S); a.translate(m, m); a.strokeStyle = 'rgba(0,0,0,.8)'; a.lineWidth = 3;
  const rows = [.09, .18, .27, .35, .44, .53, .62, .70, .79, .88, .955];
  rows.forEach((q, i) => { a.beginPath(); a.arc(0, 0, q * R, 0, 7); a.stroke(); const n = Math.max(6, Math.round(q * 46)), o = rn(); for (let k = 0; k < n; k++) { const t = (k + o + (rn() - .5) * .3) / n * 6.2832, q1 = rows[i + 1] || 1; a.beginPath(); a.moveTo(Math.cos(t) * q * R, Math.sin(t) * q * R); a.lineTo(Math.cos(t + .01) * q1 * R, Math.sin(t + .01) * q1 * R); a.stroke(); } });
  a.fillStyle = 'rgba(0,0,0,.55)'; for (let i = 0; i < 260; i++) { const t = rn() * 6.28, q = Math.sqrt(rn()) * R, s = 3 + rn() * rn() * 20; a.beginPath(); for (let k = 0; k < 6; k++) a.lineTo(Math.cos(t) * q + Math.cos(k) * s * (.5 + rn()), Math.sin(t) * q + Math.sin(k) * s * (.5 + rn())); a.fill(); }
  // kintsugi running in from old impacts
  g.translate(m, m); g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
  const crack = (x, y, ang, len, w) => { let n = Math.ceil(len / 34); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < n; i++) { ang += (rn() - .5) * 1.0; x += Math.cos(ang) * 34; y += Math.sin(ang) * 34; g.lineTo(x, y); if (rn() < .16 && w > 3) { g.stroke(); crack(x, y, ang + (rn() < .5 ? -1 : 1) * (.6 + rn() * .5), len * (1 - i / n) * .6, w * .7); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); } } g.stroke(); };
  for (const [x, y, k] of [[-520, 330, 6], [610, -160, 5], [160, 720, 4], [-300, -700, 5]]) for (let i = 0; i < k; i++) crack(x, y, i / k * 6.28 + rn(), 380 + rn() * 420, 8);
  // wear
  const im = b.createImageData(256, 256), nz = noiseTile(256, 6, 5, 4); for (let i = 0; i < nz.length; i++) { const v = Math.max(0, Math.min(255, 128 + (nz[i] - .3) * 420)); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } const [tc, tg] = cv(256, 256); tg.putImageData(im, 0, 0); b.drawImage(tc, 0, 0, S, S);
  const D = [r, g, b, a].map((x) => x.getImageData(0, 0, S, S).data), out = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S * 4; i += 4) { out[i] = D[0][i]; out[i + 1] = D[1][i]; out[i + 2] = D[2][i]; out[i + 3] = D[3][i]; }
  // worn cobalt
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const fx = x * .37, fy = y * .37, ix = fx | 0, iy = fy | 0, u = fx - ix, v = fy - iy, q = (i, j) => nz[((iy + j) & 255) * 256 + ((ix + i) & 255)]; const n = (q(0, 0) * (1 - u) + q(1, 0) * u) * (1 - v) + (q(0, 1) * (1 - u) + q(1, 1) * u) * v; out[(y * S + x) * 4] *= 1 - .92 * Math.min(1, Math.max(0, (n - .69) * 70)); }
  const t = new THREE.DataTexture(out, S, S); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
