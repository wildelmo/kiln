"""Underglaze brushwork. Cobalt motifs are drawn as vector shapes (pycairo) in metres on the surface they decorate, then given
the uneven density of pigment laid down with a loaded brush: pale washes that pool dark at their edges, under darker line work."""
import math, random
import cairo, numpy as np
from PIL import Image, ImageFilter
from paths import TMP

TAU = math.tau


class Sheet:
    """A drawing surface. to_px maps surface coordinates (metres) to pixels; scale is pixels per metre (for line widths)."""
    def __init__(self, w, h, scale, to_px=None, seed=1):
        self.inv = False; self.lws = []; self.w, self.h, self.s = w, h, scale; self.to_px = to_px or (lambda x, y: (x * scale, y * scale)); self.R = random.Random(seed)
        self.wash = cairo.ImageSurface(cairo.FORMAT_A8, w, h); self.line = cairo.ImageSurface(cairo.FORMAT_A8, w, h)
        self.cw, self.cl = cairo.Context(self.wash), cairo.Context(self.line)
        for c in (self.cw, self.cl): c.set_antialias(cairo.ANTIALIAS_BEST); c.set_line_join(cairo.LINE_JOIN_ROUND); c.set_line_cap(cairo.LINE_CAP_ROUND)

    def _path(self, c, pts, close, M):
        c.new_path(); f = (lambda p: self.to_px(*M(*p))) if M else (lambda p: self.to_px(*p))
        c.move_to(*f(pts[0]))
        for p in pts[1:]: c.line_to(*f(p))
        if close: c.close_path()

    def fill(self, pts, a=.5, M=None, layer='wash'):
        c = self.cw if layer == 'wash' else self.cl; self._path(c, pts, True, M); c.set_operator(cairo.OPERATOR_OVER); c.set_source_rgba(0, 0, 0, a); c.fill()

    def out(self, pts, lw, close=False, a=1., M=None):
        """Line work of constant width lw (metres)."""
        self.lws.append(lw)
        if self.inv: return self.reserve(pts, lw, M) if not close else self.reserve(list(pts) + [pts[0]], lw, M)
        c = self.cl; self._path(c, pts, close, M); c.set_operator(cairo.OPERATOR_OVER); c.set_source_rgba(0, 0, 0, a); c.set_line_width(max(1.2, lw * self.s)); c.stroke()

    def reserve(self, pts, lw=None, M=None):
        """Leave the white body showing: a filled shape, or a line of width lw."""
        for c in (self.cw, self.cl):
            self._path(c, pts, lw is None, M); c.set_operator(cairo.OPERATOR_DEST_OUT); c.set_source_rgba(0, 0, 0, 1)
            if lw is None: c.fill()
            else: c.set_line_width(max(1.2, lw * self.s)); c.stroke()

    def stroke(self, pts, lw, M=None, a=1., ends=(.25, .12), layer='line'):
        """One pull of the brush: swells from a fine start to full width and lifts off to a point."""
        f = (lambda p: self.to_px(*M(*p))) if M else (lambda p: self.to_px(*p)); P = np.array([f(p) for p in pts], float)
        if len(P) < 2: return
        self.lws.append(lw * .6)
        d = np.gradient(P, axis=0); n = np.stack([-d[:, 1], d[:, 0]], 1); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-9
        t = np.linspace(0, 1, len(P)); one = np.ones_like(t); wd = np.minimum(1, np.minimum((t / ends[0]) ** .7 if ends[0] else one, ((1 - t) / ends[1]) ** .6 if ends[1] else one))
        hw = np.maximum(.5, wd * lw * self.s * .5)[:, None]
        poly = np.concatenate([P + n * hw, (P - n * hw)[::-1]])
        c = self.cw if layer == 'wash' else self.cl; c.new_path(); c.move_to(*poly[0])
        for q in poly[1:]: c.line_to(*q)
        c.close_path(); c.set_operator(cairo.OPERATOR_OVER); c.set_source_rgba(0, 0, 0, a); c.fill()

    def dot(self, p, r, a=1., M=None, layer='line'):
        if self.inv: return self.reserve([(p[0] + math.cos(k / 14 * TAU) * r, p[1] + math.sin(k / 14 * TAU) * r) for k in range(14)], None, M)
        self.fill([(p[0] + math.cos(k / 14 * TAU) * r, p[1] + math.sin(k / 14 * TAU) * r) for k in range(14)], a, M, layer)

    def density(self, seed=3, hand=1.):
        """Pigment density 0..1, as a hand and a kiln leave it: the brush wanders off the drawing, the wash misses its outline here and
        overruns it there, runs out as the brush empties, pools at its edges, heaps into near-black spots, and bleeds into the glaze."""
        def arr(s): return np.ndarray((self.h, s.get_stride()), np.uint8, s.get_data())[:, :self.w].astype(np.float32) / 255
        W, L = arr(self.wash), arr(self.line); rng = np.random.default_rng(seed); h, w = self.h, self.w
        u = float(np.median(self.lws)) / .014 if self.lws else 8. / self.s / .014; sc = self.s * u     # everything below is in brush widths: a jar the size of a hill was painted with a brush to match
        def cloud(cell, amp=1.):
            a = rng.random((max(2, h // max(1, int(cell)) + 2), max(2, w // max(1, int(cell)) + 2))).astype(np.float32)
            return np.asarray(Image.fromarray(a).resize((w, h), Image.BICUBIC)) * amp
        def gb(x, r): return np.asarray(Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)).filter(ImageFilter.GaussianBlur(max(.6, r))), np.float32) / 255
        def warp(x, amp, cell):
            """Push the drawing about by up to amp, smoothly, over cells of the given size."""
            if amp * sc < .35: return x
            yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); dx = (cloud(cell * sc) - .5) * 2 * amp * sc; dy = (cloud(cell * sc) - .5) * 2 * amp * sc
            fx = np.clip(xx + dx, 0, w - 1.001); fy = np.clip(yy + dy, 0, h - 1.001); x0 = fx.astype(np.int32); y0 = fy.astype(np.int32); tx = fx - x0; ty = fy - y0
            return (x[y0, x0] * (1 - tx) + x[y0, x0 + 1] * tx) * (1 - ty) + (x[y0 + 1, x0] * (1 - tx) + x[y0 + 1, x0 + 1] * tx) * ty
        if hand:
            L = warp(warp(L, .010 * hand, .22), .0035 * hand, .05)                                   # the drawing hand: slow drift and a tremor
            W = warp(warp(W, .022 * hand, .30), .008 * hand, .07)                                     # the filling brush is bigger and looser
        big, mid, fine = cloud(sc * .45), cloud(sc * .09), cloud(max(2., sc * .012))
        load = np.clip(.30 + 1.05 * big + .45 * (mid - .5), .12, 1.5)                                 # full brush to dry brush
        dry = 1 - .55 * np.clip((fine - .58) * 5, 0, 1) * np.clip(1.1 - load, 0, 1)                   # a dry brush skips over the biscuit
        pool = np.clip((W - gb(W, sc * .014)) * 2.4, 0, 1) * (W > .02)                               # the wash gathers where the stroke ends
        d = W * load * dry * 1.0 + pool * .55
        d = d + np.clip((mid * .6 + fine * .4 - .60) * 6, 0, 1) * np.clip(d - .28, 0, 1) * 1.6        # heaped and piled: where it lies thick it burns to black spots
        ln = L * np.clip(.62 + .75 * cloud(sc * .16) + .25 * (fine - .5), .3, 1.2)                     # a line starts wet and trails off
        d = np.maximum(d, ln)
        d = .62 * d + .26 * gb(d, sc * .004) + .22 * gb(d, sc * .016)                                 # cobalt bleeds into the glaze around it
        return np.clip(d, 0, 1)


