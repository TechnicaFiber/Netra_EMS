"""Runtime state of the cameras and rooms: the IN / OUT numbers shown on screen and sent to NETRA.

Two kinds of numbers exist on purpose:
  * CameraState.count_in / count_out : the "table" numbers (screen, NETRA, crossings logs). A reset (button,
    terminal, NETRA) sets them to 0.
  * the counter's own totals (OverheadCamera.counter.total_in / total_out): never reset during a run; they are
    the run totals written to events.csv / summary.txt.
"""
import csv
import logging
import os
import time

log = logging.getLogger(__name__)


class Room:
    """A room = cameras whose crossings change the same occupancy."""

    def __init__(self, room_id, name, start_occupancy):
        self.room_id, self.name, self.start = room_id, name, start_occupancy
        self.cams = []

    def totals(self):
        """(total IN, total OUT, occupancy) of this room; occupancy never below 0."""
        t_in = sum(c.count_in for c in self.cams)
        t_out = sum(c.count_out for c in self.cams)
        return t_in, t_out, max(0, self.start + t_in - t_out)


class CameraState:
    """One camera: site info, screen numbers, crossing log, and its OverheadCamera (created on its first frame)."""

    def __init__(self, site_cam, room, index, log_dir):
        self.site = site_cam                    # dict from site_config.load()
        self.name = site_cam["name"]
        self.room = room
        self.index = index                      # position in the site config (= source number)
        self.pad = index                        # nvstreammux pad = tile position (set by the layout)
        self.tag = self.name                    # on-screen name, e.g. "OH-C1" (set by the layout)
        self.count_in = self.count_out = 0
        self.frame_index = 0                    # frames counted (NETRA "frames", line flash timing)
        self.fps_frames = 0                     # frames since the last [FPS] print
        self.flash = None                       # (until frame_index, "IN"/"OUT"): line flashes after a count
        self.logged_res = False
        self.oh = None                          # counting.overhead_camera.OverheadCamera
        self.line_px = None                     # ((x1, y1), (x2, y2)) in mux pixels
        self.invert = site_cam["invert"]
        os.makedirs(log_dir, exist_ok=True)
        path = os.path.join(log_dir, f"crossings_{self.name}.csv")
        new = not os.path.exists(path)
        self._csv_f = open(path, "a", newline="")
        self._csv = csv.writer(self._csv_f)
        if new:
            self._csv.writerow(["timestamp", "camera", "tracker_id", "direction",
                                "camera_occupancy_after", "room_occupancy_after"])

    @property
    def occupancy(self):
        return max(0, self.count_in - self.count_out)

    def setup_line(self, width, height):
        """Line in mux pixels from the fractions of the site config."""
        L = self.site["line"]
        self.line_px = ((L["x1"] * width, L["y1"] * height), (L["x2"] * width, L["y2"] * height))
        log.info("[LINE] %s: p1=%s p2=%s invert=%s", self.name, self.line_px[0], self.line_px[1], self.invert)

    def reset(self):
        self.count_in = self.count_out = 0

    def log_crossing(self, track_id, direction, room_occ):
        self._csv.writerow([f"{time.time():.3f}", self.name, track_id, direction, self.occupancy, room_occ])
        self._csv_f.flush()

    def close(self):
        try:
            self._csv_f.close()
        except Exception:  # noqa: BLE001
            pass


class EventLog:
    """<log_dir>/events.csv: one row per crossing with room / door / camera ids (for NETRA / reports)."""

    def __init__(self, log_dir):
        os.makedirs(log_dir, exist_ok=True)
        path = os.path.join(log_dir, "events.csv")
        new = not os.path.exists(path)
        self._f = open(path, "a", newline="")
        self._w = csv.writer(self._f)
        if new:
            self._w.writerow(["timestamp", "room_id", "door_id", "camera_id", "camera_name", "frame_num",
                              "track_id", "direction", "room_total_in", "room_total_out", "room_occupancy"])

    def write(self, cam, track_id, direction, frame_num):
        t_in, t_out, occ = cam.room.totals()
        self._w.writerow([f"{time.time():.3f}", cam.room.room_id, cam.site["door_id"], cam.site["camera_id"],
                          cam.name, frame_num, track_id, direction, t_in, t_out, occ])
        self._f.flush()

    def close(self):
        try:
            self._f.close()
        except Exception:  # noqa: BLE001
            pass
