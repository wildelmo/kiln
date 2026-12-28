#!/usr/bin/env python3
"""KILN's guns, hits and shatters, built from recordings of real things. The synthesised tones they replace
sounded like toys: a real shot is every frequency at once, then the air it moved and the place answering.

    python3 -I tools/sfx.py <firearms> <kenney> <output folder> [name ...]

<firearms>  the Free Firearm Sound Library (CC0), github.com/buddingmonkey/FreeFirearmsSFXLibrary:
            the folders 'Master Tracks' and 'Prepared SFX'
<kenney>    Kenney's Impact Sounds, Sci-Fi Sounds and RPG Audio (CC0, kenney.nl), each in a folder named
            kenney_impact-sounds, kenney_sci-fi-sounds, kenney_rpg-audio

Every shot is layered the way a film gun is: the crack from the microphone beside the muzzle, the body from
the same or a bigger gun slowed down, a low thump underneath, the action of the gun, and, in a separate file,
the tail: what the harbour ('open') or the inside of a kiln ('hall') gives back. The game plays shot and tail
together and cuts a ringing tail short when the next shot comes, so automatic fire does not smear.
"""
import os, subprocess, sys, tempfile
from fractions import Fraction
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve, resample_poly, lfilter

GUNS, KEN, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
ONLY = sys.argv[4:]
SR = 48000
rng = np.random.default_rng(11)
db = lambda x: 10 ** (x / 20)
MT, PS = 'Master Tracks/', 'Prepared SFX/'

# ---------------------------------------------------------------- reading
_files, _ons = {}, {}
def read(path):
    if path not in _files:
        x, sr = sf.read(path, dtype='float64', always_2d=True)
        if x.shape[1] == 1: x = np.repeat(x, 2, 1)
        _files[path] = (x[:, :2], sr)
    return _files[path]

def onsets(path, thr=.2, gap=.35):
    """where each shot in a recording starts"""
    if path not in _ons:
        x, sr = read(path); e = np.abs(x).max(1); pk = e.max(); idx = np.where(e > thr * pk)[0]; st = [idx[0]]
        for a, b in zip(idx[:-1], idx[1:]):
            if b - a > gap * sr: st.append(b)
        out = []
        for s in st:  # walk back to the first sample of the bang
            lo = max(0, s - int(.004 * sr)); loc = np.abs(x[lo:s + 1]).max(1); k = np.where(loc > .04 * e[s:s + int(.01 * sr)].max())[0]
            out.append(lo + (k[0] if len(k) else s - lo))
        _ons[path] = out
    return _ons[path]

def speed(x, sr, semis=0):
    """to the output rate, slowed or sped up like tape: lower is also longer, which is what a bigger gun is"""
    f = Fraction(SR / (sr * 2 ** (semis / 12))).limit_denominator(600)
    return resample_poly(x, f.numerator, f.denominator, axis=0) if f != 1 else x.copy()

def take(rel, k=0, dur=1.0, semis=0, pre=.0015, root=None):
    """the k-th shot of a recording, dur seconds long after any slowing"""
    path = os.path.join(root or GUNS, rel); x, sr = read(path); s = onsets(path)[k % len(onsets(path))]
    n = int(dur * sr * 2 ** (semis / 12)) + 64; a = max(0, s - int(pre * sr)); y = speed(x[a:a + n], sr, semis)
    return fit(y, dur)

def clip(rel, start=0, dur=None, semis=0, root=None):
    """a stretch of any file by time"""
    path = os.path.join(root or KEN, rel); x, sr = read(path); a = int(start * sr)
    y = speed(x[a:a + int(dur * sr * 2 ** (semis / 12)) + 64] if dur else x[a:], sr, semis)
    return fit(y, dur) if dur else y

def whole(rel, semis=0, root=None, trim=.02):
    """a short one-shot file, cut to where it starts"""
    path = os.path.join(root or KEN, rel); x, sr = read(path); e = np.abs(x).max(1); k = np.where(e > trim * e.max())[0]
    return speed(x[max(0, k[0] - 16):], sr, semis)