# ------------------------------------------------------------------ coordinate frames
def polar(cx, cy, scale, r0, th0=0.):
    """Band frame on a plate: x runs along the arc at radius r0 (metres of arc), y runs outward."""
    return lambda x, y: (r0 + y) and ((r0 + y) * math.cos(th0 + x / r0), (r0 + y) * math.sin(th0 + x / r0))


def units(n, length, fn, mirror=False):
    """Call fn(M, k) for n equal units along a band of the given length; M maps unit coordinates (x from 0 to length/n) into the band."""
    w = length / n
    for k in range(n):
        if mirror and k % 2: fn(lambda x, y, k=k: ((k + 1) * w - x, y), k)
        else: fn(lambda x, y, k=k: (k * w + x, y), k)
    return w


def chain(*Ms):
    def M(x, y):
        for f in Ms: x, y = f(x, y)
        return x, y
    return M


# ------------------------------------------------------------------ shapes
def petal(base, ang, L, W, bend=0., n=14, sharp=.8):
    """Outline of a pointed petal or leaf growing from base along ang; bend curls it sideways."""
    ca, sa = math.cos(ang), math.sin(ang); pts = []
    def at(t, side):
        w = W * .5 * math.sin(math.pi * t ** sharp) ** .85 * side; x = t * L; y = w + bend * L * t * t
        return (base[0] + x * ca - y * sa, base[1] + x * sa + y * ca)
    for i in range(n + 1): pts.append(at(i / n, 1))
    for i in range(n - 1, 0, -1): pts.append(at(i / n, -1))
    return pts


