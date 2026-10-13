#!/usr/bin/env python3
"""
deepstream_people_counter_multi_v7.py
-------------------------------------
(latest version, 30-09-2026; patched: baseline seeding at track birth, aligned with laptop logic)
v5 = ROOMS in ONE pipeline (option C): all cameras in ONE batch -> one AI,
  one tracker; each camera belongs to a room (--rooms-config rooms.json);
  counts per camera, totals + occupancy per room; one display row per room
  with the room's total in the last tile of its row.
v6 = display: one camera row per room + a SUMMARY row at the bottom with each
  room's TOTAL IN / TOTAL OUT / OCCUPANCY (squarer screen, bigger tiles);
  label fonts sized to the tile.
v7 = --config ai/site_config.json: rooms -> doors -> cameras (ids, address,
  line, direction) and start occupancy from ONE file, read once at start
  (site_config.py). --start-occ R1=5 overrides a room's start for one run.
  Every crossing also goes to logs/events.csv with room_id/door_id/camera_id.
v3 = v2 (teammate's counting logic) + display upgrades:
  * better privacy blur: strong Gaussian that scales with person size,
    computed on a small copy to keep CPU use low
  * bounding boxes hidden; a small arrow is drawn above each person
    (--show-boxes brings the boxes back)
  * per-camera timestamps with milliseconds: the camera's own capture time
    (from RTSP/RTCP NTP) and the Jetson time, plus the delay and the
    time spread between cameras in the same batch

Multi-camera (batched) people counter -- v2 COUNTING LOGIC.

v2 = same DeepStream pipeline as deepstream_people_counter_multi.py (3-camera
batching, bounded queues, tiled display, room total, privacy blur), but the
counting state machine is replaced with the teammate's tested logic from
AI_Pipeline/tracker_counter.py (OccupancyCounter), ported to DeepStream:
  * NO "seed" side at track birth -- a side is only recorded once the
    feet point is clearly past the hysteresis band AND near the line
  * minimum track age (3 frames) before a crossing is allowed to count
  * geometric duplicate suppression: a young track that overlaps an older
    one near the counting zone (IoU + feet distance) is the same person
    after an ID switch and is ignored
  * stale tracks forgotten after 45 frames unseen
  * occupancy = max(0, total_in - total_out)
  * optional per-camera direction flip ("invert": true in line_config.json)
  * every crossing logged to logs/crossings_<camera>.csv
Tracking itself stays on DeepStream nvtracker (NvDeepSORT/NvDCF) -- the
teammate's BoT-SORT was the CPU-pipeline tracker and is not needed here.

Earlier notes (multi-camera base):

The original single-camera file is NOT changed -- this is a separate file.
The counting math (signed_distance / segment_projection_param /
near_segment / in_roi / determine_side_bbox) is copied unchanged. What is
new:
  * N cameras, one source bin each, batched by ONE nvstreammux
  * ONE nvinfer (batch-size = N) and ONE nvtracker shared by all cameras
  * bounded queues between stages; leaky queues at the camera inputs and
    in front of the display, so a slow stage DROPS OLD FRAMES instead of
    building up lag
  * separate IN / OUT / OCC counters and a separate counting line per
    camera (selected by frame_meta.pad_index)
  * tiled display (all cameras in one window)
  * per-camera FPS printout every 5 s

Pipeline:
    N x [ uridecodebin -> queue(leaky) ] -> nvstreammux (batch=N)
      -> queue -> nvinfer (batch=N) -> queue -> nvtracker -> queue
      -> [counting probe] nvmultistreamtiler -> queue
      -> nvvideoconvert -> nvdsosd -> queue(leaky) -> sink

Usage (3 cameras -- order of --uri and --camera-name must match):
    python3 deepstream_people_counter_multi.py \
        --uri "rtsp://user:pass@CAM1/..." --camera-name camera1 \
        --uri "rtsp://user:pass@CAM2/..." --camera-name camera2 \
        --uri "rtsp://user:pass@CAM3/..." --camera-name camera3 \
        --pgie-config pgie_peoplenet_b3.txt \
        --tracker-ll-config tracker_nvdeepsort.yml \
        --line-config ai/line_config.json \
        --person-class-id 0
"""

import argparse
import signal
import csv
import json
import json
import math
import os
import sys
import time

import gi
gi.require_version("Gst", "1.0")
from gi.repository import Gst, GLib
import pyds
import numpy as np
import cv2

# ------------------------------------------------------------------------ #
# COUNTING CONFIG -- values from AI_Pipeline/config.py (teammate's tested set)
# ------------------------------------------------------------------------ #
HYSTERESIS_BAND_FRAC = 0.02      # CountingConfig.hysteresis_band_frac
SEGMENT_MARGIN_FRAC = 0.15       # CountingConfig.segment_margin_frac
# ROI: teammate used y_min=0.45; kept at 0.0 here because camera3's line is
# in the upper part of its frame. Only people near the line are counted anyway.
COUNTING_ROI = {"x_min": 0.0, "x_max": 1.0, "y_min": 0.0, "y_max": 1.0}
MIN_TRACK_AGE = 1                # CountingConfig.min_track_age  # was 3 (lone-walker sensitivity)

DUP_ZONE_MARGIN_FRAC = 0.12      # DuplicateSuppressionConfig.zone_margin_frac
DUP_IOU_THRESHOLD = 0.60         # .iou_threshold
DUP_FEET_DISTANCE_FRAC = 0.08    # .feet_distance_frac
DUP_NEW_TRACK_MAX_AGE = 6        # .new_track_max_age
TRACK_MEMORY_FRAMES = 90         # .track_memory_frames (was 45; must exceed the
                                 # tracker's maxShadowTrackingAge=68 in
                                 # tracker_nvdeepsort.yml, so a reappearing SAME id
                                 # is not treated as new and wrongly re-seeded)

UNTRACKED_OBJECT_ID = 0xFFFFFFFFFFFFFFFF   # DeepStream: object not (yet) tracked
FPS_PRINT_INTERVAL_S = 5.0
LOG_DIR = "logs"


# ------------------------------------------------------------------------ #
# PER-CAMERA COUNTER -- port of AI_Pipeline/tracker_counter.py OccupancyCounter.
# Tracking is done upstream by nvtracker; this class receives the tracked
# boxes for ONE camera for ONE frame and runs: track-age bookkeeping ->
# duplicate suppression -> crossing state machine -> stale eviction.
# ------------------------------------------------------------------------ #

