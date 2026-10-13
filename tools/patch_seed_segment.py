#!/usr/bin/env python3
"""
patch_seed_segment.py -- stop false counts from people who appear BESIDE the end of a line.

Problem: when a track is born, "baseline seeding" records its starting side using the
ENDLESS line (signed_distance only). A person who first appears at the picture edge, past
the end of the line, gets a starting side anyway; when they then walk into the line area on
the other side it looks like a crossing -> false IN/OUT (seen on C3 at 8 s and 11.5 s).

Fix: seed the starting side only when the feet are inside the ROI AND within the line's
length (same near_segment / SEGMENT_MARGIN_FRAC rule that _determine_side already uses).
Tracks born near the line are still seeded exactly as before.

Run from the project folder:   python3 tools/patch_seed_segment.py
Backup: app/people_counter.py.bak-seed   Undo: cp app/people_counter.py.bak-seed app/people_counter.py
"""
import os, py_compile, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "app", "people_counter.py")
s = open(T).read()
if "PATCH_SEED_SEGMENT" in s:
    sys.exit("[seed] already applied - nothing to do")

old = ("                if self.line is not None:\n"
       "                    d0 = signed_distance(feet, self.line[0], self.line[1])\n")
new = ("                if (self.line is not None and in_roi(feet, self.roi_px)            # PATCH_SEED_SEGMENT\n"
       "                        and near_segment(feet, self.line[0], self.line[1], SEGMENT_MARGIN_FRAC)):\n"
       "                    d0 = signed_distance(feet, self.line[0], self.line[1])\n")
if s.count(old) != 1:
    sys.exit(f"[seed] seeding lines not found exactly once (found {s.count(old)}) - file not changed")
s = s.replace(old, new)

shutil.copy2(T, T + ".bak-seed")
tmp = T + ".new"
open(tmp, "w").write(s)
try:
    py_compile.compile(tmp, doraise=True)
except py_compile.PyCompileError as e:
    os.remove(tmp)
    sys.exit(f"[seed] new file does not compile, nothing changed:\n{e}")
os.replace(tmp, T)
print(f"[seed] OK  {T}   (backup: {T}.bak-seed)")
print("[seed] starting side is now set only when a new track is within the line's length")