def spine(base, ang, L, bend=0., n=10, t0=.08, t1=.8):
    ca, sa = math.cos(ang), math.sin(ang)
    return [(base[0] + t * L * ca - bend * L * t * t * sa, base[1] + t * L * sa + bend * L * t * t * ca) for t in np.linspace(t0, t1, n)]


def leaf(S, base, ang, L, W, bend=0., M=None, lw=.006, a=.5):
    p = petal(base, ang, L, W, bend); S.fill(p, a, M); S.out(p, lw, True, M=M); S.reserve(spine(base, ang, L, bend), lw * 1.3, M)


def blossom(S, c, r, n=8, M=None, lw=.007, rot=0., seed=0):
    """A lotus seen from above: two rings of petals round a seeded heart."""
    for ring, (rr, ww, a, off) in enumerate(((1., 1.25, .38, 0.), (.66, 1.15, .62, .5))):
        for k in range(n):
            ang = rot + (k + off) / n * TAU; b = (c[0] + math.cos(ang) * r * .16, c[1] + math.sin(ang) * r * .16)
            p = petal(b, ang, r * rr * .86, r * rr * ww * TAU / n * .62, sharp=.62); S.reserve(p, None, M); S.fill(p, a, M); S.out(p, lw, True, M=M)
            if ring == 0: S.reserve(spine(b, ang, r * .86, 0., 6, .35, .8), lw * 1.2, M)
    disc = [(c[0] + math.cos(k / 20 * TAU) * r * .2, c[1] + math.sin(k / 20 * TAU) * r * .2) for k in range(20)]
    S.reserve(disc, None, M); S.out(disc, lw, True, M=M)
    for k in range(6): S.dot((c[0] + math.cos(k / 6 * TAU + rot) * r * .1, c[1] + math.sin(k / 6 * TAU + rot) * r * .1), r * .028, M=M)
    S.dot(c, r * .035, M=M)


def bud(S, base, ang, L, M=None, lw=.006):
    for da, k in ((-.5, .8), (.5, .8), (0., 1.)):
        p = petal(base, ang + da, L * k, L * .42, bend=-da * .3); S.reserve(p, None, M); S.fill(p, .55 if da else .4, M); S.out(p, lw, True, M=M)