class CameraCounter:
    def __init__(self, name):
        self.name = name
        self.count_in = 0
        self.count_out = 0
        self.line = None          # (p1, p2) in mux-canvas pixels
        self.invert = False
        self.width = self.height = None
        self.band = 0.0
        self.roi_px = None
        self.track_age = {}       # tid -> frames seen
        self.track_last = {}      # tid -> last frame index seen
        self.track_side = {}      # tid -> "pos" / "neg"
        self.frame_index = 0
        self.logged_res = False
        self.fps_frames = 0
        self.suppressed_total = 0
        os.makedirs(LOG_DIR, exist_ok=True)
        self._csv_path = os.path.join(LOG_DIR, f"crossings_{name}.csv")
        new_file = not os.path.exists(self._csv_path)
        self._csv = open(self._csv_path, "a", newline="")
        self._csvw = csv.writer(self._csv)
        if new_file:
            self._csvw.writerow(["timestamp", "camera", "tracker_id", "direction",
                                 "camera_occupancy_after", "room_occupancy_after"])

    @property
    def occupancy(self):
        return max(0, self.count_in - self.count_out)

    def setup(self, width, height, line, invert):
        self.width, self.height = width, height
        self.line = line
        self.invert = invert
        self.band = HYSTERESIS_BAND_FRAC * math.hypot(width, height)
        self.roi_px = (COUNTING_ROI["x_min"] * width, COUNTING_ROI["y_min"] * height,
                       COUNTING_ROI["x_max"] * width, COUNTING_ROI["y_max"] * height)

    # -- helpers identical to tracker_counter.py --
    def _determine_side(self, box):
        x1, y1, x2, y2 = box
        pt = ((x1 + x2) / 2, y2)
        p1, p2 = self.line
        if not in_roi(pt, self.roi_px):
            return None
        if not near_segment(pt, p1, p2, SEGMENT_MARGIN_FRAC):
            return None
        d = signed_distance(pt, p1, p2)
        if d > self.band:
            return "pos"
        if d < -self.band:
            return "neg"
        return None

    def _near_counting_zone(self, pt):
        mx, my = DUP_ZONE_MARGIN_FRAC * self.width, DUP_ZONE_MARGIN_FRAC * self.height
        x, y = pt
        r = self.roi_px
        return r[0] - mx <= x <= r[2] + mx and r[1] - my <= y <= r[3] + my

    def update(self, observations):
        """observations: list of (tid, (x1, y1, x2, y2)) for this camera's frame.
        Returns list of (tid, direction) crossings counted this frame."""
        self.frame_index += 1
        obs = []
        for tid, box in observations:
            feet = ((box[0] + box[2]) / 2, box[3])
            obs.append((tid, box, feet))
            if tid not in self.track_age:
                self.track_age[tid] = 1
                # BASELINE SEEDING (same as the laptop's netra_core / tracker_counter):
                # record the raw side of the feet point the moment a track appears, so a
                # crossing is still counted when the first CLEAR reading is already past
                # the line (track born near the line, fast walker, track restarted).
                if self.line is not None:                                          # PATCH_SEED_SEGMENT
                    # band-aware seed: reuse the same test the crossing state machine uses,
                    # so a track sitting ON the line (within the hysteresis band) is NOT
                    # seeded to a side -- only a clear position past the band seeds it.
                    seeded = self._determine_side(box)
                    if seeded is not None:
                        self.track_side[tid] = seeded
            else:
                self.track_age[tid] += 1
            self.track_last[tid] = self.frame_index

        # --- duplicate suppression ---
        suppressed = set()
        for c_tid, c_box, c_feet in obs:
            c_age = self.track_age[c_tid]
            if c_age > DUP_NEW_TRACK_MAX_AGE:
                continue
            if not self._near_counting_zone(c_feet):
                continue
            for e_tid, e_box, e_feet in obs:
                if e_tid == c_tid or e_tid in suppressed:
                    continue
                if c_age >= self.track_age[e_tid]:
                    continue
                diag = max(math.hypot(c_box[2] - c_box[0], c_box[3] - c_box[1]), 1.0)
                if (bbox_iou(c_box, e_box) >= DUP_IOU_THRESHOLD and
                        point_distance(c_feet, e_feet) <= DUP_FEET_DISTANCE_FRAC * diag):
                    suppressed.add(c_tid)
                    break
        self.suppressed_total += len(suppressed)

        # --- crossing state machine ---
        crossings = []
        for tid, box, feet in obs:
            if tid in suppressed:
                continue
            new_side = self._determine_side(box)
            if new_side is None:
                continue
            prev = self.track_side.get(tid)
            if prev is None:
                self.track_side[tid] = new_side
                continue
            if new_side != prev:
                self.track_side[tid] = new_side
                if self.track_age[tid] < MIN_TRACK_AGE:
                    continue          # too young to trust -- state updated, not counted
                direction = "IN" if prev == "neg" else "OUT"
                if self.invert:
                    direction = "OUT" if direction == "IN" else "IN"
                if direction == "IN":
                    self.count_in += 1
                else:
                    self.count_out += 1
                crossings.append((tid, direction))

        # --- stale eviction ---
        stale_before = self.frame_index - TRACK_MEMORY_FRAMES
        for tid in [t for t, f in self.track_last.items() if f < stale_before]:
            self.track_last.pop(tid, None)
            self.track_age.pop(tid, None)
            self.track_side.pop(tid, None)
        return crossings

    def log(self, tid, direction, room_occ):
        self._csvw.writerow([f"{time.time():.3f}", self.name, tid, direction, self.occupancy, room_occ])
        self._csv.flush()

    def close(self):
        try:
            self._csv.close()
        except Exception:
            pass


def log_event(cam, tid, direction, fnum):
    """logs/events.csv: one row per crossing with room / door / camera ids (v7)."""
    if EVENTS is None:
        return
    info = SITE_CAM.get(cam.name, {})
    t_in, t_out, occ = room_totals(cam.room)
    EVENTS[0].writerow([f"{time.time():.3f}", cam.room.get("room_id", cam.room["name"]),
                        info.get("door_id", ""), info.get("camera_id", cam.name), cam.name,
                        fnum, tid, direction, t_in, t_out, occ])
    EVENTS[1].flush()


def room_totals(room=None):
    cams = room["cams"] if room else CAMS
    t_in = sum(c.count_in for c in cams)
    t_out = sum(c.count_out for c in cams)
    start = room.get("start", 0) if room else 0
    return t_in, t_out, max(0, start + t_in - t_out)


