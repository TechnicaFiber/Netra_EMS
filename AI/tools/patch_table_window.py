#!/usr/bin/env python3
"""
patch_table_window.py -- table mode opens its own table window automatically.

  --display table : NO camera video. A small window opens by itself when the pipeline
                    starts (like the video window does), showing the same room table as
                    the video screen:  R2 | IN | OUT, C1..C4, TOTAL, START / OCCUPANCY.
                    The table changes only when someone goes IN or OUT.
                    Closing the pipeline (Ctrl+C) closes the window too.
  (no --display)  : the normal video screen, exactly as before.

Run from the project folder:   python3 tools/patch_table_window.py
Backup: app/people_counter.py.bak-window     Undo: cp app/people_counter.py.bak-window app/people_counter.py
"""
import os, py_compile, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "app", "people_counter.py")
s = open(T).read()
if "PATCH_TABLE_WINDOW" in s:
    sys.exit("[window] already applied - nothing to do")
if "PATCH_TABLE_MODE" not in s:
    sys.exit("[window] run tools/patch_table_mode.py first - file not changed")

# 1) new table writer: same layout as the video screen's table, written only on a count change
i, j = s.find("def write_live_table():"), s.find("def print_status():")
if i < 0 or j < 0 or j < i:
    sys.exit("[window] write_live_table not found - file not changed")
s = s[:i] + '''def write_live_table():                                         # PATCH_TABLE_WINDOW
    """Table mode: logs/live_table.txt = the room tables, rewritten only when a count changes."""
    try:
        out = []
        for rm in ROOMS:
            t_in, t_out, occ = room_totals(rm)
            rid = rm.get("room_id", f"R{rm.get('row', 0) + 1}")
            out.append(f"{rid:<7}{'IN':>6}{'OUT':>6}")
            out.append("-" * 19)
            for k, c in enumerate(rm["cams"]):
                out.append(f"{'C' + str(k + 1):<7}{c.count_in:>6}{c.count_out:>6}")
            out.append("-" * 19)
            out.append(f"{'TOTAL':<7}{t_in:>6}{t_out:>6}")
            out.append(f"START: {rm.get('start', 0)}   OCCUPANCY: {occ}")
            out.append("")
        body = "\\n".join(out)
        if body == globals().get("_LAST_TABLE"):
            return True                       # nothing changed -> window stays as it is
        globals()["_LAST_TABLE"] = body
        out.append(f"last change {time.strftime('%H:%M:%S')}")
        os.makedirs(LOG_DIR, exist_ok=True)
        tmp = os.path.join(LOG_DIR, "live_table.txt.tmp")
        with open(tmp, "w") as f:
            f.write("\\n".join(out) + "\\n")
        os.replace(tmp, os.path.join(LOG_DIR, "live_table.txt"))
    except Exception as e:
        print(f"[TABLE] {e}")
    return True


def open_table_window():                                        # PATCH_TABLE_WINDOW
    """Start the table window (tools/table_view.py) as its own small program; closes with us."""
    import atexit, subprocess
    viewer = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools", "table_view.py")
    if not os.path.exists(viewer):
        print(f"[TABLE] {viewer} not found - no table window (table still in {LOG_DIR}/live_table.txt)")
        return
    title = " + ".join(rm["name"] for rm in ROOMS)
    try:
        p = subprocess.Popen([sys.executable, viewer, "--file", os.path.join(LOG_DIR, "live_table.txt"),
                              "--parent", str(os.getpid()), "--title", title])
        atexit.register(lambda: p.poll() is None and p.terminate())
        print(f"[TABLE] table window opened ({title})")
    except Exception as e:
        print(f"[TABLE] could not open the table window: {e}")


''' + s[j:]

# 2) open the window when table mode starts
a = "        GLib.timeout_add(1000, write_live_table)\n"
if s.count(a) != 1:
    sys.exit("[window] table-mode start line not found - file not changed")
s = s.replace(a, a + "        write_live_table()\n        open_table_window()\n")

shutil.copy2(T, T + ".bak-window")
tmp = T + ".new"
open(tmp, "w").write(s)
try:
    py_compile.compile(tmp, doraise=True)
except py_compile.PyCompileError as e:
    os.remove(tmp)
    sys.exit(f"[window] new file does not compile, nothing changed:\n{e}")
os.replace(tmp, T)
print(f"[window] OK  {T}   (backup: {T}.bak-window)")
print("[window] table mode: ... --display table   (table window opens by itself)")
print("[window] video mode: same command without --display table")
