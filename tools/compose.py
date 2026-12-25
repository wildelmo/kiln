#!/usr/bin/env python3
"""KILN's score. Deliberately no lead melody: a loop is heard dozens of times, and a tune is what grates.
Five slow-moving grooves of warm synth pads, sub bass and recorded hand drums from the
Versilian Community Sample Library (CC0, github.com/sgossner/vcsl).

    python3 -I tools/compose.py <vcsl folder> <output folder> [track ...]

Every track renders to three stems of identical length, so the game can fade parts in and out:
  bed    pads and a low pulse       always there
  tune   bass line and hand drums   from the first wave
  drive  kick, toms, claps          when it gets busy
"""
import glob, os, re, subprocess, sys
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly

LIB, OUT = sys.argv[1], sys.argv[2]
SR = 44100
rng = np.random.default_rng(7)
NOTE = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
db = lambda x: 10 ** (x / 20)


def load(path, dur=None):
    x, sr = sf.read(path, always_2d=True)
    if x.shape[1] == 1: x = np.repeat(x, 2, 1)
    if sr != SR: x = resample_poly(x, SR, sr, axis=0) if sr % 100 == 0 else x
    env = np.abs(x).max(1); on = max(0, int(np.argmax(env > env.max() * .08)) - 40)
    x = x[on:]
    if dur: x = x[:int(dur * SR)]
    return x / np.abs(x).max()


class Hits:
    def __init__(s, folder, pat, dur=1.2):
        s.x = [load(p, dur) for p in sorted(glob.glob(os.path.join(LIB, folder, '**', '*.wav'), recursive=True)) if re.search(pat, os.path.basename(p))]
        assert s.x, (folder, pat)
        for x in s.x: n = min(len(x), 2000); x[-n:] *= np.linspace(1, 0, n)[:, None]
        s.i = 0

    def play(s, vel=1, rate=1.0):
        s.i += 1; x = s.x[s.i % len(s.x)]
        if rate != 1: t = np.arange(int(len(x) / rate) - 2) * rate; i = t.astype(int); x = x[i]
        return x * vel


def filt(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x, axis=0)


M, I = 'Membranophones/Struck Membranophones/', 'Idiophones/Struck Idiophones/'
doum = Hits(M + 'Darbuka', r'_1_hit_vl2'); tek = Hits(M + 'Darbuka', r'_[35]_hit_vl2'); ka = Hits(M + 'Darbuka', r'_[24]_hit_vl1')
frame = Hits(M + 'Frame Drum', r'HDrumL_Hit_v3', 1.6); framem = Hits(M + 'Frame Drum', r'HDrumL_HitMuted_v3', .8)
clap = Hits(I + 'Claps', r'^Clap', .5); shk = Hits(I + 'Shaker, Small', r'HighFaster|LowFaster', .25)
toms = Hits(M + 'Legacy Toms', r'tenor_fff', 1.4); tomh = Hits(M + 'Legacy Toms', r'tenorH_fff', 1.2)
KIT = dict(doum=(doum, .8, 0), tek=(tek, .34, .25), ka=(ka, .14, -.3), shk=(shk, .13, .45), frame=(frame, .95, 0), framem=(framem, .5, -.2), clap=(clap, .30, .1), toms=(toms, .7, -.2), tomh=(tomh, .55, .25))

ir = None
def reverb(x, wet):
    global ir
    if ir is None:
        n = int(1.5 * SR); t = np.arange(n) / SR; ir = rng.standard_normal((n, 2)) * np.exp(-t * 4.2)[:, None]; ir[:int(.012 * SR)] = 0
        ir = filt(filt(ir, 'low', 5200), 'high', 260); ir /= np.sqrt((ir ** 2).sum(0))
    return x + fftconvolve(x, ir, axes=0)[:len(x)] * wet if wet else x


def kick(vel=1):
    n = int(.28 * SR); t = np.arange(n) / SR; f = 46 + 120 * np.exp(-t * 38); y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 13)
    y += .25 * rng.standard_normal(n) * np.exp(-t * 400); return np.repeat((np.tanh(y * 1.8) * vel)[:, None], 2, 1)


hz = lambda m: 440 * 2 ** ((m - 69) / 12)


def bass(midi, dur, vel=1):
    """round sub with a soft edge"""
    n = int((dur + .06) * SR); t = np.arange(n) / SR; f = hz(midi)
    y = np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t) * np.exp(-t * 5) + .16 * np.sin(6 * np.pi * f * t) * np.exp(-t * 9)
    e = np.minimum(1, t * 160) * np.minimum(1, (dur + .06 - t) * 18); return np.repeat((np.tanh(y * 1.2) * np.clip(e, 0, 1) * vel)[:, None], 2, 1)


