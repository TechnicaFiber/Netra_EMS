"""Unit tests of the counting logic (no GPU / DeepStream needed; needs numpy + opencv for the teammate's module).

    python3 -m pytest tests/        or        python3 tests/test_counting.py
A synthetic round 'mask' walks across a horizontal line; the counter must count exactly one crossing in the
right direction, also when the camera is inverted, and never count a person who turns back at the line.
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from netra_overhead.counting.mask_person import MaskPerson  # noqa: E402
from netra_overhead.counting.overhead_camera import OverheadCamera  # noqa: E402

W, H, FPS = 1920, 1080, 15.0
LINE = ((300.0, 540.0), (1600.0, 540.0))         # horizontal line in the middle; below it = "neg" side, walking UP (neg -> pos) = IN


def person(cx, cy, r=90.0, conf=0.8):
    """A filled circle of radius r as a mask (8x8 px cells)."""
    n = int(2 * r // 8) + 1
    yy, xx = np.mgrid[0:n, 0:n]
    m = ((xx - n / 2) ** 2 + (yy - n / 2) ** 2) <= (n / 2) ** 2
    area = float(m.sum()) * 64.0
    return MaskPerson(cx, cy, area, (cx - n * 4, cy - n * 4, n * 8.0, n * 8.0), m, conf=conf)


def walk(tmp, ys, invert=False, x=900.0):
    cam = OverheadCamera("test", W, H, LINE, invert, FPS, str(tmp))
    events = []
    for i, y in enumerate(ys):
        p = person(x, y)
        events += cam.update([p], [p.conf], i, i / FPS)
    for _ in range(int(4 * FPS)):                 # nobody for 4 s: the ID is closed
        events += cam.update([], [], 0, len(ys) / FPS)
    cam.finish()
    return events, cam.counter


def test_walk_up_counts_one_in(tmp_path):
    events, c = walk(tmp_path, np.linspace(900, 200, 40))
    assert [e["direction"] for e in events] == ["in"]
    assert (c.total_in, c.total_out) == (1, 0)


def test_walk_down_counts_one_out(tmp_path):
    events, c = walk(tmp_path, np.linspace(200, 900, 40))
    assert [e["direction"] for e in events] == ["out"]


def test_invert_flips_direction(tmp_path):
    events, _ = walk(tmp_path, np.linspace(900, 200, 40), invert=True)
    assert [e["direction"] for e in events] == ["out"]


def test_turn_back_is_not_counted(tmp_path):
    ys = list(np.linspace(900, 550, 25)) + list(np.linspace(550, 900, 25))   # reaches the band, turns back
    events, c = walk(tmp_path, ys)
    assert events == [] and (c.total_in, c.total_out) == (0, 0)


def test_weak_mask_does_not_start_an_id(tmp_path):
    cam = OverheadCamera("weak", W, H, LINE, False, FPS, str(tmp_path))
    p = person(900, 200, conf=0.2)                # below the 0.3 'low confidence' limit
    cam.update([p], [p.conf], 0, 0.0)
    assert cam.info[0][1] == "weak" and cam.info[0][2] is None
    cam.finish()


if __name__ == "__main__":
    import tempfile
    for name, fn in sorted(globals().items()):
        if name.startswith("test_"):
            with tempfile.TemporaryDirectory() as d:
                import pathlib
                fn(pathlib.Path(d))
            print("ok  ", name)
