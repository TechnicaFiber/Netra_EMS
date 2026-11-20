"""Tables drawn ONCE on the tiled picture (after tiling): IN / OUT / DELAY per camera + the bottom row
(Occupancy, GPU % and temperature, CPU %, FPS and clock). See layout.py for the two layouts."""
import time

from ..settings import DISPLAY


class TableData:
    """What the tables show; filled by the probes / sampler, read here."""

    def __init__(self, cams, rooms, stats, delay_text):
        self.cams, self.rooms, self.stats = cams, rooms, stats
        self.delay_text = delay_text          # function(camera name) -> "0.63 s" / "n/a"
        self.last_fps = {}                    # camera name -> AI fps of the last [FPS] period

    def occupancy(self):
        return sum(rm.totals()[2] for rm in self.rooms)

    def bottom_values(self):
        s = self.stats.snapshot()
        g = "n/a" if s["gpu"] is None else f"{s['gpu']:.0f}"
        cp = "n/a" if s["cpu"] is None else f"{s['cpu']:.0f}"
        tp = "n/a" if s["temp"] is None else f"{s['temp']:.0f} C"
        fp = "n/a" if not self.last_fps else f"{sum(self.last_fps.values()) / len(self.last_fps):.1f}"
        return g, cp, tp, fp


def _strip_background(pyds, batch_meta, frame_meta, layout):
    dm = pyds.nvds_acquire_display_meta_from_pool(batch_meta)
    dm.num_rects = 1
    sb = dm.rect_params[0]
    sb.left, sb.top, sb.width, sb.height = 0, layout.grid_h, layout.grid_w, layout.strip_h
    sb.border_width = 0
    sb.has_bg_color = 1
    sb.bg_color.set(0.0, 0.0, 0.0, 1.0)
    pyds.nvds_add_display_meta_to_frame(frame_meta, dm)


def draw(pyds, batch_meta, frame_meta, layout, data):
    """Black strip + the tables of the layout in use."""
    _strip_background(pyds, batch_meta, frame_meta, layout)
    if layout.style == "grid":
        _draw_grid(pyds, batch_meta, frame_meta, layout, data)
    else:
        _draw_row(pyds, batch_meta, frame_meta, layout, data)


# ------------------------------------------------------------------------------------------- row layout
def _mono(t, txt, x, y, fs, rgb):
    t.display_text = txt
    t.x_offset, t.y_offset = int(x), int(y)
    t.font_params.font_name = "Monospace"
    t.font_params.font_size = int(fs)
    t.font_params.font_color.set(rgb[0], rgb[1], rgb[2], 1.0)
    t.set_bg_clr = 1
    t.text_bg_clr.set(0.0, 0.0, 0.0, 1.0)


