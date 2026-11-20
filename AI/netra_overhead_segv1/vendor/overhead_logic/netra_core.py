"""
netra_core.py - shared building blocks used by netra_calibrate.py and
netra_count.py:

  1. Sources      - open a video file or RTSP camera
  2. Line config  - read/write line_config.json
  3. Detector     - LibreYOLO person detection (CPU)
  4. Counter      - BoT-SORT tracking + line-crossing state machine
  5. Drawing      - line, boxes and counts, drawn at display size

The counting logic (hysteresis band, segment margin, min track age,
duplicate suppression, baseline seeding) is the same as tracker_counter.py,
bbox-only. The checked point per person is set per camera ("anchor").
"""

import csv
import json
import math
import os
import threading
import time
from collections import deque
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

import cv2
import numpy as np

import netra_settings as S


# ===========================================================================
# 1. Sources
# ===========================================================================
def is_live(source: str) -> bool:
    return source.lower().startswith(("rtsp://", "rtsps://", "http://", "https://"))


def open_capture(source: str) -> cv2.VideoCapture:
    cap = cv2.VideoCapture(source, cv2.CAP_FFMPEG)
    if cap.isOpened():
        cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)  # keep only the newest frame
    return cap


def mask_url(url: str) -> str:
    """Hide the password when printing an RTSP URL."""
    if "://" not in url or "@" not in url:
        return url
    scheme, rest = url.split("://", 1)
    creds, host = rest.rsplit("@", 1)
    return f"{scheme}://{creds.split(':', 1)[0]}:****@{host}"


def camera_by_name(name: str) -> Optional[dict]:
    for cam in S.CAMERAS:
        if cam["name"] == name:
            return cam
    return None


def pick_interactively() -> list:
    """Menu used when a script is run with no arguments (e.g. VS Code's
    Run button). Returns a list of (name, source) pairs."""
    lines = load_all_lines()
    print("\nCameras:")
    for i, cam in enumerate(S.CAMERAS, start=1):
        status = "line OK" if cam["name"] in lines else "no line yet"
        print(f"  {i}. {cam['name']:<10} [{status}]  {mask_url(cam['url'])}")
    print("\nEnter a number (4), several (1,4,5), 'all', or a video file path (test2.mp4).")
    choice = input("> ").strip().strip('"')

    if not choice or choice.lower() == "q":
        raise SystemExit(0)
    if choice.lower() == "all":
        return [(c["name"], c["url"]) for c in S.CAMERAS]
    parts = [p.strip() for p in choice.split(",")]
    if all(p.isdigit() for p in parts):
        picked = []
        for p in parts:
            idx = int(p)
            if not 1 <= idx <= len(S.CAMERAS):
                raise SystemExit(f"No camera number {idx}.")
            cam = S.CAMERAS[idx - 1]
            picked.append((cam["name"], cam["url"]))
        return picked
    if os.path.exists(choice) or is_live(choice):
        from pathlib import Path
        return [(Path(choice).stem if not is_live(choice) else "custom_stream", choice)]
    raise SystemExit(f"Not a camera number or an existing file: {choice}")


def grab_frame(source: str, seek_seconds: float = None):
    """One frame for calibration. Live: newest of several frames.
    File: the frame at seek_seconds (default: middle of the video)."""
    cap = open_capture(source)
    if not cap.isOpened():
        return None
    frame = None
    if is_live(source):
        for _ in range(10):
            ok, f = cap.read()
            if ok:
                frame = f
    else:
        total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
        target = total // 2 if seek_seconds is None else int(seek_seconds * fps)
        if total > 0:
            target %= total
        cap.set(cv2.CAP_PROP_POS_FRAMES, max(0, target))
        ok, f = cap.read()
        frame = f if ok else None
    cap.release()
    return frame


# ===========================================================================
# 2. Line config (line_config.json)
# ===========================================================================
def load_all_lines() -> dict:
    if not os.path.exists(S.LINE_CONFIG_PATH):
        return {}
    try:
        with open(S.LINE_CONFIG_PATH, "r") as f:
            return json.load(f)
    except json.JSONDecodeError:
        print(f"WARNING: {S.LINE_CONFIG_PATH} is not valid JSON - ignoring it.")
        return {}


