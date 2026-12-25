// Everything you hear is synthesised here, live, out of struck-clay sounds. No samples.
const R = Math.random;
export class AudioKit {
  constructor() { this.on = false; this.inten = 0; this.last = {}; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)(); C.resume();
    this.master = C.createGain(); this.master.gain.value = .8; const lim = C.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 9; lim.attack.value = .003; lim.release.value = .16; this.master.connect(lim).connect(C.destination);
    this.sfx = C.createGain(); this.sfx.connect(this.master); this.mus = C.createGain(); this.mus.gain.value = .5; this.mus.connect(this.master);
    const n = C.sampleRate * 2, b = this.noise = C.createBuffer(1, n, C.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = R() * 2 - 1;
    // courtyard reverb
    const ir = C.createBuffer(2, C.sampleRate * 1.8, C.sampleRate); for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (R() * 2 - 1) * Math.pow(1 - i / x.length, 3.2) * (i < 900 ? .3 : 1); }
    this.rev = C.createConvolver(); this.rev.buffer = ir; const rg = C.createGain(); rg.gain.value = .22; this.rev.connect(rg).connect(this.master);
    // sea bed
    const s = C.createBufferSource(); s.buffer = b; s.loop = true; const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; const g = C.createGain(); g.gain.value = .045; const l = C.createOscillator(), lg = C.createGain(); l.frequency.value = .11; lg.gain.value = .025; l.connect(lg).connect(g.gain); l.start(); s.connect(f).connect(g).connect(this.master); s.start();
    this.on = true; this.beat = 0; this.next = C.currentTime + .1; this.timer = setInterval(() => this.sched(), 60);
  }
  music(on) { if (this.on) this.mus.gain.setTargetAtTime(on ? .5 : 0, this.ctx.currentTime, .08); }
  mute(m) { this.muted = m; if (this.on) this.master.gain.setTargetAtTime(m ? 0 : .8, this.ctx.currentTime, .03); }
  stop() { this.ctx?.suspend(); }
  listen(p, f, u) { if (!this.on) return; const L = this.ctx.listener, t = this.ctx.currentTime; if (L.positionX) { L.positionX.setTargetAtTime(p.x, t, .02); L.positionY.setTargetAtTime(p.y, t, .02); L.positionZ.setTargetAtTime(p.z, t, .02); L.forwardX.setTargetAtTime(f.x, t, .02); L.forwardY.setTargetAtTime(f.y, t, .02); L.forwardZ.setTargetAtTime(f.z, t, .02); L.upX.value = u.x; L.upY.value = u.y; L.upZ.value = u.z; } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); } }
  out(p, vol = 1, wet = .4) { const C = this.ctx, g = C.createGain(); g.gain.value = vol; let e = g; if (p) { const n = C.createPanner(); n.panningModel = 'HRTF'; n.distanceModel = 'inverse'; n.refDistance = 2.5; n.rolloffFactor = .7; n.positionX.value = p.x; n.positionY.value = p.y; n.positionZ.value = p.z; g.connect(n); e = n; } e.connect(this.sfx); if (wet) { const w = C.createGain(); w.gain.value = wet; e.connect(w).connect(this.rev); } return g; }
  gate(k, ms) { const t = performance.now(); if (!this.on || t - (this.last[k] || 0) < ms) return false; this.last[k] = t; return true; }
  tone(o, f0, f1, dur, vol, type = 'sine', at = 0, atk = .002) { if (f0 > 16000) return; const C = this.ctx, t = C.currentTime + at, s = C.createOscillator(), g = C.createGain(); s.type = type; s.frequency.setValueAtTime(f0, t); if (f1 !== f0) s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0005, t + dur); s.connect(g).connect(o); s.start(t); s.stop(t + dur + .02); }
  hiss(o, type, f0, f1, dur, vol, q = 1, at = 0, atk = .001) { const C = this.ctx, t = C.currentTime + at, s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(); s.buffer = this.noise; s.playbackRate.value = .8 + R() * .4; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0005, t + dur); s.connect(f).connect(g).connect(o); s.start(t, R() * 1.5); s.stop(t + dur + .02); }
  clink(o, f, vol, dur = .25, at = 0) { for (const [m, a] of [[1, 1], [2.32, .55], [4.25, .32], [6.63, .18]]) this.tone(o, f * m, f * m * .995, dur / Math.sqrt(m), vol * a, 'sine', at, .001); }
  pistol(p) { if (!this.on) return; const o = this.out(p, .75, .5); this.tone(o, 330, 62, .16, .9, 'triangle'); this.hiss(o, 'bandpass', 2600, 500, .11, .8, .8); this.clink(o, 880 + R() * 60, .11, .22); this.hiss(o, 'highpass', 5000, 5000, .03, .5); }
  shotgun(p) { if (!this.on) return; const o = this.out(p, 1, .8); this.tone(o, 190, 32, .42, 1.2, 'triangle'); this.tone(o, 90, 28, .5, 1, 'sine'); this.hiss(o, 'lowpass', 5200, 260, .38, 1.4, .6); this.hiss(o, 'highpass', 3000, 6000, .05, .7); }
  dry(p) { if (!this.gate('dry', 90)) return; this.clink(this.out(p, .4, .1), 300, .3, .08); }
  reload(p, i) { if (!this.on) return; const o = this.out(p, .5, .3); this.hiss(o, 'bandpass', 300, 1500, .28, .5, 3); this.tone(o, 180, 520, .26, .25); this.clink(o, 1180, .22, .3, .26); }
  hit(p, k = 0) { if (!this.gate('hit', 25)) return; const o = this.out(p, .7, .3), f = 620 * Math.pow(2, (k * 7 + R() * 2) / 12); this.clink(o, f, .42, .16); this.hiss(o, 'bandpass', 3400, 2400, .04, .8, 1.5); }
  shatter(p, size = 1) { if (!this.gate('sh', 30)) return; const o = this.out(p, Math.min(1.3, .7 + size * .3), .7), lo = 1 / Math.pow(size + .3, .6); this.tone(o, 210 * lo, 48, .2, .8 * Math.min(1.4, size), 'triangle'); this.hiss(o, 'bandpass', 2600 * lo + 500, 1500, .16, 1.5, .5); this.hiss(o, 'highpass', 4500, 7000, .34, .55, .5, .01); const n = 7 + size * 5; for (let i = 0; i < n; i++) this.clink(o, (700 + R() * 2300) * lo, .15 * R() + .05, .1 + R() * .24, .01 + R() * R() * .55); }
  tick(p, size) { if (!this.gate('tk', 38)) return; this.clink(this.out(p, .22, .2), 1100 + R() * 1800 / (size + .4), .3, .09); }
  boom(p) { if (!this.on) return; const o = this.out(p, 1.3, .9); this.tone(o, 95, 24, .7, 1.4); this.hiss(o, 'lowpass', 900, 90, .55, 1.4, .7); }
  step(p, w) { if (!this.gate('st' + (w > 2 ? 'g' : ''), 70)) return; const o = this.out(p, Math.min(1.1, .15 + w * .28), .3); this.tone(o, 170 / w + 40, 38, .09 + w * .05, .8); this.clink(o, 460 / Math.sqrt(w), .10, .06); }
  windup(p, dur, f = 180) { if (!this.on) return; const o = this.out(p, .8, .4); this.tone(o, f, f * 3.2, dur, .32, 'sawtooth', 0, dur * .8); this.tone(o, f * 1.51, f * 4.8, dur, .16, 'square', 0, dur * .8); this.hiss(o, 'bandpass', 500, 3200, dur, .5, 4, 0, dur * .8); }
  growl(p, big = 1) { if (!this.on) return; const o = this.out(p, 1, .7), C = this.ctx, t = C.currentTime, d = .7 + big * .5, s = C.createOscillator(), f = C.createBiquadFilter(), g = C.createGain(), l = C.createOscillator(), lg = C.createGain(); s.type = 'sawtooth'; s.frequency.setValueAtTime(130 / big, t); s.frequency.exponentialRampToValueAtTime(58 / big, t + d); l.frequency.value = 27; lg.gain.value = 26 / big; l.connect(lg).connect(s.frequency); f.type = 'bandpass'; f.Q.value = 2.5; f.frequency.setValueAtTime(380, t); f.frequency.linearRampToValueAtTime(900, t + d * .35); f.frequency.linearRampToValueAtTime(260, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.3, t + .08); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(f).connect(g).connect(o); s.start(t); l.start(t); s.stop(t + d); l.stop(t + d); this.hiss(o, 'bandpass', 500, 240, d, .7, 1.2, 0, .06); }
  spit(p) { if (!this.on) return; const o = this.out(p, .9, .4); this.tone(o, 480, 120, .25, .6, 'triangle'); this.hiss(o, 'bandpass', 900, 2600, .22, .8, 2); }
  splash(p, s) { if (!this.gate('sp', 60)) return; this.hiss(this.out(p, Math.min(1, .25 * s + .1), .4), 'bandpass', 1500, 500, .4, .9, .6); }
  parry(p) { if (!this.on) return; const o = this.out(p, .9, .8); [0, 7, 12, 19].forEach((n, i) => this.clink(o, 660 * Math.pow(2, n / 12), .3, .5, i * .035)); }
  hurt() { if (!this.on) return; const o = this.out(null, 1, .5); this.tone(o, 140, 40, .5, 1.1, 'sawtooth'); this.hiss(o, 'lowpass', 1800, 200, .4, 1); this.clink(o, 240, .5, .6); }
  grab() { if (!this.on) return; const o = this.out(null, .5, .2); this.hiss(o, 'bandpass', 400, 1800, .14, .6, 3); this.clink(o, 520, .3, .1, .1); }
  toss(p) { if (!this.on) return; this.hiss(this.out(p, .7, .2), 'bandpass', 700, 2400, .22, .9, 2); }
  sting(kind) { if (!this.on) return; const o = this.out(null, .6, .8), seq = { wave: [0, 7, 12, 15], win: [0, 4, 7, 12, 16, 19, 24], lose: [12, 8, 5, 0, -7], up: [0, 5, 9, 12] }[kind]; seq.forEach((n, i) => { this.clink(o, 262 * Math.pow(2, n / 12), .42, .9, i * .11); this.tone(o, 131 * Math.pow(2, n / 12), 131 * Math.pow(2, n / 12), .5, .3, 'triangle', i * .11); }); }
  // ---- score: udu, clay marimba and jar bass in D phrygian, layered by intensity 0..3
  sched() {
    const C = this.ctx; if (C.state !== 'running') { this.next = C.currentTime + .1; return; }
    const bpm = 118 + this.inten * 7, st = 60 / bpm / 4;
    while (this.next < C.currentTime + .2) { this.step16(this.beat++, this.next - C.currentTime); this.next += st; }
  }
  step16(b, at) {
    at = Math.max(0, at); const I = this.inten, s = b % 16, bar = (b / 16 | 0), o = this.mus, hz = (n) => 146.83 * Math.pow(2, n / 12), root = [0, 0, 1, 0, 5, 3, 1, 0][bar % 8];
    if (I <= 0) { if (s % 8 === 0) this.clink(o, hz([0, 7, 8, 12, 15, 13][(b / 8 | 0) * 5 % 6] + 12), .10, 1.4, at); return; }
    if ([0, 6, 10].includes(s) || (I >= 2 && s === 13)) { this.tone(o, 170, 52, .24, .85, 'sine', at); this.hiss(o, 'lowpass', 900, 200, .03, .35, 1, at); }          // udu low
    if (s === 4 || s === 12) { this.tone(o, 420, 190, .09, .42, 'triangle', at); this.hiss(o, 'bandpass', 1900, 1500, .09, .55, 1.2, at); }                              // slap
    if (I >= 1 && s % 2 === (bar % 2)) this.hiss(o, 'highpass', 7000, 8000, .025, .16 + (s % 4 === 2 ? .12 : 0), 1, at);
    if (I >= 1 && [0, 3, 6, 8, 11, 14].includes(s)) this.tone(o, hz(root - 24 + (s === 14 ? 12 : 0)), hz(root - 24), .2, .62, 'triangle', at);
    const mel = [0, null, 7, 8, null, 12, null, 8, 13, 12, null, 8, 7, null, 3, 1];
    if (I >= 2) { const n = mel[(s + bar * 3) % 16]; if (n !== null) this.clink(o, hz(n + 12 + (root > 3 ? -2 : 0)), .17, .22, at); }
    if (I >= 3) { if (s % 4 === 0) this.tone(o, 120, 40, .16, .7, 'sine', at); if (s % 4 === 2) this.clink(o, hz(24 + root + (s > 8 ? 7 : 0)), .09, .12, at); if (s === 0 && bar % 2 === 0) for (const n of [-12, -5, 1]) this.tone(o, hz(n + root), hz(n + root), 1.8, .12, 'sawtooth', at, .3); }
  }
}