def scroll(S, M, length, height, n, lw=.008, seed=0, flower=None):
    """A lotus scroll: an undulating stem arching over a blossom in every bend, a spiral shoot curling under it, leaves wherever there is room."""
    R = random.Random(seed); P = length / n; A = height * .30; mid = height * .5
    f = lambda x: mid + A * math.sin(x / P * TAU)
    stem = [(x, f(x)) for x in np.linspace(0, length, n * 48 + 1)]
    S.stroke(stem, lw * 1.6, M, ends=(0, 0))
    def leaves(pts, side, i0, i1, step, size):
        for i in range(i0, min(i1, len(pts) - 3), step):
            p, q = pts[i], pts[i + 2]; tang = math.atan2(q[1] - p[1], q[0] - p[0]); L = size * (.8 + .4 * R.random())
            leaf(S, p, tang + side * (.95 + .35 * R.random()), L, L * .48, bend=-side * .3, M=M, lw=lw * .7, a=.40 + .22 * R.random())
    for k in range(n * 2):
        up = k % 2 == 0; sg = 1 if up else -1; xc = (k + .5) * P / 2; c = (xc, mid + sg * A * .12)      # heart of the bend, under the arch
        r0 = height * .27; pts = []
        for i in range(64):                                        # the shoot leaves the stem past the crest and winds in under the flower
            t = i / 63; ang = sg * (.35 - t * 1.72 * math.pi); rr = r0 * (1.42 - .80 * t ** .8)
            pts.append((c[0] + math.cos(ang) * rr, c[1] + math.sin(ang) * rr * .92))
        S.stroke(pts, lw * 1.3, M, ends=(.03, .25)); leaves(pts, sg, 5, 50, 6, height * .19)
        (flower or blossom)(S, c, height * (.25 if k % 4 < 2 else .22), 8 if k % 4 < 2 else 7, M, lw, rot=R.random(), seed=k)
        # leaves on the back of the arch and a bud with a tendril in the spandrel toward the band's edge
        seg = [(x, f(x)) for x in np.linspace(xc - P * .2, xc + P * .2, 30)]; leaves(seg, sg, 2, 28, 5, height * .17)
        bx = xc + P * .25; ey = mid - sg * height * .36
        bud(S, (bx, f(bx) - sg * height * .02), -sg * math.pi / 2 + .3 * sg, height * .17, M, lw * .7)
        S.stroke([(bx - P * .11 + math.cos(t) * height * .055 * (1 - t / 9), ey + math.sin(t) * height * .05 * (1 - t / 9)) for t in np.linspace(0, 6.5, 26)], lw, M, ends=(.2, .3))
        leaf(S, (bx + P * .06, ey + sg * height * .02), -sg * 1.2, height * .12, height * .055, M=M, lw=lw * .7, a=.5)


def lappets(S, M, length, height, n, lw=.007):
    """A row of pointed petal panels standing on the band's lower edge, each with a smaller washed panel and a drop inside."""
    def unit(U, k):
        w = length / n; m = chain(U, M)
        def arch(inset, top):
            pts = []
            for i in range(17):
                t = i / 16; x = inset + (w - 2 * inset) * t; s = abs(t - .5) * 2
                pts.append((x, top * (1 - s ** 2.4) ** .62))
            return [(inset, 0)] + pts + [(w - inset, 0)]
        S.out(arch(w * .04, height * .96), lw, M=m); p = arch(w * .2, height * .74); S.fill(p, .6, m); S.out(p, lw * .8, True, M=m)
        dr = petal((w / 2, height * .12), math.pi / 2, height * .42, w * .2, sharp=1.3); S.reserve(dr, None, m); S.out(dr, lw * .7, True, M=m); S.dot((w / 2, height * .3), w * .035, M=m)
    units(n, length, unit)


def fret(S, M, length, height, n, lw=.009):
    """Key fret: a running square spiral."""
    def unit(U, k):
        w = length / n; m = chain(U, M); h = height; g = min(w, h) / 5
        S.out([(0, h * .12), (0, h * .88), (w - g, h * .88), (w - g, h * .12 + g), (g * 1.6, h * .12 + g), (g * 1.6, h * .88 - g * 1.6), (w - g * 2.6, h * .88 - g * 1.6)], lw, M=m)
        S.out([(0, h * .12), (w, h * .12)], lw, M=m)
    units(n, length, unit)


def lattice(S, M, length, height, n, rows=2, lw=.005):
    """Diaper ground: a net of diamonds, a dot in each."""
    w = length / n; h = height / rows
    for k in range(n):
        for r in range(rows):
            x0, y0 = k * w, r * h
            S.out([(x0, y0 + h / 2), (x0 + w / 2, y0 + h), (x0 + w, y0 + h / 2), (x0 + w / 2, y0), (x0, y0 + h / 2)], lw, M=M)
            S.dot((x0 + w / 2, y0 + h / 2), min(w, h) * .09, M=M); S.dot((x0, y0), min(w, h) * .05, M=M)


def scales(S, M, length, height, n, rows=3, lw=.005):
    """Wave ground: overlapping arcs, three to a scale."""
    w = length / n; h = height / rows
    for r in range(rows - 1, -1, -1):
        for k in range(-1, n + 1):
            cx = (k + (.5 if r % 2 else 0)) * w; cy = r * h
            for q in (1., .68, .36):
                S.out([(cx + math.cos(t) * w * .5 * q, cy + math.sin(t) * h * 1.25 * q) for t in np.linspace(0, math.pi, 13)], lw, M=M)


