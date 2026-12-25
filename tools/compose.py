#!/usr/bin/env python3
"""KILN's score. Five loops, each written here as patterns and played on recorded instruments
from the Versilian Community Sample Library (CC0, github.com/sgossner/vcsl), plus a synth sub bass.

    python3 -I tools/compose.py <vcsl folder> <output folder> [track ...]

Every track renders to three stems of identical length, so the game can fade parts in and out:
  bed    bass, hand drums        always there
  tune   lead melody and chords  from the first wave
  drive  kick, claps, horns      when it gets busy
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


def f0(x):
    m = x.mean(1)[int(.05 * SR):int(.30 * SR)]
    if len(m) < 4000: return 0
    F = np.fft.rfft(m * np.hanning(len(m)), 2 ** 17); a = np.fft.irfft(np.abs(F) ** 2)[:SR // 50]
    lo = SR // 1400; k = lo + np.argmax(a[lo:] * np.linspace(1, .75, len(a) - lo)); return SR / k


class Pitched:
    """Nearest sample, retuned. The library's octave numbers run one octave low, and some strings are
    a little off pitch, so each sample's true pitch is measured."""
    def __init__(s, folder, pat, shift=12, dur=4):
        s.z = {}
        for p in sorted(glob.glob(os.path.join(LIB, folder, '**', '*.wav'), recursive=True)):
            b = os.path.basename(p)[:-4]
            if not re.search(pat, b): continue
            g = re.search(r'([A-G])(#?)(\d)', b); lab = NOTE[g[1]] + bool(g[2]) + 12 * (int(g[3]) + 1) + shift
            x = load(p, dur); h = f0(x); det = 69 + 12 * np.log2(h / 440) if h else lab
            dev = (det - lab + 6) % 12 - 6
            s.z[lab + (dev if abs(dev) < .9 else 0)] = x
        assert s.z, folder

    def play(s, midi, dur, vel=1, rel=.05, atk=0):
        k = min(s.z, key=lambda q: abs(q - midi)); x = s.z[k]; r = 2 ** ((midi - k) / 12)
        n = min(int((dur + rel) * SR), int(len(x) / r) - 2); t = np.arange(n) * r; i = t.astype(int); f = (t - i)[:, None]
        y = x[i] * (1 - f) + x[i + 1] * f; m = min(n, int(rel * SR)); y[-m:] *= np.linspace(1, 0, m)[:, None] ** 1.5
        if atk: a = min(n, int(atk * SR)); y[:a] *= np.linspace(0, 1, a)[:, None]
        return y * vel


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


M, I, Z = 'Membranophones/Struck Membranophones/', 'Idiophones/Struck Idiophones/', 'Chordophones/'
print('loading samples')
stick = Pitched(Z + 'Composite Chordophones/Strumstick/Finger', 'vl3')
zither = Pitched(Z + 'Zithers/Dan Tranh/Normal', '_ff_')
psalt = Pitched(Z + 'Zithers/Psaltery, Bowed and Plucked/Pluck', 'Pluck')
bowed = Pitched(Z + 'Zithers/Psaltery, Bowed and Plucked/LongBow', 'LongBow')
sax = Pitched('Aerophones/Reed Aerophones/Tenor Saxophone/Staccato', 'vl2', dur=1.2)
saxl = Pitched('Aerophones/Reed Aerophones/Tenor Saxophone/Non-Vibrato', 'vl3', dur=4)
doum = Hits(M + 'Darbuka', r'_1_hit_vl2'); tek = Hits(M + 'Darbuka', r'_[35]_hit_vl2'); ka = Hits(M + 'Darbuka', r'_[24]_hit_vl1')
frame = Hits(M + 'Frame Drum', r'HDrumL_Hit_v3', 1.6); framem = Hits(M + 'Frame Drum', r'HDrumL_HitMuted_v3', .8)
clap = Hits(I + 'Claps', r'^Clap', .5); shk = Hits(I + 'Shaker, Small', r'HighFaster|LowFaster', .25); tamb = Hits(I + 'Tambourine 1', r'Hit_v2', .6)
anvil = Hits(I + 'Anvil', r'_v3', 1.0); cym = Hits(I + 'Suspended Cymbal 1', r'hit_fff1', 5); cres = Hits(I + 'Suspended Cymbal 1', r'cresc_2s', 3.2)
toms = Hits(M + 'Legacy Toms', r'tenor_fff', 1.4); tomh = Hits(M + 'Legacy Toms', r'tenorH_fff', 1.2)
bigd = Hits(M + 'Bass Drum 2', r'(ff|f_|v[3-9])', 1.6)
print({k: sorted(round(q, 2) for q in v.z) for k, v in dict(stick=stick, zither=zither, psalt=psalt, sax=sax).items()})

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