def fit(x, dur):
    n = int(dur * SR); y = np.zeros((n, 2)); m = min(n, len(x)); y[:m] = x[:m]; return y

# ---------------------------------------------------------------- shaping
def hp(x, f, order=2): return sosfilt(butter(order, f, 'high', fs=SR, output='sos'), x, axis=0)
def lp(x, f, order=2): return sosfilt(butter(order, min(f, SR * .49), 'low', fs=SR, output='sos'), x, axis=0)
def bp(x, lo, hi, order=2): return sosfilt(butter(order, [lo, hi], 'band', fs=SR, output='sos'), x, axis=0)
def bell(x, f, gain, q=1.0):
    """one band of an equaliser (RBJ)"""
    A = 10 ** (gain / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * q); c = np.cos(w)
    b = [1 + al * A, -2 * c, 1 - al * A]; a = [1 + al / A, -2 * c, 1 - al / A]
    return lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=0)
def shelf(x, f, gain, high=False):
    A = 10 ** (gain / 40); w = 2 * np.pi * f / SR; c = np.cos(w); al = np.sin(w) / 2 * np.sqrt(2); s = 2 * np.sqrt(A) * al
    if high: b = [A * ((A + 1) + (A - 1) * c + s), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - s)]; a = [(A + 1) - (A - 1) * c + s, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - s]
    else: b = [A * ((A + 1) - (A - 1) * c + s), 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - s)]; a = [(A + 1) + (A - 1) * c + s, -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - s]
    return lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=0)
def t(n): return np.arange(n) / SR
def decay(x, tau, hold=0):
    """let it ring for hold seconds, then die away with time constant tau"""
    e = np.exp(-np.maximum(0, t(len(x)) - hold) / tau); return x * e[:, None]
def fade(x, out=.03, inn=0):
    y = x.copy(); n = min(len(y), int(out * SR)); 
    if n: y[-n:] *= np.linspace(1, 0, n)[:, None] ** 2
    m = min(len(y), int(inn * SR))
    if m: y[:m] *= np.linspace(0, 1, m)[:, None] ** 2
    return y
def drive(x, g):
    """soft saturation: thickens, and turns low notes into overtones that a small speaker can still play"""
    return np.tanh(x * g) / np.tanh(g) if g > 0 else x
def norm(x, peak=1.0): return x * (peak / (np.abs(x).max() + 1e-12))
def mono(x, k=1.0):
    """narrow the stereo image: k=1 fully mono"""
    m = x.mean(1, keepdims=True); return m + (x - m) * (1 - k)
def wide(x, k=1.4): m = x.mean(1, keepdims=True); return m + (x - m) * k
def comp(x, thr=-18, ratio=4, atk=.002, rel=.08, knee=6):
    """a compressor: pulls the bang down toward what follows it, which is where the weight is"""
    e = np.abs(x).max(1); n = len(e); g = np.zeros(n); lv = 0.0; ca = np.exp(-1 / (atk * SR)); cr = np.exp(-1 / (rel * SR))
    for i in range(n):
        v = e[i]; lv = v + (lv - v) * (ca if v > lv else cr); g[i] = lv
    L = 20 * np.log10(g + 1e-9); over = L - thr; red = np.where(over < -knee / 2, 0, np.where(over > knee / 2, over * (1 - 1 / ratio), (over + knee / 2) ** 2 / (2 * knee) * (1 - 1 / ratio)))
    return x * db(-red)[:, None]
def limit(x, ceil=.97, look=.0015, rel=.06):
    e = np.abs(x).max(1); n = len(e); L = int(look * SR); pad = np.concatenate([e, np.zeros(L)]); 
    ahead = np.max(np.lib.stride_tricks.sliding_window_view(pad, L + 1), axis=1)[:n]; need = np.minimum(1, ceil / (ahead + 1e-12)); g = np.ones(n); cur = 1.0; cr = np.exp(-1 / (rel * SR))
    for i in range(n):
        cur = need[i] if need[i] < cur else 1 + (cur - 1) * cr; cur = min(cur, need[i]); g[i] = cur
    return x * g[:, None]
