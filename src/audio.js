// Every effect is synthesised once, at load, into a short recording with its echo baked in. While you play,
// a sound is one buffer and one panner, and never more than VOICES at a time, so a mass shatter cannot
// overload the headset. Music is three looping stems per level (see tools/compose.py).
const R = Math.random, VOICES = 18, RATE = 44100;

class Synth { // runs in an OfflineAudioContext only
  constructor(ctx, noise) { this.ctx = ctx; this.noise = noise; }
  tone(o, f0, f1, dur, vol, type = 'sine', at = 0, atk = .002) { if (f0 > 16000) return; const C = this.ctx, t = at, s = C.createOscillator(), g = C.createGain(); s.type = type; s.frequency.setValueAtTime(f0, t); if (f1 !== f0) s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0005, t + dur); s.connect(g).connect(o); s.start(t); s.stop(t + dur + .02); }
  hiss(o, type, f0, f1, dur, vol, q = 1, at = 0, atk = .001) { const C = this.ctx, t = at, s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(); s.buffer = this.noise; s.playbackRate.value = .8 + R() * .4; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0005, t + dur); s.connect(f).connect(g).connect(o); s.start(t, R() * 1.5); s.stop(t + dur + .02); }
  clink(o, f, vol, dur = .25, at = 0) { for (const [m, a] of [[1, 1], [2.32, .55], [4.25, .32], [6.63, .18]]) this.tone(o, f * m, f * m * .995, dur / Math.sqrt(m), vol * a, 'sine', at, .001); }
}
const hz = (n) => 262 * Math.pow(2, n / 12);
const melody = (seq) => (s, o) => seq.forEach((n, i) => { s.clink(o, hz(n), .42, .9, i * .11); s.tone(o, hz(n) / 2, hz(n) / 2, .5, .3, 'triangle', i * .11); });
const glass = (size, n) => (s, o) => { // one pot of a given size going to pieces
  const lo = 1 / Math.pow(size + .3, .6); s.tone(o, 210 * lo, 48, .2, .8 * Math.min(1.4, size), 'triangle'); s.hiss(o, 'bandpass', 2600 * lo + 500, 1500, .16, 1.5, .5); s.hiss(o, 'highpass', 4500, 7000, .34, .55, .5, .01);
  for (let i = 0; i < n; i++) s.clink(o, (700 + R() * 2300) * lo, .15 * R() + .05, .1 + R() * .24, .01 + R() * R() * .55);
};
const growl = (big) => (s, o) => {
  const C = s.ctx, d = .7 + big * .5, v = C.createOscillator(), f = C.createBiquadFilter(), g = C.createGain(), l = C.createOscillator(), lg = C.createGain(); v.type = 'sawtooth'; v.frequency.setValueAtTime(130 / big, 0); v.frequency.exponentialRampToValueAtTime(58 / big, d); l.frequency.value = 27; lg.gain.value = 26 / big; l.connect(lg).connect(v.frequency); f.type = 'bandpass'; f.Q.value = 2.5; f.frequency.setValueAtTime(380, 0); f.frequency.linearRampToValueAtTime(900, d * .35); f.frequency.linearRampToValueAtTime(260, d); g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(1.3, .08); g.gain.exponentialRampToValueAtTime(.001, d); v.connect(f).connect(g).connect(o); v.start(0); l.start(0); v.stop(d); l.stop(d); s.hiss(o, 'bandpass', 500, 240, d, .7, 1.2, 0, .06);
};
// name: [variants, seconds, echo, recipe]
const BANK = {
  pistol: [3, .7, .3, (s, o) => { s.tone(o, 330, 62, .16, .9, 'triangle'); s.hiss(o, 'bandpass', 2600, 500, .11, .8, .8); s.clink(o, 880 + R() * 60, .11, .22); s.hiss(o, 'highpass', 5000, 5000, .03, .5); }],
  shotgun: [2, 1.4, .5, (s, o) => { s.tone(o, 190, 32, .42, 1.2, 'triangle'); s.tone(o, 90, 28, .5, 1, 'sine'); s.hiss(o, 'lowpass', 5200, 260, .38, 1.4, .6); s.hiss(o, 'highpass', 3000, 6000, .05, .7); }],
  dry: [1, .2, 0, (s, o) => s.clink(o, 300, .3, .08)],
  reload: [1, .8, .2, (s, o) => { s.hiss(o, 'bandpass', 300, 1500, .28, .5, 3); s.tone(o, 180, 520, .26, .25); s.clink(o, 1180, .22, .3, .26); }],
  hit: [4, .4, .15, (s, o) => { s.clink(o, 620 * Math.pow(2, R() * 2 / 12), .42, .16); s.hiss(o, 'bandpass', 3400, 2400, .04, .8, 1.5); }],
  clang: [3, .9, .3, (s, o) => { const f = 1450 + R() * 200; for (const [m, a] of [[1, 1], [1.51, .7], [2.76, .5], [3.9, .3]]) s.tone(o, f * m, f * m * .998, .42 / Math.sqrt(m), .4 * a); s.hiss(o, 'highpass', 6000, 6000, .03, .6); }],
  small: [4, .8, .25, glass(.45, 7)], medium: [4, 1.0, .35, glass(1, 11)], large: [3, 1.5, .5, glass(2.2, 18)],
  tick: [5, .2, .05, (s, o) => s.clink(o, 1100 + R() * 1500, .3, .09)],
  boom: [2, 1.7, .6, (s, o) => { s.tone(o, 95, 24, .7, 1.4); s.hiss(o, 'lowpass', 900, 90, .55, 1.4, .7); }],
  step: [3, .4, .1, (s, o) => { s.tone(o, 150, 38, .12, .8); s.clink(o, 440 + R() * 60, .10, .06); }],
  windup: [1, 1.05, 0, (s, o) => { s.tone(o, 180, 576, 1, .32, 'sawtooth', 0, .8); s.tone(o, 272, 864, 1, .16, 'square', 0, .8); s.hiss(o, 'bandpass', 500, 3200, 1, .5, 4, 0, .8); }],
  growl: [2, 1.6, .4, growl(1)], growlBig: [2, 2.9, .5, growl(2.4)],
  spit: [2, .5, .2, (s, o) => { s.tone(o, 480, 120, .25, .6, 'triangle'); s.hiss(o, 'bandpass', 900, 2600, .22, .8, 2); }],
  splash: [3, .7, .2, (s, o) => s.hiss(o, 'bandpass', 1500, 500, .4, .9, .6)],
  parry: [1, 1.4, .5, (s, o) => [0, 7, 12, 19].forEach((n, i) => s.clink(o, 660 * Math.pow(2, n / 12), .3, .5, i * .035))],
  hurt: [1, 1.0, .3, (s, o) => { s.tone(o, 140, 40, .5, 1.1, 'sawtooth'); s.hiss(o, 'lowpass', 1800, 200, .4, 1); s.clink(o, 240, .5, .6); }],
  grab: [1, .4, .1, (s, o) => { s.hiss(o, 'bandpass', 400, 1800, .14, .6, 3); s.clink(o, 520, .3, .1, .1); }],
  toss: [2, .4, .05, (s, o) => s.hiss(o, 'bandpass', 700, 2400, .22, .9, 2)],
  flap: [3, .3, .05, (s, o) => { s.hiss(o, 'bandpass', 500, 1400, .09, .7, 1.2, 0, .03); s.clink(o, 1500 + R() * 500, .05, .05, .02); }],
  winch: [1, 1.6, .3, (s, o) => { for (let i = 0; i < 9; i++) { s.clink(o, 240 + (i % 2) * 60, .22, .07, i * .16); s.hiss(o, 'lowpass', 700, 300, .07, .5, 1, i * .16); } }],
  wave: [1, 1.6, .5, melody([0, 7, 12, 15])], win: [1, 2.2, .5, melody([0, 4, 7, 12, 16, 19, 24])], lose: [1, 2, .5, melody([12, 8, 5, 0, -7])], up: [1, 1.6, .5, melody([0, 5, 9, 12])], drop: [1, 1, .5, melody([12, 19])],
  blade: [1, 1.0, .25, (s, o) => { s.hiss(o, 'bandpass', 300, 3400, .85, .9, 3, 0, .55); s.tone(o, 98, 392, .85, .35, 'sawtooth', 0, .6); s.tone(o, 147, 588, .85, .2, 'square', 0, .6); }],
  kettle: [3, .35, .12, (s, o) => { s.tone(o, 420, 110, .08, .8, 'triangle'); s.hiss(o, 'bandpass', 3000, 900, .06, .8, .9); }],
};