def bass(midi, dur, vel=1):
    n = int((dur + .04) * SR); t = np.arange(n) / SR; f = 440 * 2 ** ((midi - 69) / 12)
    y = sum(np.sin(2 * np.pi * f * k * t) / k * np.exp(-t * (2 + k * 2.6)) for k in range(1, 12)) + .7 * np.sin(2 * np.pi * f * t) * np.exp(-t * 1.6)
    y = np.tanh(y * 1.5) * .6; e = np.minimum(1, t * 400) * np.minimum(1, (dur + .04 - t) * 30); s = np.repeat((y * np.clip(e, 0, 1) * vel)[:, None], 2, 1)
    p = stick.play(midi + 12, dur, .35 * vel); m = min(len(p), n); s[:m] += filt(p[:m], 'low', 2600); return s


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


def notes(line):
    """'62 . . 63' style bars in scale degrees: number = semitone above the root, '-' = hold, '.' = rest"""
    out = []; t = line.split()
    for i, c in enumerate(t):
        if c in '.-': continue
        n = 1
        while i + n < len(t) and t[i + n] == '-': n += 1
        out.append((i, int(c), n))
    return out


T = {}
# ---------------------------------------------------------------- 1. Harbour: sun, salt, swagger. D, 4/4 maqsum
T['harbour'] = dict(bpm=126, div=4, steps=16, root=38, swing=.0,
    chords=[0, 0, 1, 0, 0, 10, 1, 0, 5, 5, 3, 0, 1, 10, 1, 0], q={0: (0, 4, 7), 1: (0, 4, 7), 10: (0, 3, 7), 5: (0, 3, 7), 3: (0, 4, 7)},
    bass='R . . R . . F . R . . . O . F .', drums=dict(doum='x.....x.x.......', tek='..x...x...x.x...', ka='.x.x.x.x.x.x.xxx', shk='x.xxx.xxx.xxx.xx'),
    drive=dict(kick='x...x...x...x...', clap='....x.......x...', tamb='..x...x...x...x.', sax='R..R..R.....R.R.'),
    lead=zither, oct=24, trem=1, strum='..x...x...x...x.',
    tune=['0 . 0 1 4 - 5 - 7 - - . 8 7 5 4', '5 . 4 . 1 - 4 - 0 - - - . . 7 8', '10 . 8 7 8 - 7 5 7 - 5 4 5 - 4 1', '4 . 1 0 1 - -2 - 0 - - - - - . .',
          '0 . 0 1 4 - 5 - 7 - - . 8 7 5 4', '5 . 7 . 10 - 8 - 7 - 5 - 3 - 5 -', '8 - 7 5 4 - 5 4 1 - 4 1 -2 - 1 -', '0 - - - - - 0 . 4 . 7 . 12 - - .',
          '12 - - - 10 - 8 10 12 - - - 13 12 10 8', '8 - - - 7 - 5 7 8 - - - 10 8 7 5', '7 - - - 10 - 7 - 3 - 7 - 10 - 12 -', '12 . 12 13 12 10 8 7 4 - - - . . 4 5',
          '8 . 8 7 5 . 5 4 1 . 1 4 5 - 8 -', '10 . 10 8 7 . 7 5 3 . 3 5 7 - 10 -', '13 . 12 . 10 . 8 . 7 . 5 . 4 . 1 .', '0 - - - 0 - 4 - 0 - - - - - . .'])