def load_line(name: str) -> dict:
    lines = load_all_lines()
    if name not in lines:
        raise KeyError(
            f"No line for '{name}' in {S.LINE_CONFIG_PATH}. "
            f"Run: python netra_calibrate.py {name}"
        )
    entry = dict(lines[name])
    entry.setdefault("invert", False)
    entry.setdefault("anchor", S.DEFAULT_ANCHOR)
    entry.setdefault("mode", "normal")   # "normal" or "overhead"
    return entry


def save_line(name: str, entry: dict):
    lines = load_all_lines()
    lines[name] = entry
    with open(S.LINE_CONFIG_PATH, "w") as f:
        json.dump(lines, f, indent=2)


# ===========================================================================
# 3. Detector
# ===========================================================================
def detector_backend(model_name: str) -> str:
    """'ultralytics' for yolo*.pt (e.g. yolo26s.pt), else 'libreyolo'."""
    return "ultralytics" if Path(model_name).name.lower().startswith("yolo") else "libreyolo"


class PersonDetector:
    """One model shared by all cameras. On a CPU the cameras can't run
    inference in parallel anyway, so sharing one model (behind a lock)
    gives the same speed with far less memory than one per camera.

    Both libraries return the same Results shape (boxes.xyxy / .conf /
    .cls), so everything after detection - tracking, counting - is
    identical whichever model is used. That is what makes the bbox-logic
    comparison fair."""

    def __init__(self, model_name: str = None):
        self.model_name = model_name or S.MODEL
        self.backend = detector_backend(self.model_name)
        print(f"Loading detector '{self.model_name}' ({self.backend}) on {S.DEVICE} ...")
        if self.backend == "ultralytics":
            print("  NOTE: Ultralytics is AGPL-3.0 - comparison testing only, not for the product.")
            from ultralytics import YOLO

            self.model = YOLO(self.model_name)
        else:
            from libreyolo import LibreYOLO

            self.model = LibreYOLO(self.model_name, device=S.DEVICE)
        self._lock = threading.Lock()

    def detect(self, frame: np.ndarray):
        import supervision as sv

        with self._lock:
            if self.backend == "ultralytics":
                result = self.model.predict(
                    frame,
                    conf=S.CONFIDENCE_THRESHOLD,
                    iou=S.NMS_IOU_THRESHOLD,
                    imgsz=S.INFERENCE_IMAGE_SIZE,
                    device=S.DEVICE,
                    classes=[S.PERSON_CLASS_ID],
                    verbose=False,
                )
            else:
                result = self.model(
                    frame,
                    conf=S.CONFIDENCE_THRESHOLD,
                    iou=S.NMS_IOU_THRESHOLD,
                    imgsz=S.INFERENCE_IMAGE_SIZE,
                )
        if isinstance(result, (list, tuple)):
            result = result[0]

        boxes = result.boxes
        if boxes is None or len(boxes) == 0:
            return sv.Detections.empty()

        detections = sv.Detections(
            xyxy=_to_numpy(boxes.xyxy),
            confidence=_to_numpy(boxes.conf),
            class_id=_to_numpy(boxes.cls).astype(int),
        )
        detections = detections[detections.class_id == S.PERSON_CLASS_ID]
        if len(detections) > 1:
            detections = detections.with_nms(threshold=S.NMS_IOU_THRESHOLD, class_agnostic=True)
        return detections


def _to_numpy(value) -> np.ndarray:
    return value.cpu().numpy() if hasattr(value, "cpu") else np.asarray(value)


# ===========================================================================
# 4. Counter
# ===========================================================================
def signed_distance(pt, p1, p2):
    a = p2[1] - p1[1]
    b = p1[0] - p2[0]
    c = -(a * p1[0] + b * p1[1])
    return (a * pt[0] + b * pt[1] + c) / (math.hypot(a, b) or 1e-6)


def near_segment(pt, p1, p2, margin_frac):
    seg_len_sq = (p2[0] - p1[0]) ** 2 + (p2[1] - p1[1]) ** 2
    if seg_len_sq < 1e-6:
        return False
    t = ((pt[0] - p1[0]) * (p2[0] - p1[0]) + (pt[1] - p1[1]) * (p2[1] - p1[1])) / seg_len_sq
    return -margin_frac <= t <= 1.0 + margin_frac


def in_roi(pt, roi):
    return roi[0] <= pt[0] <= roi[2] and roi[1] <= pt[1] <= roi[3]


