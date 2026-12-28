"""What the player holds: the pistol, the blunderbuss, the boomerang, and the prize jar.
Porcelain barrels painted in cobalt, gilt-bronze mounts, a walnut grip bound in cord, a lantern cage for the molten glass that is the ammunition.
Barrels point along game -Z (Blender +Y); sizes and the glass seats match the old guns so nothing in the game moves."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import mats, paint as brush
from bake import Baker
from creature import strap

reset(48); B = Baker('gear', 2048 if '--final' in sys.argv else 1024); U = B.util; K = .12
m_brass = mats.simple('brass', U, base=(.80, .56, .20), rough=.28, metal=1., bump_scale=300., bump_amt=.00006, grime=.75, wear=.7, scale=K)
m_iron = mats.simple('iron', U, base=(.10, .095, .09), rough=.5, metal=1., bump_scale=500., bump_amt=.0002, grime=.6, wear=.8, scale=K)
m_wood = mats.simple('wood', U, base=(.16, .085, .045), rough=.48, bump_scale=160., bump_amt=.0002, grime=.5, wear=.6, scale=K)
m_cord = mats.rope('cord', U, base=(.42, .33, .20), strands=3, pitch=.012, radius=.0016, moss_attr=None) if hasattr(mats, 'rope') else m_wood
m_bore = mats.simple('bore', U, base=(.02, .015, .012), rough=.95, grime=.2, wear=.1, scale=K)
m_ember = mats.lava('g_ember', U, crust=.95, scale=.03, gain=.8)
m_brk = mats.ceramic('g_break', U, body=(.60, .52, .44), glaze_attr=None, glazed=0., rings=0., grime=.3, hot_attr=None, skin=0., speck=1., scale=K)
def porcelain(name, img, glaze=(.80, .81, .78), **kw):
    a = dict(body=(.58, .50, .42), glaze=glaze, paint=img, glaze_attr=None, glazed=1., hot_attr=None, rings=0., scale=K, craze=75., craze_cover=.30, craze_stain=.7, craze_w=.03, grime=.65, wear=.7, gold_attr='gold', skin=0., crack=5., paint_k=(5.6, 4.1, 1.6)); a.update(kw)
    return mats.ceramic(name, U, **a)
def along(o): xf(o, rot=(-math.pi / 2, 0, 0)); apply_xf(o); return o            # a turned form stood on end -> lying along the barrel, top to the muzzle
def ring(r, z, h, n=28, w=.0022): o = lathe('ring', [(r - .0008, z - h / 2), (r + w * .8, z - h * .42), (r + w, z), (r + w * .8, z + h * .42), (r - .0008, z + h / 2)], n); o.data.materials.append(m_brass); return o
def ball(r, loc, m, scale=(1, 1, 1), sub=2): o = blob('ball', r, sub, 0, 1, 0, loc=loc, scale=scale); smooth(o); o.data.materials.append(m); return o


def cage(y, z, r):
    """Seat and lantern cage for a ball of molten glass of radius r whose foot is at height z."""
    c = Vector((0, y, z + r * .96)); parts = []
    cup = lathe('cup', [(r * .50, -.012), (r * .62, -.010), (r * .82, -.004), (r * .72, .003), (r * .86, .009), (r * .80, .011)], 20, smooth_n=10); move(cup, (0, y, z)); cup.data.materials.append(m_brass); parts.append(cup)
    for k in range(4):
        ph = math.pi / 4 + k * math.pi / 2; R = r * 1.07
        pts = [(c.x + R * math.sin(t) * math.cos(ph), c.y + R * math.sin(t) * math.sin(ph), c.z - R * math.cos(t), .0028 - .0008 * (t / 2.9)) for t in np.linspace(.62, 2.92, 7)]
        t = tube('claw', pts, seg=6, sub=14); t.data.materials.append(m_brass); parts.append(t)
    cap = lathe('cap', [(r * .30, -.004), (r * .36, 0), (r * .30, .005), (r * .16, .008), (r * .18, .013), (r * .08, .017), (0, .018)], 12, smooth_n=10); move(cap, (0, y, c.z + r * 1.03)); cap.data.materials.append(m_brass); parts.append(cap)
    return parts


def grip(y, z0, tilt=.42, L=.118):
    """Walnut, swelling to the butt, bound with cord where the fingers close, a brass cap on the end."""
    d = Vector((0, -math.sin(tilt), -math.cos(tilt))); p = lambda t, r: (0, y + d.y * t, z0 + d.z * t, r)
    w = tube('gripw', [p(-.012, .020), p(.02, .0195), p(.06, .0205), p(.095, .0235), p(L, .0225)], seg=14, sub=18, flat=.74); w.data.materials.append(m_wood)
    cd = tube('gripc', [p(.028, .0212), p(.05, .0218), p(.078, .0232)], seg=14, sub=10, flat=.76, cap=False); cd.data.materials.append(m_cord); uv_mul(cd, 'paint', 1, 1)
    cap = ball(.024, (0, y + d.y * (L + .004), z0 + d.z * (L + .004)), m_brass, scale=(.78, 1, .62)); return [w, cd, cap]


def guard(y, z):
    a = tube('guard', [(0, y + .050, z + .004, .0042), (0, y + .044, z - .034, .0042), (0, y + .004, z - .045, .0042), (0, y - .034, z - .032, .0042), (0, y - .040, z - .010, .0040)], seg=8, sub=20); a.data.materials.append(m_brass)
    t = tube('trig', [(0, y + .008, z + .002, .0040), (0, y + .012, z - .016, .0036), (0, y + .006, z - .030, .0028)], seg=6, sub=8, flat=.6); t.data.materials.append(m_iron); return [a, t]


def pistol():
    Lb = .26
    img = brush.to_image('pistol_p', brush.strip(1024, TAU * .032, [(.030, .012, 'solid', 0, dict(a=.85)), (.048, .0012, 'rule', 0, {}), (.090, .0012, 'rule', 0, {}), (.096, .078, 'scroll', 2, dict(lw=.0015, seed=7)), (.180, .0012, 'rule', 0, {}),
                                                                   (.186, .030, 'lappets', 8, dict(lw=.0011)), (.222, .010, 'solid', 0, dict(a=.85))], Lb, seed=4).density())
    b = lathe('barrel', [(0, -.046), (.012, -.046), (.021, -.038), (.028, -.024), (.0315, -.010), (.032, .03), (.0312, .08), (.0288, .13), (.0262, .165), (.0268, .176), (.0305, .186), (.0318, .192), (.0290, .1975), (.0225, .1975), (.0195, .185), (.0, .12)],
              32, smooth_n=44, uv_scale=1 / Lb); b.data.materials.append(porcelain('pistol_b', img, crack_seed=2.)); b.data.materials.append(m_bore)
    for p in b.data.polygons:
        if all(math.hypot(b.data.vertices[v].co.x, b.data.vertices[v].co.y) < .0228 and b.data.vertices[v].co.z > .11 for v in p.vertices): p.material_index = 1
    parts = [b, ring(.0318, -.012, .012), ring(.0322, .050, .008), ring(.0270, .172, .006), ball(.0045, (0, .0345, .184), m_brass), ring(.0205, -.0395, .007, 24, .003)]
    for o in parts: along(o); move(o, (0, 0, .012))
    parts.append(ball(.0125, (0, -.0495, .012), m_brass, scale=(1, .5, 1)))                       # the breech, as the hand that holds it sees it: a gilt boss in a collar,
    parts.append(ball(.0042, (0, -.056, .012), m_brass))                                          # a bead at its centre,
    for sx in (-1, 1): parts.append(ball(.0038, (sx * .0062, -.020, .0455), m_brass, scale=(.7, 1.6, 1.2)))   # and the two ears of the back sight
    paint(b, 'gold', lambda p, n: 1. if math.sin(math.atan2(p.x, p.z) * 2 + 1) > .2 else 0.)
    for sx in (-1, 1):                                                                           # lock plates; the right one carries a pan with a live coal
        pl = lathe('lock', [(.015, 0), (.015, .004), (.011, .0065), (.004, .0075), (0, .0075)], 14); xf(pl, rot=(0, sx * math.pi / 2, 0)); apply_xf(pl); move(pl, (sx * .031, -.004, .012)); pl.data.materials.append(m_brass); parts.append(pl)
    pan = lathe('pan', [(.004, 0), (.011, .001), (.012, .006), (.010, .006), (.008, .003), (0, .003)], 12); move(pan, (.034, .022, .020)); pan.data.materials.append(m_iron); parts.append(pan)
    parts.append(ball(.0075, (.034, .022, .0245), m_ember, scale=(1, 1, .6)))
    parts += cage(.015, .046, .034) + grip(-.042, -.016) + guard(.004, -.016)
    o = join(parts, 'pistol'); return o


def buster():
    Lb = .50
    img = brush.to_image('buster_p', brush.strip(1024, TAU * .05, [(.0, .33, 'solid', 0, dict(a=.92)), (.045, .0016, 'rule', 0, dict()), (.085, .14, 'scroll', 2, dict(lw=.0022, seed=11, inv=True)), (.335, .002, 'rule', 0, {}),
                                                                 (.345, .075, 'lappets', 10, dict(lw=.0016)), (.430, .03, 'solid', 0, dict(a=.9))], Lb, seed=6).density())
    b = lathe('bbarrel', [(0, -.078), (.014, -.078), (.024, -.066), (.031, -.045), (.0345, -.02), (.0355, .10), (.0355, .21), (.040, .275), (.054, .335), (.072, .378), (.0765, .388), (.0735, .394), (.066, .388), (.05, .34), (.030, .26), (0, .18)],
              36, smooth_n=46, uv_scale=1 / Lb); b.data.materials.append(porcelain('buster_b', img, crack_seed=5.)); b.data.materials.append(m_bore)
    for p in b.data.polygons:
        if all(math.hypot(b.data.vertices[v].co.x, b.data.vertices[v].co.y) < .067 and b.data.vertices[v].co.z > .17 and p.normal.z > -.2 and math.hypot(b.data.vertices[v].co.x, b.data.vertices[v].co.y) < .0001 + .3 * (b.data.vertices[v].co.z - .17) + .0 or (b.data.vertices[v].co.z < .3 and b.data.vertices[v].co.z > .17 and math.hypot(b.data.vertices[v].co.x, b.data.vertices[v].co.y) < .032) for v in p.vertices): p.material_index = 1
    parts = [b, ring(.0358, -.035, .010), ring(.0362, .035, .008), ring(.0362, .10, .008), ring(.0362, .165, .008), ring(.0368, .232, .010), ring(.0755, .386, .011, 36, .003)]
    for o in parts: along(o); move(o, (0, 0, .012))
    paint(b, 'gold', lambda p, n: 1. if math.sin(math.atan2(p.x, p.z) * 3) > .3 else 0.)
    for yy in (.156, .088, .02): parts += cage(yy, .048, .025)
    parts += grip(-.068, -.018) + guard(-.018, -.020)
    fe = tube('fore', [(0, .070, -.036, .021), (0, .13, -.036, .0225), (0, .19, -.034, .019)], seg=14, sub=12, flat=.9); fe.data.materials.append(m_wood); parts.append(fe)
    for yy in (.075, .185): r = lathe('fband', [(.0225, -.005), (.0245, -.004), (.0245, .004), (.0225, .005)], 18); along(r); move(r, (0, yy, -.036)); r.data.materials.append(m_brass); parts.append(r)
    parts.append(ball(.022, (0, -.082, .012), m_brass, scale=(1, .7, 1)))
    return join(parts, 'buster')


def rang():
    """A sherd from the rim of a great dish, ground to an edge, the old break across it mended in gold."""
    L = .50
    img = brush.to_image('rang_p', brush.strip(1024, .16, [(.02, .03, 'solid', 0, dict(a=.85)), (.058, .002, 'rule', 0, {}), (.07, .15, 'scales', 3, dict(rows=5, lw=.0022)), (.228, .002, 'rule', 0, {}), (.24, .02, 'solid', 0, dict(a=.6)),
                                                          (.27, .002, 'rule', 0, {}), (.28, .15, 'scales', 3, dict(rows=5, lw=.0022)), (.438, .002, 'rule', 0, {}), (.45, .03, 'solid', 0, dict(a=.85))], L, seed=8).density())
    lens = lambda a, t: 1 - .55 * abs(math.sin(a)) ** 1.5 * 0 + 0 * t                                                                    # the flattening does the work; edges stay round enough to hold
    o = tube('rang', [(-.200, -.100, 0, .014), (-.150, -.070, 0, .030), (-.075, -.012, 0, .037), (0, .028, 0, .040), (.075, -.012, 0, .037), (.150, -.070, 0, .030), (.200, -.100, 0, .014)], seg=14, sub=44, flat=.24)
    uv_mul(o, 'paint', 1, 1 / L); o.data.materials.append(porcelain('rang_b', img, crack=3.2, crack_seed=7., wear=.9)); o.data.materials.append(m_brk)
    c = blob('c', .016, 2, .4, 50., 3, loc=(.118, -.062, .0)); c.data.materials.append(m_brk); boolean(o, c)
    paint(o, 'gold', lambda p, n: 1.)
    parts = [o]
    for sx in (-1, 1):
        r = tube('ferrule', [(sx * .165, -.083, 0, .0262), (sx * .150, -.070, 0, .0312), (sx * .137, -.058, 0, .0335)], seg=14, sub=4, flat=.30, cap=False); r.data.materials.append(m_brass); parts.append(r)
    return join(parts, 'rang')


def jar():
    """The prize: a little honey-glazed jar, lid tied down with cord."""
    img = None
    m = mats.ceramic('jar_b', U, body=(.58, .46, .34), glaze=(.62, .30, .035), glaze_thin=(.80, .60, .22), glaze_deep=(.30, .10, .01), glaze_attr='glaze', hot_attr=None, rings=120., scale=K * 2, craze=40., craze_stain=.4, grime=.5, wear=.7, drip=.05, skin=1., crack=6.)
    o = lathe('jarb', [(0, -.16), (.066, -.16), (.074, -.148), (.062, -.132), (.118, -.05), (.134, .03), (.102, .10), (.058, .128), (.056, .15), (.074, .166), (.070, .176), (.05, .178), (.0, .176)], 28, smooth_n=30); o.data.materials.append(m)
    paint(o, 'glaze', lambda p, n: (p.z + .125 + .012 * math.sin(math.atan2(p.x, p.y) * 5)) / .02)
    lid = lathe('jarl', [(.078, .172), (.080, .180), (.060, .196), (.024, .204), (.020, .214), (.030, .226), (.0, .232)], 20, smooth_n=14); lid.data.materials.append(m_wood)
    cd = [lathe('jc', [(.057, .140 - .002), (.0595, .140), (.057, .140 + .002)], 20)]
    for k in range(4): a = k * math.pi / 2 + .4; t = tube('jt', [(math.sin(a) * .058, math.cos(a) * .058, .14, .0022), (math.sin(a) * .078, math.cos(a) * .078, .17, .0022), (math.sin(a) * .05, math.cos(a) * .05, .20, .0022), (0, 0, .212, .0022)], seg=5, sub=10); cd.append(t)
    for q in cd: q.data.materials.append(m_cord)
    hs = []
    for sx in (-1, 1): h = tube('jh', [(sx * .060, 0, .135, .011), (sx * .135, 0, .125, .0125), (sx * .160, 0, .06, .0125), (sx * .128, 0, .005, .011)], seg=10, sub=12, flat=1.3, shape=strap); h.data.materials.append(m); paint(h, 'glaze', lambda p, n: 1.); hs.append(h)
    o = join([o, lid] + cd + hs, 'jar'); xf(o, rot=(math.pi / 2, 0, 0)); apply_xf(o); xf(o, rot=(-math.pi / 2, 0, 0)); apply_xf(o); return o


objs = [pistol(), buster(), rang(), jar()]
for o in objs:
    for nm in ('gold', 'glaze'):
        if nm not in o.data.attributes: paint(o, nm, lambda p, n: 1. if nm == 'glaze' else 0.)
    smooth(o, math.radians(48)); triangulate(o)
print('gear tris', {o.name: tris(o) for o in objs})
def look(sp):
    pos = {'pistol': (-.25, 0, 0), 'buster': (0, -.1, 0), 'rang': (.32, 0, 0), 'jar': (.32, .3, 0)}
    for o in objs: o.location = pos[o.name]
    objs[3].rotation_euler = (0, 0, 0)
    studio(); camera((-.05, -.75, .42), (.03, .08, 0), 50); render(TMP + '/gear_a.png', sp)
if '--look' in sys.argv: B.neutral(); look(24)
else:
    B.unwrap(objs, angle=66., weights={'pistol': 1.3, 'buster': 1.1, 'rang': 1., 'jar': .8}); B.bake_util(objs, scale=K); B.bake(objs, 4); B.save(SHIP)
    export_kmesh(SHIP + '/gear.kmesh', objs); B.preview(objs); look(48)