def mix(n_sec, *layers):
    """layers: (sound, level in dB, start in seconds)"""
    y = np.zeros((int(n_sec * SR), 2))
    for x, g, at in layers:
        a = int(at * SR); m = min(len(x), len(y) - a)
        if m > 0: y[a:a + m] += x[:m] * db(g)
    return y
def noise(sec, stereo=True): return rng.standard_normal((int(sec * SR), 2 if stereo else 1)) * (1 if stereo else np.ones((1, 2)))

def thump(f0, f1, dur, tau_f=.03, tau=.11, g=2.5, atk=.0015, cut=450):
    """the push of air: a note that falls fast from f0 to f1, overdriven so it has overtones"""
    n = int(dur * SR); tt = t(n); f = f1 + (f0 - f1) * np.exp(-tt / tau_f); ph = 2 * np.pi * np.cumsum(f) / SR
    y = drive(np.sin(ph), g) * np.minimum(1, tt / atk) * np.exp(-tt / tau); y = lp(y[:, None], cut, 2); return np.repeat(y, 2, 1)

# ---------------------------------------------------------------- places
def ir_hall(rt_lo=1.5, rt_hi=.55, pre=.012, size=1.0, seed=3):
    """inside a brick kiln: close walls, a boomy low end that outlasts the top"""
    r = np.random.default_rng(seed); n = int(max(rt_lo, rt_hi) * 1.3 * SR); x = r.standard_normal((n, 2)); tt = t(n)
    lo = lp(x, 500, 2) * np.exp(-6.9 * tt / rt_lo)[:, None]; mid = bp(x, 500, 2500, 1) * np.exp(-6.9 * tt / ((rt_lo + rt_hi) / 2))[:, None]; hi = hp(x, 2500, 2) * np.exp(-6.9 * tt / rt_hi)[:, None]
    y = (lo * 1.5 + mid + hi * .7) * np.minimum(1, tt / .03)[:, None] ** .5
    for k in range(14):  # first reflections off near walls
        d = int((pre + r.uniform(.004, .055) * size) * SR); y[d, r.integers(2)] += r.uniform(.5, 1) * 14 * (1 - k / 20) * r.choice([-1, 1])
    y = np.concatenate([np.zeros((int(pre * SR), 2)), y]); return y / np.sqrt((y ** 2).sum())
def ir_open(echoes=((.19, .5), (.31, .34), (.52, .26), (.83, .15)), rt=2.2, seed=5):
    """open water and a cliff: nothing close, then the slap coming back, then a long low roll"""
    r = np.random.default_rng(seed); n = int(rt * 1.2 * SR); tt = t(n); y = lp(r.standard_normal((n, 2)), 1400, 2) * np.exp(-6.9 * tt / rt)[:, None] * np.minimum(1, tt / .12)[:, None] * .22
    for d, g in echoes:
        m = int(.05 * SR); b = lp(r.standard_normal((m, 2)), 3800 - d * 2600, 2) * np.exp(-t(m) / .012)[:, None]; a = int(d * SR); pan = r.uniform(.25, .75); y[a:a + m, 0] += b[:, 0] * g * 9 * (1 - pan); y[a:a + m, 1] += b[:, 1] * g * 9 * pan
    return y / np.sqrt((y ** 2).sum())
def space(x, ir, tail=None):
    y = np.stack([fftconvolve(x[:, c], ir[:, c]) for c in (0, 1)], 1); return y[:int(tail * SR)] if tail else y
HALL, OPEN = ir_hall(), ir_open()

# ---------------------------------------------------------------- measuring (printed with every file: there are no ears in this pipeline)
def kweight(x):
    b1 = [1.53512485958697, -2.69169618940638, 1.19839281085285]; a1 = [1, -1.69065929318241, .73248077421585]; b2 = [1, -2, 1]; a2 = [1, -1.99004745483398, .99007225036621]
    return lfilter(b2, a2, lfilter(b1, a1, x, axis=0), axis=0)
def loud(x, win=.4):
    """loudest 400 ms, LUFS-like"""
    k = kweight(x); p = (k ** 2).sum(1); n = int(win * SR); p = np.concatenate([p, np.zeros(max(0, n - len(p)))]); c = np.cumsum(np.concatenate([[0], p])); return -.691 + 10 * np.log10(((c[n:] - c[:-n]) / n).max() + 1e-12)
