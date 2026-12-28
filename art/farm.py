"""Render farm: run on a machine with a graphics card and leave it going.

Every minute it pulls this branch and runs any new line of art/farm/jobs.txt, one at a time:

    <id> <script under art/> [arguments]      e.g.   7 harbour/build.py --final
    <id> ship                                  commit and push the baked files in assets/h
    <id> stop                                  leave the loop

After each job it pushes the end of the job's log (art/farm/log/<id>.txt) and small copies of any preview pictures the job wrote
(art/farm/out/). Baked assets stay on the machine until a ship job, so trial runs do not swell the repository.
It only ever pushes to the branch it is on, and exits by itself after eight hours without work.

    KILN_DEVICE=OPTIX python -u art/farm.py           (KILN_BLENDER=<blender executable> runs scripts as blender -b -P instead)
"""
import os, re, subprocess, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paths import ART, REPO, TMP

JOBS = os.path.join(ART, 'farm', 'jobs.txt'); LOG = os.path.join(ART, 'farm', 'log'); OUTP = os.path.join(ART, 'farm', 'out'); DONE = os.path.join(REPO, '.farm_done')
IDLE_HOURS = 8; JOB_HOURS = 4


def git(*a):
    r = subprocess.run(['git', *a], cwd=REPO, capture_output=True, text=True); return r.returncode, (r.stdout + r.stderr).strip()


def branch(): return git('rev-parse', '--abbrev-ref', 'HEAD')[1]


def sync():
    """Bring in whatever was pushed; our own commits (logs, previews, shipped files) ride on top."""
    c, o = git('pull', '--rebase', '--autostash', 'origin', branch())
    if c: print('pull failed:', o[-300:], flush=True); git('rebase', '--abort')
    return c == 0


def push(msg, *paths):
    git('add', '-f', *paths)
    if git('diff', '--cached', '--quiet')[0] == 0: return
    git('commit', '-m', msg)
    for k in range(5):
        sync(); c, o = git('push', 'origin', 'HEAD:' + branch())
        if c == 0: return
        print('push failed, retrying:', o[-200:], flush=True); time.sleep(5 * 2 ** k)


def jobs():
    out = []
    if not os.path.exists(JOBS): return out
    for ln in open(JOBS, encoding='utf-8'):
        p = ln.split('#')[0].split()
        if len(p) >= 2 and p[0].isdigit(): out.append((int(p[0]), p[1], p[2:]))
    return out


def done():
    return {int(x) for x in open(DONE).read().split()} if os.path.exists(DONE) else set()


def previews(jid, since):
    """Small JPEG copies of the pictures a job left in the scratch folder."""
    from PIL import Image
    os.makedirs(OUTP, exist_ok=True); made = []
    for f in sorted(os.listdir(TMP)):
        p = os.path.join(TMP, f)
        if not f.lower().endswith('.png') or os.path.getmtime(p) < since or re.match(r'^(sky_[a-z]{2}|band[01]|.*_[cnml]|.*_(col|nor|mat|light|util).*)\.png$', f): continue
        try:
            im = Image.open(p).convert('RGB'); k = min(1., 1600 / im.width)
            if k < 1: im = im.resize((int(im.width * k), int(im.height * k)), Image.LANCZOS)
            q = os.path.join(OUTP, '%d_%s.jpg' % (jid, os.path.splitext(f)[0])); im.save(q, quality=84); made.append(q)
        except Exception as e: print('preview', f, e)
    return made[:12]


def run(jid, script, args):
    ok = re.fullmatch(r'[a-z_]+(/[a-z_]+)?\.py', script) and all(re.fullmatch(r'[-\w.,=]+', a) for a in args) and os.path.exists(os.path.join(ART, script))
    os.makedirs(LOG, exist_ok=True); lp = os.path.join(LOG, '%d.txt' % jid); t0 = time.time()
    if not ok: open(lp, 'w').write('refused: not a script under art/, or odd arguments\n'); return lp, [], 0, 'refused'
    blender = os.environ.get('KILN_BLENDER'); path = os.path.join(ART, script)
    cmd = [blender, '-b', '-P', path, '--', *args] if blender else [sys.executable, '-u', path, *args]
    full = os.path.join(TMP, 'farm_%d.log' % jid)
    with open(full, 'w', encoding='utf-8', errors='replace') as f:
        try: code = subprocess.run(cmd, cwd=ART, stdout=f, stderr=subprocess.STDOUT, timeout=JOB_HOURS * 3600).returncode
        except subprocess.TimeoutExpired: code = 'timeout'
    secs = time.time() - t0
    lines = [l.rstrip() for l in open(full, encoding='utf-8', errors='replace').read().replace('\r', '\n').split('\n')]
    keep = [l for l in lines if l and not l.startswith(('Fra:', 'Info: Baking map saved', ' | ')) and 'Sample ' not in l]
    open(lp, 'w', encoding='utf-8').write('job %d: %s %s\nexit %s after %.0f s\n\n%s\n' % (jid, script, ' '.join(args), code, secs, '\n'.join(keep[-120:])))
    return lp, previews(jid, t0), secs, code


if __name__ == '__main__':
    print('farm on', branch(), 'device', os.environ.get('KILN_DEVICE', 'auto'), flush=True); idle = time.time()
    while True:
        sync(); todo = [j for j in jobs() if j[0] not in done()]
        if not todo:
            if time.time() - idle > IDLE_HOURS * 3600: print('no work for %d hours, leaving' % IDLE_HOURS); break
            time.sleep(60); continue
        jid, what, args = todo[0]; print(time.strftime('%H:%M:%S'), 'job', jid, what, *args, flush=True)
        if what == 'stop': open(DONE, 'a').write('%d\n' % jid); print('stop job, leaving'); break
        if what == 'ship': push('farm %d: baked assets' % jid, os.path.join(REPO, 'assets', 'h')); note = 'shipped'
        else:
            lp, pics, secs, code = run(jid, what, args); note = 'exit %s, %.0f s' % (code, secs)
            push('farm %d: %s %s (%s)' % (jid, what, ' '.join(args), note), lp, *pics)
        open(DONE, 'a').write('%d\n' % jid); print('   ', note, flush=True); idle = time.time()
