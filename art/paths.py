"""Where things live. No Blender needed to import this."""
import os, shutil, tempfile

ART = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(ART)
SHIP = os.path.join(REPO, 'assets', 'h')                                   # baked files the game loads
RIG = os.path.join(ART, 'ref', 'species.json')                             # the game's rig, dumped by tools/dump.mjs: part names, pivots, old boxes
TMP = os.environ.get('KILN_TMP') or os.path.join(tempfile.gettempdir(), 'kiln-art')   # previews and intermediate renders
BASISU = os.environ.get('BASISU') or next((p for p in (os.path.join(REPO, 'node_modules', 'basis_universal', 'bin', 'basisu' + ('.exe' if os.name == 'nt' else '')),) if os.path.exists(p)), None) or shutil.which('basisu') or 'basisu'
os.makedirs(TMP, exist_ok=True); os.makedirs(SHIP, exist_ok=True)
