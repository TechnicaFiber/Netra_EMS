#!/usr/bin/env python3
"""
patch_display.py -- display change for app/people_counter.py (7-camera, 2 rooms)

  * camera tiles: the "camera1 IN:x OUT:y OCC:z" text is removed;
    each tile shows only its short name  R1-C1, R1-C2 ... R2-C4
    (R = room number, C = camera number inside that room, in config order)
  * bottom row: each room's cell becomes a table
        R1     IN   OUT
        C1      .    .
        C2      .    .
        C3      .    .
        TOTAL   .    .
        OCCUPANCY: n
Counting, logs and the terminal output are NOT changed.

Run from the project folder:   python3 tools/patch_display.py
Backup written to:             app/people_counter.py.bak-display
Undo:                          cp app/people_counter.py.bak-display app/people_counter.py
"""
import os, re, shutil, sys, py_compile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TARGET = os.path.join(ROOT, "app", "people_counter.py")
if len(sys.argv) > 1:
    TARGET = sys.argv[1]

src = open(TARGET).read()
if "PATCH_DISPLAY_TABLE" in src:
    sys.exit("[patch] already applied -- nothing to do")

# 1) give every camera its short tag R<room>-C<n> when rooms are set up
pat_tag = re.compile(r'(\n(\s+)c\.room = rm\n\s+pad_of\[c\.name\] = rm\["row"\] \* cols \+ j\n)')
m = pat_tag.findall(src)
if len(m) != 1:
    sys.exit(f"[patch] step 1: expected 1 match, found {len(m)} -- file not changed")
src = pat_tag.sub(lambda mm: mm.group(1) + mm.group(2) +
                  'c.tag = f"R{rm[\'row\'] + 1}-C{j + 1}"   # PATCH_DISPLAY_TABLE\n', src)

# 2) camera tile: show only the tag (no IN/OUT/OCC text)
old_lbl = 'text.display_text = f"{cam.name}  IN:{cam.count_in}  OUT:{cam.count_out}  OCC:{cam.occupancy}"'
if src.count(old_lbl) != 1:
    sys.exit(f"[patch] step 2: expected 1 match, found {src.count(old_lbl)} -- file not changed")
src = src.replace(old_lbl, 'text.display_text = getattr(cam, "tag", cam.name)')

# 3) room cell in the bottom row: a table instead of the 4-line scoreboard
new_summary = '''def draw_summary(batch_meta, frame_meta):
    """Rooms mode: one table per room in the bottom summary row.  (PATCH_DISPLAY_TABLE)
         R1     IN   OUT
         C1      2     1
         ...
         TOTAL   5     3
         OCCUPANCY: 2"""
    most = max(len(r["cams"]) for r, _x, _y, _w, _h in SUMMARY)
    for rm, x, y, w, h in SUMMARY:
        t_in, t_out, occ = room_totals(rm)
        rows = [(f"R{rm['row'] + 1}", "IN", "OUT", (1.0, 1.0, 0.0))]
        for j, c in enumerate(rm["cams"]):
            rows.append((f"C{j + 1}", str(c.count_in), str(c.count_out), (1.0, 1.0, 1.0)))
        rows.append(("TOTAL", str(t_in), str(t_out), (0.0, 1.0, 1.0)))
        start = rm.get("start", 0)
        occ_txt = f"OCCUPANCY: {occ}" + (f"   (start {start})" if start else "")

        pad = 10
        lh = max(14, (h - 2 * pad) // (most + 3))        # same row height for every room
        fs = max(9, min(26, int(lh * 0.55)))
        cx = (x + int(w * 0.08), x + int(w * 0.42), x + int(w * 0.66))
        ty = lambda i: y + pad + i * lh + max(0, (lh - int(fs * 1.4)) // 2)

        # frame around the cell + two rules (under the header, above TOTAL)
        dm = pyds.nvds_acquire_display_meta_from_pool(batch_meta)
        dm.num_rects = 1
        b = dm.rect_params[0]
        b.left, b.top, b.width, b.height = x + 4, y + 4, w - 8, h - 8
        b.border_width = 2
        b.border_color.set(1.0, 1.0, 0.0, 1.0)
        b.has_bg_color = 0
        dm.num_lines = 2
        for k, yy in enumerate((y + pad + lh, y + pad + (len(rows) - 1) * lh)):
            ln = dm.line_params[k]
            ln.x1, ln.y1, ln.x2, ln.y2 = x + int(w * 0.05), yy, x + int(w * 0.85), yy
            ln.line_width = 2
            ln.line_color.set(0.6, 0.6, 0.6, 1.0)
        pyds.nvds_add_display_meta_to_frame(frame_meta, dm)

        # one display meta per table row (3 labels each; max 16 per meta)
        for i, (c0, c1, c2, rgb) in enumerate(rows):
            dm = pyds.nvds_acquire_display_meta_from_pool(batch_meta)
            dm.num_labels = 3
            for k, txt in enumerate((c0, c1, c2)):
                t = dm.text_params[k]
                t.display_text = txt
                t.x_offset, t.y_offset = cx[k], ty(i)
                t.font_params.font_name = "Monospace"
                t.font_params.font_size = fs
                t.font_params.font_color.set(rgb[0], rgb[1], rgb[2], 1.0)
                t.set_bg_clr = 1
                t.text_bg_clr.set(0.0, 0.0, 0.0, 1.0)
            pyds.nvds_add_display_meta_to_frame(frame_meta, dm)

        dm = pyds.nvds_acquire_display_meta_from_pool(batch_meta)
        dm.num_labels = 1
        t = dm.text_params[0]
        t.display_text = occ_txt
        t.x_offset, t.y_offset = cx[0], ty(len(rows)) + 2
        t.font_params.font_name = "Monospace"
        t.font_params.font_size = fs
        t.font_params.font_color.set(0.0, 1.0, 0.0, 1.0)
        t.set_bg_clr = 1
        t.text_bg_clr.set(0.0, 0.0, 0.0, 1.0)
        pyds.nvds_add_display_meta_to_frame(frame_meta, dm)


'''
pat_sum = re.compile(r"def draw_summary\(batch_meta, frame_meta\):.*?\n(?=def room_probe\()", re.S)
if len(pat_sum.findall(src)) != 1:
    sys.exit("[patch] step 3: draw_summary not found exactly once -- file not changed")
src = pat_sum.sub(lambda _m: new_summary, src)

# write: backup first, then check the new file compiles before keeping it
bak = TARGET + ".bak-display"
shutil.copy2(TARGET, bak)
tmp = TARGET + ".new"
open(tmp, "w").write(src)
try:
    py_compile.compile(tmp, doraise=True)
except py_compile.PyCompileError as e:
    os.remove(tmp)
    sys.exit(f"[patch] new file does not compile, nothing changed:\n{e}")
os.replace(tmp, TARGET)
print(f"[patch] OK  {TARGET}")
print(f"[patch] backup: {bak}")
print("[patch] tiles now show R1-C1 ... ; bottom row shows one IN/OUT table per room")