def ruyi(S, M, length, height, n, lw=.007, down=False):
    """Cloud-collar heads: plump trefoils hanging from (or standing on) a line."""
    def unit(U, k):
        w = length / n; m = chain(U, M); c = w / 2; pts = []
        for i in range(41):
            t = i / 40 * TAU; rr = (1 + .34 * math.cos(3 * (t - math.pi / 2))) * .30
            pts.append((c + math.cos(t) * rr * w * 1.25, (height * .5 + math.sin(t) * rr * height * 1.35) if not down else (height * .5 - math.sin(t) * rr * height * 1.35)))
        S.fill(pts, .42, m); S.out(pts, lw, True, M=m)
        S.stroke([(c + math.cos(t) * w * .1 * (1 - t / 8), height * .5 + math.sin(t) * height * .12 * (1 - t / 8)) for t in np.linspace(0, 5, 20)], lw, m)
    units(n, length, unit)


def drips(S, M, length, height, n, seed=0, cap=.16):
    """Glaze poured over a rim: a solid collar at the top of the band and runs of every length hanging from it, each ending in a fat bead."""
    R = random.Random(seed); top = height; S.fill([M(0, top * (1 - cap)), M(length, top * (1 - cap)), M(length, top), M(0, top)], .92)
    x = 0.
    while x < length:
        w = length / n * R.uniform(.35, 1.5); L = height * (1 - cap) * min(1., R.lognormvariate(-.9, .7)); x += w * R.uniform(.6, 1.6)
        pts = [(x - w * .5, top * (1 - cap) + .01)]
        for i in range(13):
            t = i / 12; ww = w * .5 * (1 - .55 * t ** .6) * (1 + .5 * math.exp(-((t - .9) / .12) ** 2)); pts.append((x - ww, top * (1 - cap) - L * t))
        for i in range(8): a = math.pi + i / 7 * math.pi; pts.append((x + math.cos(a) * w * .36, top * (1 - cap) - L + math.sin(a) * w * .36))
        for i in range(12, -1, -1):
            t = i / 12; ww = w * .5 * (1 - .55 * t ** .6) * (1 + .5 * math.exp(-((t - .9) / .12) ** 2)); pts.append((x + ww, top * (1 - cap) - L * t))
        pts.append((x + w * .5, top * (1 - cap) + .01)); S.fill([M(*p) for p in pts], .9)


def pearls(S, M, length, y, n, r):
    for k in range(n): S.dot(((k + .5) * length / n, y), r, M=M)


def rule(S, M, length, y, lw):
    S.out([(x, y) for x in np.linspace(0, length, max(2, int(length / .05)))], lw, M=M)


def band(S, M, length, y0, height, kind, n, **kw):
    """Draw one named border between y0 and y0 + height."""
    m = chain(lambda x, y: (x, y + y0), M)
    {'scroll': scroll, 'lappets': lappets, 'fret': fret, 'lattice': lattice, 'scales': scales, 'ruyi': ruyi, 'drips': drips}[kind](S, m, length, height, n, **kw)


# ------------------------------------------------------------------ whole designs
def plate(px=2048, R=8.2, seed=7):
    """The harbour charger: lotus medallion, a wide lotus scroll in the well, lappets on the slope, wave and diaper border on the rim."""
    s = px / (2 * R); S = Sheet(px, px, s, lambda x, y: ((x + R) * s, (R - y) * s), seed)
    def ring(r0, h, kind, n, **kw):
        L = TAU * r0; band(S, lambda x, y: ((r0 + y) * math.cos(x / r0), (r0 + y) * math.sin(x / r0)), L, 0., h, kind, n, **kw)
    def circ(r, lw): S.out([(math.cos(t) * r, math.sin(t) * r) for t in np.linspace(0, TAU, 400)], lw)
    def solid(r0, r1, a): S.fill([(math.cos(t) * r1, math.sin(t) * r1) for t in np.linspace(0, TAU, 400)] + [(math.cos(t) * r0, math.sin(t) * r0) for t in np.linspace(TAU, 0, 400)], a)
    I = lambda x, y: (x, y)
    # heart: a great lotus
    for k in range(16): leaf(S, (math.cos(k / 16 * TAU) * 1.05, math.sin(k / 16 * TAU) * 1.05), k / 16 * TAU, .62, .36, M=I, lw=.012, a=.35)
    blossom(S, (0, 0), 1.25, 12, I, .014)
    circ(1.78, .03); circ(1.88, .012)
    solid(1.90, 2.28, .62); S.inv = True; ring(1.94, .30, 'fret', 44, lw=.022); S.inv = False
    circ(2.30, .012); circ(2.40, .03)
    ring(2.48, 2.55, 'scroll', 7, lw=.020, seed=seed)
    circ(5.10, .03); circ(5.20, .012)
    ring(5.26, .95, 'lappets', 36, lw=.016)
    circ(6.30, .012); circ(6.40, .035)
    ring(6.50, .62, 'scales', 96, rows=3, lw=.010)
    circ(7.18, .02)
    solid(7.20, 7.62, .66); S.inv = True; ring(7.24, .34, 'lattice', 120, rows=1, lw=.016); S.inv = False
    circ(7.62, .04); circ(7.72, .012)
    return S