def bands(x, sec=.4):
    m = x[:int(sec * SR)].mean(1); X = np.abs(np.fft.rfft(m * np.hanning(len(m)))) ** 2; f = np.fft.rfftfreq(len(m), 1 / SR); ed = [20, 80, 250, 800, 2500, 6000, 20000]; tot = X[(f >= 20) & (f < 20000)].sum() + 1e-20
    return [10 * np.log10(X[(f >= a) & (f < b)].sum() / tot + 1e-12) for a, b in zip(ed[:-1], ed[1:])]
def small(x): return hp(x, 170, 4)   # roughly what a headset's own speakers keep
def report(name, x):
    fr = int(.01 * SR); e = np.array([np.sqrt((x[i:i + fr] ** 2).mean() + 1e-14) for i in range(0, len(x) - fr, fr)]); e = 20 * np.log10(e / e.max()); t20 = next((i * .01 for i, v in enumerate(e) if v < -20 and i > np.argmax(e)), len(e) * .01); t40 = next((i * .01 for i, v in enumerate(e) if v < -40 and i > np.argmax(e)), len(e) * .01)
    print(f"{name:22s} {len(x) / SR:4.2f}s pk{np.abs(x).max():.2f} loud{loud(x):6.1f} small{loud(small(x)):6.1f}  [sub bass lomid mid pres air] " + ' '.join(f"{v:5.1f}" for v in bands(x)) + f"  -20dB {t20:.2f}s -40dB {t40:.2f}s")

def save(name, x, q=5, keep=os.environ.get('SFX_WAV')):
    if ONLY and not any(name.startswith(o) for o in ONLY): return
    x = np.clip(x, -1, 1); report(name, x); os.makedirs(OUT, exist_ok=True)
    if x.shape[1] == 2 and np.abs(x[:, 0] - x[:, 1]).max() < 1e-6: x = x[:, :1]   # sounds placed in the world are mono: the game pans them
    with tempfile.TemporaryDirectory() as d:
        w = os.path.join(keep or d, name + '.wav'); sf.write(w, x, SR, subtype='PCM_16')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w, '-c:a', 'libvorbis', '-q:a', str(q), os.path.join(OUT, name + '.ogg')], check=True)
def lvl(x, target):
    """set a layer by how loud it is, not by its peak: a bare gunshot is a 3 ms spike that weighs nothing"""
    return x * db(target - loud(x))
def want(*names): return not ONLY or any(n.startswith(o) or o.startswith(n) for n in names for o in ONLY)


# ================================================================ parts every gun is made of
KI, KS, KR = 'kenney_impact-sounds/', 'kenney_sci-fi-sounds/', 'kenney_rpg-audio/'
def ki(n, i, semis=0): return whole(f'{KI}{n}_00{i % 5}.ogg', semis)
def roar(rel, k, off, dur, semis=0):
    """the land answering a shot, without the shot: a recording from a way off, from where the echo arrives"""
    path = os.path.join(GUNS, rel); x, sr = read(path); s = onsets(path)[k] + int(off * sr); n = int(dur * sr * 2 ** (semis / 12)) + 64
    return fade(fit(speed(x[s:s + n], sr, semis), dur), .05, .004)
def master(y, glue=1.2, thr=-12, ratio=2.5):
    y = norm(y); y = comp(y, thr, ratio, .005, .08); y = drive(norm(y) * glue, 1.0); return limit(norm(y, 1.15), .97)
def split(y, a, b):
    """cut a whole shot into the part that always plays and the tail that the next shot may cut short"""
    n = len(y); w = np.clip((t(n) - a) / (b - a), 0, 1); w = .5 - .5 * np.cos(np.pi * w); m = int((b + .02) * SR); return fade(y[:m] * (1 - w[:m, None]), .01), y * w[:, None]
def hall_of(dry, wet=-8.0, dur=2.2):
    """the same shot indoors: only the room, to be played on top of the dry shot"""
    y = space(lp(dry, 6500), HALL, dur); return fade(lvl(y, loud(dry) + wet), .3)