# ---------------------------------------------------------------- 2. Racks: a loping work song in twelve
T['racks'] = dict(bpm=116, div=3, steps=12, root=40, swing=0,
    chords=[0, 0, 5, 0, 0, 10, 5, 7, 3, 10, 5, 0, 3, 10, 7, 0], q={0: (0, 3, 7), 5: (0, 4, 7), 10: (0, 4, 7), 7: (0, 3, 7), 3: (0, 4, 7)},
    bass='R . . . . F O . . F . .', drums=dict(doum='x.....x..x..', tek='...x.....x.x', ka='.xx.xx.xx.x.', shk='x.xx.xx.xx.x'),
    drive=dict(kick='x..x..x..x..', clap='...x.....x..', tamb='..x..x..x..x', sax='R.....R.F...'),
    lead=stick, oct=24, trem=0, strum='..x..x..x..x',
    tune=['0 - 3 5 - 7 - - . 7 - 10', '12 - 10 7 - 5 7 - - . . .', '9 - 7 5 - 9 12 - 9 5 - 9', '7 - 5 3 - 0 - - . . . .',
          '0 - 3 5 - 7 - - . 7 - 10', '14 - 12 10 - 5 10 - - . 12 10', '9 - 12 9 - 5 9 - 7 5 - 3', '7 - - 5 - 2 7 - - . . .',
          '15 - 12 10 - 7 10 - 12 15 - 12', '14 - 10 5 - 10 14 - - . 12 14', '12 - 9 5 - 9 12 - 9 7 - 5', '7 - - - - . 0 - 3 5 - 7',
          '10 - 7 3 - 7 10 - 12 15 - 10', '10 - 14 10 - 5 10 - 9 7 - 5', '7 - 10 14 - 10 7 - 5 2 - 5', '3 - 2 0 - - - - . . . .'])
# ---------------------------------------------------------------- 3. Glaze works: 7/8, sly and turning
T['glaze'] = dict(bpm=134, div=4, steps=14, root=36, swing=0,
    chords=[0, 0, 5, 0, 0, 8, 5, 0, 8, 10, 0, 0, 5, 5, 8, 7], q={0: (0, 3, 7), 5: (0, 3, 7), 8: (0, 4, 7), 10: (0, 4, 7), 7: (0, 4, 7)},
    bass='R . . . F . R . . . O . F .', drums=dict(doum='x...x.....x...', tek='..x...x.x...x.', ka='.x.x.x.x.x.x.x', shk='x.x.x.x.x.x.x.'),
    drive=dict(kick='x.....x...x...', clap='....x.....x...', tamb='x.x.x.x.x.x.x.', sax='R...R.....R.R.'),
    lead=psalt, oct=36, trem=0, double=zither, strum='..x...x.x...x.',
    tune=['0 - 2 3 5 - 7 - - 8 7 - 5 -', '6 - 7 - 3 - 0 - - - . . 7 8', '12 - 11 8 7 - 5 - - 7 8 - 5 -', '7 - 6 3 2 - 0 - - - - - . .',
          '0 - 2 3 5 - 7 - - 8 7 - 5 -', '8 - 12 - 8 - 7 - - 5 3 - 2 -', '5 - 8 7 5 - 3 - - 2 3 - 5 -', '3 - 2 - -1 - 0 - - - - - . .',
          '12 - 15 14 12 - 8 - - 12 8 - 7 -', '14 - 12 10 8 - 10 - - 5 7 - 10 -', '7 8 7 6 7 - 12 - - 7 8 7 6 -', '3 5 3 2 3 - 7 - - 3 5 3 2 -',
          '5 7 8 7 5 - 8 - - 7 8 11 12 -', '12 11 8 7 8 - 5 - - 3 5 - 2 -', '3 - 8 - 12 - 15 - - 14 12 - 8 -', '7 - 11 - 14 - 11 - - 8 7 5 3 2'])
