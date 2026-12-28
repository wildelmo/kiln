"""Panoramas to cube maps, in the game's axes and WebGL's face layout, plus the pre-blurred HDR cube the shaders light with."""
import json, struct, os, math
import numpy as np

FACES = ['px', 'nx', 'py', 'ny', 'pz', 'nz']


def face_dirs(n):
    """Unit directions (game axes: x right, y up, z toward the player) for every texel of the six faces, WebGL convention. Shape (6, n, n, 3)."""
    t = (np.arange(n) + .5) / n * 2 - 1; s, tt = np.meshgrid(t, t); o = np.ones_like(s); out = []
    for f in range(6):
        d = [(o, -tt, -s), (-o, -tt, s), (s, o, tt), (s, -o, -tt), (s, -tt, o), (-s, -tt, -o)][f]
        v = np.stack(d, -1); out.append(v / np.linalg.norm(v, axis=-1, keepdims=True))
    return np.stack(out)


def texel_solid_angle(n):
    t = (np.arange(n) + .5) / n * 2 - 1; s, tt = np.meshgrid(t, t); w = 1 / (s * s + tt * tt + 1) ** 1.5; return w * (4. / (n * n))


def sample_pano(pano, d):
    """Bilinear lookup of an equirectangular image (row 0 = up, column centre = straight ahead = game -z) by game-axis directions."""
    h, w = pano.shape[:2]; az = np.arctan2(d[..., 0], -d[..., 2]); el = np.arcsin(np.clip(d[..., 1], -1, 1))
    x = (az / math.tau + .5) * w - .5; y = (.5 - el / math.pi) * h - .5
    x0 = np.floor(x).astype(int); y0 = np.clip(np.floor(y).astype(int), 0, h - 1); fx = (x - x0)[..., None]; fy = np.clip(y - y0, 0, 1)[..., None]; y1 = np.clip(y0 + 1, 0, h - 1)
    a = pano[y0, x0 % w]; b = pano[y0, (x0 + 1) % w]; c = pano[y1, x0 % w]; e = pano[y1, (x0 + 1) % w]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + e * fx) * fy


def pano_to_cube(pano, n, ss=2):
    """(6, n, n, C), box-filtered from ss x ss samples per texel."""
    c = sample_pano(pano, face_dirs(n * ss)); return c.reshape(6, n, ss, n, ss, -1).mean((2, 4))


def prefilter(pano, size=128, levels=8, spec_levels=6, clamp=40.):
    """Mip chain for image-based light: level l < spec_levels is blurred for roughness l / (spec_levels - 1); the rest hold
    cosine-weighted irradiance (divided by pi, so albedo * value is the diffuse light)."""
    src_n = 64; src = np.minimum(pano_to_cube(pano[..., :3], src_n, 2), clamp); sd = face_dirs(src_n).reshape(-1, 3).astype(np.float32); sw = np.tile(texel_solid_angle(src_n).reshape(-1), 6).astype(np.float32)
    sc = src.reshape(-1, 3).astype(np.float32); out = []
    for l in range(levels):
        n = size >> l
        if l == 0: out.append(np.minimum(pano_to_cube(pano[..., :3], n, 2), clamp)); continue
        dd = face_dirs(n).reshape(-1, 3).astype(np.float32); res = np.empty((len(dd), 3), np.float32)
        if l < spec_levels:
            a = (l / (spec_levels - 1)) ** 2; p = max(.25, (2 / (a * a) - 2) / 4)
        for i in range(0, len(dd), 1024):
            cs = np.maximum(dd[i:i + 1024] @ sd.T, 0)
            w = (cs ** p if l < spec_levels else cs) * sw
            res[i:i + 1024] = (w @ sc) / (w.sum(1, keepdims=True) if l < spec_levels else math.pi)
        out.append(res.reshape(6, n, n, 3))
    return out


def write_kenv(path, levels, meta=None):
    """Header JSON, then for each level and face RGBA half floats."""
    head = json.dumps({'size': levels[0].shape[1], 'levels': len(levels), 'meta': meta or {}}).encode(); head += b' ' * (-len(head) % 4)
    with open(path, 'wb') as f:
        f.write(b'KENV'); f.write(struct.pack('<I', len(head))); f.write(head)
        for L in levels:
            a = np.concatenate([L, np.ones(L.shape[:3] + (1,), L.dtype)], -1).astype(np.float16); f.write(a.tobytes())
    print('  kenv', os.path.basename(path), os.path.getsize(path) // 1024, 'KB')


def write_cube_ktx(basisu, faces_png, out, srgb=True):
    import subprocess
    args = [basisu, '-ktx2', '-tex_type', 'cubemap', '-mipmap', '-uastc', '-uastc_level', '2', '-uastc_rdo_l', '1.5', '-output_file', out] + ([] if srgb else ['-linear']) + ['-mip_srgb' if srgb else '-mip_linear'] + faces_png
    r = subprocess.run(args, capture_output=True, text=True)
    print('  cube ktx', os.path.basename(out), os.path.getsize(out) // 1024 if os.path.exists(out) else r.stdout[-300:] + r.stderr[-300:], 'KB')