def bbox_iou(a, b):
    ix1, iy1 = max(a[0], b[0]), max(a[1], b[1])
    ix2, iy2 = min(a[2], b[2]), min(a[3], b[3])
    inter = max(0.0, ix2 - ix1) * max(0.0, iy2 - iy1)
    union = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
    return inter / union if union > 1e-6 else 0.0


def anchor_point(box, anchor: str):
    x1, y1, x2, y2 = box
    cx = (x1 + x2) / 2
    if anchor == "center":
        return (cx, (y1 + y2) / 2)
    if anchor == "top_center":
        return (cx, y1)
    return (cx, y2)  # bottom_center


@dataclass
class TrackedPerson:
    tracker_id: int
    box: tuple
    point: tuple
    suppressed: bool
    age: int


class CameraCounter:
    """Tracking + counting for ONE camera. Each camera needs its own
    instance: tracker IDs must never mix between streams."""

    def __init__(self, name: str, frame_width: int, frame_height: int, fps: float, model_tag: str = None,
                 live: bool = False):
        from trackers import BoTSORTTracker

        self.name = name
        self.width, self.height = frame_width, frame_height

        line = load_line(name)
        self.p1 = (line["x1"] * frame_width, line["y1"] * frame_height)
        self.p2 = (line["x2"] * frame_width, line["y2"] * frame_height)
        self.invert = bool(line["invert"])
        self.anchor = line["anchor"] if line["anchor"] in S.ANCHORS else S.DEFAULT_ANCHOR
        self.overhead = line["mode"] == "overhead"
        self.fps = fps or 25.0
        # Live streams: only some frames are processed (CPU), so time-based
        # windows (relink) must use the PROCESSING rate, measured here.
        self.live = live
        self.proc_fps = None
        self._last_update_t = None

        # Overhead cameras: weaker detections and small, fast-moving boxes,
        # so start tracks at lower confidence and keep lost tracks longer.
        if self.overhead:
            self.anchor = "center"  # box centre = person's floor position from above
            activation = S.OVERHEAD.track_activation_threshold
            lost_buffer = S.OVERHEAD.lost_track_buffer
        else:
            activation = S.TRACKER.track_activation_threshold
            lost_buffer = S.TRACKER.lost_track_buffer
        self.tracker = BoTSORTTracker(
            lost_track_buffer=lost_buffer,
            frame_rate=fps,
            track_activation_threshold=activation,
        )

        # Normal: band = fraction of frame diagonal. Overhead: band follows
        # the typical person width (updated every frame, see _update_band).
        self.band = S.COUNTING.hysteresis_band_frac * math.hypot(frame_width, frame_height)
        self.recent_widths = deque(maxlen=200)
        self.typical_width = None

        # Relink (overhead): recently lost tracks that a new ID may continue.
        # tid -> (last_point, last_frame, side, age)
        self.lost_tracks: dict[int, tuple] = {}
        self.relinks = 0
        self.wide_boxes = 0

        # Track-end decision (overhead): where each track started, and whether
        # it was already counted live, so it is never counted twice.
        self.track_start_side: dict[int, Optional[str]] = {}
        self.track_counted: dict[int, bool] = {}
        self.end_decisions = 0
        c = S.COUNTING
        self.roi = (c.roi_x_min * frame_width, c.roi_y_min * frame_height,
                    c.roi_x_max * frame_width, c.roi_y_max * frame_height)

        self.total_in = 0
        self.total_out = 0
        self.frame_index = 0
        self.track_age: dict[int, int] = {}
        self.track_last_seen: dict[int, int] = {}
        self.track_side: dict[int, Optional[str]] = {}
        self.track_last_point: dict[int, tuple] = {}

        os.makedirs(S.CROSSING_LOG_DIR, exist_ok=True)
        tag = model_tag or Path(S.MODEL).stem
        log_path = os.path.join(S.CROSSING_LOG_DIR, f"crossings_{name}_{tag}.csv")
        self._csv_file = open(log_path, "w", newline="")
        self._csv = csv.writer(self._csv_file)
        self._csv.writerow(["timestamp", "camera", "tracker_id", "direction", "camera_occupancy_after"])

    @property
    def occupancy(self) -> int:
        return max(0, self.total_in - self.total_out)

    def _debug(self, msg):
        if S.DEBUG_COUNTING_DECISIONS:
            print(f"[{self.name} frame {self.frame_index}] {msg}")

    def _strict_side(self, pt, tid):
        """Confirmed side, or None if not clearly past the line yet."""
        if not in_roi(pt, self.roi):
            self._debug(f"tid={tid} rejected - outside ROI")
            return None
        if not near_segment(pt, self.p1, self.p2, S.COUNTING.segment_margin_frac):
            self._debug(f"tid={tid} rejected - outside segment margin")
            return None
        d = signed_distance(pt, self.p1, self.p2)
        if d > self.band:
            return "pos"
        if d < -self.band:
            return "neg"
        self._debug(f"tid={tid} inside hysteresis band (d={d:.1f}, band={self.band:.1f})")
        return None

    def _update_band(self, observations):
        """Overhead only: band = band_person_frac x typical person width, capped."""
        for obs in observations:
            x1, _, x2, _ = obs["box"]
            self.recent_widths.append(x2 - x1)
        if len(self.recent_widths) >= 10:
            self.typical_width = float(np.median(self.recent_widths))
            # Close cameras make people huge; cap the band so a person can
            # still get clearly past the line inside a short view.
            cap = S.OVERHEAD.band_max_frac * math.hypot(self.width, self.height)
            self.band = max(min(S.OVERHEAD.band_person_frac * self.typical_width, cap), 3.0)

    def _try_relink(self, tid, point):
        """Overhead only: a NEW track that appears close to where another track
        was just lost is treated as the same person continuing. It inherits the
        lost track's side and age, so if it is now on the other side of the
        line, the normal state machine counts the crossing once."""
        if not self.overhead or self.typical_width is None:
            return False
        max_gap = S.OVERHEAD.relink_seconds * self.eff_fps
        max_dist = S.OVERHEAD.relink_person_widths * self.typical_width
        best, best_d = None, None
        for lost_id, (pt, last_frame, side, age) in self.lost_tracks.items():
            if self.frame_index - last_frame > max_gap or side is None:
                continue
            d = math.dist(pt, point)
            if d <= max_dist and (best_d is None or d < best_d):
                best, best_d = lost_id, d
        if best is None:
            return False
        _, _, side, age = self.lost_tracks.pop(best)
        self.track_side[tid] = side
        self.track_age[tid] = age
        self.track_start_side[tid] = self.track_start_side.pop(best, None)
        self.track_counted[tid] = self.track_counted.pop(best, False)
        self.relinks += 1
        self._debug(f"tid={tid} RELINKED to lost tid={best} (dist={best_d:.0f}px, side={side})")
        return True

    def _end_side(self, pt):
        """Side with only a small margin (track-end decision)."""
        if not near_segment(pt, self.p1, self.p2, S.COUNTING.segment_margin_frac):
            return None
        d = signed_distance(pt, self.p1, self.p2)
        if self.typical_width is not None:
            margin = S.OVERHEAD.end_margin_person_frac * self.typical_width
        else:
            margin = 0.5 * self.band   # person size not learned yet
        return "pos" if d > margin else "neg" if d < -margin else None

    def _count(self, tid, prev_side, new_side, how):
        direction = "in" if prev_side == "neg" else "out"
        if self.invert:
            direction = "out" if direction == "in" else "in"
        if direction == "in":
            self.total_in += 1
        else:
            self.total_out += 1
        self.track_counted[tid] = True
        self._csv.writerow([f"{time.time():.3f}", self.name, tid, direction, self.occupancy])
        self._csv_file.flush()
        self._debug(f"tid={tid} COUNTED {direction} ({how})")

    def _finalize_track(self, tid, last_point, age):
        """Overhead: a track has ended for good. If it started on one side
        and ended on the other, and wasn't counted live, count it now."""
        start = self.track_start_side.pop(tid, None)
        counted = self.track_counted.pop(tid, False)
        if not (self.overhead and S.OVERHEAD.end_decision) or counted:
            return
        end = self._end_side(last_point)
        if start and end and start != end and age >= S.OVERHEAD.end_min_track_age:
            self.end_decisions += 1
            self._count(tid, start, end, "track-end decision")
        else:
            self._debug(f"tid={tid} ended: start={start} end={end} age={age} - not counted")

    def _loose_side(self, pt):
        """Raw sign only - seeds a new track's baseline side."""
        d = signed_distance(pt, self.p1, self.p2)
        return "pos" if d > 0 else "neg" if d < 0 else None

    @property
    def eff_fps(self) -> float:
        """Processed frames per second of real time."""
        return self.proc_fps if (self.live and self.proc_fps) else self.fps

    def update(self, detections, frame) -> list:
        self.frame_index += 1
        now = time.monotonic()
        if self.live and self._last_update_t is not None:
            dt = now - self._last_update_t
            if dt > 0:
                rate = 1.0 / dt
                self.proc_fps = rate if self.proc_fps is None else 0.8 * self.proc_fps + 0.2 * rate
        self._last_update_t = now
        tracked = self.tracker.update(detections, frame=frame)

        observations = []
        for i in range(len(tracked)):
            tid = int(tracked.tracker_id[i])
            if tid == -1:
                continue  # not a confirmed track yet
            box = tuple(float(v) for v in tracked.xyxy[i])
            observations.append({"tid": tid, "box": box, "point": anchor_point(box, self.anchor)})

        if self.overhead:
            self._update_band(observations)
            # Tracks seen last frame but not this one become relink candidates
            # (done BEFORE new tracks are handled, so a new ID can pick them up
            # in the same frame the old one vanished).
            seen_now = {obs["tid"] for obs in observations}
            for tid, last in self.track_last_seen.items():
                if last == self.frame_index - 1 and tid not in seen_now and tid in self.track_last_point:
                    self.lost_tracks[tid] = (self.track_last_point[tid], last,
                                             self.track_side.get(tid), self.track_age.get(tid, 1))
            max_gap = S.OVERHEAD.relink_seconds * self.eff_fps
            kept = {}
            for t, v in self.lost_tracks.items():
                if t in seen_now:
                    continue                      # it came back - not lost
                if self.frame_index - v[1] <= max_gap:
                    kept[t] = v                   # still waiting for a possible relink
                else:
                    self._finalize_track(t, v[0], v[3])   # gone for good
            self.lost_tracks = kept

        # Track age + baseline seeding (overhead: try relink first)
        for obs in observations:
            tid = obs["tid"]
            if tid not in self.track_age:
                if not self._try_relink(tid, obs["point"]):
                    self.track_age[tid] = 1
                    self.track_side[tid] = self._loose_side(obs["point"])
                    self.track_start_side[tid] = self._end_side(obs["point"]) if self.overhead else None
                    self.track_counted[tid] = False
            else:
                self.track_age[tid] += 1
                if self.overhead and self.track_start_side.get(tid) is None:
                    self.track_start_side[tid] = self._end_side(obs["point"])
            self.track_last_seen[tid] = self.frame_index
            self.track_last_point[tid] = obs["point"]

            # Overhead: an unusually wide box may be two people merged
            if self.overhead and self.typical_width:
                x1, _, x2, _ = obs["box"]
                if x2 - x1 > S.OVERHEAD.wide_box_ratio * self.typical_width:
                    self.wide_boxes += 1
                    self._debug(f"tid={tid} wide box ({x2 - x1:.0f}px vs typical "
                                f"{self.typical_width:.0f}px) - maybe two people")

        # Duplicate suppression: a young track overlapping an older one near
        # the counting zone is the same person with a new ID.
        suppressed = set()
        mx = S.DUPLICATE.zone_margin_frac * self.width
        my = S.DUPLICATE.zone_margin_frac * self.height
        for cand in observations:
            c_age = self.track_age[cand["tid"]]
            if c_age > S.DUPLICATE.new_track_max_age:
                continue
            px, py = cand["point"]
            if not (self.roi[0] - mx <= px <= self.roi[2] + mx and self.roi[1] - my <= py <= self.roi[3] + my):
                continue
            x1, y1, x2, y2 = cand["box"]
            diag = max(math.hypot(x2 - x1, y2 - y1), 1.0)
            for other in observations:
                if other["tid"] == cand["tid"] or other["tid"] in suppressed:
                    continue
                if c_age >= self.track_age[other["tid"]]:
                    continue
                close = math.dist(cand["point"], other["point"]) <= S.DUPLICATE.feet_distance_frac * diag
                if close and bbox_iou(cand["box"], other["box"]) >= S.DUPLICATE.iou_threshold:
                    suppressed.add(cand["tid"])
                    self._debug(f"tid={cand['tid']} suppressed as duplicate of tid={other['tid']}")
                    break

        # Crossing state machine
        people = []
        for obs in observations:
            tid = obs["tid"]
            is_dup = tid in suppressed
            people.append(TrackedPerson(tid, obs["box"], obs["point"], is_dup, self.track_age[tid]))
            if is_dup:
                continue

            new_side = self._strict_side(obs["point"], tid)
            if new_side is None:
                continue
            prev_side = self.track_side.get(tid)
            if prev_side is None:
                self.track_side[tid] = new_side
                continue
            if new_side == prev_side:
                continue

            self.track_side[tid] = new_side
            if self.track_age[tid] < S.COUNTING.min_track_age:
                self._debug(f"tid={tid} {prev_side}->{new_side} not counted - track too young")
                continue

            self._count(tid, prev_side, new_side, "live")

        # Forget tracks not seen for a while
        cutoff = self.frame_index - S.DUPLICATE.track_memory_frames
        for tid in [t for t, last in self.track_last_seen.items() if last < cutoff]:
            self.track_age.pop(tid, None)
            self.track_last_seen.pop(tid, None)
            self.track_side.pop(tid, None)
            self.track_last_point.pop(tid, None)
            if tid not in self.lost_tracks:
                self.track_start_side.pop(tid, None)
                self.track_counted.pop(tid, None)

        return people

    def close(self):
        self._csv_file.close()


