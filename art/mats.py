"""Smart materials: one recipe that reacts to the mesh (edges, hollows, painted masks) the way fired clay and glaze do."""
import math
import bpy
from nodes import G, V

COBALT = (.012, .035, .30)
PORCELAIN = (.80, .80, .76)
CREAM = (.78, .72, .60)
TERRA = (.50, .22, .12)
BISQUE = (.74, .66, .54)
GOLD = (1.0, .66, .22)


def new_mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear(); return m, G(nt)


def finish(m, g, ch):
    """Wire a channel dict into a Principled BSDF and remember the channels for baking."""
    nt = m.node_tree
    b = g.n('ShaderNodeBsdfPrincipled'); out = g.n('ShaderNodeOutputMaterial')
    g.set(b.inputs['Base Color'], ch['base']); g.set(b.inputs['Roughness'], ch['rough']); g.set(b.inputs['Metallic'], ch.get('metal', 0.))
    if 'normal' in ch: g.set(b.inputs['Normal'], ch['normal'])
    if 'emit' in ch:
        if 'emit_rgb' in ch: g.set(b.inputs['Emission Color'], ch['emit_rgb']); g.set(b.inputs['Emission Strength'], 1.3)
        else: g.set(b.inputs['Emission Color'], ch.get('emit_col', (1., .35, .05))); g.set(b.inputs['Emission Strength'], ch['emit'] * ch.get('emit_gain', 30.))
    if 'coat' in ch:
        g.set(b.inputs['Coat Weight'], ch['coat']); g.set(b.inputs['Coat Roughness'], ch.get('coat_rough', .05))
    nt.links.new(b.outputs[0], out.inputs[0])
    m['_bsdf'] = b.name; m['_out'] = out.name
    m_ch = {}
    for k, v in ch.items():
        if isinstance(v, V): m_ch[k] = (v.s.node.name, v.s.identifier)
        else: m_ch[k] = v
    CHANNELS[m.name] = m_ch
    return m


CHANNELS = {}


def mesh_maps(g, util, scale=1.0):
    """(wide occlusion, tight occlusion, edge sharpness): from the baked utility image when given, else traced live (slow)."""
    if util is None: return g.ao(.25 * scale, 12), g.ao(.035 * scale, 8), g.edge(.012 * scale, 6)
    nd = g.n('ShaderNodeTexImage', image=util); g.set(nd.inputs[0], g.uv('atlas')); return g.xyz(V(g, nd.outputs[0]))


