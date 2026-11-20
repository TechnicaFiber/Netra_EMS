"""One overhead camera: its MaskLineCounter + the result files of the run.

Result folder per run and camera:  <log_dir>/overhead/<YYYY-mm-dd_HH-MM-SS>_<camera>_link<run_tag>/
    detections.csv  every mask per frame: frame, video time, centroid, size, area, confidence, side, person ID
    events.csv      every counted crossing (video time, direction, ID, running totals)
    passages.csv    counted + not-counted passages near the line, with the reason
    paths.png       every person ID's path (thick = counted)
    summary.txt     counts and settings
(The same files and columns as the research pipeline, so the existing analysis tools keep working.)
"""
import csv
import logging
import math
import os
import time

from . import VENDOR_DIR  # noqa: F401
import netra_settings as S  # noqa: E402  teammate's settings (unchanged)
import netra_point_count as P  # noqa: E402
import netra_overhead_test as W  # noqa: E402  only for its overhead-only settings

from ..settings import COUNTING
from .line_counter import MaskLineCounter

log = logging.getLogger(__name__)

# The teammate's overhead-only settings, applied in memory once (same as their tests and the research pipeline).
OVERRIDES = W.apply_overrides()

EVENT_COLUMNS = ["video_s", "start_frame", "end_frame", "direction", "persons", "track_id", "first_strip",
                 "width_px", "lag_frames", "total_in", "total_out"]


class OverheadCamera:
    """Counter + result files of one camera."""

    def __init__(self, name, width, height, line_px, invert, fps, out_dir):
        (p1, p2) = line_px
        self.name, self.fps = name, float(fps)
        self.width, self.height = width, height
        band = S.COUNTING.hysteresis_band_frac * math.hypot(width, height)      # 2 % of the picture diagonal
        P.LINK_CONFIRM_FRAMES = max(1, math.ceil(COUNTING.confirm_s * self.fps - 1e-9))
        self.counter = MaskLineCounter(p1, p2, bool(invert), (height, width, 3), self.fps, band)
        self.f = 0                      # frames processed
        self.info = []                  # last frame: [(person, side, id)] for drawing
        self.n_nomask = 0               # objects without a usable mask (skipped)
        self.t0 = time.time()
        self.last_t = 0.0
        self.dir = out_dir
        os.makedirs(self.dir, exist_ok=True)
        self._det_f = open(os.path.join(self.dir, "detections.csv"), "w", newline="")
        self._det = csv.writer(self._det_f)
        self._det.writerow(["frame", "video_s", "src_frame", "mask_cx", "mask_cy", "mask_size", "mask_area",
                            "conf", "side", "track_id"])
        self.finished = False
        log.info("[OVERHEAD] %s: version B mask counting, fps=%g, band %.0fpx, confirm %d frame(s), invert=%s; "
                 "overhead settings %s; log -> %s", name, self.fps, band, P.LINK_CONFIRM_FRAMES, bool(invert),
                 OVERRIDES, self.dir)

    def update(self, people, confs, src_frame, video_s, n_nomask=0):
        """Count one frame. people: [MaskPerson], confs: their confidences, video_s: frame time (s).
        Returns the new count events (dicts with 'direction' 'in' / 'out', 'track_id', 'video_s')."""
        self.f += 1
        self.last_t = video_s
        self.n_nomask += n_nomask
        events, info = self.counter.update_people(people, self.f, video_s)
        self.info = info
        for (p, side, tid), cf in zip(info, confs):
            self._det.writerow([self.f, round(video_s, 3), src_frame, *[round(v, 1) for v in p.geom()],
                                round(float(cf), 3), side or "", tid if tid is not None else ""])
        for ev in events:
            ev["video_s"] = round(video_s, 3)
        return events

    def finish(self):
        """Close the counter and write events.csv, passages.csv, paths.png and summary.txt (once)."""
        if self.finished:
            return
        self.finished = True
        c = self.counter
        c.finish(self.f)
        self._det_f.close()
        with open(os.path.join(self.dir, "events.csv"), "w", newline="") as fh:
            wr = csv.DictWriter(fh, fieldnames=EVENT_COLUMNS, extrasaction="ignore")
            wr.writeheader()
            wr.writerows(c.events)
        with open(os.path.join(self.dir, "passages.csv"), "w", newline="") as fh:
            wr = csv.writer(fh)
            wr.writerow(["zone", "start_frame", "end_frame", "seconds", "counted", "reason"])
            for p_ in sorted(c.all_passages, key=lambda x: x.start):
                wr.writerow([p_.strip, p_.start, p_.last, round(p_.frames / self.fps, 2), int(p_.used), p_.reason])
        try:
            c.paths_image(os.path.join(self.dir, "paths.png"), None)
        except Exception as e:  # noqa: BLE001 - a picture problem never loses the counts
            log.warning("[OVERHEAD] paths.png not made: %s", e)
        summary = [
            f"camera: {self.name}   point: mask centroid   IDs: {c.id_label}   "
            f"detector: RF-DETR-Seg nano (TensorRT FP16, DeepStream)   version: B",
            f"frames processed: {self.f}   video time {self.last_t:.1f} s   fps used {self.fps:g}   "
            f"wall {time.time() - self.t0:.0f} s",
            f"counted: IN {c.total_in}  OUT {c.total_out}",
            f"line band: {c.band:.0f}px   confirm {P.LINK_CONFIRM_FRAMES} frame(s)   "
            f"IDs: {len(c.all_tracks) + len(c.tracks)}",
            f"passages: {len(c.all_passages)} ({sum(p_.used for p_ in c.all_passages)} counted)   "
            f"hand-offs counted: {c.n_handoffs}   objects without a usable mask: {self.n_nomask}",
            f"overhead settings changed (teammate's netra_overhead_test.py): {OVERRIDES}"]
        with open(os.path.join(self.dir, "summary.txt"), "w") as fh:
            fh.write("\n".join(summary) + "\n")
        for line in summary:
            log.info("[OVERHEAD] %s", line)
        log.info("[OVERHEAD] saved: %s", self.dir)