# ---------------------------------------------------------------- 4. Kiln: low, hot, hammering
T['kiln'] = dict(bpm=138, div=4, steps=16, root=33, swing=0,
    chords=[0, 0, 0, 1, 0, 0, 3, 1, 0, 0, 5, 1, 6, 5, 1, 0], q={0: (0, 7, 12), 1: (0, 4, 7), 3: (0, 4, 7), 5: (0, 3, 7), 6: (0, 4, 7)},
    bass='R . R . R . F R . R . R O . F .', drums=dict(frame='x.....x...x.....', framem='...x....x....xx.', ka='..x...x...x...x.', shk='................'),
    drive=dict(kick='x.x...x.x.x...x.', anvil='....x.......x...', toms='..........x.xx.x', sax='R..R....R..R.R..'),
    lead=saxl, oct=24, trem=0, strum='................', double=stick,
    tune=['0 - - - - - 1 - 0 - - - . . . .', '3 - - - 1 - 0 - -2 - - - . . . .', '0 - - - - - 3 - 6 - - - 5 - 3 -', '1 - - - - - - - . . . . . . . .',
          '0 - - - - - 1 - 0 - - - . . . .', '7 - - - 6 - 5 - 3 - - - . . 5 6', '7 - - - 10 - 7 - 6 - - - 3 - - -', '1 - - - 5 - 1 - . . . . . . . .',
          '12 - - - - - 13 - 12 - 10 - 7 - - -', '10 - - - 7 - 6 - 3 - - - 0 - 3 -', '5 - - - 8 - 5 - 3 - - - 5 - 8 -', '1 - - - 5 - 8 - 13 - - - 12 - 8 -',
          '6 - - - 10 - 13 - 12 - 10 - 6 - - -', '5 - - - 8 - 12 - 10 - 8 - 5 - - -', '1 - 5 - 8 - 13 - 12 - 8 - 5 - 1 -', '0 - - - - - - - . . . . . . . .'])
# ---------------------------------------------------------------- 5. Terrace: the harbour tune come home, faster, with everything
T['terrace'] = dict(T['harbour'], bpm=148, root=40, lead=zither, double=saxl, doct=12,
    bass='R . R R . R F . R . R R O . F .', drums=dict(doum='x..x..x.x.....x.', tek='..x...x...x.x...', ka='.x.x.x.x.x.x.xxx', shk='xxxxxxxxxxxxxxxx'),
    drive=dict(kick='x...x...x...x...', clap='....x.......x..x', tamb='x.x.x.x.x.x.x.x.', toms='x..x..x.........', sax='R..R..R..R..R.R.'))