def _draw_row(pyds, batch_meta, frame_meta, layout, data):
    """Under each camera: tag / IN n / OUT n / DELAY.   Bottom line: Occupancy | GPU % | CPU % | FPS."""
    W, H, sh = layout.grid_w, layout.grid_h, layout.strip_h
    tw = W // layout.cols
    pad = 6
    lh = max(14, (sh - 2 * pad) // 5)
    fs = max(9, min(24, int(lh * 0.55)))
    for c in data.cams:
        x = (c.pad % layout.cols) * tw
        dm = pyds.nvds_acquire_display_meta_from_pool(batch_meta)
        dm.num_rects = 1
        b = dm.rect_params[0]
        b.left, b.top, b.width, b.height = x + 6, H + pad, tw - 12, 4 * lh
        b.border_width = 2
        b.border_color.set(1.0, 1.0, 0.0, 1.0)
        b.has_bg_color = 1
        b.bg_color.set(0.0, 0.0, 0.0, 0.85)
        rows = ((c.tag, (1.0, 1.0, 0.0)),
                (f"IN   {c.count_in:>5}", (0.0, 1.0, 0.0)),
                (f"OUT  {c.count_out:>5}", (1.0, 0.4, 0.3)),
                (f"DELAY {data.delay_text(c.name)}", (0.6, 0.8, 1.0)))
        dm.num_labels = len(rows)
        fst = max(8, min(fs, int((tw - 40) / (0.85 * max(len(r_[0]) for r_ in rows)))))   # fit the tile width
        for k, (txt, rgb) in enumerate(rows):
            _mono(dm.text_params[k], txt, x + 18, H + pad + k * lh + max(0, (lh - int(fst * 1.4)) // 2), fst, rgb)
        pyds.nvds_add_display_meta_to_frame(frame_meta, dm)
    g, cp, tp, fp = data.bottom_values()
    boxes = ((f"Occupancy: {data.occupancy()}", (0.0, 1.0, 0.0)),
             (f"GPU: {g if g == 'n/a' else g + '%'}  |  {tp}", (0.0, 1.0, 1.0)),
             (f"CPU: {cp if cp == 'n/a' else cp + '%'}", (0.0, 1.0, 1.0)),
             (f"FPS: {fp}  |  {time.strftime('%H:%M:%S')}", (1.0, 1.0, 1.0)))
    bw = W // len(boxes)
    y0 = H + pad + 4 * lh + 4
    bh = max(12, H + sh - y0 - 4)
    dm = pyds.nvds_acquire_display_meta_from_pool(batch_meta)
    dm.num_rects = dm.num_labels = len(boxes)
    for k, (txt, rgb) in enumerate(boxes):
        x = k * bw
        r = dm.rect_params[k]
        r.left, r.top, r.width, r.height = x + 6, y0, bw - 12, bh
        r.border_width = 2
        r.border_color.set(0.6, 0.6, 0.6, 1.0)
        r.has_bg_color = 1
        r.bg_color.set(0.0, 0.0, 0.0, 0.85)
        fsb = max(8, min(fs, int(bh / 1.6), int((bw - 30) / (0.85 * max(1, len(txt))))))   # text shrinks to fit
        _mono(dm.text_params[k], txt, x + 16, y0 + max(0, (bh - int(fsb * 1.4)) // 2), fsb, rgb)
    pyds.nvds_add_display_meta_to_frame(frame_meta, dm)


# ------------------------------------------------------------------------------------------- grid layout (B)
def _bold(t, txt, x, y, fs, rgb):
    t.display_text = txt
    t.x_offset, t.y_offset = int(x), int(y)
    t.font_params.font_name = "Sans Bold"
    t.font_params.font_size = int(fs)
    t.font_params.font_color.set(rgb[0], rgb[1], rgb[2], 1.0)
    t.set_bg_clr = 0


def _draw_grid(pyds, batch_meta, frame_meta, layout, data):
    """Strip  C# | IN | OUT | DELAY  at the bottom of each tile + one bottom row under the grid."""
    W, H, sh = layout.grid_w, layout.grid_h, layout.strip_h
    tw, th = layout.tile_w, layout.tile_h
    ssh = DISPLAY.grid_strip_h
    fs = max(10, min(20, int(ssh * 0.32)))
    for c in data.cams:
        r, col = divmod(c.pad, layout.cols)
        x, y = col * tw, r * th + th - ssh
        dm = pyds.nvds_acquire_display_meta_from_pool(batch_meta)
        dm.num_rects, dm.num_labels = 1, 4
        b = dm.rect_params[0]
        b.left, b.top, b.width, b.height = x + 1, y, tw - 2, ssh - 1
        b.border_width = 1
        b.border_color.set(0.5, 0.5, 0.5, 1.0)
        b.has_bg_color = 1
        b.bg_color.set(0.12, 0.12, 0.12, 1.0)
        ty = y + max(0, (ssh - int(fs * 1.5)) // 2)
        _bold(dm.text_params[0], c.tag.split("-")[-1], x + 0.02 * tw, ty, fs * 1.1, (1.0, 1.0, 0.0))
        _bold(dm.text_params[1], f"IN {c.count_in}", x + 0.17 * tw, ty, fs, (0.0, 1.0, 0.0))
        _bold(dm.text_params[2], f"OUT {c.count_out}", x + 0.40 * tw, ty, fs, (1.0, 0.55, 0.0))
        _bold(dm.text_params[3], f"DELAY {data.delay_text(c.name).strip()}", x + 0.66 * tw, ty, fs * 0.8,
              (1.0, 1.0, 1.0))
        pyds.nvds_add_display_meta_to_frame(frame_meta, dm)
    t_in = sum(rm.totals()[0] for rm in data.rooms)
    t_out = sum(rm.totals()[1] for rm in data.rooms)
    g, cp, tp, fp = data.bottom_values()
    boxes = ((f"Occupancy {data.occupancy()}  (IN {t_in} / OUT {t_out})", (0.0, 1.0, 0.0)),
             (f"GPU {g if g == 'n/a' else g + ' %'}  {tp}", (0.0, 1.0, 1.0)),
             (f"CPU {cp if cp == 'n/a' else cp + ' %'}", (0.0, 1.0, 1.0)),
             (f"FPS {fp}   {time.strftime('%H:%M:%S')}", (1.0, 1.0, 1.0)))
    bw = W // len(boxes)
    y0, bh = H + 6, max(12, sh - 12)
    dm = pyds.nvds_acquire_display_meta_from_pool(batch_meta)
    dm.num_rects = dm.num_labels = len(boxes)
    for k, (txt, rgb) in enumerate(boxes):
        rr = dm.rect_params[k]
        rr.left, rr.top, rr.width, rr.height = k * bw + 6, y0, bw - 12, bh
        rr.border_width = 1
        rr.border_color.set(0.5, 0.5, 0.5, 1.0)
        rr.has_bg_color = 1
        rr.bg_color.set(0.1, 0.1, 0.1, 1.0)
        fsb = max(9, min(fs, int((bw - 30) / (0.75 * max(1, len(txt))))))
        _bold(dm.text_params[k], txt, k * bw + 18, y0 + max(0, (bh - int(fsb * 1.5)) // 2), fsb, rgb)
    pyds.nvds_add_display_meta_to_frame(frame_meta, dm)