def slap(dry, level=-13.0, dur=3.0):
    """the bang coming back across open water"""
    y = space(lp(hp(dry, 120), 3200), OPEN, dur); return lvl(y, loud(dry) + level)
def finish(x, target, peak=.97):
    """set how loud one sound is against the others, without ever clipping"""
    y = lvl(x, target); return limit(y, peak) if np.abs(y).max() > peak else y
def gun(name, v, full, a, b, target, tail_len, slap_level=-13.0, hall_wet=-8.0):
    """write one take of a gun: the dry shot, and its tail outdoors and indoors"""
    dry, tail = split(full, a, b); g = db(target - loud(dry)); dry = dry * g; tail = tail[:int(tail_len * SR)] * g
    if np.abs(dry).max() > .97: dry = limit(dry, .97)
    save(f'{name}_{v}', dry, 6)
    save(f'{name}_open_{v}', fade(mix(tail_len, (tail, 0, 0), (slap(dry, slap_level, tail_len), 0, 0)), .5), 4)
    save(f'{name}_hall_{v}', hall_of(dry, hall_wet), 4)

# ---------------------------------------------------------------- pistol: the hand cannon
# A .45 and a .38 heard from across the range give the body, slowed half an octave; the crack is the .45 from beside the muzzle.
def pistol(v):
    src = [(PS + '1911/A_34P.wav', 0), (PS + 'Smith & Wesson 642/V_22P.wav', 0), (PS + '1911/A_34P.wav', 1), (PS + 'Smith & Wesson 642/V_22P.wav', 2)][v]
    crack = decay(hp(take(MT + '1911/A_42.wav', v % 2, .3), 450), .03)
    r = roar(src[0], src[1], .08, 2.6, -6); r = shelf(shelf(bell(r, 175, 6, .7), 110, 3), 3000, 7, True)
    body = r * (np.exp(-t(len(r)) / .07) + .2)[:, None]
    mech = decay(hp(take(MT + '1911/A_9.wav', 0, .2, -3), 600), .05)
    return master(mix(2.6, (norm(crack), 5, 0), (lvl(body, -14), 0, .003), (lvl(thump(200, 80, .4, .03, .07, 2.5), -15), 2, 0), (norm(mech), -20, .09)))
if want('pistol'):
    for v in range(4): gun('pistol', v, pistol(v), .16, .42, -13.5, 2.4)

# ---------------------------------------------------------------- blunderbuss: the cannon
# Two 12-gauge shotguns slowed three quarters of an octave, an explosion underneath, and a long way for it to roll.
def buster(v):
    near = [(MT + 'Charles Daly/H_21.wav', 0), (MT + 'Model 12/K_22.wav', 0), (MT + 'Nova/O_21.wav', 1)][v]
    far = [(PS + 'CD/H_16P.wav', 0, .05), (PS + 'Model 12/K_17P.wav', 0, .09), (PS + 'CD/H_16P.wav', 2, .05)][v]
    crack = decay(hp(take(near[0], near[1], .4, -2), 280), .04)
    r = roar(far[0], far[1], far[2], 3.4, -9); r = shelf(shelf(bell(r, 160, 7, .7), 100, 3), 3000, 7, True)
    body = r * (np.exp(-t(len(r)) / .13) + .22)[:, None]
    girth = decay(hp(lp(whole(f'{KS}explosionCrunch_00{[2, 1, 3][v]}.ogg', -5), 1400), 70), .14)
    pump = hp(take(MT + 'Charles Daly/H_6.wav', 0, .5, -2), 250)
    return master(mix(3.4, (norm(crack), 4, 0), (lvl(body, -13), 0, .003), (lvl(girth, -17), 0, .002), (lvl(thump(190, 62, .8, .04, .13, 3.0), -15), 0, 0), (norm(pump), -17, .23)), 1.3, -13, 3)
if want('buster'):
    for v in range(3): gun('buster', v, buster(v), .30, .66, -9.5, 3.2, -11.0, -7.0)