def setup_rooms(args):
    """Read rooms.json, give every camera its room and its tile position.
    Row r = room r; camera j of that room -> tile r*cols + j; last tile of
    the row = the room's total. Without --rooms-config: one room, as before."""
    global ROOM_GRID
    by_name = {c.name: c for c in CAMS}
    if not args.rooms_config and SITE is None:
        if args.label_font <= 0:
            args.label_font = 24
        ROOMS.append({"name": args.room_name, "cams": list(CAMS), "row": None})
        for i, c in enumerate(CAMS):
            c.room = ROOMS[0]
            PAD_IDS.append(i)
            CAM_BY_PAD[i] = c
        return
    if SITE is not None:
        cfg = {"rooms": [{"name": r["name"], "room_id": r["room_id"], "start": r["start_occupancy"],
                          "cameras": [c["name"] for c in r["cameras"]]} for r in SITE["rooms"]]}
    else:
        cfg = json.load(open(args.rooms_config))
    seen = set()
    for r, room in enumerate(cfg["rooms"]):
        cams = []
        for name in room["cameras"]:
            if name not in by_name:
                sys.exit(f"[ROOMS] {name} (in {room['name']}) has no --uri/--camera-name")
            if name in seen:
                sys.exit(f"[ROOMS] {name} is listed in two rooms")
            seen.add(name)
            cams.append(by_name[name])
        ROOMS.append({"name": room["name"], "cams": cams, "row": r,
                      "room_id": room.get("room_id", room["name"]), "start": room.get("start", 0)})
    missing = [c.name for c in CAMS if c.name not in seen]
    if missing:
        sys.exit(f"[ROOMS] cameras not in any room: {', '.join(missing)}")
    cols = max(2, max(len(rm["cams"]) for rm in ROOMS))   # widest room
    per_row = max(1, cols // 2)                           # room scoreboards per summary row
    sum_rows = -(-len(ROOMS) // per_row)
    rows = len(ROOMS) + sum_rows
    ROOM_GRID = (rows, cols)
    pad_of = {}
    for rm in ROOMS:
        for j, c in enumerate(rm["cams"]):
            c.room = rm
            pad_of[c.name] = rm["row"] * cols + j
            c.tag = f"{rm.get('room_id', 'R' + str(rm['row'] + 1))}-C{j + 1}"   # PATCH_DISPLAY_TABLE
    for c in CAMS:
        PAD_IDS.append(pad_of[c.name])
        CAM_BY_PAD[pad_of[c.name]] = c
    # fit the grid inside tiler-width x tiler-height with 16:9 tiles
    tw = args.tiler_width // cols
    th = tw * 9 // 16
    if th * rows > args.tiler_height:
        th = args.tiler_height // rows
        tw = th * 16 // 9
    box_h = args.tiler_height
    args.tiler_width, args.tiler_height = (tw * cols) // 2 * 2, (th * rows) // 2 * 2
    if args.window_w <= 0 and not args.no_display:
        args.window_w, args.window_h = args.tiler_width, args.tiler_height
        args.window_y = max(0, (box_h - args.tiler_height) // 2)
    W, H = args.tiler_width, args.tiler_height
    cw = W // per_row
    for i, rm in enumerate(ROOMS):
        r, c = len(ROOMS) + i // per_row, i % per_row
        SUMMARY.append((rm, c * cw, r * (H // rows), cw, H // rows))
    if args.label_font <= 0:
        args.label_font = max(12, min(24, (W // cols) // 22))
    for rm in ROOMS:
        print(f"[ROOMS] {rm['name']}: " + ", ".join(c.name for c in rm["cams"]))
    print(f"[ROOMS] grid {rows}x{cols} ({len(ROOMS)} camera rows + {sum_rows} summary row), "
          f"tile {W // cols}x{H // rows}, label font {args.label_font}")



# place names shown on the camera tiles (config/camera_labels.json)   PATCH_CAMERA_LABELS
try:
    CAM_LABELS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                             "..", "config", "camera_labels.json")))
except Exception:
    CAM_LABELS = {}

CAMS = []
ARGS = None
ROOMS = []               # [{"name":..., "cams":[CameraCounter,...], "row":r}]
PAD_IDS = []             # PAD_IDS[i] = streammux pad (= tile position) of camera i
CAM_BY_PAD = {}          # pad id -> CameraCounter
ROOM_GRID = None         # (rows, cols) when rooms are used
SUMMARY = []             # rooms mode: [(room, x, y, w, h)] scoreboard cells (tiled pixels)
SITE = None              # loaded site_config (v7 --config)
SITE_CAM = {}            # camera name -> site camera dict (ids, line, invert)
EVENTS = None            # csv writer for logs/events.csv
RATE_ELEMS = []          # one videorate per camera (AI fps limit)
STREAMMUX = None
NO_LIMIT_FPS = 1000      # "no limit" for videorate max-rate
FPS_FILE = "ai_fps.txt"  # write a number here to change AI fps live
_fps_file_mtime = None
_fps_t0 = time.monotonic()
SYNC = {"spread_ms": None, "offset_ms": {}, "delay_ms": {}}   # latest batch timing


def fmt_ms(epoch_s):
    """HH:MM:SS.mmm in the Jetson's local time zone."""
    lt = time.localtime(epoch_s)
    return time.strftime('%H:%M:%S', lt) + f'.{int((epoch_s % 1) * 1000):03d}'


# ------------------------------------------------------------------------ #
# GEOMETRY -- unchanged
# ------------------------------------------------------------------------ #

def signed_distance(pt, p1, p2):
    x, y = pt
    x1, y1 = p1
    x2, y2 = p2
    a = y2 - y1
    b = x1 - x2
    c = -(a * x1 + b * y1)
    norm = math.hypot(a, b) or 1e-6
    return (a * x + b * y + c) / norm


def segment_projection_param(pt, p1, p2):
    x1, y1 = p1
    x2, y2 = p2
    seg_len_sq = (x2 - x1) ** 2 + (y2 - y1) ** 2
    if seg_len_sq < 1e-6:
        return 0.0
    return ((pt[0] - x1) * (x2 - x1) + (pt[1] - y1) * (y2 - y1)) / seg_len_sq


def near_segment(pt, p1, p2, margin_frac):
    t = segment_projection_param(pt, p1, p2)
    return -margin_frac <= t <= 1.0 + margin_frac


def in_roi(pt, roi_px):
    x, y = pt
    x_min, y_min, x_max, y_max = roi_px
    return x_min <= x <= x_max and y_min <= y <= y_max


def bbox_iou(a, b):
    ix1, iy1 = max(a[0], b[0]), max(a[1], b[1])
    ix2, iy2 = min(a[2], b[2]), min(a[3], b[3])
    inter = max(0.0, ix2 - ix1) * max(0.0, iy2 - iy1)
    union = (max(0.0, a[2] - a[0]) * max(0.0, a[3] - a[1]) +
             max(0.0, b[2] - b[0]) * max(0.0, b[3] - b[1]) - inter)
    return 0.0 if union <= 1e-6 else inter / union


def point_distance(a, b):
    return math.hypot(a[0] - b[0], a[1] - b[1])


def determine_side_bbox(pt, p1, p2, band, roi_px):
    if not in_roi(pt, roi_px):
        return None
    if not near_segment(pt, p1, p2, SEGMENT_MARGIN_FRAC):
        return None
    d = signed_distance(pt, p1, p2)
    if d > band:
        return "pos"
    if d < -band:
        return "neg"
    return None


# ------------------------------------------------------------------------ #
# LINE LOADING -- same line_config.json format, looked up per camera name
# ------------------------------------------------------------------------ #

def load_line(path, camera_name, width, height):
    if camera_name in SITE_CAM:
        L = SITE_CAM[camera_name]["line"]
        p1 = (L["x1"] * width, L["y1"] * height)
        p2 = (L["x2"] * width, L["y2"] * height)
        inv = SITE_CAM[camera_name]["invert"]
        print(f"[load_line] '{camera_name}' (site config) -> p1={p1}, p2={p2}, invert={inv}")
        return (p1, p2), inv
    default = ((0.1 * width, 0.7 * height), (0.9 * width, 0.7 * height))
    if not os.path.exists(path):
        print(f"[load_line] NOTICE: {path} not found. Using default line for '{camera_name}'.")
        return default, False
    try:
        with open(path, "r") as f:
            config = json.load(f)
        if camera_name not in config:
            print(f"[load_line] NOTICE: '{camera_name}' not in {path}. Using default line.")
            return default, False
        line = config[camera_name]
        p1 = (line["x1"] * width, line["y1"] * height)
        p2 = (line["x2"] * width, line["y2"] * height)
        invert = bool(line.get("invert", False))
        print(f"[load_line] '{camera_name}' -> pixel p1={p1}, p2={p2}, invert={invert}")
        return (p1, p2), invert
    except Exception as e:
        print(f"[load_line] Error reading {path}: {e}. Using default line for '{camera_name}'.")
        return default, False


# ------------------------------------------------------------------------ #
# COUNTING PROBE -- on the TILER'S SINK PAD, i.e. BEFORE tiling, so every
# frame in the batch is still a separate camera frame in mux-canvas
# coordinates (same coordinates the single-camera math used).
# ------------------------------------------------------------------------ #

def counting_probe(pad, info, u_data):
    global _fps_t0

    gst_buffer = info.get_buffer()
    if not gst_buffer:
        return Gst.PadProbeReturn.OK

    batch_meta = pyds.gst_buffer_get_nvds_batch_meta(hash(gst_buffer))
    width, height = ARGS.mux_width, ARGS.mux_height
    band = HYSTERESIS_BAND_FRAC * math.hypot(width, height)
    roi_px = (
        COUNTING_ROI["x_min"] * width,
        COUNTING_ROI["y_min"] * height,
        COUNTING_ROI["x_max"] * width,
        COUNTING_ROI["y_max"] * height,
    )

    batch_cam_times = {}
    l_frame = batch_meta.frame_meta_list
    while l_frame is not None:
        try:
            frame_meta = pyds.NvDsFrameMeta.cast(l_frame.data)
        except StopIteration:
            break

        cam = CAM_BY_PAD.get(frame_meta.pad_index)
        if cam is None:
            try:
                l_frame = l_frame.next
            except StopIteration:
                break
            continue
        cam.fps_frames += 1
        fnum = frame_meta.frame_num

        if not cam.logged_res:
            print(f"[DEBUG] {cam.name}: native {frame_meta.source_frame_width}x"
                  f"{frame_meta.source_frame_height} | mux canvas {width}x{height}")
            cam.logged_res = True

        if cam.line is None:
            line, invert = load_line(ARGS.line_config, cam.name, width, height)
            cam.setup(width, height, line, invert)
        p1, p2 = cam.line

        observations = []
        l_obj = frame_meta.obj_meta_list
        while l_obj is not None:
            try:
                obj_meta = pyds.NvDsObjectMeta.cast(l_obj.data)
            except StopIteration:
                break
            if (obj_meta.class_id == ARGS.person_class_id and
                    obj_meta.object_id != UNTRACKED_OBJECT_ID):
                r = obj_meta.rect_params
                observations.append((obj_meta.object_id,
                                     (r.left, r.top, r.left + r.width, r.top + r.height)))
            try:
                l_obj = l_obj.next
            except StopIteration:
                break

        for tid, direction in cam.update(observations):
            _, _, room_occ = room_totals(cam.room)
            cam.log(tid, direction, room_occ)
            log_event(cam, tid, direction, fnum)
            print(f"[COUNT] {cam.name} track {tid}: {direction}  "
                  f"IN={cam.count_in} OUT={cam.count_out} OCC={cam.occupancy}  "
                  f"| ROOM OCC={room_occ} (frame {fnum})")
            cam.flash = (cam.frame_index + 20, direction)     # line flashes on a count

        # ---- DEBUG OVERLAY: show what the counting logic sees ----
        if ARGS.debug_overlay:
            draw_debug(batch_meta, frame_meta, cam, observations)

        # ---- Timestamps (ms): camera capture time vs Jetson time ----
        now_s = time.time()
        cam_s = frame_meta.ntp_timestamp / 1e9 if (ARGS.camera_ntp and frame_meta.ntp_timestamp) else None
        if cam_s is not None and cam_s < 1.6e9:     # not a real wall-clock time (no RTCP yet)
            cam_s = None
        batch_cam_times[cam.name] = cam_s
        if cam_s is not None:
            delay_ms = (now_s - cam_s) * 1000.0
            SYNC["delay_ms"][cam.name] = delay_ms
            ts_text = f"CAM {fmt_ms(cam_s)}  |  JETSON {fmt_ms(now_s)}  |  delay {delay_ms:.0f} ms"
        else:
            ts_text = f"JETSON {fmt_ms(now_s)}  (camera time: waiting for RTCP/NTP)"

        # ---- Display meta: this camera's line + scoreboard ----
        display_meta = pyds.nvds_acquire_display_meta_from_pool(batch_meta)

        display_meta.num_lines = 1
        line = display_meta.line_params[0]
        line.x1, line.y1 = int(p1[0]), int(p1[1])
        line.x2, line.y2 = int(p2[0]), int(p2[1])
        line.line_width = 4
        line.line_color.set(1.0, 1.0, 0.0, 1.0)
        fl = getattr(cam, "flash", None)
        if fl and cam.frame_index <= fl[0]:                   # green = IN, red = OUT
            line.line_width = 8
            if fl[1] == "IN":
                line.line_color.set(0.0, 1.0, 0.0, 1.0)
            else:
                line.line_color.set(1.0, 0.0, 0.0, 1.0)

        display_meta.num_labels = 1
        text = display_meta.text_params[0]
        text.display_text = (getattr(cam, "tag", cam.name) + (f"  {CAM_LABELS[cam.tag]}" if CAM_LABELS.get(getattr(cam, "tag", "")) else ""))
        text.x_offset, text.y_offset = 10, 30
        text.font_params.font_name = "Serif"
        text.font_params.font_size = ARGS.label_font
        text.font_params.font_color.set(1.0, 1.0, 1.0, 1.0)
        text.set_bg_clr = 1
        text.text_bg_clr.set(0.0, 0.0, 0.0, 1.0)

        pyds.nvds_add_display_meta_to_frame(frame_meta, display_meta)

        if fnum % 50 == 0:
            print(f"{cam.name} Frame={fnum}  IN={cam.count_in}  OUT={cam.count_out}  OCC={cam.occupancy}")

        try:
            l_frame = l_frame.next
        except StopIteration:
            break

    # ---- Camera time spread inside this batch (frames shown together) ----
    known = {k: v for k, v in batch_cam_times.items() if v is not None}
    if len(known) >= 2:
        ref_name = CAMS[0].name if CAMS[0].name in known else next(iter(known))
        ref = known[ref_name]
        SYNC["offset_ms"] = {k: (v - ref) * 1000.0 for k, v in known.items()}
        SYNC["spread_ms"] = (max(known.values()) - min(known.values())) * 1000.0
        SYNC["ref"] = ref_name

    # ---- Per-camera FPS every few seconds ----
    now = time.monotonic()
    dt = now - _fps_t0
    if dt >= FPS_PRINT_INTERVAL_S:
        lim = ARGS.ai_fps if ARGS.ai_fps > 0 else "full"
        parts = [f"{rm['name']}: " + " ".join(f"{c.name}={c.fps_frames / dt:.1f}" for c in rm["cams"])
                 for rm in ROOMS]
        print(f"[FPS] (AI limit: {lim})  " + "  |  ".join(parts))
        for c in CAMS:
            c.fps_frames = 0
        _fps_t0 = now

    return Gst.PadProbeReturn.OK


# ------------------------------------------------------------------------ #
# BETTER BLUR -- strong Gaussian, low CPU.
#  * box is padded a little so shoulders/edges are covered
#  * blur is done on a 1/4-size copy: 16x fewer pixels, so a very strong
#    blur costs little CPU
#  * a soft-edged mask blends blurred -> original, so there is no hard
#    rectangle edge
# ------------------------------------------------------------------------ #

def blur_person(frame, box, fw, fh):
    """Strong Gaussian blur on a person box, kept as cheap as possible:
    the blur runs on a 1/8 (or 1/4) size copy -- 16-64x fewer pixels --
    then is scaled back up. No per-pixel blending, so CPU cost stays low."""
    x1, y1, x2, y2 = box
    pw, ph = 0.06 * (x2 - x1), 0.04 * (y2 - y1)          # pad a little to cover shoulders/edges
    x1, y1 = max(0, int(x1 - pw)), max(0, int(y1 - ph))
    x2, y2 = min(fw, int(x2 + pw)), min(fh, int(y2 + ph))
    w, h = x2 - x1, y2 - y1
    if w < 6 or h < 6:
        return
    roi = frame[y1:y2, x1:x2]
    s = 8 if min(w, h) > 160 else 4
    sw, sh = max(1, w // s), max(1, h // s)
    small = cv2.resize(roi, (sw, sh), interpolation=cv2.INTER_AREA)
    strength = max(5, min(100, ARGS.blur_strength)) / 100.0
    sigma = max(2.0, strength * 0.5 * min(sw, sh))       # scales with person size
    small = cv2.GaussianBlur(small, (0, 0), sigmaX=sigma)
    cv2.resize(small, (w, h), dst=roi, interpolation=cv2.INTER_LINEAR)


# ------------------------------------------------------------------------ #
# DEBUG OVERLAY (--debug-overlay) -- for testing the counting logic:
#  * two thin grey lines = the hysteresis band around the counting line
#    (feet must get past these to be "on a side")
#  * a dot at each person's feet point: red = "neg" side, cyan = "pos" side,
#    yellow = side not decided yet
#  * a label per person: ID, side, track age
#  * the counting line flashes green on IN, red on OUT
# ------------------------------------------------------------------------ #

def draw_debug(batch_meta, frame_meta, cam, observations):
    (x1, y1), (x2, y2) = cam.line
    dx, dy = x2 - x1, y2 - y1
    L = math.hypot(dx, dy) or 1.0
    nx, ny = -dy / L * cam.band, dx / L * cam.band          # normal, length = band
    dm = pyds.nvds_acquire_display_meta_from_pool(batch_meta)
    dm.num_lines = 2
    for i, s in enumerate((1, -1)):
        ln = dm.line_params[i]
        ln.x1, ln.y1 = int(x1 + s * nx), int(y1 + s * ny)
        ln.x2, ln.y2 = int(x2 + s * nx), int(y2 + s * ny)
        ln.line_width = 2
        ln.line_color.set(0.7, 0.7, 0.7, 1.0)
    pyds.nvds_add_display_meta_to_frame(frame_meta, dm)

    colors = {"neg": (1.0, 0.2, 0.2), "pos": (0.0, 1.0, 1.0), None: (1.0, 1.0, 0.0)}
    for start in range(0, len(observations), 16):
        chunk = observations[start:start + 16]
        dm = pyds.nvds_acquire_display_meta_from_pool(batch_meta)
        dm.num_circles = len(chunk)
        dm.num_labels = len(chunk)
        for i, (tid, box) in enumerate(chunk):
            fx, fy = int((box[0] + box[2]) / 2), int(box[3])
            side = cam.track_side.get(tid)
            r, g, b = colors.get(side, colors[None])
            c = dm.circle_params[i]
            c.xc, c.yc, c.radius = fx, min(fy, ARGS.mux_height - 12), 10
            c.circle_color.set(r, g, b, 1.0)
            c.has_bg_color = 1
            c.bg_color.set(r, g, b, 1.0)
            t = dm.text_params[i]
            t.display_text = f"ID {tid} {side or '?'} age {cam.track_age.get(tid, 0)}"
            t.x_offset = max(0, fx + 14)
            t.y_offset = max(0, min(fy - 20, ARGS.mux_height - 40))
            t.font_params.font_name = "Serif"
            t.font_params.font_size = max(10, min(18, ARGS.label_font - 4))
            t.font_params.font_color.set(r, g, b, 1.0)
            t.set_bg_clr = 1
            t.text_bg_clr.set(0.0, 0.0, 0.0, 0.7)
        pyds.nvds_add_display_meta_to_frame(frame_meta, dm)


# ------------------------------------------------------------------------ #
# ROOM TOTAL PROBE -- on nvdsosd's sink pad, i.e. AFTER tiling. The batch
# now holds ONE composite frame, so text added here is drawn once on the
# whole grid. Shown in the empty tile if there is one.
# ------------------------------------------------------------------------ #

def tile_layout(n):
    """Grid for n cameras + 1 spare tile (room total). --tiler-rows/--tiler-cols override."""
    if ROOM_GRID:
        return ROOM_GRID
    r, c = ARGS.tiler_rows, ARGS.tiler_cols
    if r > 0 and c <= 0:
        c = int(math.ceil((n + 1) / r))
    elif c > 0 and r <= 0:
        r = int(math.ceil((n + 1) / c))
    if r > 0 and c > 0:
        return r, c
    cols = int(math.ceil(math.sqrt(n)))      # wider than tall: 5 cams -> 3x2, not 2x3
    rows = int(math.ceil(n / cols))
    if rows * cols == n:                     # always keep one spare tile for the ROOM total
        cols += 1
        rows = int(math.ceil(n / cols))
    return rows, cols


def draw_summary(batch_meta, frame_meta):
    """Rooms mode: one table per room in the bottom summary row.  (PATCH_DISPLAY_TABLE)
         R1     IN   OUT
         C1      2     1
         ...
         TOTAL   5     3
         OCCUPANCY: 2"""
    most = max(len(r["cams"]) for r, _x, _y, _w, _h in SUMMARY)
    for rm, x, y, w, h in SUMMARY:
        t_in, t_out, occ = room_totals(rm)
        rows = [(rm.get("room_id", f"R{rm['row'] + 1}"), "IN", "OUT", (1.0, 1.0, 0.0))]
        for j, c in enumerate(rm["cams"]):
            rows.append((f"C{j + 1}", str(c.count_in), str(c.count_out), (1.0, 1.0, 1.0)))
        rows.append(("TOTAL", str(t_in), str(t_out), (0.0, 1.0, 1.0)))
        start = rm.get("start", 0)
        occ_txt = f"START: {start}   OCCUPANCY: {occ}"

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


def room_probe(pad, info, u_data):
    gst_buffer = info.get_buffer()
    if not gst_buffer:
        return Gst.PadProbeReturn.OK
    batch_meta = pyds.gst_buffer_get_nvds_batch_meta(hash(gst_buffer))
    l_frame = batch_meta.frame_meta_list
    if l_frame is None:
        return Gst.PadProbeReturn.OK
    frame_meta = pyds.NvDsFrameMeta.cast(l_frame.data)

    # Collect person boxes (tiled coordinates) once, use for blur + arrows.
    boxes = []
    l_obj = frame_meta.obj_meta_list
    while l_obj is not None:
        try:
            obj = pyds.NvDsObjectMeta.cast(l_obj.data)
        except StopIteration:
            break
        r = obj.rect_params
        boxes.append((r.left, r.top, r.left + r.width, r.top + r.height))
        if not ARGS.show_boxes:
            r.border_width = 0            # hide the box ...
            r.has_bg_color = 0
            obj.text_params.display_text = ""   # ... and its label
            obj.text_params.set_bg_clr = 0
        try:
            l_obj = l_obj.next
        except StopIteration:
            break

    # ---- PRIVACY BLUR (runs after detection/tracking/counting: AI unaffected) ----
    if not ARGS.no_blur and boxes:
        frame = pyds.get_nvds_buf_surface(hash(gst_buffer), frame_meta.batch_id)
        fh, fw = frame.shape[:2]
        for b in boxes:
            blur_person(frame, b, fw, fh)
        if hasattr(pyds, "unmap_nvds_buf_surface"):
            pyds.unmap_nvds_buf_surface(hash(gst_buffer), frame_meta.batch_id)

    # ---- Small arrow above each person (instead of the box) ----
    if not ARGS.no_arrows and boxes:
        for start in range(0, len(boxes), 16):          # max 16 arrows per display meta
            chunk = boxes[start:start + 16]
            adm = pyds.nvds_acquire_display_meta_from_pool(batch_meta)
            adm.num_arrows = len(chunk)
            for i, (x1, y1, x2, y2) in enumerate(chunk):
                h = y2 - y1
                cx = int((x1 + x2) / 2)
                length = int(max(18, min(45, 0.18 * h)))
                tip_y = int(y1) - 4
                if tip_y - length < 0:                  # person at top edge: arrow inside box
                    tip_y = int(y1) + length + 4
                a = adm.arrow_params[i]
                a.x1, a.y1 = cx, tip_y - length
                a.x2, a.y2 = cx, tip_y
                a.arrow_width = 4
                a.arrow_head = pyds.NvOSD_Arrow_Head_Direction.END_HEAD
                a.arrow_color.set(0.0, 1.0, 0.0, 1.0)
            pyds.nvds_add_display_meta_to_frame(frame_meta, adm)

    n = len(CAMS)
    rows, cols = tile_layout(n)
    tile_w = ARGS.tiler_width // cols
    tile_h = ARGS.tiler_height // rows
    k = min(1.0, tile_h / 400.0, tile_w / 560.0)   # shrink text for small tiles

    if SUMMARY:
        draw_summary(batch_meta, frame_meta)
        return Gst.PadProbeReturn.OK

    for rm in ROOMS:
        tot_in, tot_out, room_occ = room_totals(rm)
        if rows * cols > n:                       # one room: empty last tile
            x0, y0 = (cols - 1) * tile_w + int(40 * k), (rows - 1) * tile_h + int(60 * k)
        else:
            x0, y0 = 20, ARGS.tiler_height - int(200 * k)

        lines = [
            (f"{rm['name']}", 30, (1.0, 1.0, 0.0)),
            (f"TOTAL IN: {tot_in}    TOTAL OUT: {tot_out}", 26, (1.0, 1.0, 1.0)),
            (f"ROOM OCCUPANCY: {room_occ}", 34, (0.0, 1.0, 0.0)),
        ]
        dm = pyds.nvds_acquire_display_meta_from_pool(batch_meta)
        dm.num_labels = len(lines)
        for i, (txt, size, rgb) in enumerate(lines):
            t = dm.text_params[i]
            t.display_text = txt
            t.x_offset = x0
            t.y_offset = y0 + i * int(70 * k)
            t.font_params.font_name = "Serif"
            t.font_params.font_size = max(10, int(size * k))
            t.font_params.font_color.set(rgb[0], rgb[1], rgb[2], 1.0)
            t.set_bg_clr = 1
            t.text_bg_clr.set(0.0, 0.0, 0.0, 1.0)
        pyds.nvds_add_display_meta_to_frame(frame_meta, dm)
    return Gst.PadProbeReturn.OK


# ------------------------------------------------------------------------ #
# PIPELINE CONSTRUCTION
# ------------------------------------------------------------------------ #

def make(factory, name):
    el = Gst.ElementFactory.make(factory, name)
    if not el:
        sys.stderr.write(f"Unable to create element {factory}\n")
        sys.exit(1)
    return el


def make_queue(name, leaky=False, max_buffers=4):
    """Bounded queue. leaky=IS_LIVE -> when full, drop the OLDEST frame
    (leaky=2, 'downstream') instead of blocking, so lag can't build up."""
    q = make("queue", name)
    q.set_property("max-size-buffers", max_buffers)
    q.set_property("max-size-bytes", 0)
    q.set_property("max-size-time", 0)
    if leaky:
        q.set_property("leaky", 2)
    return q


def request_pad(element, name):
    fn = getattr(element, "request_pad_simple", None) or element.get_request_pad
    return fn(name)


def cb_newpad(decodebin, decoder_src_pad, data):
    caps = decoder_src_pad.get_current_caps()
    if not caps:
        caps = decoder_src_pad.query_caps()
    structure = caps.get_structure(0)
    gstname = structure.get_name()
    features = caps.get_features(0)
    if gstname.find("video") != -1:
        if features.contains("memory:NVMM"):
            bin_ghost_pad = data.get_static_pad("src")
            if not bin_ghost_pad.set_target(decoder_src_pad):
                sys.stderr.write("Failed to link decoder src pad to source bin ghost pad\n")
        else:
            sys.stderr.write("Error: decodebin did not pick an NVMM-capable decoder\n")


def decodebin_child_added(child_proxy, obj, name, user_data):
    if name.find("decodebin") != -1:
        obj.connect("child-added", decodebin_child_added, user_data)


def on_source_setup(uridecodebin, source, user_data):
    """Keep RTSP latency small and drop late packets instead of queueing them."""
    if source.find_property("latency") is not None:
        source.set_property("latency", ARGS.rtsp_latency)
    use_udp = getattr(ARGS, "rtsp_udp", False)                    # PATCH_RTSP_TCP
    if not use_udp and source.find_property("protocols") is not None:
        source.set_property("protocols", 4)        # 4 = TCP: every packet arrives, none lost
    if source.find_property("drop-on-latency") is not None:
        source.set_property("drop-on-latency", use_udp)   # TCP: never throw late packets away


def create_source_bin(index, uri):
    nbin = Gst.Bin.new(f"source-bin-{index:02d}")

    uri_decode_bin = make("uridecodebin", f"uri-decode-bin-{index:02d}")
    uri_decode_bin.set_property("uri", uri)
    uri_decode_bin.connect("pad-added", cb_newpad, nbin)
    uri_decode_bin.connect("child-added", decodebin_child_added, nbin)
    uri_decode_bin.connect("source-setup", on_source_setup, None)
    if ARGS.camera_ntp and uri.startswith("rtsp") and hasattr(pyds, "configure_source_for_ntp_sync"):
        pyds.configure_source_for_ntp_sync(hash(uri_decode_bin))   # camera capture time -> frame_meta.ntp_timestamp
    Gst.Bin.add(nbin, uri_decode_bin)

    bin_pad = Gst.GhostPad.new_no_target("src", Gst.PadDirection.SRC)
    if not bin_pad:
        sys.stderr.write("Failed to add ghost pad in source bin\n")
        return None
    nbin.add_pad(bin_pad)
    return nbin


def link_chain(*elements):
    for a, b in zip(elements, elements[1:]):
        if not a.link(b):
            sys.stderr.write(f"Failed to link {a.get_name()} -> {b.get_name()}\n")
            sys.exit(1)


def build_pipeline(args):
    Gst.init(None)
    pipeline = Gst.Pipeline.new("people-counter-multi")
    n = len(args.uri)
    is_live = all(u.startswith("rtsp://") for u in args.uri)
    global IS_LIVE                                   # PATCH_REPLAY
    IS_LIVE = is_live

    global STREAMMUX
    streammux = make("nvstreammux", "stream-muxer")
    STREAMMUX = streammux
    streammux.set_property("width", args.mux_width)
    streammux.set_property("height", args.mux_height)
    streammux.set_property("batch-size", n)
    # push a batch after at most one AI frame interval (40 ms at 25 fps, 100 ms at 10 fps)
    streammux.set_property("batched-push-timeout",
                           int(1_000_000 / args.ai_fps) if args.ai_fps > 0 else 40000)
    if is_live:
        streammux.set_property("live-source", 1)
    if args.camera_ntp:
        streammux.set_property("attach-sys-ts", 0)   # use camera NTP time, not Jetson arrival time
    pipeline.add(streammux)

    # ---- N sources -> leaky queue -> streammux sink_i ----
    for i, uri in enumerate(args.uri):
        src_bin = create_source_bin(i, uri)
        if src_bin is None:
            sys.exit(1)
        src_q = make_queue(f"src-queue-{i:02d}", leaky=IS_LIVE, max_buffers=4)
        pipeline.add(src_bin)
        pipeline.add(src_q)

        if src_bin.get_static_pad("src").link(src_q.get_static_pad("sink")) != Gst.PadLinkReturn.OK:
            sys.stderr.write(f"Failed to link source {i} to its queue\n")
            sys.exit(1)
        mux_pad = request_pad(streammux, f"sink_{PAD_IDS[i]}")
        # AI FPS LIMIT: a videorate per camera that only DROPS frames, so at
        # most N frames/s go on to the GPU. It is always present so the limit
        # can be changed while running (type "fps 15" in the terminal, or
        # write a number into ai_fps.txt). No limit = a very high max-rate.
        rate = make("videorate", f"ai-rate-{i:02d}")
        rate.set_property("drop-only", True)
        rate.set_property("max-rate", args.ai_fps if args.ai_fps > 0 else NO_LIMIT_FPS)
        pipeline.add(rate)
        if not src_q.link(rate):
            sys.stderr.write(f"Failed to link queue {i} to videorate\n")
            sys.exit(1)
        RATE_ELEMS.append(rate)
        feed = rate
        if feed.get_static_pad("src").link(mux_pad) != Gst.PadLinkReturn.OK:
            sys.stderr.write(f"Failed to link queue {i} to streammux\n")
            sys.exit(1)
        print(f"[SOURCE {i}] {CAMS[i].name} ({CAMS[i].room['name']}): added, tile {PAD_IDS[i]}")

    pgie = make("nvinfer", "primary-inference")
    pgie.set_property("config-file-path", args.pgie_config)
    pgie.set_property("batch-size", n)   # must match number of cameras

    tracker = make("nvtracker", "tracker")
    tracker.set_property("tracker-width", 640)
    tracker.set_property("tracker-height", 384)
    tracker.set_property("gpu-id", 0)
    tracker.set_property("ll-lib-file", "/opt/nvidia/deepstream/deepstream/lib/libnvds_nvmultiobjecttracker.so")
    tracker.set_property("ll-config-file", args.tracker_ll_config)

    if getattr(args, "display", "video") == "table":            # PATCH_TABLE_MODE
        qs = args.queue_size
        sink = make("fakesink", "sink")
        sink.set_property("sync", not IS_LIVE)   # PATCH_REPLAY: files at real speed
        chain = (make_queue("q-before-pgie", max_buffers=qs), pgie,
                 make_queue("q-before-tracker", max_buffers=qs), tracker,
                 make_queue("q-before-sink", max_buffers=qs), sink)
        for el in chain:
            pipeline.add(el)
        link_chain(streammux, *chain)
        sink.get_static_pad("sink").add_probe(Gst.PadProbeType.BUFFER, counting_probe, 0)
        GLib.timeout_add(1000, write_live_table)
        write_live_table()
        open_table_window()
        print(f"[PIPELINE] TABLE MODE (no video): {len(ROOMS)} room(s), {n} cameras, batch={n}, "
              f"ai-fps={args.ai_fps if args.ai_fps > 0 else 'full'}  ->  watch -n 1 cat {LOG_DIR}/live_table.txt")
        return pipeline

    rows, cols = tile_layout(n)
    tiler = make("nvmultistreamtiler", "tiler")
    tiler.set_property("rows", rows)
    tiler.set_property("columns", cols)
    tiler.set_property("width", args.tiler_width)
    tiler.set_property("height", args.tiler_height)

    nvvidconv = make("nvvideoconvert", "convertor")
    rgba_caps = make("capsfilter", "rgba-caps")   # RGBA so Python can blur pixels
    rgba_caps.set_property("caps", Gst.Caps.from_string("video/x-raw(memory:NVMM), format=RGBA"))
    nvosd = make("nvdsosd", "onscreendisplay")

    if args.no_display:
        sink = make("fakesink", "sink")
    else:
        sink = make("nv3dsink", "nv3d-sink")
    sink.set_property("sync", not IS_LIVE)   # PATCH_REPLAY: files at real speed

    if not args.no_display and args.window_w > 0 and args.window_h > 0:
        for prop, val in (("window-x", args.window_x), ("window-y", args.window_y),
                          ("window-width", args.window_w), ("window-height", args.window_h)):
            try:
                sink.set_property(prop, val)
            except Exception as e:
                print(f"[WARN] display window {prop}: {e}")

    if args.queue_mode == "single":
        # ONE queue after batching: the batch waits here, then one thread runs
        # AI -> tracker -> counting -> tiler -> drawing -> display for it.
        q_batch = make_queue("q-after-batch", max_buffers=args.queue_size)
        chain = (q_batch, pgie, tracker, tiler, nvvidconv, rgba_caps, nvosd, sink)
    else:
        qs = args.queue_size
        chain = (make_queue("q-before-pgie", max_buffers=qs), pgie,
                 make_queue("q-before-tracker", max_buffers=qs), tracker,
                 make_queue("q-before-tiler", max_buffers=qs), tiler,
                 make_queue("q-before-conv", max_buffers=qs), nvvidconv, rgba_caps, nvosd,
                 make_queue("q-before-sink", leaky=IS_LIVE, max_buffers=2), sink)
    for el in chain:
        pipeline.add(el)
    link_chain(streammux, *chain)

    tiler.get_static_pad("sink").add_probe(Gst.PadProbeType.BUFFER, counting_probe, 0)
    nvosd.get_static_pad("sink").add_probe(Gst.PadProbeType.BUFFER, room_probe, 0)

    print(f"[PIPELINE] {len(ROOMS)} room(s), {n} cameras, ONE batch-size={n}, tiler {rows}x{cols} "
          f"({args.tiler_width}x{args.tiler_height}), "
          f"queues after batch={args.queue_mode} (size {args.queue_size}), live={is_live}, "
          f"ai-fps={args.ai_fps if args.ai_fps > 0 else 'full'}")
    return pipeline


def bus_call(bus, message, loop):
    t = message.type
    if t == Gst.MessageType.EOS:
        print("End-of-stream")
        loop.quit()
    elif t == Gst.MessageType.WARNING:
        err, debug = message.parse_warning()
        print(f"Warning from {message.src.get_name()}: {err}")
    elif t == Gst.MessageType.ERROR:
        err, debug = message.parse_error()
        print(f"Error from {message.src.get_name()}: {err}: {debug}")
        loop.quit()
    return True


def parse_args():
    global SITE
    cfg_mode = "--config" in sys.argv or any(a.startswith("--config=") for a in sys.argv)
    p = argparse.ArgumentParser()
    p.add_argument("--config", default=None, help="ai/site_config.json: rooms, doors, cameras, lines, start occupancy")
    p.add_argument("--secrets", default=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "config", "secrets.json"), help="camera logins for --config")
    p.add_argument("--start-occ", action="append", default=[], metavar="ROOM=N",
                   help="one-time start occupancy override, e.g. --start-occ R1=5 (repeatable)")
    p.add_argument("--uri", action="append", required=not cfg_mode,
                   help="Repeat once per camera: --uri rtsp://... --uri rtsp://...")
    p.add_argument("--camera-name", action="append", default=None,
                   help="Repeat once per camera, same order as --uri. Default: camera1, camera2, ...")
    p.add_argument("--pgie-config", required=not cfg_mode)
    p.add_argument("--tracker-ll-config", required=not cfg_mode)
    p.add_argument("--line-config", required=not cfg_mode, help="path to line_config.json")
    p.add_argument("--person-class-id", type=int, default=0,
                   help="PeopleNet: 0=person. TrafficCamNet: 2=person.")
    p.add_argument("--no-display", action="store_true")
    p.add_argument("--rtsp-udp", action="store_true",
                   help="old camera transport (UDP, drop late packets); default is TCP")   # PATCH_RTSP_TCP
    p.add_argument("--display", choices=["video", "table"], default="video",
                   help="video = camera grid on screen (default); table = no video, tables in logs/live_table.txt")   # PATCH_TABLE_MODE
    p.add_argument("--mux-width", type=int, default=1920)
    p.add_argument("--mux-height", type=int, default=1080)
    p.add_argument("--tiler-width", type=int, default=1920)
    p.add_argument("--tiler-height", type=int, default=1080)
    p.add_argument("--rtsp-latency", type=int, default=200, help="rtspsrc jitter buffer, ms")
    p.add_argument("--ai-fps", type=int, default=0,
                   help="Limit frames per second per camera sent to AI (e.g. 10). 0 = camera's full rate")
    p.add_argument("--room-name", default="Room 1", help="Label for the combined room scoreboard")
    p.add_argument("--no-blur", action="store_true", help="Turn OFF the privacy blur")
    p.add_argument("--blur-strength", type=int, default=40, help="Blur strength 5-100 (default 40)")
    p.add_argument("--show-boxes", action="store_true", help="Show bounding boxes again")
    p.add_argument("--debug-overlay", action="store_true",
                   help="Testing: show boxes, feet points, sides, IDs, band lines, flash on count")
    p.add_argument("--no-arrows", action="store_true", help="Do not draw the arrow above people")
    p.add_argument("--tiler-rows", type=int, default=0, help="grid rows (0 = auto)")
    p.add_argument("--tiler-cols", type=int, default=0, help="grid columns (0 = auto)")
    p.add_argument("--queue-mode", choices=["single", "full"], default="full",
                   help="single = ONE queue after batching; full = a queue before every stage")
    p.add_argument("--queue-size", type=int, default=4, help="batches each post-batch queue can hold")
    p.add_argument("--window-x", type=int, default=0)
    p.add_argument("--window-y", type=int, default=0)
    p.add_argument("--window-w", type=int, default=0, help="display window width (0 = default)")
    p.add_argument("--window-h", type=int, default=0, help="display window height (0 = default)")
    p.add_argument("--label-font", type=int, default=0, help="font size of the per-camera label (0 = fit the tile)")
    p.add_argument("--rooms-config", default=None,
                   help='rooms.json: {"rooms":[{"name":"Room 1","cameras":["camera1",...]}, ...]}')
    p.add_argument("--camera-ntp", dest="camera_ntp", action="store_true",
                   help="(debug) read camera capture time from RTSP; off by default")
    if cfg_mode:
        import site_config
        pre, _ = p.parse_known_args()
        try:
            SITE = site_config.load(pre.config, pre.secrets)
            occ = site_config.parse_start_occ(pre.start_occ, SITE["rooms"])
        except site_config.ConfigError as e:
            sys.exit(f"[CONFIG] ERROR: {e}")
        for r in SITE["rooms"]:
            if r["room_id"] in occ:
                print(f"[CONFIG] {r['room_id']} start occupancy {r['start_occupancy']} -> {occ[r['room_id']]} (--start-occ)")
                r["start_occupancy"] = occ[r["room_id"]]
        pipe = SITE["pipeline"]
        p.set_defaults(ai_fps=int(pipe["ai_fps"]), queue_mode=pipe["queue_mode"],
                       queue_size=int(pipe["queue_size"]), tracker_ll_config=pipe["tracker_config"],
                       debug_overlay=bool(pipe["debug_overlay"]), no_blur=not bool(pipe["blur"]),
                       line_config=SITE["path"])
    args = p.parse_args()
    if SITE is not None:
        if args.uri:
            p.error("use either --config or --uri, not both")
        args.uri = [c["uri"] for c in SITE["cameras"]]
        args.camera_name = [c["name"] for c in SITE["cameras"]]
        args.rooms_config = None
        for c in SITE["cameras"]:
            SITE_CAM[c["name"]] = c
        if not args.pgie_config:
            import site_config
            args.pgie_config = site_config.ensure_pgie(len(args.uri))
        print(f"[CONFIG] {SITE['path']}: site {SITE['site_id']}, {len(SITE['rooms'])} rooms, "
              f"{len(args.uri)} cameras, AI {args.pgie_config}")

    if args.debug_overlay:
        args.show_boxes = True
    if args.camera_name is None:
        args.camera_name = [f"camera{i + 1}" for i in range(len(args.uri))]
    if len(args.camera_name) != len(args.uri):
        p.error(f"Got {len(args.uri)} --uri but {len(args.camera_name)} --camera-name; they must match.")
    return args


# ------------------------------------------------------------------------ #
# LIVE CONTROL -- change AI fps / reset counts WITHOUT restarting.
#   In the pipeline terminal type (then Enter):
#       fps 15      -> all cameras to 15 fps      fps 0 -> back to full rate
#       reset       -> set all counts to 0 (start a fresh test)
#       status      -> print current fps limit and counts
#   Or from any terminal:  echo 15 > ~/Desktop/ai-video-layer/ai_fps.txt
# Every change is written to logs/fps_changes.csv with a timestamp, so each
# crossing in logs/crossings_*.csv can be matched to the fps it was made at.
# ------------------------------------------------------------------------ #

def set_ai_fps(fps, source="terminal"):
    fps = max(0, int(fps))
    for r in RATE_ELEMS:
        r.set_property("max-rate", fps if fps > 0 else NO_LIMIT_FPS)
    if STREAMMUX is not None:
        try:
            STREAMMUX.set_property("batched-push-timeout", int(1_000_000 / fps) if fps > 0 else 40000)
        except Exception:
            pass
    ARGS.ai_fps = fps
    os.makedirs(LOG_DIR, exist_ok=True)
    path = os.path.join(LOG_DIR, "fps_changes.csv")
    new = not os.path.exists(path)
    with open(path, "a", newline="") as f:
        w = csv.writer(f)
        if new:
            w.writerow(["timestamp", "ai_fps", "source"])
        w.writerow([f"{time.time():.3f}", fps if fps > 0 else "full", source])
    print(f"\n>>> AI FPS set to {fps if fps > 0 else 'full'} for all cameras ({source})\n")


def reset_counts():
    for c in CAMS:
        c.count_in = c.count_out = 0
        c.track_side.clear()
        c.suppressed_total = 0
    print("\n>>> Counts reset to 0 for all cameras\n")


def write_live_table():                                         # PATCH_TABLE_WINDOW
    """Table mode: logs/live_table.txt = the room tables, rewritten only when a count changes."""
    try:
        out = []
        for rm in ROOMS:
            t_in, t_out, occ = room_totals(rm)
            rid = rm.get("room_id", f"R{rm.get('row', 0) + 1}")
            out.append(f"{rid:<7}{'IN':>6}{'OUT':>6}")
            out.append("-" * 19)
            for k, c in enumerate(rm["cams"]):
                out.append(f"{'C' + str(k + 1):<7}{c.count_in:>6}{c.count_out:>6}")
            out.append("-" * 19)
            out.append(f"{'TOTAL':<7}{t_in:>6}{t_out:>6}")
            out.append(f"START: {rm.get('start', 0)}   OCCUPANCY: {occ}")
            out.append("")
        body = "\n".join(out)
        if body == globals().get("_LAST_TABLE"):
            return True                       # nothing changed -> window stays as it is
        globals()["_LAST_TABLE"] = body
        out.append(f"last change {time.strftime('%H:%M:%S')}")
        os.makedirs(LOG_DIR, exist_ok=True)
        tmp = os.path.join(LOG_DIR, "live_table.txt.tmp")
        with open(tmp, "w") as f:
            f.write("\n".join(out) + "\n")
        os.replace(tmp, os.path.join(LOG_DIR, "live_table.txt"))
    except Exception as e:
        print(f"[TABLE] {e}")
    return True


def open_table_window():                                        # PATCH_TABLE_WINDOW
    """Start the table window (tools/table_view.py) as its own small program; closes with us."""
    import atexit, subprocess
    viewer = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools", "table_view.py")
    if not os.path.exists(viewer):
        print(f"[TABLE] {viewer} not found - no table window (table still in {LOG_DIR}/live_table.txt)")
        return
    title = " + ".join(rm["name"] for rm in ROOMS)
    try:
        p = subprocess.Popen([sys.executable, viewer, "--file", os.path.join(LOG_DIR, "live_table.txt"),
                              "--parent", str(os.getpid()), "--title", title])
        atexit.register(lambda: p.poll() is None and p.terminate())
        print(f"[TABLE] table window opened ({title})")
    except Exception as e:
        print(f"[TABLE] could not open the table window: {e}")


def print_status():
    lim = ARGS.ai_fps if ARGS.ai_fps > 0 else "full"
    print(f"\n>>> AI fps limit: {lim}")
    for c in CAMS:
        print(f">>> {c.name}: IN={c.count_in} OUT={c.count_out} OCC={c.occupancy}")
    for rm in ROOMS:
        t_in, t_out, occ = room_totals(rm)
        print(f">>> {rm['name']}: IN={t_in} OUT={t_out} OCC={occ}")
    print()


def on_stdin(source, condition):
    line = sys.stdin.readline()
    if not line:
        return False                    # stdin closed (e.g. run in background)
    parts = line.strip().lower().split()
    if not parts:
        return True
    try:
        if parts[0] == "fps" and len(parts) == 2:
            set_ai_fps(parts[1])
        elif parts[0] == "reset":
            reset_counts()
        elif parts[0] == "status":
            print_status()
        else:
            print(">>> commands: fps <N> | fps 0 | reset | status")
    except ValueError:
        print(">>> usage: fps 15")
    return True


def check_fps_file():
    global _fps_file_mtime
    try:
        m = os.path.getmtime(FPS_FILE)
    except OSError:
        return True
    if m != _fps_file_mtime:
        first = _fps_file_mtime is None
        _fps_file_mtime = m
        if not first:
            try:
                set_ai_fps(open(FPS_FILE).read().strip(), source="ai_fps.txt")
            except ValueError:
                print(f">>> {FPS_FILE} must contain just a number, e.g. 15")
    return True


def main():
    global ARGS, CAMS
    ARGS = parse_args()
    CAMS = [CameraCounter(name) for name in ARGS.camera_name]
    setup_rooms(ARGS)
    if SITE is not None:
        global EVENTS
        os.makedirs(LOG_DIR, exist_ok=True)
        path = os.path.join(LOG_DIR, "events.csv")
        new = not os.path.exists(path)
        f = open(path, "a", newline="")
        w = csv.writer(f)
        if new:
            w.writerow(["timestamp", "room_id", "door_id", "camera_id", "camera_name", "frame_num",
                        "track_id", "direction", "room_total_in", "room_total_out", "room_occupancy"])
        EVENTS = (w, f)
        for rm in ROOMS:
            print(f"[CONFIG] {rm.get('room_id')} {rm['name']}: start occupancy {rm.get('start', 0)}, "
                  + ", ".join(f"{c.name}({SITE_CAM[c.name]['door_id']})" for c in rm["cams"]))

    try:                                   # NETRA: WebSocket output of every camera's IN / OUT (app/netra_ws.py)
        import netra_ws
        netra_ws.start(sys.modules[__name__])
    except Exception as e:                 # never stops the counting: it just runs without the NETRA output
        print(f"[NETRA] WebSocket output not started: {e}")

    pipeline = build_pipeline(ARGS)
    loop = GLib.MainLoop()
    bus = pipeline.get_bus()
    bus.add_signal_watch()
    bus.connect("message", bus_call, loop)

    # pkill (SIGTERM) now stops the pipeline CLEANLY, like Ctrl+C: the
    # pipeline goes to NULL, which sends RTSP TEARDOWN to every camera.
    # Without this, killed runs left "ghost" sessions open on the cameras
    # until they timed out, and the next run could be refused by a camera.
    def _on_sigterm(*_a):
        print("\nStopping (pkill)...")
        loop.quit()
        return False
    GLib.unix_signal_add(GLib.PRIORITY_DEFAULT, signal.SIGTERM, _on_sigterm)

    print("Starting pipeline...")
    print(">>> Live control: type  fps 15  |  fps 0 (full)  |  reset  |  status   then Enter")
    GLib.io_add_watch(sys.stdin, GLib.IO_IN, on_stdin)
    check_fps_file()                       # remember the file's current state
    GLib.timeout_add_seconds(2, check_fps_file)
    pipeline.set_state(Gst.State.PLAYING)
    try:
        loop.run()
    except KeyboardInterrupt:
        print("\nStopping...")
    finally:
        pipeline.set_state(Gst.State.NULL)
        print("\n===== FINAL COUNTS =====")
        for c in CAMS:
            print(f"{c.name}: IN={c.count_in} OUT={c.count_out} OCC={c.occupancy} "
                  f"(duplicate tracks suppressed: {c.suppressed_total})")
            c.close()
        for rm in ROOMS:
            t_in, t_out, occ = room_totals(rm)
            print(f"{rm['name']}: TOTAL IN={t_in} TOTAL OUT={t_out} OCCUPANCY={occ}")


if __name__ == "__main__":
    main()