def ceramic(name, util=None, body=TERRA, glaze=CREAM, glaze_thin=None, glaze_deep=None, paint=None, paint_col=COBALT, paint_uv='paint',
            glaze_attr='glaze', glazed=1.0, drip=.06, drip_scale=9., craze=55., craze_stain=.55, wear=.5, grime=.5, rings=160., gloss=.09,
            gold_attr=None, hot_attr='hot', soot_attr=None, crack=7., crack_seed=0., speck=.5, skin=1., hot_gain=1., scale=1.0, gold_map=None, gold_uv='paint', moss_attr=None, hairline=1., paint_k=(4.6, 3.4, 1.45), worn=0., wet=0.,
            pour_attr=None, pour_k=(5.0, 3.7, 1.5), pour_drip=.07, craze_cover=.55, craze_w=.035, frame=None):
    """body: fired clay colour. glaze: colour at normal thickness; glaze_thin where it runs thin on edges; glaze_deep where it pools.
    paint: image of underglaze brushwork (white = pigment) read through the 'paint' UV. glaze_attr: signed point attribute, >0 is glazed;
    None with glazed=1 means glazed all over, glazed=0 bare clay. scale: multiply all feature sizes (for big scenery).
    pour_attr: signed point attribute, >0 where a second, coloured glaze was poured over the first (it runs down in tears and filters the colour
    under it by pour_k). craze_cover: lower means crazing over more of the surface (.15 is nearly everywhere); craze_w its line width.
    frame: Euler rotation from the part's own axes to the axes it was fired in, for a limb that is modelled in one pose and kept in another
    (glaze runs down the fired Z)."""
    m, g = new_mat(name)
    P = g.coord('Object')
    if frame is not None: P = g.mapping(P, rot=tuple(frame))
    Ps = g.vm('SCALE', P, scale=1. / scale)
    n_big = g.noise(Ps, 2.2, 3, .6)            # 0..1 soft patches
    n_mid = g.noise(Ps, 9., 4, .6)
    n_fine = g.noise(Ps, 60., 3, .6)
    n_grit = g.noise(Ps, 420., 2, .7)
    ao_wide, ao_tight, edge = mesh_maps(g, util, scale)
    edge_w = g.ss(edge * (.6 + .8 * n_mid), .05, .30)            # worn / thin on sharp edges

    # ---- where the glaze lies
    if glaze_attr:
        lvl = g.attr(glaze_attr)
        x, y, z = g.xyz(Ps)
        # runs: a mostly level edge, with a few long rounded tears where the glaze was thick
        vn = g.call('ShaderNodeTexVoronoi', {'Vector': g.vec(x * drip_scale, y * drip_scale, 0.), 'Scale': 1., 'Randomness': 1.}, out=None, feature='F1')
        vd, vc = V(g, vn.outputs['Distance']), V(g, vn.outputs['Color'])
        rnd = g.xyz(vc)[0]
        run = g.m('SQRT', (1 - g.m('POWER', (vd * (1 / .30)).sat(), 2.)).sat(), 0.) * g.m('POWER', g.ss(rnd, .30, 1.), 1.6) * (drip * 26.)   # a tear: straight sides, a round end, a few long ones
        gl = lvl + run + (n_mid - .5) * .30 + (n_fine - .5) * .05
        glz = g.ss(gl, -.04, .04)
        lip = glz * (1 - g.ss(gl, .0, .45))                      # the fat rounded bead where a run stopped
    else:
        glz = g.m('ADD', glazed, 0.); lip = g.m('ADD', 0., 0.)
        gl = g.m('ADD', 1., 0.)
    # chips knock glaze off edges, a few knocks elsewhere
    chip_n = g.noise(Ps, 26., 3, .65)
    chip = g.ss(edge * 1.6 + chip_n * .55 - (1 - wear) * .25, .62, .70)
    knock = g.ss(g.voronoi(Ps, 14., 'F1') * -1. + .16 * wear + (n_big - .5) * .1, .0, .012)
    chip = (chip + knock * .0).sat()
    glz_c = glz * (1 - chip)

    # ---- clay body
    bd = g.mix(n_big, [c * .78 for c in body], [min(1, c * 1.18) for c in body])
    bd = g.mix(g.ss(n_mid, .55, .8) * .35, bd, [min(1, c * 1.5 + .08) for c in body])             # pale scumming
    bd = g.mix((1 - n_grit) * .25 * speck, bd, [c * .45 for c in body])                              # grog
    # ---- glaze colour by thickness: thin on edges, deep in hollows and in the lip of a run
    thick = (.5 + (1 - ao_wide) * .9 + lip * .5 - edge_w * .9 + (n_big - .5) * .5 + (n_fine - .5) * .15).sat()
    gt = glaze_thin or [min(1, c * .55 + .40) for c in glaze]
    gd = glaze_deep or [c * .55 for c in glaze]
    gc = g.ramp(thick, [(.0, gt), (.42, glaze), (1., gd)])
    if paint is not None:
        # cobalt under the glaze absorbs like a filter: thin washes are a clear mid blue, a loaded stroke goes to blue-black
        pv = g.image(paint, g.uv(paint_uv))
        pk = (pv * (.80 + .4 * n_fine) * (.85 + .3 * n_big)).sat()
        tr = g.vec(g.m('POWER', math.exp(-paint_k[0]), pk), g.m('POWER', math.exp(-paint_k[1]), pk), g.m('POWER', math.exp(-paint_k[2]), pk))
        gc = g.vm('MULTIPLY', gc, tr)
    pour = None
    if pour_attr:                                                 # a second glaze poured over the first: a level edge with long tears
        qx, qy, qz = g.xyz(Ps)
        vn2 = g.call('ShaderNodeTexVoronoi', {'Vector': g.vec(qx * drip_scale * 1.3 + 7.7, qy * drip_scale * 1.3 + 3.1, 0.), 'Scale': 1., 'Randomness': 1.}, out=None, feature='F1')
        vd2, vc2 = V(g, vn2.outputs['Distance']), V(g, vn2.outputs['Color']); rnd2 = g.xyz(vc2)[0]
        run2 = g.m('SQRT', (1 - g.m('POWER', (vd2 * (1 / .30)).sat(), 2.)).sat(), 0.) * g.m('POWER', g.ss(rnd2, .05, 1.), 1.25) * (pour_drip * 26.)
        pg = g.attr(pour_attr) + run2 + (n_mid - .5) * .30 + (n_fine - .5) * .05
        pour = g.ss(pg, -.03, .03); plip = pour * (1 - g.ss(pg, .0, .40))
        pk = (pour * (.66 + .5 * n_big) + plip * .45 - edge_w * .55).sat()
        gc = g.vm('MULTIPLY', gc, g.vec(g.m('POWER', math.exp(-pour_k[0]), pk), g.m('POWER', math.exp(-pour_k[1]), pk), g.m('POWER', math.exp(-pour_k[2]), pk)))
    # crazing: a net of hairline cracks in the glaze, stained with age
    cz = g.voronoi(g.vm('ADD', Ps, g.vm('SCALE', g.noise(Ps, 7., 2, .5, out='Color'), scale=.02)), craze, 'DISTANCE_TO_EDGE')
    cz_line = (1 - g.ss(cz, .0, craze_w)) * g.ss(n_mid + n_big * .5, craze_cover, craze_cover + .40)
    gc = g.mix(cz_line * craze_stain, gc, (.16, .11, .07))
    # pinholes and iron spots
    spk = g.ss(g.voronoi(Ps, 240., 'F1'), .10, .04) * g.ss(g.noise(Ps, 40., 2, .5), .58, .7) * speck
    gc = g.mix(spk * .8, gc, (.10, .06, .04))

    base = g.mix(glz_c, bd, gc)
    # ---- structural cracks (mended with gold where gold_attr is set, otherwise dark hairlines)
    cw = g.vm('ADD', g.vm('ADD', Ps, g.vm('SCALE', g.noise(Ps, 2.2, 2, .5, out='Color'), scale=.22)), (crack_seed, crack_seed * 1.7, 0.))
    cw = g.vm('ADD', cw, g.vm('SCALE', g.noise(Ps, 30., 2, .6, out='Color'), scale=.012))
    ck0 = g.voronoi(cw, crack, 'DISTANCE_TO_EDGE')
    keep = g.ss(g.noise(g.vm('ADD', Ps, (3.1 + crack_seed, 0., 7.7)), crack * .22, 2, .5), .50, .62)      # most of the net is not there
    ck = ck0 + (1 - keep) * .5
    ck_line = (1 - g.ss(ck, .003, .011 + .010 * n_mid))
    gold = None
    if gold_attr:
        gold = ck_line * g.ss(g.attr(gold_attr) + (n_big - .5) * .6, .35, .55)
        base = g.mix(gold, base, GOLD)
    else:
        base = g.mix((1 - g.ss(ck, .0, .006)) * .6 * hairline, base, (.08, .06, .05))
    if gold_map is not None:
        gm = g.ss(g.image(gold_map, g.uv(gold_uv)) + (n_fine - .5) * .25, .35, .6)
        gold = gm if gold is None else gold.max(gm); base = g.mix(gm, base, GOLD)
    # ---- age: dirt in hollows, soot
    dirt = ((1 - ao_tight) * 1.4 + (1 - ao_wide) * .5 + (n_mid - .5) * .5).sat() * grime
    base = g.mix(dirt * .75, base, (.11, .085, .06))
    moss = None
    if moss_attr:                                                 # sea growth and weather: green-black slime where the water reaches, lichen above
        moss = g.ss(g.attr(moss_attr) + (n_mid - .5) * .9 + (n_fine - .5) * .25, .35, .75)
        base = g.mix(moss * .92, base, g.mix(n_big, (.035, .06, .025), (.09, .10, .035)))
    soot = None
    if soot_attr:
        soot = (g.attr(soot_attr) * (.6 + .8 * n_mid)).sat()
        base = g.mix(soot * .92, base, (.018, .015, .013))
    # ---- gloss
    rg = gloss + g.ss(n_mid, .45, .8) * .10 + dirt * .45 + cz_line * .15
    if worn:                                                      # walked dull in broad patches, still bright where feet do not go
        rg = rg + g.ss(n_big * .65 + n_mid * .35, .36, .60) * worn
    pud = None
    if wet:                                                       # standing water in the low places: a mirror, and the glaze darker under it
        pud = g.ss(g.noise(g.vm('ADD', Ps, (11.3, 4.1, 0.)), 1.15, 3, .5), .60, .635) * wet
        rg = g.lerp(pud, rg, .025); base = g.mix(pud * .22, base, (.02, .03, .04))
    rb = .78 + (n_fine - .5) * .2
    rough = g.lerp(glz_c, rb, rg)
    if soot is not None: rough = g.lerp(soot, rough, .85)
    if moss is not None: rough = g.lerp(moss, rough, .55 + n_fine * .3)
    metal = 0.
    if gold is not None: rough = g.lerp(gold, rough, .28 + n_fine * .12); metal = gold
    # ---- relief (metres)
    z = g.xyz(Ps)[2]
    ring = g.wave(g.vec(0., 0., z), rings / 6.283, .6, 2, 1.5) - .5
    h = glz * .0007 + lip * .0012 - cz_line * .00025 * glz_c - chip * glz * .0012 + ring * .0006 * (1 - glz * .75) + (n_grit - .5) * .0003 * (1 - glz_c) + (n_mid - .5) * .0012 - ck_line * .0012
    if gold is not None: h = h + gold * .0022
    if pour is not None: h = h + pour * .0005 + plip * .0011
    if pud is not None: h = h * (1 - pud)
    ch = dict(base=base, rough=rough, metal=metal, normal=g.bump(h * scale, 1., 1.), height=h, ao=ao_wide, crack=g.ss(ck0, 0., .22), skin=skin)
    if hot_attr:
        hot = (g.attr(hot_attr) * hot_gain * (.55 + .9 * n_mid)).sat()
        ch['emit'] = hot; ch['base'] = g.mix(g.ss(hot, 0., .5) * .85, base, (.05, .02, .01)); ch['rough'] = g.lerp(g.ss(hot, 0., .4), rough, .9)
    return finish(m, g, ch)