# ---------------------------------------------------------------- kettle: five spouts, eighteen shots a second
# Each shot is short and dry so they stay apart; the echo comes once, when the trigger is let go.
def kettle(v):
    crack = decay(hp(take(PS + 'Carl Gustav M45/G_31P.wav', v % 3, .2, 1), 500), .014)
    r = roar(PS + '1911/A_34P.wav', v % 2, .08, 2.2, -2 + (v % 3) * .5); r = shelf(bell(r, 240, 5, .8), 3500, 4, True)
    body = r * (np.exp(-t(len(r)) / .03) + .1)[:, None]
    return master(mix(2.2, (norm(crack), 1, 0), (lvl(body, -15), 0, .002), (lvl(thump(260, 115, .2, .02, .03, 2.0), -17), 1, 0)), 1.2, -10, 2)
if want('kettle'):
    for v in range(5):
        full = kettle(v); dry, tail = split(full, .07, .16); g = db(-17 - loud(dry)); save(f'kettle_{v}', fade(dry * g, .01), 6)
        if v < 2: tail = tail[:int(1.8 * SR)] * g * db(5); save(f'kettle_open_{v}', fade(mix(1.8, (tail, 0, 0), (slap(dry * g, -9, 1.8), 0, 0)), .4), 4); save(f'kettle_hall_{v}', hall_of(dry * g, -3, 1.6), 4)

# ---------------------------------------------------------------- jar cannon: a mortar tube made of pottery
def jar(v):
    tube = decay(lp(take(MT + ['Charles Daly/H_18.wav', 'Nova/O_18.wav'][v], 0, .6, -12), 700), .1)
    r = roar(PS + ['CD/H_16P.wav', 'Model 12/K_17P.wav'][v], 0, [.05, .09][v], 2.6, -12); r = lp(shelf(bell(r, 130, 6, .7), 90, 4), 1500)
    body = r * (np.exp(-t(len(r)) / .12) + .15)[:, None]
    n = noise(.5); bonk = decay(bp(n, 150, 215, 2) * 1.0 + bp(n, 370, 450, 2) * .5, .075)   # the jar itself ringing, dull
    clunk = lp(whole(KR + 'doorClose_4.ogg', -4), 2500)
    return master(mix(2.6, (lvl(tube, -16), 0, 0), (lvl(body, -15), 0, .003), (lvl(bonk, -20), 0, .004), (lvl(thump(160, 58, .9, .05, .15, 3.0), -14), 0, 0), (lvl(clunk, -24), 0, .02)), 1.3, -13, 3)
if want('jar'):
    for v in range(2): gun('jar', v, jar(v), .30, .62, -12.0, 2.2, -14.0, -8.0)

# ================================================================ what the shots do
def strewn(n, pick, t0, t1, g0=-6, g1=-22, pan=True):
    """n small sounds scattered over a stretch of time, getting quieter: sherds landing"""
    out = []
    for i in range(n):
        u = (i + rng.uniform(.1, .9)) / n; at = t0 + (t1 - t0) * u ** 1.6; x = norm(pick(i)); p = rng.uniform(.3, .7) if pan else .5
        out.append((x * np.array([[2 * (1 - p), 2 * p]]), g0 + (g1 - g0) * u + rng.uniform(-3, 3), at))
    return out
def snap(v, semis=4, tau=.007, cut=1500):
    """something hard giving way: a gunshot's first millisecond, sped up"""
    return decay(hp(take(MT + ['1911/A_42.wav', 'Charles Daly/H_21.wav', 'Mosin Nagant/M_21.wav'][v % 3], v % 2, .1, semis), cut), tau)
def crunch(v, semis, lo, tau):
    return decay(hp(whole(f'{KS}explosionCrunch_00{v % 4}.ogg', semis), lo), tau)