def pad(midi, dur, bright):
    """five slightly detuned saws per side through a slow low-pass: warm, no attack"""
    n = int((dur + 2.5) * SR); t = np.arange(n) / SR; out = np.zeros((n, 2))
    for c in (0, 1):
        for d in rng.uniform(-.09, .09, 5):
            f = hz(midi + d); ph = rng.random() * 6.28
            for k in range(1, 9): out[:, c] += np.sin(2 * np.pi * f * k * t + ph * k) / k * np.exp(-((f * k) / bright) ** 2)
    e = np.minimum(1, t / 1.8) ** 1.5 * np.clip((dur + 2.5 - t) / 2.5, 0, 1) ** 1.5
    return out * (e * (1 + .12 * np.sin(2 * np.pi * .13 * t + midi)))[:, None] / 8


def pulse(midi, dur, bright):
    """a muted, rounded pluck, low in the mix"""
    n = int((dur + .3) * SR); t = np.arange(n) / SR; f = hz(midi)
    y = sum(np.sin(2 * np.pi * f * k * t) / k * np.exp(-((f * k) / bright) ** 2) * np.exp(-t * (5 + 5 * k)) for k in range(1, 7)); return np.repeat((y * np.minimum(1, t * 250))[:, None], 2, 1)


class Stem:
    def __init__(s, n): s.n = n; s.b = {}
    def add(s, bus, y, at, gain=1, pan=0):
        b = s.b.setdefault(bus, np.zeros((s.n, 2))); i = int(at * SR) % s.n
        g = np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 1.414 * gain; y = y * g
        while len(y): k = min(len(y), s.n - i); b[i:i + k] += y[:k]; y = y[k:]; i = 0       # tails wrap, so the loop has no seam
    def mix(s, wet, gain):
        out = np.zeros((s.n, 2))
        for bus, x in s.b.items():
            w = wet.get(bus, .12); y = reverb(np.concatenate([x, x]), w)[s.n:]                # second pass carries the first one's tail
            out += y * db(gain.get(bus, 0))
        return out


# Chords last two bars. Drum patterns come in A and B halves so eight bars never repeat straight away.
T = {
    # open, sunny, unhurried
    'harbour': dict(bpm=100, root=38, bright=900, chords=[(0, 7, 14, 16), (-3, 7, 12, 16), (5, 12, 16, 21), (-5, 7, 14, 17)] * 2 + [(5, 12, 16, 19), (0, 7, 16, 19), (-3, 7, 12, 16), (-5, 7, 12, 17)] * 2,
        bass='R.....R...F.....', arp='..x...x...x..x..', groove=[dict(doum='x.....x...x.....', tek='....x.......x...', shk='x.x.x.x.x.x.x.x.'), dict(doum='x.....x.x.x.....', tek='....x.......x.x.', ka='.......x.......x', shk='x.x.x.x.x.x.x.x.')],
        drive=dict(kick='x...x...x...x...', clap='....x.......x...', tomh='..............x.', toms='..........x.....')),
    # wooden, climbing
    'racks': dict(bpm=106, root=40, bright=800, chords=[(0, 7, 10, 15), (-4, 8, 12, 15), (3, 10, 15, 19), (-2, 10, 14, 17)] * 4,
        bass='R..R....R.....F.', arp='x..x..x...x..x..', groove=[dict(frame='x.......x.......', framem='...x..x....x..x.', shk='..x...x...x...x.'), dict(frame='x.......x..x....', framem='...x..x.......x.', tek='....x.......x...', shk='..x...x...x...x.')],
        drive=dict(kick='x.....x.x.....x.', clap='....x.......x...', toms='..x.......x.....', tomh='.....x.......x..')),
    # sly, half-time
    'glaze': dict(bpm=92, root=36, bright=700, chords=[(0, 7, 10, 14), (0, 8, 12, 15), (5, 12, 15, 20), (3, 10, 14, 19)] * 4,
        bass='R......R..R.....', arp='x.....x.....x...', groove=[dict(doum='x......x..x.....', tek='........x.......', ka='..x.x.....x.x.x.'), dict(doum='x......x..x..x..', tek='........x.....x.', ka='..x.x.....x.x...')],
        drive=dict(kick='x..x....x..x....', clap='........x.......', shk='x.x.x.x.x.x.x.x.', tomh='.............x.x')),
    # dark heartbeat, nearly all drums
    'kiln': dict(bpm=112, root=33, bright=420, chords=[(0, 7, 12, 15), (0, 7, 12, 15), (1, 8, 13, 17), (0, 7, 12, 15)] * 4,
        bass='R...R...R...R...', arp='................', groove=[dict(frame='x..x....x..x....', framem='......x.......x.'), dict(frame='x..x....x..x..x.', framem='......x...x.....', ka='x.x.x.x.x.x.x.x.')],
        drive=dict(kick='x...x...x...x...', toms='..x..x....x..x..', tomh='.......x.......x')),
    # wide and grave, then big drums
    'terrace': dict(bpm=104, root=38, bright=1000, chords=[(0, 7, 12, 15), (-4, 8, 12, 15), (3, 7, 10, 15), (-2, 5, 10, 14)] * 2 + [(5, 8, 12, 17), (0, 7, 12, 15), (-4, 8, 12, 15), (-5, 7, 11, 14)] * 2,
        bass='R...R..R....R...', arp='x...x...x...x...', groove=[dict(frame='x.......x.....x.', tek='....x.......x...', shk='x.x.x.x.x.x.x.x.'), dict(frame='x.....x.x.....x.', tek='....x.......x..x', shk='x.x.x.x.x.x.x.x.')],
        drive=dict(kick='x...x...x...x...', toms='x..x..x.....x.x.', clap='....x.......x...', tomh='.........x.x....')),
}