def seams(px=2048, R=8.2, seed=3, n=2, width=.075):
    """Kintsugi: where the plate once broke. Each blow landed off centre and sent fractures out to the rim: nearly straight runs
    that kink where the body gave, with a branch or two that dies out. Drawn as a mask 0..1."""
    s = px / (2 * R); S = Sheet(px, px, s, lambda x, y: ((x + R) * s, (R - y) * s), seed); Rn = random.Random(seed)
    def run(p, ang, w, depth, max_l):
        pts = [p]; L = 0.
        while math.hypot(*p) < R * 1.02 and L < max_l:
            if Rn.random() < .15: ang += Rn.choice((-1, 1)) * Rn.uniform(.22, .65)                    # a kink
            ang += Rn.gauss(0, .035); st = Rn.uniform(.25, .6); p = (p[0] + math.cos(ang) * st, p[1] + math.sin(ang) * st); pts.append(p); L += st
            if depth < 2 and Rn.random() < .08 and L > 1.2: run(p, ang + Rn.choice((-1, 1)) * Rn.uniform(.5, 1.1), w * .55, depth + 1, Rn.uniform(.8, 2.6))
        q = []
        for a, b in zip(pts, pts[1:]):
            for t in np.linspace(0, 1, 5, endpoint=False): q.append((a[0] + (b[0] - a[0]) * t + Rn.gauss(0, .009), a[1] + (b[1] - a[1]) * t + Rn.gauss(0, .009)))
        S.stroke(q, w, ends=(.0, .3 if depth else .0))
    for k in range(n):
        a0 = 2.2 + k * 2.9 + Rn.uniform(-.3, .3); r0 = R * Rn.uniform(.45, .62); c = (math.cos(a0) * r0, math.sin(a0) * r0); base = Rn.uniform(0, math.tau)
        for j in range(3): run(c, base + j * math.tau / 3 + Rn.uniform(-.4, .4), width * Rn.uniform(.8, 1.15), 0, R * 2.2)
    def arr(c): return np.ndarray((px, c.get_stride()), np.uint8, c.get_data())[:, :px].astype(np.float32) / 255
    return arr(S.line)


def strip(px_w, circ, bands, height, seed=1):
    """Decoration for a turned vessel, unrolled: circ metres round (tiles), height metres up the wall.
    bands: [(y0, height, kind, n, {options})]; kind 'solid' is a washed band, 'rule' a line."""
    s = px_w / circ; h = int(height * s); S = Sheet(px_w, h, s, lambda x, y: (x * s, h - y * s), seed); I = lambda x, y: (x, y)
    for y0, bh, kind, n, kw in bands:
        if kind == 'solid': S.fill([(0, y0), (circ, y0), (circ, y0 + bh), (0, y0 + bh)], kw.get('a', .6))
        elif kind == 'rule': rule(S, I, circ, y0, bh)
        else:
            S.inv = kw.pop('inv', False) if isinstance(kw, dict) else False; band(S, I, circ, y0, bh, kind, n, **kw); S.inv = False
    return S


def to_image(name, d):
    """Density array (row 0 at the top) as a Blender image for the ceramic material's paint input."""
    import bpy
    h, w = d.shape; im = bpy.data.images.new(name, w, h, alpha=False, float_buffer=False, is_data=True)
    im.pixels.foreach_set(np.repeat(d[::-1, :, None], 4, 2).astype(np.float32).ravel()); im.pack(); return im


if __name__ == '__main__':
    import sys
    S = plate(2048); d = S.density()
    Image.fromarray((255 - d * 255).astype(np.uint8)).save(TMP + '/plate_paint.png'); print('ok', d.mean())