# ===========================================================================
# 5. Drawing (always at display size, so text is readable at any resolution)
# ===========================================================================
COLOR_LINE = (0, 255, 255)
COLOR_BOX = (255, 200, 0)
COLOR_BOX_DUP = (0, 165, 255)
COLOR_POINT = (0, 140, 255)
COLOR_TEXT = (255, 255, 255)


def draw_line_with_direction(img, p1, p2, invert: bool):
    """Yellow line with IN / OUT labels on each side. p1, p2 in img pixels."""
    p1i, p2i = (int(p1[0]), int(p1[1])), (int(p2[0]), int(p2[1]))
    cv2.line(img, p1i, p2i, COLOR_LINE, 2)
    a, b = p2[1] - p1[1], p1[0] - p2[0]
    norm = math.hypot(a, b) or 1e-6
    nx, ny = a / norm, b / norm
    mx, my = (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2
    pos_label, neg_label = ("OUT", "IN") if invert else ("IN", "OUT")
    for label, sign in ((pos_label, 1), (neg_label, -1)):
        x, y = int(mx + sign * nx * 22), int(my + sign * ny * 22)
        color = (0, 255, 0) if label == "IN" else (0, 0, 255)
        (tw, th), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 1)
        cv2.rectangle(img, (x - tw // 2 - 3, y - th // 2 - 4), (x + tw // 2 + 3, y + th // 2 + 4), (0, 0, 0), -1)
        cv2.putText(img, label, (x - tw // 2, y + th // 2), cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 1)


def draw_tile(frame, counter: CameraCounter, people: list, tile_size, fps: float = None) -> np.ndarray:
    tw, th = tile_size
    sx, sy = tw / frame.shape[1], th / frame.shape[0]
    tile = cv2.resize(frame, (tw, th))

    draw_line_with_direction(tile, (counter.p1[0] * sx, counter.p1[1] * sy),
                             (counter.p2[0] * sx, counter.p2[1] * sy), counter.invert)

    for p in people:
        x1, y1, x2, y2 = p.box
        color = COLOR_BOX_DUP if p.suppressed else COLOR_BOX
        cv2.rectangle(tile, (int(x1 * sx), int(y1 * sy)), (int(x2 * sx), int(y2 * sy)), color, 1)
        cv2.circle(tile, (int(p.point[0] * sx), int(p.point[1] * sy)), 4, COLOR_POINT, -1)
        cv2.putText(tile, f"{p.tracker_id}", (int(x1 * sx), max(int(y1 * sy) - 4, 10)),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.4, COLOR_TEXT, 1)

    overlay = tile.copy()
    cv2.rectangle(overlay, (0, 0), (200, 78), (30, 30, 30), -1)
    cv2.addWeighted(overlay, 0.6, tile, 0.4, 0, tile)
    header = counter.name + (f"  {fps:.1f} fps" if fps else "")
    cv2.putText(tile, header, (8, 17), cv2.FONT_HERSHEY_SIMPLEX, 0.45, COLOR_TEXT, 1)
    cv2.putText(tile, f"IN {counter.total_in}   OUT {counter.total_out}", (8, 42),
                cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 255, 0), 1)
    mode = "overhead" if counter.overhead else counter.anchor
    cv2.putText(tile, f"OCC {counter.occupancy}   [{mode}]", (8, 66),
                cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 255), 1)
    return tile