def render(name):
    t = T[name]; st = 60 / t['bpm'] / 4; S = 16; bars = len(t['chords']) * 2; n = int(round(bars * S * st * SR)); root = t['root']
    bed, tune, drive = Stem(n), Stem(n), Stem(n); hum = lambda: rng.normal(0, .003); V = lambda a=.15: 1 - rng.random() * a
    def hits(stem, k, p, t0, vol=1):
        h, g, pan = KIT[k]
        for i, c in enumerate(p):
            if c == 'x': stem.add(k, h.play(V(.35)), max(0, t0 + i * st + hum()), g * vol * (1 if i % 4 == 0 else .75), pan)
    for j, ch in enumerate(t['chords']):
        t0 = j * 2 * S * st
        for q in ch: bed.add('pad', pad(root + 12 + q, 2 * S * st - .6, t['bright'] * 2), t0, .8)
    for b in range(bars):
        ch = t['chords'][b // 2]; t0 = b * S * st; lo = root + ch[0]; lo += 12 if lo < 32 else 0
        for i, c in enumerate(t['arp']):
            if c == 'x' and b % 8 != 7: bed.add('arp', pulse(root + 12 + ch[(i // 2 + b) % 4], st * 2, t['bright'] * 2), t0 + i * st, .45, .3 if i % 4 else -.3)
        for i, c in enumerate(t['bass']):
            if c != '.' : tune.add('bass', bass(lo + (7 if c == 'F' else 0), st * 2.2, V(.1)), t0 + i * st, .30)
        for k, p in t['groove'][(b // 2) % 2].items():
            if b % 16 >= 2 or k in ('doum', 'frame'): hits(tune, k, p, t0)                       # the top of each half breathes
        for k, p in t['drive'].items():
            if k == 'kick':
                for i, c in enumerate(p):
                    if c == 'x': drive.add('kick', kick(.8), t0 + i * st, .55)
            elif k not in ('toms', 'tomh') or b % 4 >= 2: hits(drive, k, p, t0)
        if b % 8 == 7: hits(drive, 'toms', '........x.x.xxx.', t0, .8)
    wet = dict(bass=0, kick=0, pad=.3, arp=.45, tek=.22, clap=.25, frame=.18, toms=.18)
    out = dict(bed=bed.mix(wet, {}), tune=tune.mix(wet, {}), drive=drive.mix(wet, {}))
    lufs = lambda x: 20 * np.log10(np.sqrt((filt(x, 'high', 150) ** 2).mean()) + 1e-9)
    want = dict(bed=-25, tune=-23.5, drive=-23)
    for k in out:
        x = filt(filt(out[k], 'high', 32), 'low', 9000)
        x += filt(filt(x, 'high', 500), 'low', 6000) * .9                                          # headset speakers have no low end: lift the middle
        x *= db(want[k] - lufs(x)); out[k] = np.tanh(x * 1.1) / 1.1
    full = sum(out.values()); pk = np.abs(full).max(); g = min(1, .97 / pk)
    F = np.abs(np.fft.rfft(full.mean(1))) ** 2; fr = np.fft.rfftfreq(n, 1 / SR); band = [F[(fr >= a) & (fr < z)].sum() for a, z in [(30, 120), (120, 400), (400, 1500), (1500, 5000), (5000, 16000)]]
    print(name, f'{n / SR:.2f}s peak {pk:.2f} mix {lufs(full):.1f} dB', 'bands dB', [round(10 * np.log10(x / sum(band)), 1) for x in band], 'seam', round(float(np.abs(full[0] - full[-1]).max()), 3))
    for k, x in out.items():
        w = os.path.join(OUT, f'{name}-{k}.wav'); sf.write(w, x * g if k == 'bed' else x.mean(1) * g, SR, subtype='PCM_16')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-c:a', 'libvorbis', '-q:a', '3', w[:-3] + 'ogg'], check=True); os.remove(w)


for nm in sys.argv[3:] or T: render(nm)