# an explosion: jar cannon shells, powder pots, bombs
def boom(v):
    core = decay(whole(f'{KS}explosionCrunch_00{[1, 3, 2][v]}.ogg', -6), .55, .1); sub = whole(f'{KS}lowFrequency_explosion_00{v % 2}.ogg', -3)
    r = roar(PS + ['CD/H_16P.wav', 'Model 12/K_17P.wav', 'Mosin Nagant/M_26P.wav'][v], 0, [.05, .09, .14][v], 2.8, -13); r = lp(shelf(r, 140, 6), 2500) * (np.exp(-t(len(r)) / .25) + .3)[:, None]
    crack = decay(hp(take(MT + 'Mosin Nagant/M_21.wav', v, .3, -3), 200), .03)
    bits = strewn(12, lambda i: hp(ki(['impactPlate_medium', 'impactPlate_light', 'impactMining'][i % 3], i + v, rng.uniform(-2, 7)), 200), .18, 1.3, -14, -28)
    y = mix(2.8, (norm(crack), 0, 0), (lvl(core, -12), 0, .004), (lvl(sub, -15), 0, .01), (lvl(r, -15), 0, .01), (lvl(thump(140, 40, 1.2, .06, .28, 3), -15), 0, 0), *bits)
    return mono(fade(master(y, 1.3, -14, 3), .5))
if want('boom'):
    for v in range(3): save(f'boom_{v}', finish(boom(v), -10.5), 4)
# something heavy hitting the ground: a bull landing, a giant's fist
def slam(v):
    r = roar(PS + ['CD/H_16P.wav', 'Model 12/K_17P.wav'][v], 0, [.05, .09][v], 2.0, -14); r = lp(bell(r, 320, 5, .8), 1400) * (np.exp(-t(len(r)) / .22) + .2)[:, None]
    y = mix(2.0, (lvl(thump(150, 42, 1.4, .07, .3, 3.2), -15), 0, 0), (lvl(ki('impactPunch_heavy', v, -6), -15), 0, 0), (lvl(hp(whole(f'{KS}lowFrequency_explosion_001.ogg', -4), 50), -18), 0, .01), (lvl(lp(ki('impactMining', v + 2, -8), 1400), -16), 0, .005),
            (lvl(r, -14), 0, .008), (lvl(decay(lp(crunch(v + 1, -7, 120, .3), 1800), .3), -15), 0, .01), *strewn(7, lambda i: lp(ki('impactPlate_heavy', i + v, rng.uniform(-9, -3)), 2200), .1, .8, -14, -26))
    return mono(fade(master(y, 1.3, -14, 3), .4))
if want('slam'):
    for v in range(2): save(f'slam_{v}', finish(slam(v), -11.5), 4)

# a shot landing on fired clay: a crack and a thud, no ring
def hit(v):
    y = mix(.34, (norm(snap(v, 5)), -4, 0), (lvl(hp(ki('impactPlate_heavy', v, [-1, 2, 0, 3, -2, 1][v]), 110), -19), 0, .001), (lvl(lp(ki('impactPunch_medium', v + 1, 0), 500), -22), 0, .001),
            (lvl(hp(ki('impactMining', v, 3), 900), -24), 0, .002), (lvl(crunch(v, 5, 500, .025), -22), 0, .001))
    return mono(fade(master(y, 1.1, -10, 2), .08))
if want('hit'):
    for v in range(6): save(f'hit_{v}', finish(hit(v), -19), 4)
# a shot glancing off armour glaze
def clang(v):
    pot = decay(whole(f'{KR}metalPot{v + 1}.ogg', -5), .07)
    y = mix(.6, (norm(snap(v, 7, .004, 2500)), -6, 0), (lvl(ki('impactMetal_heavy', v, -6), -18), 0, 0), (lvl(pot, -19), 0, .002), (lvl(hp(ki('impactPlate_heavy', v + 2, -2), 150), -21), 0, .001), (lvl(decay(whole(f'{KS}impactMetal_00{[0, 3, 4][v]}.ogg', 2), .09), -22), 0, .002))
    return mono(fade(master(y, 1.2, -10, 2), .1))
if want('clang'):
    for v in range(3): save(f'clang_{v}', finish(clang(v), -17.5), 4)

