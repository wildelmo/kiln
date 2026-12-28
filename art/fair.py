"""Hits stay fair: compare each baked part's box (which is what the game hits) with the old model's. Flags a part whose box moved or changed size much.
  python3 art/fair.py [species ...]        (needs the old rig dump, ref/species.json, made by tools/dump.mjs)"""
import json, struct, sys, os
import numpy as np
from paths import SHIP, RIG
REF = json.load(open(RIG)); H = SHIP + '/'
names = sys.argv[1:] or ['crab', 'hound', 'cup', 'plate', 'doll', 'lob', 'heron', 'bull', 'giant']
for sp in names:
    f = H + sp + '.kmesh'
    if not os.path.exists(f) or sp not in REF: print(sp, 'missing'); continue
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[4:8])[0]; new = {m['name']: m for m in json.loads(b[8:8 + n])['meshes']}; tris = sum(m['i'] for m in new.values()) // 3; bad = []
    for p in REF[sp]['parts']:
        m = new.get(p['name'])
        if not m: bad.append(p['name'] + ' MISSING'); continue
        o0, o1, n0, n1 = (np.array(x) for x in (p['min'], p['max'], m['min'], m['max'])); so, sn = o1 - o0, n1 - n0; shift = np.abs((n0 + n1) / 2 - (o0 + o1) / 2).max(); vol = (sn.prod() / max(so.prod(), 1e-9)) ** (1 / 3)
        if vol < .78 or vol > 1.45 or shift > max(.06, .28 * so.max()): bad.append('%s size x%.2f shift %.2f (old %s new %s)' % (p['name'], vol, shift, np.round(so, 2).tolist(), np.round(sn, 2).tolist()))
    print('%-6s %6d tris, %2d parts: %s' % (sp, tris, len(new), 'all boxes close to the old ones' if not bad else '')); [print('   ', x) for x in bad]