def lava(name, util=None, crust=.45, scale=1.0, gain=1.0):
    """Molten core. Not a net of even cells (that read as a giraffe's hide): open melt that runs in bright streams, rafts of dark clinker
    drifting on it, big where they have cooled longest and shattered small along their hot edges. crust 0..1+ is how much of it has skinned over."""
    m, g = new_mat(name); P = g.vm('SCALE', g.coord('Object'), scale=1. / scale)
    w = g.vm('ADD', P, g.vm('SCALE', g.noise(P, 2.6, 3, .6, out='Color'), scale=.42))
    big = g.noise(P, 2.1, 3, .55); n = g.noise(P, 18., 4, .6); f = g.noise(w, 6.5, 4, .62)
    t = .80 - .50 * crust
    raft = g.ss(big, t - .07, t + .07)                                                # 1 where clinker has formed
    c1 = g.voronoi(w, 5.2, 'DISTANCE_TO_EDGE'); c2 = g.voronoi(w, 12.5, 'DISTANCE_TO_EDGE')
    small = 1 - g.ss(big, t + .02, t + .22)                                           # rafts break up small near open melt
    edge = g.m('MINIMUM', c1, g.lerp(small, 1., c2 * 2.3))
    wide = .35 + 1.3 * g.ss(f, .35, .75)                                              # a crack is a hair here and a gash there
    plate = g.ss(edge + (n - .5) * .05, .006 * wide, .05 * wide) * raft               # 1 on a cooled plate, 0 in a crack or in open melt
    melt = (.56 + .46 * g.ss(f, .30, .72)) * (1 - .22 * raft)                         # streams of hotter and cooler melt; cracks in thick crust run a little cooler
    under = .012 + .05 * n * n + .30 * (1 - g.ss(edge, 0., .16 * wide)) * (1 - g.ss(edge, 0., .16 * wide))   # clinker is black, and glows only beside a crack
    heat = g.lerp(plate, melt, under).sat() * gain
    base = g.mix(plate, (.25, .05, .01), (.035, .028, .025))
    ch = dict(base=base, rough=g.lerp(plate, .35, .9), metal=0., emit=heat, skin=0., normal=g.bump(plate * .004 * scale, 1., 1.), ao=g.m('ADD', 1., 0.), crack=g.m('ADD', 1., 0.), height=plate * .004)
    # preview only: the game's own colour ramp, so a test render shows the fire as the headset will
    c = g.mix(g.ss(heat, 0., .45), (.10, .008, .002), (1.5, .13, .008)); c = g.mix(g.ss(heat, .38, .75), c, (4.6, 1.15, .10)); c = g.mix(g.ss(heat, .75, 1.), c, (8., 4.6, 1.5))
    ch['emit_rgb'] = c
    return finish(m, g, ch)