export class AudioKit {
  constructor() { this.on = false; this.inten = 0; this.last = {}; this.bank = {}; this.voices = []; this.tracks = {}; this.want = 'harbour'; this.ready = this.render(); }
  // ---- load time
  async render() {
    const nc = new OfflineAudioContext(1, RATE * 2, RATE), noise = nc.createBuffer(1, RATE * 2, RATE), nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = R() * 2 - 1; this.noise = noise;
    const ir = nc.createBuffer(1, RATE * .9, RATE), x = ir.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = (R() * 2 - 1) * Math.pow(1 - i / x.length, 3.2) * (i < 900 ? .3 : 1);
    await Promise.all(Object.entries(BANK).map(async ([k, [n, dur, wet, f]]) => {
      this.bank[k] = await Promise.all(Array.from({ length: n }, async () => {
        const C = new OfflineAudioContext(1, Math.ceil(RATE * (dur + wet * .8)), RATE), o = C.createGain(); o.connect(C.destination);
        if (wet) { const c = C.createConvolver(), g = C.createGain(); c.buffer = ir; g.gain.value = wet * .45; o.connect(c).connect(g).connect(C.destination); }
        f(new Synth(C, noise), o); const b = await C.startRendering(), d = b.getChannelData(0); let pk = 1; for (const v of d) if (Math.abs(v) > pk) pk = Math.abs(v); for (let i = 0, m = 400; i < d.length; i++) d[i] = d[i] / pk * Math.min(1, (d.length - i) / m); return b;
      }));
    }));
  }
  start() {
    this.stopped = false; if (this.ctx) { this.ctx.resume(); return; }
    const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); C.resume();
    this.master = C.createGain(); this.master.gain.value = .8; const lim = C.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 12; lim.attack.value = .002; lim.release.value = .12; this.master.connect(lim).connect(C.destination);
    this.sfx = C.createGain(); this.sfx.gain.value = .85; this.sfx.connect(this.master); this.mus = C.createGain(); this.mus.gain.value = this.level(); this.musF = C.createBiquadFilter(); this.musF.type = 'lowpass'; this.musF.frequency.value = 900; this.musF.Q.value = .5; this.mus.connect(this.musF).connect(this.master); this.act = 0; this.e = 0;
    const s = C.createBufferSource(); s.buffer = this.noise; s.loop = true; const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; this.bed = C.createGain(); this.bed.gain.value = .045; s.connect(f).connect(this.bed).connect(this.master); s.start(); // sea, or the roar of the fire
    this.on = true; this.track(this.want); clearInterval(this.timer); this.timer = setInterval(() => this.mix(), 120);
  }
  // the browser may park the audio clock by itself; notice, and wake it
  mix() {
    const C = this.ctx; if (!this.stopped && C.state !== 'running') C.resume(); const T = this.playing; if (!T || C.state !== 'running') return;
    // the score follows the fight: muffled and bare in a lull, opening up and adding drums as things close in
    const a = Math.max(0, Math.min(1, this.act || 0)); this.e += (a - this.e) * (a > this.e ? .22 : .045); const e = this.e, I = this.inten, t = C.currentTime, up = Math.max(0, Math.min(1, (e - .12) / .4));
    this.musF.frequency.setTargetAtTime(650 * Math.pow(2, e * 4.9), t, .25);
    const g = [I > 0 ? 1 : .75, I > 0 ? .18 + .52 * up : 0, Math.max(0, Math.min(1, (I - 1) * .6)) * (.25 + .75 * e)]; T.g.forEach((n, i) => n.gain.setTargetAtTime(g[i], t, i === 2 ? .35 : .5));
  }
  async track(name) {
    this.want = name; if (!this.on || this.playing?.name === name) return; const C = this.ctx;
    try {
      const bufs = await (this.tracks[name] ||= Promise.all(['bed', 'tune', 'drive'].map(async (k) => C.decodeAudioData(await (await fetch(`music/${name}-${k}.ogg`)).arrayBuffer()))));
      if (this.want !== name || this.playing?.name === name) return; const old = this.playing, t = C.currentTime + .08;
      if (old) { old.out.gain.setTargetAtTime(0, C.currentTime, .5); setTimeout(() => { old.src.forEach((s) => s.stop()); old.out.disconnect(); }, 3000); for (const k in this.tracks) if (k !== name) delete this.tracks[k]; } // one level's music in memory at a time
      const out = C.createGain(); out.connect(this.mus); const g = [], src = bufs.map((b) => { const s = C.createBufferSource(), n = C.createGain(); n.gain.value = 0; s.buffer = b; s.loop = true; s.connect(n).connect(out); s.start(t); g.push(n); return s; });
      this.playing = { name, src, g, out }; this.mix();
    } catch (e) { delete this.tracks[name]; console.warn('music', name, e.message); }
  }
  level() { return this.quiet ? 0 : this.low ? .16 : .46; }
  // pull the music back for a moment so a warning or a blow reads clearly
  duck(sec) { if (!this.on || this.quiet) return; const t = this.ctx.currentTime, g = this.mus.gain; g.cancelScheduledValues(t); g.setTargetAtTime(this.level() * .5, t, .04); g.setTargetAtTime(this.level(), t + sec, .3); }
  music(on) { this.low = !on; if (this.on) this.mus.gain.setTargetAtTime(this.level(), this.ctx.currentTime, .1); }
  tunes(on) { this.quiet = !on; this.music(!this.low); }
  mute(m) { this.muted = m; if (this.on) this.master.gain.setTargetAtTime(m ? 0 : .8, this.ctx.currentTime, .03); }
  stop() { this.stopped = true; this.ctx?.suspend(); }
  listen(p, f, u) {
    if (!this.on || !(p.x + p.y + p.z + f.x + f.y + f.z + u.x + u.y + u.z < 1e9)) return; const L = this.ctx.listener;
    if (L.positionX) { L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z; L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upX.value = u.x; L.upY.value = u.y; L.upZ.value = u.z; } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); }
  }
  // pri 0 crumbs, 1 ordinary, 2 warnings and the player's own sounds. A full house drops the least important, oldest first.
  play(name, p, vol = 1, rate = 1, pri = 1) {
    if (!this.on || !this.bank[name] || this.ctx.state !== 'running') return; if (p && !(p.x + p.y + p.z < 1e9)) p = null; const C = this.ctx, V = this.voices;
    if (V.length >= VOICES) { let w = 0; for (let i = 1; i < V.length; i++) if (V[i].pri < V[w].pri) w = i; if (V[w].pri > pri) return; const v = V.splice(w, 1)[0]; v.g.gain.setTargetAtTime(0, C.currentTime, .008); v.s.stop(C.currentTime + .05); }
    const b = this.bank[name], s = C.createBufferSource(), g = C.createGain(); s.buffer = b[(R() * b.length) | 0]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); let e = g;
    if (p) { const n = C.createPanner(); n.panningModel = pri === 2 && V.filter((v) => v.hrtf).length < 4 ? 'HRTF' : 'equalpower'; n.distanceModel = 'inverse'; n.refDistance = 2.5; n.rolloffFactor = .7; n.positionX.value = p.x; n.positionY.value = p.y; n.positionZ.value = p.z; g.connect(n); e = n; }
    e.connect(this.sfx); const v = { s, g, pri, hrtf: e.panningModel === 'HRTF' }; V.push(v); s.onended = () => { const i = V.indexOf(v); if (i >= 0) V.splice(i, 1); e.disconnect(); }; s.start();
  }
  gate(k, ms) { const t = performance.now(); if (!this.on || t - (this.last[k] || 0) < ms) return false; this.last[k] = t; return true; }
  pistol() { this.play('pistol', null, .68, .97 + R() * .06, 2); }
  kettle() { this.play('kettle', null, .5, .95 + R() * .1, 2); }
  mortar() { this.play('shotgun', null, .9, .7, 2); }
  shotgun() { this.play('shotgun', null, .85, 1, 2); }
  dry() { if (this.gate('dry', 90)) this.play('dry', null, .4); }
  reload() { this.play('reload', null, .5); }
  hit(p, k = 0) { if (this.gate('hit', 40)) this.play('hit', p, 1.25, Math.pow(2, k * 7 / 12)); }
  clang(p) { if (this.gate('clang', 60)) this.play('clang', p, .7, .95 + R() * .1); }
  shatter(p, size = 1) { const n = size < .7 ? 'small' : size < 1.6 ? 'medium' : 'large'; if (this.gate('sh' + n, n === 'small' ? 70 : 45)) this.play(n, p, Math.min(1.2, .6 + size * .3), .93 + R() * .14, n === 'small' ? 0 : n === 'large' ? 2 : 1); }
  tick(p, size) { if (this.gate('tk', 70)) this.play('tick', p, .22, 1.2 / (size + .7), 0); }
  boom(p) { if (this.gate('boom', 80)) this.play('boom', p, 1.2, 1, 2); }
  step(p, w) { if (this.gate('st' + (w > 2 ? 'g' : ''), 90)) this.play('step', p, Math.min(1.1, .15 + w * .28), Math.min(1.5, 1.2 / Math.sqrt(w)), 0); }
  windup(p, dur, f = 180) { this.duck(Math.min(1.6, dur)); this.play('windup', p, .8, Math.max(.55, Math.min(1.8, Math.sqrt(f / 180))) / Math.max(.6, dur), 2); }
  growl(p, big = 1) { big > 1.4 ? this.play('growlBig', p, 1, 2.4 / big, 2) : this.play('growl', p, .9, 1 / big, 2); }
  spit(p) { this.play('spit', p, .9); }
  splash(p, s) { if (this.gate('sp', 90)) this.play('splash', p, Math.min(1, .25 * s + .1), Math.max(.6, 1.2 - s * .15), 0); }
  parry(p) { this.play('parry', p, .9, 1, 2); }
  hurt() { this.duck(.9); this.play('hurt', null, .9, 1, 2); }
  grab() { this.play('grab', null, .5, 1, 2); }
  toss(p) { this.play('toss', p, .7, 1, 2); }
  flap(p) { if (this.gate('flap', 110)) this.play('flap', p, .6, 1, 0); }
  blade(p) { this.play('blade', p, .9, 1, 2); }
  winch() { this.play('winch', null, .5, 1, 2); }
  sting(kind) { this.play(kind, null, .6, 1, 2); }
}
