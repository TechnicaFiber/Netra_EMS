#!/usr/bin/env python3
"""
patch_table_events.py -- table mode: the table changes ONLY when someone goes IN or OUT.

The pipeline now rewrites logs/live_table.txt only when a count changes (and once at start),
with the time of that last change at the top.  Run from the project folder:
    python3 tools/patch_table_events.py
Backup: app/people_counter.py.bak-events     Undo: cp app/people_counter.py.bak-events app/people_counter.py
"""
import os, py_compile, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "app", "people_counter.py")
s = open(T).read()
if "PATCH_TABLE_EVENTS" in s:
    sys.exit("[events] already applied - nothing to do")
if "PATCH_TABLE_MODE" not in s:
    sys.exit("[events] run tools/patch_table_mode.py first - file not changed")

a = '''        out = [f"{time.strftime('%H:%M:%S')}   AI fps limit: {lim}   (table mode, no video)", ""]\n'''
b = '''        os.makedirs(LOG_DIR, exist_ok=True)\n        tmp = os.path.join(LOG_DIR, "live_table.txt.tmp")\n'''
for x, what in ((a, "header line"), (b, "write block")):
    if s.count(x) != 1:
        sys.exit(f"[events] {what} not found - file not changed")
s = s.replace(a, "        out = []\n")
s = s.replace(b, '''        body = "\\n".join(out)                                  # PATCH_TABLE_EVENTS
        if body == globals().get("_LAST_TABLE"):
            return True                       # nothing changed -> table on screen stays as it is
        globals()["_LAST_TABLE"] = body
        out = [f"Last change: {time.strftime('%H:%M:%S')}    AI fps: {lim}", ""] + out
''' + b)

shutil.copy2(T, T + ".bak-events")
tmp = T + ".new"
open(tmp, "w").write(s)
try:
    py_compile.compile(tmp, doraise=True)
except py_compile.PyCompileError as e:
    os.remove(tmp)
    sys.exit(f"[events] new file does not compile, nothing changed:\n{e}")
os.replace(tmp, T)
print(f"[events] OK  {T}   (backup: {T}.bak-events)")