def simple(name, util=None, base=(.5, .5, .5), rough=.6, metal=0., bump_scale=40., bump_amt=.0004, grime=.4, wear=.4, scale=1.0, emit=None):
    """Metal fittings, rope, cork, leather: one colour with dirt in the hollows and polish on the edges."""
    m, g = new_mat(name); P = g.vm('SCALE', g.coord('Object'), scale=1. / scale)
    n1 = g.noise(P, 5., 4, .6); n2 = g.noise(P, bump_scale, 3, .6); aw, ao, ed = mesh_maps(g, util, scale); edge = g.ss(ed * (.5 + n1), .08, .3)
    b = g.mix(n1, [c * .75 for c in base], [min(1, c * 1.15) for c in base])
    dirt = ((1 - ao) * 1.5 + (n1 - .5) * .4).sat() * grime
    b = g.mix(dirt * .8, b, (.07, .055, .04))
    b = g.mix(edge * wear * .6, b, [min(1, c * 1.5 + .05) for c in base])
    r = rough + dirt * .3 - edge * wear * .15 + (n2 - .5) * .15
    ch = dict(base=b, rough=r, metal=metal, normal=g.bump((n2 - .5) * bump_amt * scale, 1., 1.), ao=aw, crack=g.m('ADD', 1., 0.), height=(n2 - .5) * bump_amt, skin=0.)
    if emit is not None: ch['emit'] = g.m('ADD', emit, 0.)
    return finish(m, g, ch)


