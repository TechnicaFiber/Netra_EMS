#!/usr/bin/env python3
"""
patch_table_mode.py -- adds  --display video|table  to app/people_counter.py

  --display video   (default) exactly as now: camera grid + tables on screen
  --display table   NO video at all: no tiler, no drawing, no screen window.
                    Detection, tracking and counting run exactly the same.
                    The room tables are written every second to logs/live_table.txt;
                    watch them in a second terminal:   watch -n 1 cat logs/live_table.txt

Switch any time just by starting with or without  --display table  (nothing else changes).
Run from the project folder:   python3 tools/patch_table_mode.py
Backup: app/people_counter.py.bak-table     Undo: cp app/people_counter.py.bak-table app/people_counter.py
"""
import os, py_compile, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TARGET = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "app", "people_counter.py")
src = open(TARGET).read()
if "PATCH_TABLE_MODE" in src:
    sys.exit("[table] already applied - nothing to do")

def once(s, what):
    n = src.count(s)
    if n != 1:
        sys.exit(f"[table] {what}: expected 1 match, found {n} - file not changed")

# 1) command-line option
a = '    p.add_argument("--no-display", action="store_true")\n'
once(a, "option")
src = src.replace(a, a + '    p.add_argument("--display", choices=["video", "table"], default="video",\n'
                         '                   help="video = camera grid on screen (default); table = no video, '
                         'tables in logs/live_table.txt")   # PATCH_TABLE_MODE\n')

# 2) table-only pipeline: stop right after the tracker
a = '    tracker.set_property("ll-config-file", args.tracker_ll_config)\n'
once(a, "tracker")
src = src.replace(a, a + '''
    if getattr(args, "display", "video") == "table":            # PATCH_TABLE_MODE
        qs = args.queue_size
        sink = make("fakesink", "sink")
        sink.set_property("sync", False)
        chain = (make_queue("q-before-pgie", max_buffers=qs), pgie,
                 make_queue("q-before-tracker", max_buffers=qs), tracker,
                 make_queue("q-before-sink", max_buffers=qs), sink)
        for el in chain:
            pipeline.add(el)
        link_chain(streammux, *chain)
        sink.get_static_pad("sink").add_probe(Gst.PadProbeType.BUFFER, counting_probe, 0)
        GLib.timeout_add(1000, write_live_table)
        print(f"[PIPELINE] TABLE MODE (no video): {len(ROOMS)} room(s), {n} cameras, batch={n}, "
              f"ai-fps={args.ai_fps if args.ai_fps > 0 else 'full'}  ->  watch -n 1 cat {LOG_DIR}/live_table.txt")
        return pipeline
''')

# 3) the table writer
a = "def print_status():\n"
once(a, "print_status")
src = src.replace(a, '''def write_live_table():                                         # PATCH_TABLE_MODE
    """Table mode: room tables -> logs/live_table.txt once a second."""
    try:
        labels = globals().get("CAM_LABELS", {}) or {}
        lim = ARGS.ai_fps if ARGS.ai_fps > 0 else "full"
        out = [f"{time.strftime('%H:%M:%S')}   AI fps limit: {lim}   (table mode, no video)", ""]
        for rm in ROOMS:
            t_in, t_out, occ = room_totals(rm)
            rid = rm.get("room_id", rm["name"])
            out.append(f"{rid:<8}{'IN':>6}{'OUT':>6}    {rm['name']}")
            out.append("-" * 44)
            for j, c in enumerate(rm["cams"]):
                tag = getattr(c, "tag", "")
                out.append(f"{'C' + str(j + 1):<8}{c.count_in:>6}{c.count_out:>6}    {c.name}  {labels.get(tag, '')}")
            out.append("-" * 44)
            out.append(f"{'TOTAL':<8}{t_in:>6}{t_out:>6}")
            out.append(f"START: {rm.get('start', 0)}   OCCUPANCY: {occ}")
            out.append("")
        os.makedirs(LOG_DIR, exist_ok=True)
        tmp = os.path.join(LOG_DIR, "live_table.txt.tmp")
        with open(tmp, "w") as f:
            f.write("\\n".join(out) + "\\n")
        os.replace(tmp, os.path.join(LOG_DIR, "live_table.txt"))
    except Exception as e:
        print(f"[TABLE] {e}")
    return True


''' + a)

shutil.copy2(TARGET, TARGET + ".bak-table")
tmp = TARGET + ".new"
open(tmp, "w").write(src)
try:
    py_compile.compile(tmp, doraise=True)
except py_compile.PyCompileError as e:
    os.remove(tmp)
    sys.exit(f"[table] new file does not compile, nothing changed:\n{e}")
os.replace(tmp, TARGET)
print(f"[table] OK  {TARGET}  (backup: {TARGET}.bak-table)")
print("[table] video mode (default):  ~/run_site.sh --config config/sites/room2_only.json")
print("[table] table mode (no video): ~/run_site.sh --config config/sites/room2_only.json --display table")