def render(name):
    t = T[name]; st = 60 / t['bpm'] / t['div']; S = t['steps']; bars = len(t['tune']); n = int(round(bars * S * st * SR)); root = t['root']
    bed, tune, drive = Stem(n), Stem(n), Stem(n); hum = lambda: rng.normal(0, .0025); V = lambda a=.12: 1 - rng.random() * a
    D = dict(doum=(doum, .95, 0), tek=(tek, .55, .25), ka=(ka, .20, -.3), shk=(shk, .22, .45), frame=(frame, 1.0, 0), framem=(framem, .6, -.2))
    X = dict(clap=(clap, .55, 0), tamb=(tamb, .28, -.4), anvil=(anvil, .30, .3), toms=(toms, .7, -.15))
    for b in range(bars):
        ch = t['chords'][b]; tri = t['q'][ch]; t0 = b * S * st; r = root + ch - (12 if ch > 7 else 0); fill = b % 8 == 7
        for i, c in enumerate(t['bass'].split()):
            if c == '.': continue
            m = r + {'R': 0, 'F': 7, 'O': 12}[c]; bed.add('bass', bass(m if m > 30 else m + 12, st * 1.7, .8 * V()), t0 + i * st, .75)
        for k, p in t['drums'].items():
            h, g, pan = D[k]
            for i, c in enumerate(p):
                if c == 'x': bed.add(k, h.play(V(.3)), max(0, t0 + i * st + hum()), g * (1.0 if i % t['div'] == 0 else .8), pan)
        if fill:
            for i in range(S - 6, S): (bed if i % 2 else drive).add('fill', (tomh if i < S - 3 else toms).play(V()), t0 + i * st, .5, (i - S + 3) * .15)
        for k, p in t['drive'].items():
            for i, c in enumerate(p):
                if c == '.': continue
                if k == 'kick': drive.add('kick', kick(.9), t0 + i * st, 1.0)
                elif k == 'sax':
                    m = r + 12 + (7 if c == 'F' else 0)
                    for j, q in enumerate(tri): drive.add('sax', sax.play(m + 12 + q, st * 1.5, V()), t0 + i * st + hum(), .30, (j - 1) * .5)
                else: h, g, pan = X[k]; drive.add(k, h.play(V(.2)), max(0, t0 + i * st + hum()), g, pan)
        for i, c in enumerate(t['strum']):                                       # off-beat chops
            if c == 'x':
                for j, q in enumerate(tri): tune.add('strum', stick.play(r + 24 + q, st * .9, V(.25), rel=.03), t0 + i * st + j * .009, .30, -.35 + j * .1)
        for i, d, ln in notes(t['tune'][b]):
            m = root + t['oct'] + d; L = ln * st; at = t0 + i * st
            if t.get('trem') and ln >= 3:                                        # long notes are picked fast, surf style
                k = ln * 2
                for j in range(k): tune.add('lead', t['lead'].play(m, st * .5, V(.2) * (.75 + .25 * (j == 0)) * (1 - .25 * j / k), rel=.06), at + j * st * .5, .62, .12)
            else: tune.add('lead', t['lead'].play(m, L * .98, V(), rel=.10), at + abs(hum()), .75, .12)
            if t.get('double'):
                y = t['double'].play(root + t.get('doct', t['oct']) + d, L * .9, V(), rel=.08, atk=.01); tune.add('double', y, at, .34, -.25)
        if b % 8 == 0: drive.add('cym', cym.play(.8), t0, .35, .2)
        if b % 8 == 6: drive.add('cym', cres.play(.8), t0, .30, -.2)
    wet = dict(bass=0, kick=0, doum=.10, tek=.16, lead=.24, strum=.14, sax=.20, double=.26, anvil=.4, frame=.2, clap=.2)
    out = dict(bed=bed.mix(wet, {}), tune=tune.mix(wet, {}), drive=drive.mix(wet, {}))
    lufs = lambda x: 20 * np.log10(np.sqrt((filt(x, 'high', 80) ** 2).mean()) + 1e-9)
    want = dict(bed=-21, tune=-20, drive=-20.5)
    for k in out: x = filt(out[k], 'high', 32); x *= db(want[k] - lufs(x)); out[k] = np.tanh(x * 1.15) / 1.15
    full = sum(out.values()); pk = np.abs(full).max(); g = min(1, .97 / pk)
    F = np.abs(np.fft.rfft(full.mean(1))) ** 2; fr = np.fft.rfftfreq(n, 1 / SR); band = [F[(fr >= a) & (fr < z)].sum() for a, z in [(30, 120), (120, 400), (400, 1500), (1500, 5000), (5000, 16000)]]
    print(name, f'{n / SR:.2f}s peak {pk:.2f} mix {lufs(full):.1f} dB', 'bands dB', [round(10 * np.log10(x / sum(band)), 1) for x in band])
    for k, x in out.items():
        w = os.path.join(OUT, f'{name}-{k}.wav'); sf.write(w, x * g, SR, subtype='PCM_16')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-c:a', 'libvorbis', '-q:a', '3', w[:-3] + 'ogg'], check=True); os.remove(w)


for nm in sys.argv[3:] or T: render(nm)