def leather(name, util=None, base=(.135, .075, .042), rough=.5, grain=75., grime=.6, wear=.7, scale=1.0, dark_attr=None):
    """Tanned hide: pebbled grain broken by wrinkles, dirt dark in the furrows and creases, the high places rubbed pale and polished."""
    m, g = new_mat(name); P = g.vm('SCALE', g.coord('Object'), scale=1. / scale)
    n1 = g.noise(P, 4., 4, .6); n3 = g.noise(P, 26., 3, .65); aw, ao, ed = mesh_maps(g, util, scale)
    Pw = g.vm('ADD', P, g.vm('SCALE', g.noise(P, 9., 2, .5, out='Color'), scale=.02))            # the grain follows the stretch of the hide
    peb = g.ss(g.voronoi(Pw, grain, feature='DISTANCE_TO_EDGE'), .0, .22)                       # 0 in the furrows between pebbles
    wr = (1 - g.ss((g.noise(P, 11., 2, .5) - .5).abs(), .0, .016)) * g.ss(n1, .35, .6)                    # a few long creases, where the hide folds
    h = peb * .55 + (n3 - .5) * .5 - wr * 1.6
    edge = g.ss(ed * (.5 + n1), .06, .28); scuff = g.ss(n1 * .55 + n3 * .45 + edge * .6, .52, .74) * wear
    b = g.mix(n1, [c * .68 for c in base], [min(1, c * 1.28) for c in base])
    b = g.mix(((1 - peb) * .28 + wr * .5).sat(), b, [c * .3 for c in base])
    dirt = ((1 - ao) * 1.6 + (n1 - .5) * .4).sat() * grime; b = g.mix(dirt * .8, b, (.035, .028, .022))
    b = g.mix(scuff * .5, b, [min(1, c * 2.2 + .07) for c in base])
    r = rough + dirt * .3 - scuff * .2 + (1 - peb) * .15
    if dark_attr: dk = g.attr(dark_attr); b = g.mix(dk * .72, b, [c * .36 for c in base]); r = r + dk * .1      # the side that grips: blackened
    k = scale / grain * .12
    ch = dict(base=b, rough=r, metal=0., normal=g.bump(h * k, 1., 1.), ao=aw, crack=g.m('ADD', 1., 0.), height=(peb - .5) * k, skin=0.)
    return finish(m, g, ch)


