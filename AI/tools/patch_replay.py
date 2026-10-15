#!/usr/bin/env python3
"""
patch_replay.py -- make recorded videos (file://) play at REAL speed, without dropping frames.

Why: for live cameras the pipeline never waits (sink sync=False) and drops old frames
(leaky queues) so it can't lag. For a recorded file that means the file is read as fast
as possible and most frames are thrown away -> video races, tracker sees jumps, no counts.

After this patch:
  live cameras (rtsp://)  -> exactly as before (no change)
  recorded files (file://) -> sink sync=True (real speed), queues not leaky (no frame dropped)

Run from the project folder:   python3 tools/patch_replay.py
Backup: app/people_counter.py.bak-replay   Undo: cp app/people_counter.py.bak-replay app/people_counter.py
"""
import os, py_compile, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "app", "people_counter.py")
s = open(T).read()
if "PATCH_REPLAY" in s:
    sys.exit("[replay] already applied - nothing to do")

a = '    is_live = all(u.startswith("rtsp://") for u in args.uri)\n'
if s.count(a) != 1:
    sys.exit("[replay] is_live line not found - file not changed")
s = s.replace(a, a + "    global IS_LIVE                                   # PATCH_REPLAY\n"
                     "    IS_LIVE = is_live\n")

n_sync = s.count('sink.set_property("sync", False)')
n_leak = s.count("leaky=True")
if n_sync < 1 or n_leak < 1:
    sys.exit(f"[replay] sink/queue lines not found (sync={n_sync}, leaky={n_leak}) - file not changed")
s = s.replace('sink.set_property("sync", False)',
              'sink.set_property("sync", not IS_LIVE)   # PATCH_REPLAY: files at real speed')
s = s.replace("leaky=True", "leaky=IS_LIVE")

shutil.copy2(T, T + ".bak-replay")
tmp = T + ".new"
open(tmp, "w").write(s)
try:
    py_compile.compile(tmp, doraise=True)
except py_compile.PyCompileError as e:
    os.remove(tmp)
    sys.exit(f"[replay] new file does not compile, nothing changed:\n{e}")
os.replace(tmp, T)
print(f"[replay] OK  {T}   (backup: {T}.bak-replay)")
print(f"[replay] changed {n_sync} sink(s) and {n_leak} queue(s); live cameras behave exactly as before")
