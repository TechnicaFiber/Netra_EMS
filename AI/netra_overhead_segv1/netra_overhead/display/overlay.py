"""Per-camera overlay, drawn on each camera frame BEFORE tiling (mux pixel coordinates).

    counting line   yellow (flashes green on IN / red on OUT), + green end pieces (display only)
    band lines      magenta, one band width on each side of the line
    people          the mask itself (drawn by nvdsosd, display-mask=True), a 'P<id>' tag coloured by side
                    and a cyan dot at the mask centroid (the counting point)
    camera tag      e.g. "OH-C1", top-left
pyds allows at most 16 rects / labels / circles / lines per display meta; bigger lists are split.
"""
from ..settings import DISPLAY

COL_NEG = (0.0, 0.55, 1.0)       # person on the 'neg' side
COL_POS = (1.0, 0.55, 0.0)       # person on the 'pos' side
COL_NEUTRAL = (0.0, 1.0, 0.0)    # inside the band / beside the line / weak mask
COL_BAND = (1.0, 0.0, 1.0)       # band lines


def _clip(v, hi):
    return int(min(hi, max(0, v)))


def draw_band_and_people(pyds, batch_meta, frame_meta, oh, mux_w, mux_h):
    """Band lines + one tag and centroid dot per person (the last counted frame of this camera)."""
    c = oh.counter
    nx, ny = c.n
    dm = pyds.nvds_acquire_display_meta_from_pool(batch_meta)
    dm.num_lines = 2
    for i, s in enumerate((1, -1)):
        ln = dm.line_params[i]
        ln.x1 = _clip(c.p1[0] + s * nx * c.band, mux_w - 1)
        ln.y1 = _clip(c.p1[1] + s * ny * c.band, mux_h - 1)
        ln.x2 = _clip(c.p2[0] + s * nx * c.band, mux_w - 1)
        ln.y2 = _clip(c.p2[1] + s * ny * c.band, mux_h - 1)
        ln.line_width = 2
        ln.line_color.set(*COL_BAND, 1.0)
    pyds.nvds_add_display_meta_to_frame(frame_meta, dm)

    items = []
    for person, side, tid in oh.info:
        col = COL_NEG if side == "neg" else COL_POS if side == "pos" else COL_NEUTRAL
        items.append((person.tag_box(), col, "" if tid is None else f"P{tid}", (person.cx, person.cy)))
    for start in range(0, len(items), 16):
        chunk = items[start:start + 16]
        dm = pyds.nvds_acquire_display_meta_from_pool(batch_meta)
        dm.num_rects = dm.num_labels = dm.num_circles = len(chunk)
        for i, ((x1, y1, x2, y2), col, lab, (cx, cy)) in enumerate(chunk):
            cp = dm.circle_params[i]                         # centroid dot: cyan, outlined in the side colour
            cp.xc = int(min(mux_w - 8, max(8, cx)))
            cp.yc = int(min(mux_h - 8, max(8, cy)))
            cp.radius = 7
            cp.circle_color.set(*col, 1.0)
            cp.has_bg_color = 1
            cp.bg_color.set(0.0, 1.0, 1.0, 1.0)
            r = dm.rect_params[i]                            # invisible rect (masks are shown, not boxes)
            r.left, r.top = max(0.0, x1), max(0.0, y1)
            r.width, r.height = max(1.0, min(mux_w - 1, x2) - r.left), max(1.0, min(mux_h - 1, y2) - r.top)
            r.border_width = 0
            r.border_color.set(*col, 1.0)
            r.has_bg_color = 0
            t = dm.text_params[i]
            t.display_text = lab or " "
            t.x_offset, t.y_offset = int(max(0, x1)), int(max(0, y1 - 24))
            t.font_params.font_name = "Serif"
            t.font_params.font_size = 12
            t.font_params.font_color.set(1.0, 1.0, 1.0, 1.0)
            t.set_bg_clr = 1
            t.text_bg_clr.set(*col, 1.0)
        pyds.nvds_add_display_meta_to_frame(frame_meta, dm)


def draw_line_and_tag(pyds, batch_meta, frame_meta, cam, mux_w, mux_h, label_font):
    """Counting line (+ flash after a count), green end pieces, camera tag."""
    p1, p2 = cam.line_px
    dm = pyds.nvds_acquire_display_meta_from_pool(batch_meta)
    dm.num_lines = 3
    line = dm.line_params[0]
    line.x1, line.y1 = int(p1[0]), int(p1[1])
    line.x2, line.y2 = int(p2[0]), int(p2[1])
    line.line_width = 4
    line.line_color.set(1.0, 1.0, 0.0, 1.0)
    mg = DISPLAY.segment_margin_display
    dx, dy = p2[0] - p1[0], p2[1] - p1[1]
    for k, (a, b) in enumerate(((p1, (p1[0] - mg * dx, p1[1] - mg * dy)), (p2, (p2[0] + mg * dx, p2[1] + mg * dy)))):
        ext = dm.line_params[1 + k]
        ext.x1, ext.y1 = _clip(a[0], mux_w - 1), _clip(a[1], mux_h - 1)
        ext.x2, ext.y2 = _clip(b[0], mux_w - 1), _clip(b[1], mux_h - 1)
        ext.line_width = 4
        ext.line_color.set(0.133, 0.545, 0.133, 1.0)       # forest green
    if cam.flash and cam.frame_index <= cam.flash[0]:      # green = IN, red = OUT
        line.line_width = 8
        if cam.flash[1] == "IN":
            line.line_color.set(0.0, 1.0, 0.0, 1.0)
        else:
            line.line_color.set(1.0, 0.0, 0.0, 1.0)
    dm.num_labels = 1
    t = dm.text_params[0]
    t.display_text = cam.tag
    t.x_offset, t.y_offset = 10, 30
    t.font_params.font_name = "Serif"
    t.font_params.font_size = label_font
    t.font_params.font_color.set(1.0, 1.0, 1.0, 1.0)
    t.set_bg_clr = 1
    t.text_bg_clr.set(0.0, 0.0, 0.0, 1.0)
    pyds.nvds_add_display_meta_to_frame(frame_meta, dm)


def hide_object_boxes(pyds, frame_meta):
    """No rectangle and no text on detector objects: only their masks are shown."""
    l_obj = frame_meta.obj_meta_list
    while l_obj is not None:
        try:
            obj = pyds.NvDsObjectMeta.cast(l_obj.data)
        except StopIteration:
            break
        obj.rect_params.border_width = 0
        obj.rect_params.has_bg_color = 0
        obj.text_params.display_text = ""
        obj.text_params.set_bg_clr = 0
        try:
            l_obj = l_obj.next
        except StopIteration:
            break