def rope(name, util=None, base=(.40, .31, .19), strands=3., pitch=.16, radius=.065, moss_attr=None):
    """Laid rope: three strands twisted round each other, fuzzed and salt-bleached on top, dark between the strands."""
    m, g = new_mat(name); u, v, _ = g.xyz(g.uv('paint')); P = g.coord('Object')
    ph = u * strands + v / pitch; s1 = g.m('SINE', ph * 3.14159, 0.).abs()                       # 0 in the grooves, 1 on the strand crowns
    yarn = g.m('SINE', (u * strands * 7. - v / pitch * 5.) * 3.14159, 0.).abs()
    n1 = g.noise(P, 6., 3, .6); n2 = g.noise(P, 140., 2, .6); aw, ao, ed = mesh_maps(g, util, 1.)
    b = g.mix(n1, [c * .7 for c in base], [min(1, c * 1.25) for c in base]); b = g.mix((1 - s1) * .75, b, [c * .22 for c in base])
    b = g.mix(g.ss(s1 * (.6 + .8 * n1), .75, 1.) * .35, b, (.62, .56, .44)); b = g.mix((1 - yarn) * .25, b, [c * .5 for c in base])
    rough = .92
    if moss_attr:
        ms = g.ss(g.attr(moss_attr) + (n1 - .5) * .8, .35, .7); b = g.mix(ms * .9, b, (.04, .07, .03)); rough = g.lerp(ms, .92, .6)
    h = s1 ** .6 * radius * .30 + yarn * radius * .035 + (n2 - .5) * radius * .03
    ch = dict(base=b, rough=rough, metal=0., normal=g.bump(h, 1., 1.), ao=aw, crack=g.m('ADD', 1., 0.), height=h, skin=0.)
    return finish(m, g, ch)


def sand(name):
    m, g = new_mat(name); ch = dict(base=g.mix(g.noise(g.coord('Object'), .5, 3, .6), (.10, .12, .10), (.16, .17, .14)), rough=.9, metal=0.)
    return finish(m, g, ch)
