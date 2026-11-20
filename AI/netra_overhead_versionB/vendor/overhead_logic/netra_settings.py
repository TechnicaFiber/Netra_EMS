"""
netra_settings.py - every setting for CPU testing, in one place.

Detector: LibreYOLO (MIT), CPU only.  Tracker: BoT-SORT (Apache-2.0).
Counting lines live in line_config.json (made by netra_calibrate.py).
"""

import os
from dataclasses import dataclass

# ---------------------------------------------------------------------------
# Cameras - add / remove entries here. "name" is the key in line_config.json.
# An "@" in a password must be written as %40.
# ---------------------------------------------------------------------------
CAMERAS = [
    {"name": "camera1", "url": "rtsp://admin:<password>@192.168.1.21/cam/realmonitor?channel=1&subtype=0"},
    {"name": "camera2", "url": "rtsp://admin:<password>@192.168.1.22/cam/realmonitor?channel=1&subtype=1"},
    {"name": "camera3", "url": "rtsp://admin:<password>@192.168.1.23/cam/realmonitor?channel=1&subtype=0"},
    {"name": "camera4", "url": "rtsp://admin:<password>@192.168.1.51:554/"},
    {"name": "camera5", "url": "rtsp://admin:<password>@192.168.1.52:554/"},
    {"name": "camera6", "url": "rtsp://admin:<password>@192.168.1.53:554/"},
    {"name": "camera7", "url": "rtsp://admin:<password>@192.168.1.56:554/"},
    {"name": "camera8", "url": "rtsp://admin:<password>@192.168.1.57:554/video/live?channel=1&subtype=2&unicast=true&proto=Onvif"},
    {"name": "camera9", "url": "rtsp://admin:<password>@192.168.1.55:554/video/live?channel=1&subtype=0&unicast=true&proto=Onvif"},
]

# ---------------------------------------------------------------------------
# Detector (LibreYOLO on CPU)
# ---------------------------------------------------------------------------
# Library is picked from the file name:
#   Libre*.pt -> LibreYOLO (MIT)        yolo*.pt -> Ultralytics (AGPL-3.0, comparison tests only)
# Per run:  python netra_count.py camera8 --model yolo26s.pt
MODEL = "LibreYOLOXs.pt"
DEVICE = "cpu"
PERSON_CLASS_ID = 0
CONFIDENCE_THRESHOLD = 0.30   # raise if false boxes appear, lower if people are missed
NMS_IOU_THRESHOLD = 0.4
INFERENCE_IMAGE_SIZE = 640    # smaller = faster on CPU, less accurate


# ---------------------------------------------------------------------------
# Tracker (BoT-SORT). frame_rate is taken from each stream automatically.
# ---------------------------------------------------------------------------
@dataclass
class TrackerSettings:
    lost_track_buffer: int = 30
    track_activation_threshold: float = 0.6


TRACKER = TrackerSettings()


# ---------------------------------------------------------------------------
# Counting line
# ---------------------------------------------------------------------------
LINE_CONFIG_PATH = "line_config.json"

# Which point of each person's box is checked against the line. Set per
# camera during calibration (key 'a'); this is only the default.
#   bottom_center - feet; angled cameras looking at the doorway
#   center        - overhead / top-down cameras
#   top_center    - head; low cameras where feet are often hidden
ANCHORS = ("bottom_center", "center", "top_center")
DEFAULT_ANCHOR = "bottom_center"


@dataclass
class CountingSettings:
    # Point must clear the line by this fraction of the frame diagonal
    # before its side is confirmed (stops flicker for someone on the line).
    hysteresis_band_frac: float = 0.02
    # How far past the line's ends (fraction of line length) still counts.
    segment_margin_frac: float = 0.15
    # Counting region as fractions of the frame. Full frame: the line can be
    # anywhere depending on camera angle; the segment margin already limits
    # counting to people near the line.
    roi_x_min: float = 0.0
    roi_x_max: float = 1.0
    roi_y_min: float = 0.0
    roi_y_max: float = 1.0
    # A track must be this many frames old before a crossing counts.
    min_track_age: int = 3


COUNTING = CountingSettings()

# Print why each near-crossing was counted or rejected. Noisy.
DEBUG_COUNTING_DECISIONS = True


# ---------------------------------------------------------------------------
# Overhead mode (cameras looking straight down) - set per camera with 'o'
# in netra_calibrate.py. Only used for cameras saved with "mode": "overhead".
# ---------------------------------------------------------------------------
@dataclass
class OverheadSettings:
    band_person_frac: float = 0.25            # hysteresis band = 0.25 x typical person width ...
    band_max_frac: float = 0.04               # ... but never more than 4% of the frame diagonal (close cameras)
    track_activation_threshold: float = 0.35  # overhead detections score lower
    lost_track_buffer: int = 60               # keep briefly-missed people longer
    relink_seconds: float = 1.0               # new ID within this time ...
    relink_person_widths: float = 1.5         # ... and this close to a lost track = same person
    wide_box_ratio: float = 1.8               # box wider than this x typical = maybe 2 people (logged only)
    # Track-end decision: when a track ends, compare where it STARTED and
    # where it ENDED. Each end only needs to be this far past the line
    # (x typical person width) - much less than the live band, because
    # boxes get cut off at the image edge in short overhead views.
    end_decision: bool = True
    end_margin_person_frac: float = 0.15
    end_min_track_age: int = 2


OVERHEAD = OverheadSettings()


# ---------------------------------------------------------------------------
# Duplicate-track suppression (tracker giving one person a second ID)
# ---------------------------------------------------------------------------
@dataclass
class DuplicateSettings:
    zone_margin_frac: float = 0.12
    iou_threshold: float = 0.60
    feet_distance_frac: float = 0.08
    new_track_max_age: int = 6
    track_memory_frames: int = 45


DUPLICATE = DuplicateSettings()


# ---------------------------------------------------------------------------
# RTSP
# ---------------------------------------------------------------------------
# TCP is more reliable than OpenCV's UDP default. Must be set before any
# VideoCapture opens, so it is set here at import time.
RTSP_FORCE_TCP = True
if RTSP_FORCE_TCP:
    os.environ.setdefault("OPENCV_FFMPEG_CAPTURE_OPTIONS", "rtsp_transport;tcp")

RECONNECT_DELAY_SECONDS = 2.0


# ---------------------------------------------------------------------------
# Display
# ---------------------------------------------------------------------------
SINGLE_TILE_SIZE = (960, 540)   # one camera
MULTI_TILE_SIZE = (480, 270)    # two or more cameras
GRID_COLS = 3
FOOTER_HEIGHT = 60

# Crossing logs: one CSV per camera, e.g. netra_logs/crossings_camera4_LibreYOLOXs.csv
CROSSING_LOG_DIR = "netra_logs"