#!/usr/bin/env python3
"""
patch_labels.py -- show a place name on every camera tile, e.g.  "R1-C1  Intern's Room"

Names live in config/camera_labels.json (made by this script; edit it any time,
the change shows on the next start).  Run from the project folder:
    python3 tools/patch_labels.py
Backup: app/people_counter.py.bak-labels      Undo: cp app/people_counter.py.bak-labels app/people_counter.py
"""
import json, os, py_compile, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TARGET = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "app", "people_counter.py")
LABELS = os.path.join(ROOT, "config", "camera_labels.json")

names = {
    "R1-C1": "Intern's Room",
    "R1-C2": "Outside stairs",
    "R1-C3": "more field of view",
    "R2-C1": "Entrance Gate",
    "R2-C2": "Whiteboard Room",
    "R2-C3": "Employee's Workspace",
    "R2-C4": "Kitchen Corridor",
}
if not os.path.exists(LABELS):
    os.makedirs(os.path.dirname(LABELS), exist_ok=True)
    json.dump(names, open(LABELS, "w"), indent=2)
    print(f"[labels] wrote {LABELS}")
else:
    print(f"[labels] {LABELS} already exists - kept as it is")

src = open(TARGET).read()
if "PATCH_CAMERA_LABELS" in src:
    sys.exit("[labels] code already patched - only the names file is used, nothing else to do")
if "PATCH_DISPLAY_TABLE" not in src:
    sys.exit("[labels] run tools/patch_display.py first - file not changed")

old = 'text.display_text = getattr(cam, "tag", cam.name)'
if src.count(old) != 1:
    sys.exit(f"[labels] expected 1 match, found {src.count(old)} - file not changed")
src = src.replace(old, 'text.display_text = (getattr(cam, "tag", cam.name) + '
                       '(f"  {CAM_LABELS[cam.tag]}" if CAM_LABELS.get(getattr(cam, "tag", "")) else ""))')

anchor = "\nCAMS = []\n"
if src.count(anchor) != 1:
    sys.exit("[labels] could not find 'CAMS = []' - file not changed")
loader = '''
# place names shown on the camera tiles (config/camera_labels.json)   PATCH_CAMERA_LABELS
try:
    CAM_LABELS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                             "..", "config", "camera_labels.json")))
except Exception:
    CAM_LABELS = {}
'''
src = src.replace(anchor, "\n" + loader + anchor, 1)

shutil.copy2(TARGET, TARGET + ".bak-labels")
tmp = TARGET + ".new"
open(tmp, "w").write(src)
try:
    py_compile.compile(tmp, doraise=True)
except py_compile.PyCompileError as e:
    os.remove(tmp)
    sys.exit(f"[labels] new file does not compile, nothing changed:\n{e}")
os.replace(tmp, TARGET)
print(f"[labels] OK  {TARGET}   (backup: {TARGET}.bak-labels)")
