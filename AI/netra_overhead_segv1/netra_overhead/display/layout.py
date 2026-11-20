"""Where every camera goes on the screen.

Two layouts:
  "row"  (default)  all cameras side by side in ONE row (16:9 tiles), the table strip under them:
                    per camera  tag / IN / OUT / DELAY, then a bottom line  Occupancy | GPU | CPU | FPS + clock
  "grid" (display.grid "RxC" in the site config or --grid RxC; "layout B")
                    cameras in R rows x C columns; inside the bottom of each tile a strip
                    C# | IN | OUT | DELAY, and one bottom row  Occupancy (IN / OUT) | GPU | CPU | FPS + clock

The tiler draws the camera grid (W x H); nvvideoconvert then puts it on a taller canvas (H + strip) so the
tables have their own black strip below the cameras.
"""
from dataclasses import dataclass

from ..settings import DISPLAY


@dataclass
class Layout:
    style: str            # "row" or "grid"
    rows: int
    cols: int
    grid_w: int           # tiler output width (camera grid)
    grid_h: int           # tiler output height (camera grid)
    strip_h: int          # table strip under the grid
    window_w: int
    window_h: int
    window_y: int
    label_font: int       # font of the camera tag at the top-left of each tile

    @property
    def tile_w(self):
        return self.grid_w // self.cols

    @property
    def tile_h(self):
        return self.grid_h // self.rows


def parse_grid(text):
    """'2x3' -> (2, 3); empty / bad -> None."""
    try:
        r, c = (int(v) for v in str(text).lower().replace(" ", "").split("x"))
        return (r, c) if r > 0 and c > 0 else None
    except Exception:  # noqa: BLE001
        return None


def compute(cams, rooms, grid, screen_w, screen_h):
    """Give every CameraState its tile (cam.pad) and on-screen tag; return the Layout.

    cams: [CameraState] in config order; rooms: [Room]; grid: (rows, cols) or None.
    """
    n = len(cams)
    if grid and grid[0] * grid[1] < n:
        raise ValueError(f"grid {grid[0]}x{grid[1]} has fewer tiles than the {n} cameras")
    for rm in rooms:
        for j, c in enumerate(rm.cams):
            c.tag = f"{rm.room_id}-C{j + 1}"
    for i, c in enumerate(cams):
        c.pad = i                                    # tiles in config order

    if grid:
        rows, cols = grid
        strip_h = DISPLAY.grid_bottom_h
        tw = screen_w // cols
        th = min(DISPLAY.grid_tile_h, (screen_h - strip_h) // rows)
        style = "grid"
    else:
        rows, cols = 1, max(2, n)
        strip_h = (max(len(rm.cams) for rm in rooms) + 2) * DISPLAY.row_line_height + 24
        tw = screen_w // cols
        th = tw * 9 // 16
        if th * rows + strip_h > screen_h:
            th = (screen_h - strip_h) // rows
            tw = th * 16 // 9
        style = "row"
    grid_w, grid_h = (tw * cols) // 2 * 2, (th * rows) // 2 * 2
    strip_h = strip_h // 2 * 2
    label_font = max(12, min(24, (grid_w // cols) // 22))
    return Layout(style, rows, cols, grid_w, grid_h, strip_h,
                  window_w=grid_w, window_h=grid_h + strip_h,
                  window_y=max(0, (screen_h - grid_h - strip_h) // 2), label_font=label_font)