# pots breaking. The bigger the pot, the lower and longer; sherds land for a while after
def shatter(size, v):
    if size == 0: L = [(norm(snap(v, 7, .006, 2000)), -5, 0), (lvl(crunch(v, 6, 450, .045), -18), 0, .001), (lvl(hp(ki('impactPlate_medium', v, 5), 200), -20), 0, .002), *strewn(6, lambda i: hp(ki(['impactPlate_light', 'impactGlass_heavy'][i % 2 if i > 2 else 0], i + v, rng.uniform(3, 10)), 300), .03, .5, -12, -26)]; d = .9
    elif size == 1: L = [(norm(snap(v, 3, .008, 1200)), -4, 0), (lvl(crunch(v, 1, 220, .08), -16), 0, .001), (lvl(ki('impactPunch_medium', v, -2), -19), 0, .002), (lvl(hp(ki('impactPlate_heavy', v, 1), 120), -18), 0, .002), *strewn(9, lambda i: hp(ki(['impactPlate_medium', 'impactPlate_light', 'impactGlass_heavy'][i % 3], i + v, rng.uniform(-1, 7)), 200), .04, .75, -11, -26)]; d = 1.3
    else: L = [(norm(snap(v, 0, .012, 700)), -4, 0), (lvl(crunch(v + 1, -5, 90, .18), -14), 0, .001), (lvl(thump(130, 44, .7, .05, .16, 3), -17), 0, 0), (lvl(ki('impactPunch_heavy', v, -4), -18), 0, .002), (lvl(ki('impactPlate_heavy', v, -6), -17), 0, .003), (lvl(whole(f'{KS}lowFrequency_explosion_001.ogg', 0), -21), 0, .02),
                *strewn(15, lambda i: hp(ki(['impactPlate_heavy', 'impactPlate_medium', 'impactMining', 'impactPlate_light'][i % 4], i + v, rng.uniform(-7, 4)), 100), .05, 1.3, -10, -27)]; d = 2.1
    return mono(fade(master(mix(d, *L), 1.2, -12, 2.5), .3))
if want('small', 'medium', 'large'):
    for size, (n, cnt, target) in enumerate([('small', 4, -18), ('medium', 4, -15.5), ('large', 3, -12.5)]):
        for v in range(cnt): save(f'{n}_{v}', finish(shatter(size, v), target), 4)
# one sherd landing
if want('tick'):
    for v in range(5): save(f'tick_{v}', finish(mono(fade(fit(hp(ki('impactPlate_light', v, 6 + v), 350), .16), .06)), -26), 3)

# ================================================================ handling the guns
def action(*ev, dur, body=4.0, clunk=None):
    """a string of mechanical sounds: (recording, take, start, level, slowed by). Slowed and thickened: heavy parts, not a toy's"""
    y = mix(dur, *[(norm(hp(take(MT + rel, k, .3, st), 140)), g, at) for rel, k, at, g, st in ev])
    if clunk is not None: y = mix(dur, (y, 0, 0), (lvl(decay(bp(ki('impactPunch_medium', 2, -3), 120, 700), .05), -27), 0, clunk))   # the last part seating: felt as much as heard
    return mono(fade(shelf(bell(bell(y, 420, body, .8), 1500, 2, .9), 5500, -7, True), .05), .7)
if want('reload', 'dry', 'swap'):
    save('reload_0', finish(action(('1911/A_5.wav', 0, 0, -6, -5), ('1911/A_4.wav', 0, .19, -3, -5), ('1911/A_9.wav', 0, .40, 0, -6), dur=.75, clunk=.40), -21), 4)          # pistol: magazine out, magazine in, slide home
    save('reload_1', finish(action(('Charles Daly/H_4.wav', 0, .02, -3, -5), ('Charles Daly/H_7.wav', 0, .30, -7, -5), ('Charles Daly/H_5.wav', 0, .60, 0, -5), dur=1.0, clunk=.60), -20), 4)  # blunderbuss: open, load, shut
    save('swap_0', finish(action(('Mosin Nagant/M_2.wav', 0, 0, -4, -4), ('Mosin Nagant/M_7.wav', 0, .16, 0, -4), dur=.5), -22), 4)
    save('dry_0', finish(action(('1911/A_19.wav', 0, 0, 0, -4), dur=.25), -25), 4)
