"""
netra_point_count.py - count line crossings from detection boxes WITHOUT a tracker or IDs.

Each frame, every detected box contributes one anonymous point:
    --point bottom_center   the feet (default, like the normal counter)
    --point five            5-point vote: 4 corners + centre; the box is on the side of the MEDIAN of
                            the 5 points (i.e. where at least 3 of them are) - robust when the feet
                            are cut off at the image edge
Two zones run along the counting line, one on each side (the narrow band right at the line
is a gap, so standing/jittering on the line counts for nothing). A box whose point is in a
zone "occupies" that zone at its position along the line.

A crossing = zone A, then zone B, occupied at overlapping positions along the line, within
1.5 s. Order gives the direction (negative side -> positive side = IN, like the rest of NETRA,
swapped by "invert"). People per crossing = the most boxes in the zones at the same moment.
Something seen in only one zone (turn-back, someone standing nearby) is not counted.
Boxes that stay at (almost) the same place for 1.5 s (people sitting/standing) are ignored, and
the people count uses feet positions of moving boxes side by side only. A box cut off at the
image bottom (feet not visible) counts as being on its side of the line.
The video shows only your line; the zones are derived from it automatically (--show-zones to see them).

No tracker, no IDs: the only link through time is the ORDER in which the two zones are
occupied. Uses the same crossing logic as netra_flow_count.py (two-strip counter).

--logic link: the same detections, but each box gets an ID by linking it to the NEAREST box of the
previous frames (like production notracker.py), and the normal SINGLE LINE counts an ID that changes
sides. Writes paths.png (every ID's path) instead of spacetime.png; folder name has "link" for "zones".

--logic track: the same as link, but the IDs come from a real tracker (supervision ByteTrack). Folder name
has "track". Compare link vs track on the same videos to see which gives better IDs.

Usage:
    python netra_point_count.py --source test47.mp4 --true-in 6 --true-out 6 --show --output
    python netra_point_count.py --source test48.mp4 --point center --logic link --show --output
    python netra_point_count.py --source test46.mp4 --point five --model yolo26s.pt
    python netra_point_count.py camera4 --show
    python netra_point_count.py camera4 --logic link --point center --show      (LIVE; press q to stop and save)
    python netra_point_count.py --source test47.mp4 --line-only     (DEMONSTRATION: tracker geometry without IDs;
                                                                     shows why bounded zones are needed)
Writes point_results/<name>_<point>_<model>_<time>_<date>/:
    events.csv, passages.csv, spacetime.png, summary.txt, detections.csv, (output.mp4 with --output)
    event_frames.pdf: EVERY frame, 4 per page; green border = counted crossing, red = seen but not
                      counted, key frame (closest to the line) highlighted. --pdf-frames events = only the
                      frames of each crossing / passage (all of them); --no-pdf to skip.
(netra_overhead_test.py runs this script with RESULTS_DIR = "overhead_results" and overhead settings.)
"""

import argparse
import csv
import math
import os
import time
from collections import deque
from datetime import datetime
from pathlib import Path

import cv2
import numpy as np

import netra_settings as S
from netra_core import camera_by_name, load_all_lines, open_capture, signed_distance
from netra_flow_count import BINS, TwoStripCounter, spacetime_image

ZONE_NEAR_FRAC = 1.0    # zones start this many bands away from the line (gap: jitter at the line can't reach both)
ZONE_FAR_FRAC = 4.0     # ... and end this many bands away
SEGMENT_MARGIN = 0.15   # points up to 15% beyond the line's ends still count (like the normal counter)
DEPTH_MIN_FRAC = 2.0    # a passage must reach at least this many bands deep into its zone (a real walker
                        # goes deep into both zones; a jittering box near the line only touches the edge)
EDGE_PX = 3             # a box this close to the image bottom is "cut off" (feet not visible)
STATIC_SECONDS = 1.5    # a box at (almost) the same place for this long = someone sitting/standing: ignored
STATIC_RADIUS = 0.6     # "same place" = feet within 0.6 box widths of a box's feet in an earlier frame
STATIC_SHARE = 0.7      # ... in at least this share of the last STATIC_SECONDS of frames
RESULTS_DIR = "point_results"   # where the per-test folders go (netra_overhead_test.py sets "overhead_results")
# Drawing colours (B, G, R) - chosen to stand out on a grey floor
COLOR_BAND = (255, 0, 255)      # band lines beside the counting line: magenta
COLOR_NEUTRAL = (0, 255, 0)     # boxes not on a side yet (inside the band / outside the zones): bright green
COLOR_LINE = (0, 255, 255)      # the counting line: yellow
OUTLINE = (0, 0, 0)             # dark outline under lines, so they show on light AND dark floor


FILTER_GROUPS = True            # ignore group boxes when counting (they are still drawn and logged as "group")
COLOR_GROUP = (255, 255, 0)     # group boxes (one box around several people): thin cyan outline, not counted
GROUP_MIN_INSIDE = 2            # a box that contains this many other boxes = a group box, not a person
GROUP_INSIDE_FRAC = 0.7         # "contains" = at least this share of the other box's area lies inside it


DUPLICATE_IOU = 0.85            # two boxes overlapping this much = the same person twice: keep one


def drop_duplicate_boxes(boxes, confs):
    """Indexes to keep: of boxes overlapping >= DUPLICATE_IOU, keep the most confident one."""
    def iou(a, b):
        ix = max(0.0, min(a[2], b[2]) - max(a[0], b[0])); iy = max(0.0, min(a[3], b[3]) - max(a[1], b[1]))
        inter = ix * iy
        u = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
        return inter / u if u > 0 else 0.0
    order = sorted(range(len(boxes)), key=lambda i: -(float(confs[i]) if confs[i] != "" else 0.0))
    keep = []
    for i in order:
        if all(iou(boxes[i], boxes[k]) < DUPLICATE_IOU for k in keep):
            keep.append(i)
    return sorted(keep)


def split_group_boxes(boxes):
    """(person indexes, group indexes). A group box = one detection drawn around several people: it
    contains >= GROUP_MIN_INSIDE other boxes. Its centre lies BETWEEN the people (often on the line),
    so counting it would add false crossings or steal a person's ID."""
    def area(b):
        return max(0.0, b[2] - b[0]) * max(0.0, b[3] - b[1])
    groups = []
    for i, a in enumerate(boxes):
        inside = 0
        for j, b in enumerate(boxes):
            if i == j or area(b) <= 0 or area(b) >= area(a):
                continue
            ix = max(0.0, min(a[2], b[2]) - max(a[0], b[0]))
            iy = max(0.0, min(a[3], b[3]) - max(a[1], b[1]))
            if ix * iy >= GROUP_INSIDE_FRAC * area(b):
                inside += 1
        if inside >= GROUP_MIN_INSIDE:
            groups.append(i)
    return [i for i in range(len(boxes)) if i not in groups], groups


def _line_outlined(img, a, b, color, width):
    cv2.line(img, a, b, OUTLINE, width + 4, cv2.LINE_AA)
    cv2.line(img, a, b, color, width, cv2.LINE_AA)


def box_points(box, mode):
    x1, y1, x2, y2 = box
    if mode == "five":
        return [(x1, y1), (x2, y1), (x1, y2), (x2, y2), ((x1 + x2) / 2, (y1 + y2) / 2)]
    if mode == "center":
        return [((x1 + x2) / 2, (y1 + y2) / 2)]
    return [((x1 + x2) / 2, y2)]                       # bottom_center


class PointZoneCounter(TwoStripCounter):
    """Two-zone crossing counter fed by box points instead of changed pixels."""

    def __init__(self, p1, p2, invert, frame_shape, fps, band_px, point_mode):
        super().__init__(p1, p2, invert, frame_shape, fps, gap_px=band_px, thick_px=2)
        self.band = band_px
        self.mode = point_mode
        self.img_h = frame_shape[0]
        self.L = math.hypot(p2[0] - p1[0], p2[1] - p1[1])
        self.u = ((p2[0] - p1[0]) / self.L, (p2[1] - p1[1]) / self.L)
        self.det_counts = {}                           # frame -> boxes in the zones (for the log)
        self.frame_boxes = {}                          # frame -> [(zone, bin_lo, bin_hi)] for the people count
        self.recent = deque(maxlen=max(5, int(STATIC_SECONDS * fps)))   # boxes of the last frames (stationary test)

    def zone_of(self, box):
        """'neg', 'pos' or None for one box.
        bottom_center: the feet point's distance to the line.
        five: the MEDIAN distance of the 5 points (4 corners + centre) - on a side only when at least
              3 of the 5 points are; robust when part of the box (e.g. the feet) is cut off.
        center: the box centre's distance.
        Mid-body points sit about half a body height from the feet, so for 'five'/'center' the zone
        reaches half a box height further from the line."""
        x1, y1, x2, y2 = box
        dists = [signed_distance(pt, self.p1, self.p2) for pt in box_points(box, self.mode)]
        d = float(np.median(dists))
        lo = ZONE_NEAR_FRAC * self.band
        hi = ZONE_FAR_FRAC * self.band + (0.5 * (y2 - y1) if self.mode in ("five", "center") else 0.0)
        if lo <= abs(d) <= hi:
            self._last_depth = abs(d)
            return "pos" if d > 0 else "neg"
        if abs(d) > hi and y2 >= self.img_h - EDGE_PX:
            # feet cut off at the image bottom: the person is on this side, beyond the zone -> occupy the zone
            self._last_depth = hi
            return "pos" if d > 0 else "neg"
        return None

    @staticmethod
    def _iou(a, b):
        ix = max(0.0, min(a[2], b[2]) - max(a[0], b[0])); iy = max(0.0, min(a[3], b[3]) - max(a[1], b[1]))
        inter = ix * iy
        u = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
        return inter / u if u > 0 else 0.0

    def is_stationary(self, box):
        """Someone sitting/standing still: in most of the last STATIC_SECONDS of frames there was a box
        whose feet AND top were within STATIC_RADIUS box widths of this box's. (A box cut off at the
        image bottom has its feet pinned to the edge - its moving top edge shows the person is walking.)
        No IDs needed."""
        if len(self.recent) < self.recent.maxlen:
            return False
        x1, y1, x2, y2 = box
        cx, r = (x1 + x2) / 2, STATIC_RADIUS * (x2 - x1)
        hits = 0
        for boxes in self.recent:
            if any(math.hypot((b[0] + b[2]) / 2 - cx, b[3] - y2) <= r and abs(b[1] - y1) <= r for b in boxes):
                hits += 1
        return hits >= STATIC_SHARE * len(self.recent)

    def point_extent(self, box):
        """Bins along the line around the box's FEET position (bottom-centre +/- half the box width
        measured along the line) - not the whole box, so a big box near the camera does not cover
        other people's positions."""
        x1, y1, x2, y2 = box
        fx = (x1 + x2) / 2
        t = ((fx - self.p1[0]) * self.u[0] + (y2 - self.p1[1]) * self.u[1]) / self.L
        if not (-SEGMENT_MARGIN <= t <= 1 + SEGMENT_MARGIN):
            return None
        half = 0.5 * (x2 - x1) * abs(self.u[0]) / self.L        # box width projected on the line
        a, b = max(0.0, t - half), min(1.0, t + half)
        if b <= a:
            return None
        return int(a * BINS), min(BINS - 1, int(b * BINS))

    def along_extent(self, box):
        """Bins along the line covered by the box (projected), or None if beside the line."""
        x1, y1, x2, y2 = box
        ts = []
        for x, y in ((x1, y1), (x2, y1), (x1, y2), (x2, y2)):
            ts.append(((x - self.p1[0]) * self.u[0] + (y - self.p1[1]) * self.u[1]) / self.L)
        cx = ((x1 + x2) / 2 - self.p1[0]) * self.u[0] + (y2 - self.p1[1]) * self.u[1]
        if not (-SEGMENT_MARGIN <= cx / self.L <= 1 + SEGMENT_MARGIN):
            return None
        a, b = max(0.0, min(ts)), min(1.0, max(ts))
        if b <= a:
            return None
        return int(a * BINS), min(BINS - 1, int(b * BINS))

    def update_boxes(self, boxes, f):
        occ = {"neg": np.zeros(BINS), "pos": np.zeros(BINS)}
        n = 0
        info = []
        depths = []
        for box in boxes:
            static = self.is_stationary(box)
            self._last_depth = 0.0
            z = None if static else self.zone_of(box)
            ext = self.point_extent(box) if z else None
            info.append((box, "static" if static else z, ext))
            depths.append(self._last_depth)
            if z and ext:
                occ[z][ext[0]:ext[1] + 1] = 1.0
                n += 1
        self.recent.append(list(boxes))
        self.det_counts[f] = n
        self.frame_boxes[f] = [(z, ext[0], ext[1], dp) for (_, z, ext), dp in zip(info, depths)
                               if z in ("neg", "pos") and ext]
        if len(self.frame_boxes) > 600:                # keep memory small
            for k in sorted(self.frame_boxes)[:100]:
                del self.frame_boxes[k]
        return self.update_rows(occ, f), info

    def _valid(self, p):
        if not super()._valid(p):
            return False
        depth = max((dp for f in range(p.start, p.last + 1) for z, lo, hi, dp in self.frame_boxes.get(f, ())
                     if z == p.strip and lo <= p.hi + 1 and p.lo <= hi + 1), default=0.0)
        if depth < DEPTH_MIN_FRAC * self.band:
            p.reason = (f"only reached {depth:.0f}px into the zone (need {DEPTH_MIN_FRAC * self.band:.0f}px): "
                        f"jitter near the line, not a crossing")
            return False
        return True

    def _estimate(self, p):
        """People in this passage = the most SIDE-BY-SIDE boxes at once (feet positions that do not
        overlap along the line) in this zone at this passage's place. People one behind another overlap
        along the line and get their own passages, so they are not counted here twice."""
        best = 0
        for f in range(p.start, p.last + 1):
            spans = sorted((lo, hi) for z, lo, hi, _ in self.frame_boxes.get(f, ())
                           if z == p.strip and lo <= p.hi + 1 and p.lo <= hi + 1)
            n, end = 0, -1
            for lo, hi in spans:                        # count non-overlapping spans (greedy)
                if lo > end:
                    n, end = n + 1, hi
            best = max(best, n)
        return max(1, min(best, 5))

    show_zones = False

    def draw(self, img, info=()):
        h, w = img.shape[:2]
        nx, ny = self.n
        for sgn, col in (((-1, (255, 140, 0)), (+1, (0, 140, 255))) if self.show_zones else ()):    # zone outlines
            pts = []
            far = min(ZONE_FAR_FRAC * self.band, 3 * max(h, w))
            for d in (ZONE_NEAR_FRAC * self.band, far):
                pts.append([(self.p1[0] + nx * sgn * d, self.p1[1] + ny * sgn * d),
                            (self.p2[0] + nx * sgn * d, self.p2[1] + ny * sgn * d)])
            poly = np.array([pts[0][0], pts[0][1], pts[1][1], pts[1][0]], np.int32)
            cv2.polylines(img, [poly], True, col, 2)
        _line_outlined(img, tuple(map(int, self.p1)), tuple(map(int, self.p2)), COLOR_LINE, 3)
        for box, z, ext in info:
            x1, y1, x2, y2 = [int(v) for v in box]
            if z == "group":
                cv2.rectangle(img, (x1, y1), (x2, y2), COLOR_GROUP, 1)
                continue
            col = (255, 140, 0) if z == "neg" else (0, 140, 255) if z == "pos" else COLOR_NEUTRAL
            cv2.rectangle(img, (x1, y1), (x2, y2), col, 3)
            if z == "static":
                cv2.putText(img, "static", (x1 + 4, y1 + 26), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 0, 0), 4, cv2.LINE_AA)
                cv2.putText(img, "static", (x1 + 4, y1 + 26), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (200, 200, 200), 2, cv2.LINE_AA)
            for x, y in box_points(box, self.mode):
                cv2.circle(img, (int(x), int(y)), 7, (0, 0, 255), -1)
        txt = f"IN {self.total_in}  OUT {self.total_out}  (no tracker, point={self.mode})"
        cv2.putText(img, txt, (12, 40), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 0, 0), 6, cv2.LINE_AA)
        cv2.putText(img, txt, (12, 40), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 255, 255), 2, cv2.LINE_AA)
        return img


# ------------------------------------------------------------------------------------------------ #
# --logic link : NO tracker, but IDs from linking each box to the NEAREST box of the previous frames
# (like production notracker.py on the angled PeopleNet cameras), then the normal SINGLE-LINE rule:
# an ID whose point is clearly past the band on one side and later clearly on the other side = 1 crossing.
# Overhead changes vs notracker.py: link by the chosen point (not the feet), shortest distance first (not
# lowest box first), and the allowed jump scales with the box size (not a fixed 250 px).
# ------------------------------------------------------------------------------------------------ #
LINK_MAX_FRAC = 0.6      # a box may move at most this x its box diagonal between frames to keep its ID
LINK_KEEP_S = 0.5        # an ID not seen for this long is not linked any more (like NOTRACKER_KEEP_S)
LINK_MIN_AGE = 1         # frames an ID must exist before a side change counts (production MIN_TRACK_AGE = 1)
LINK_MEMORY_S = 3.0      # an ID's side is forgotten after this long unseen
LINK_NEAR_BANDS = 2.0    # an ID that came this close (x band) to the line but never crossed -> "not counted" page
LABEL_SCALE = 0.8        # size of the "P<id>" person tag (font scale at 1080p); 0 = no tag
LINK_BAND_FROM_PEOPLE = False  # False (default): band FIXED from the first frame = 2% of the picture diagonal, like
                               # the production counter; the magenta lines never move. True: band measured from the
                               # first 30 person boxes (LINK_BAND_PERSON_FRAC x typical width), then frozen.
LINK_BAND_PERSON_FRAC = 0.25   # only used when LINK_BAND_FROM_PEOPLE = True
LINK_BAND_WARMUP = 30    # the band is measured from the first 30 person boxes, then FROZEN (lines stay still)
LINK_BAND_PX = None      # or set a fixed band in pixels, e.g. 70 (then nothing is measured)
LINK_CONFIRM_FRAMES = 3  # a side change counts only after the ID is on the new side this many frames in a row
HANDOFF = True           # ID lost at the line + new ID on the OTHER side at the same place soon after = 1 crossing
HANDOFF_SECONDS = 1.5    # ... the new ID must appear within this time after the old one was last seen
HANDOFF_NEAR_WIDTHS = 0.75  # ... both within this x a typical person width of the line (old: last seen; new: first
                            # seen) - tied to the person size, NOT to the band, so a wider band doesn't widen it
HANDOFF_ALONG = 1.0      # ... and at most this many box widths apart ALONG the line
HANDOFF_JUDGE_S = 0.5    # the new ID gets up to this long to show it is moving AWAY from the line (a real
                         # continuation); the old ID must have come TOWARDS the line over its last HANDOFF_JUDGE_S.
                         # A newcomer walking towards the line from the far side is NOT a continuation.
                         # (Long windows on purpose: a box cut off at the picture edge moves its centre slowly.)
HANDOFF_MIN_MOVE = 0.05  # ... "moving" = at least this x a typical person width
HANDOFF_MAX_OVERLAP = 0.6   # the new ID must be a person on its own: if >= this share of the smaller box overlaps
                            # another ID's box in the same frame, it is a duplicate / oversized box, not a continuation


class _Passage:
    """Same fields as the zone counter's passages, so passages.csv and the PDF work unchanged."""

    def __init__(self, strip, start, last, used, reason):
        self.strip, self.start, self.last, self.used, self.reason = strip, start, last, used, reason
        self.frames, self.lo, self.hi = last - start + 1, 0, 0


class LinkLineCounter:
    def __init__(self, p1, p2, invert, frame_shape, fps, band_px, point_mode):
        self.p1, self.p2, self.invert = p1, p2, invert
        self.band, self.mode, self.fps = band_px, point_mode, fps
        self.base_band = band_px                  # 2% of the diagonal; the band grows with the typical person width
        self.widths = deque(maxlen=300)           # recent box widths -> typical person width
        self.band_frozen = False
        self.id_label = "no tracker, nearest-box IDs"
        if LINK_BAND_PX:
            self.band = float(LINK_BAND_PX)
        self.img_h, self.img_w = frame_shape[0], frame_shape[1]
        self.L = math.hypot(p2[0] - p1[0], p2[1] - p1[1]) or 1.0
        self.n = ((p2[1] - p1[1]) / self.L, (p1[0] - p2[0]) / self.L)
        self.total_in = self.total_out = 0
        self.events, self.all_passages = [], []
        self.tracks = {}                  # id -> dict
        self.prev = []                    # [(id, last frame, point)] for linking
        self.next_id = 1
        self.all_tracks = {}              # ended IDs (for paths.png)
        self.n_handoffs = 0
        self.frame_boxes = []
        self.handoff_frames = max(1, int(HANDOFF_SECONDS * fps))
        self.judge_frames = max(3, int(HANDOFF_JUDGE_S * fps))
        self.keep = max(1, int(LINK_KEEP_S * fps))
        self.memory = max(1, int(LINK_MEMORY_S * fps))
        self.show_zones = False

    def point(self, box):
        x1, y1, x2, y2 = box
        if self.mode == "bottom_center":
            return ((x1 + x2) / 2, y2)
        return ((x1 + x2) / 2, (y1 + y2) / 2)               # center (and 'five' links by the centre)

    def _dist(self, box):
        return float(np.median([signed_distance(pt, self.p1, self.p2) for pt in box_points(box, self.mode)]))

    def _along(self, box):
        x, y = self.point(box)
        t = ((x - self.p1[0]) * (self.p2[0] - self.p1[0]) + (y - self.p1[1]) * (self.p2[1] - self.p1[1])) / self.L ** 2
        return -SEGMENT_MARGIN <= t <= 1 + SEGMENT_MARGIN

    def point_extent(self, box):                            # used by the PDF: "is this box alongside the line"
        return (0, 0) if self._along(box) else None

    def _link(self, boxes, f):
        prev = [p for p in self.prev if f - p[1] <= self.keep]
        pts = [self.point(b) for b in boxes]
        pairs = []
        for i, (b, pt) in enumerate(zip(boxes, pts)):
            limit = LINK_MAX_FRAC * max(math.hypot(b[2] - b[0], b[3] - b[1]), 1.0)
            for j, (_pid, _pf, ppt) in enumerate(prev):
                d = math.hypot(pt[0] - ppt[0], pt[1] - ppt[1])
                if d <= limit:
                    pairs.append((d, i, j))
        pairs.sort()
        ids, used = [None] * len(boxes), set()
        for _d, i, j in pairs:                              # shortest moves first
            if ids[i] is None and j not in used:
                ids[i] = prev[j][0]
                used.add(j)
        for i in range(len(boxes)):
            if ids[i] is None:
                ids[i] = self.next_id
                self.next_id += 1
        self.prev = [(ids[i], f, pts[i]) for i in range(len(boxes))] + [p for j, p in enumerate(prev) if j not in used]
        return ids

    def _t_along(self, pt):
        """Position of a point along the line, in px from p1."""
        return ((pt[0] - self.p1[0]) * (self.p2[0] - self.p1[0]) + (pt[1] - self.p1[1]) * (self.p2[1] - self.p1[1])) / self.L

    def _d_pt(self, pt):
        return signed_distance(pt, self.p1, self.p2)

    @staticmethod
    def _overlap(a, b):
        """Intersection as a share of the SMALLER box."""
        ix = max(0.0, min(a[2], b[2]) - max(a[0], b[0])); iy = max(0.0, min(a[3], b[3]) - max(a[1], b[1]))
        small = min((a[2] - a[0]) * (a[3] - a[1]), (b[2] - b[0]) * (b[3] - b[1]))
        return ix * iy / small if small > 0 else 0.0

    def _moving_towards(self, o, min_move):
        """Old ID: did it come CLOSER to the line over its last HANDOFF_JUDGE_S seconds?"""
        since = o["last"] - self.judge_frames
        ds = [abs(self._d_pt(p)) for fr, p in o["path"] if fr >= since]
        return len(ds) >= 2 and max(ds) - ds[-1] >= min_move

    def _try_handoff(self, tid, tr, side, f, box):
        """A NEW ID has been on its first side for HANDOFF_MOVE_FRAMES frames. Is it the continuation of an ID
        that vanished at the line on the OTHER side moments before (detector gap while crossing)? Only if the
        old ID was walking TOWARDS the line and the new one walks AWAY from it. Then count that crossing once."""
        if not HANDOFF or tr.get("from_handoff"):
            return None
        typical_w = float(np.median(self.widths)) if self.widths else (box[2] - box[0])
        near = HANDOFF_NEAR_WIDTHS * typical_w
        min_move = HANDOFF_MIN_MOVE * typical_w
        if abs(tr["first_d"]) > near:
            return None
        if abs(self._d_pt(self.point(box))) - abs(tr["first_d"]) < min_move:      # new ID not moving away
            return None
        for oid_, obox in self.frame_boxes:                                     # sitting on another person?
            if oid_ != tid and self._overlap(box, obox) >= HANDOFF_MAX_OVERLAP:
                return None
        width = box[2] - box[0]
        best = None
        for oid, o in self.tracks.items():
            if oid == tid or o["counted"] or o.get("handed_off") or o["side"] is None or o["side"] == side:
                continue
            gap = tr["first"] - o["last"]
            if not (0 < gap <= self.handoff_frames) or abs(o["last_d"]) > near:
                continue
            if not self._moving_towards(o, min_move):                          # old ID not walking to the line
                continue
            along = abs(self._t_along(o["last_pt"]) - self._t_along(tr["first_pt"]))
            if along > HANDOFF_ALONG * max(width, o["last_w"]):
                continue
            score = gap + along / max(width, 1.0)
            if best is None or score < best[0]:
                best = (score, oid, o)
        if best is None:
            return None
        _s, oid, o = best
        direction = "in" if o["side"] == "neg" else "out"
        if self.invert:
            direction = "out" if direction == "in" else "in"
        if direction == "in":
            self.total_in += 1
        else:
            self.total_out += 1
        self.n_handoffs += 1
        o["handed_off"], o["counted"] = True, o["counted"] + 1
        tr["from_handoff"], tr["counted"] = True, tr["counted"] + 1
        ev = {"start_frame": o["side_f"], "end_frame": f, "direction": direction, "persons": 1,
              "track_id": f"{oid}>{tid}", "first_strip": o["side"], "width_px": round(width, 1),
              "lag_frames": f - o["side_f"], "est_neg": "", "est_pos": "",
              "total_in": self.total_in, "total_out": self.total_out}
        self.events.append(ev)
        self.all_passages.append(_Passage(o["side"], o["side_f"], f, 1,
                                          f"counted by hand-off: P{oid} lost at the line, P{tid} continued "
                                          f"on the other side ({tr['first'] - o['last']} frames later)"))
        return ev

    def _close(self, tid, tr):
        """An ID ended: if it came near the line but never crossed, record a not-counted passage."""
        self.all_tracks[tid] = tr
        if not tr["counted"] and not tr.get("from_handoff") and tr["min_d"] <= LINK_NEAR_BANDS * self.band:
            why = (f"ID {tid} came to {tr['min_d']:.0f}px from the line (band {self.band:.0f}px) but never "
                   f"crossed: turned back, or its ID was lost at the line")
            self.all_passages.append(_Passage(tr["side"] or "line", tr["first"], tr["last"], 0, why))

    def _update_band(self, boxes):
        for b in boxes:
            self.widths.append(b[2] - b[0])               # typical width is still tracked (hand-off distance)
        if LINK_BAND_PX:
            self.band = float(LINK_BAND_PX)
        elif not LINK_BAND_FROM_PEOPLE:
            self.band = self.base_band                    # fixed from the first frame (never changes)
        elif not self.band_frozen and len(self.widths) >= LINK_BAND_WARMUP:
            self.band = max(self.base_band, LINK_BAND_PERSON_FRAC * float(np.median(self.widths)))
            self.band_frozen = True                       # from now on the band (and its lines) stay still

    def update_boxes(self, boxes, f, ids=None):
        self._update_band(boxes)
        ids = self._link(boxes, f) if ids is None else ids          # --logic track passes the tracker's IDs
        self.frame_boxes = list(zip(ids, boxes))                     # this frame's people (hand-off overlap test)
        events, info = [], []
        for box, tid in zip(boxes, ids):
            d = self._dist(box)
            along = self._along(box)
            side = None
            if along:
                side = "pos" if d > self.band else "neg" if d < -self.band else None
            tr = self.tracks.get(tid)
            pt = self.point(box)
            if tr is None:
                tr = self.tracks[tid] = {"first": f, "last": f, "age": 0, "side": None, "side_f": f,
                                         "min_d": float("inf"), "counted": 0, "path": [],
                                         "first_pt": pt, "first_d": d}
            tr["last"], tr["age"] = f, tr["age"] + 1
            tr["last_pt"], tr["last_d"], tr["last_w"] = pt, d, box[2] - box[0]
            tr["path"].append((f, pt))
            if along:
                tr["min_d"] = min(tr["min_d"], abs(d))
            if side is not None:
                if tr["side"] is None:
                    tr["side"], tr["side_f"] = side, f                  # seeded (first clear side)
                    if f - tr["first"] <= self.handoff_frames:          # young ID: maybe a continuation across
                        tr["ho_until"] = f + self.judge_frames          # the line -> judge it over the next 0.5 s
                elif side != tr["side"]:
                    if tr.get("pend_side") == side:                     # confirmation: N frames in a row
                        tr["pend_n"] += 1
                    else:
                        tr["pend_side"], tr["pend_n"] = side, 1
                    if tr["pend_n"] < LINK_CONFIRM_FRAMES:
                        info.append((box, side, tid))
                        continue
                    tr["pend_side"], tr["pend_n"] = None, 0
                    if tr["age"] >= LINK_MIN_AGE:
                        direction = "in" if tr["side"] == "neg" else "out"
                        if self.invert:
                            direction = "out" if direction == "in" else "in"
                        if direction == "in":
                            self.total_in += 1
                        else:
                            self.total_out += 1
                        ev = {"start_frame": tr["side_f"], "end_frame": f, "direction": direction, "persons": 1,
                              "track_id": tid, "first_strip": tr["side"], "width_px": round(box[2] - box[0], 1),
                              "lag_frames": f - tr["side_f"], "est_neg": "", "est_pos": "",
                              "total_in": self.total_in, "total_out": self.total_out}
                        events.append(ev)
                        self.events.append(ev)
                        self.all_passages.append(_Passage(tr["side"], tr["side_f"], f, 1, f"counted: ID {tid}"))
                        tr["counted"] += 1
                    tr["side"], tr["side_f"] = side, f
                else:
                    tr["side_f"] = f                                    # last frame clearly on this side
                    tr["pend_side"], tr["pend_n"] = None, 0             # wobble ended: back on its own side
                    if tr.get("ho_until"):                              # judge a possible hand-off
                        if f > tr["ho_until"]:
                            tr["ho_until"] = None                       # never moved away: not a continuation
                        else:
                            ev = self._try_handoff(tid, tr, side, f, box)
                            if ev:
                                tr["ho_until"] = None
                                events.append(ev)
            info.append((box, side, tid))
        for tid in [t for t, tr in self.tracks.items() if f - tr["last"] > self.memory]:
            self._close(tid, self.tracks.pop(tid))
        return events, info

    def finish(self, f):
        for tid in list(self.tracks):
            self._close(tid, self.tracks.pop(tid))
        return []

    def draw(self, img, info=()):
        nx, ny = self.n
        for sgn in (1, -1):                                           # band edges
            _line_outlined(img, (int(self.p1[0] + sgn * nx * self.band), int(self.p1[1] + sgn * ny * self.band)),
                           (int(self.p2[0] + sgn * nx * self.band), int(self.p2[1] + sgn * ny * self.band)),
                           COLOR_BAND, 2)
        _line_outlined(img, tuple(map(int, self.p1)), tuple(map(int, self.p2)), COLOR_LINE, 3)
        for box, side, tid in info:
            x1, y1, x2, y2 = [int(v) for v in box]
            if side in ("group", "untracked"):
                cv2.rectangle(img, (x1, y1), (x2, y2), COLOR_GROUP if side == "group" else COLOR_NEUTRAL, 1)
                continue
            col = (255, 140, 0) if side == "neg" else (0, 140, 255) if side == "pos" else COLOR_NEUTRAL
            cv2.rectangle(img, (x1, y1), (x2, y2), col, 3)
            # small person tag "P<id>" in the box's top-left corner (ID only needed to spot ID switches)
            if LABEL_SCALE <= 0:
                for x, y in box_points(box, self.mode):
                    cv2.circle(img, (int(x), int(y)), 7, (0, 0, 255), -1)
                continue
            lab = f"P{tid}"
            fs, th_ = LABEL_SCALE * img.shape[0] / 1080.0, max(1, int(round(2 * img.shape[0] / 1080.0)))
            (tw, th), base = cv2.getTextSize(lab, cv2.FONT_HERSHEY_SIMPLEX, fs, th_)
            lx = max(0, x1)
            top_bar = int(62 * img.shape[0] / 1080.0)                            # IN/OUT text bar at the top
            ly = y1 - 4 if y1 - th - 8 > top_bar else max(y1, top_bar) + th + 6  # above the box, or inside it
            cv2.rectangle(img, (lx, ly - th - 4), (lx + tw + 8, ly + base), col, -1)
            cv2.putText(img, lab, (lx + 4, ly), cv2.FONT_HERSHEY_SIMPLEX, fs, (255, 255, 255), th_, cv2.LINE_AA)
            for x, y in box_points(box, self.mode):
                cv2.circle(img, (int(x), int(y)), 7, (0, 0, 255), -1)
        txt = f"IN {self.total_in}  OUT {self.total_out}  ({self.id_label}, point={self.mode})"
        cv2.putText(img, txt, (12, 40), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 0, 0), 6, cv2.LINE_AA)
        cv2.putText(img, txt, (12, 40), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 255, 255), 2, cv2.LINE_AA)
        return img

    def paths_image(self, path, background=None):
        """paths.png: every ID's path; thick = counted, thin = not counted; dot = start, ring = end."""
        img = (background.copy() // 3) if background is not None else np.full((self.img_h, self.img_w, 3), 30, np.uint8)
        self.draw(img, ())
        rng = np.random.default_rng(1)
        for tid, tr in sorted(self.all_tracks.items()):
            pts = np.array([p for _f, p in tr["path"]], np.int32)
            if len(pts) < 2:
                continue
            col = tuple(int(c) for c in rng.integers(80, 255, 3))
            cv2.polylines(img, [pts], False, col, 5 if tr["counted"] else 2, cv2.LINE_AA)
            cv2.circle(img, tuple(int(v) for v in pts[0]), 8, col, -1)
            cv2.circle(img, tuple(int(v) for v in pts[-1]), 10, col, 2)
            cv2.putText(img, str(tid), tuple(int(v) + 10 for v in pts[-1]), cv2.FONT_HERSHEY_SIMPLEX, 0.9, col, 2)
        cv2.imwrite(path, img)


# ------------------------------------------------------------------------------------------------ #
# --logic track : IDs from a real tracker (supervision ByteTrack, as in netra_angle_test.py) instead of
# nearest-box linking. Everything else is identical to --logic link (same filters, band, confirmation,
# hand-off, saving and PDF), so the two can be compared fairly.
# ------------------------------------------------------------------------------------------------ #
TRACK_ACTIVATION = 0.25     # ByteTrack track_activation_threshold for --logic track. 0.25 instead of the 0.35 in
                            # netra_settings: at 0.35, people close to the camera (boxes changing size fast) were
                            # left untracked while crossing (testoh21: IN 6 -> 8 = truth; testoh16 unchanged).
                            # None = use netra_settings OVERHEAD.track_activation_threshold.
TRACK_LOST_SECONDS = None   # None = netra_settings OVERHEAD.lost_track_buffer frames (else 1.0 s)
TRACK_MATCH = 0.8           # ByteTrack minimum matching threshold


def make_tracker(fps):
    try:
        import supervision as sv
    except ImportError:
        raise SystemExit("--logic track needs the 'supervision' package (pip install supervision==0.25.1)")
    if not hasattr(sv, "ByteTrack"):
        raise SystemExit(f"--logic track: supervision {getattr(sv, '__version__', '?')} has no ByteTrack (newer "
                         f"versions removed it). Check: python -c \"import supervision; print(supervision.__version__)\"")
    ov = getattr(S, "OVERHEAD", None)
    act = TRACK_ACTIVATION if TRACK_ACTIVATION is not None else (getattr(ov, "track_activation_threshold", None) or 0.25)
    buf = (int(round(TRACK_LOST_SECONDS * fps)) if TRACK_LOST_SECONDS is not None
           else int(getattr(ov, "lost_track_buffer", None) or round(fps)))
    fr = int(round(fps)) or 30
    try:
        tracker = sv.ByteTrack(track_activation_threshold=act, lost_track_buffer=buf,
                               minimum_matching_threshold=TRACK_MATCH, frame_rate=fr)
    except TypeError:                                   # older supervision names
        tracker = sv.ByteTrack(track_thresh=act, track_buffer=buf, match_thresh=TRACK_MATCH, frame_rate=fr)
    return sv, tracker, act, buf


def track_boxes(sv, tracker, boxes, confs):
    """Run ByteTrack on this frame's person boxes -> (tracked boxes, ids, their confs, untracked indexes)."""
    conf = np.array([float(c) if c != "" else 1.0 for c in confs], dtype=float)
    if boxes:
        det = sv.Detections(xyxy=np.array(boxes, dtype=float), confidence=conf,
                            class_id=np.zeros(len(boxes), dtype=int))
    else:
        det = sv.Detections.empty()
    out = tracker.update_with_detections(det)
    tb = [tuple(float(v) for v in b) for b in out.xyxy] if len(out) else []
    ids = [int(t) for t in out.tracker_id] if len(out) else []
    tc = [round(float(c), 3) for c in out.confidence] if len(out) and out.confidence is not None else [""] * len(tb)
    untracked = [i for i, b in enumerate(boxes) if not any(np.allclose(b, t, atol=1.0) for t in tb)]
    return tb, ids, tc, untracked


# ------------------------------------------------------------------------------------------------ #
# event_frames.pdf - EVERY frame, 4 per page (2 x 2), with the zones drawn.
#   --pdf-frames all     (default) every frame of the video, in order
#   --pdf-frames events  every frame of each counted crossing / not-counted passage (+ a little context)
# Border colours: GREEN = frame belongs to a counted crossing, RED = belongs to a passage that was seen but
# NOT counted, grey = no crossing activity. The KEY frame of each crossing / passage (a person's point
# closest to the line) has a thick border and a banner. Frames are read again from the video file after
# the run, page by page (memory stays small); the PDF is written with a built-in writer (no Pillow needed).
# ------------------------------------------------------------------------------------------------ #
PDF_MAX_PAGES = 1000            # safety limit (4000 frames); a note on page 1 says if frames were left out
PDF_PAD_SECONDS = 0.3           # --pdf-frames events: context shown before / after each crossing or passage
PAGE_W, PAGE_H = 1800, 1200     # page size in pixels (landscape, 150 dpi -> 12 x 8 inch)
COL_COUNTED, COL_MISSED, COL_NONE, COL_TEXT = (40, 170, 40), (40, 40, 220), (150, 150, 150), (30, 30, 30)


def _closest_to_line(counter, frame_info, f):
    """Smallest distance (px) from the line of any MOVING box's point near the line in frame f (inf if none).
    Includes boxes in the gap right at the line (they belong to no zone, but that is the crossing moment)."""
    best = float("inf")
    for box, z, ext in frame_info.get(f, ()):
        if z in ("static", "group", "untracked") or counter.point_extent(box) is None:   # still / group box / beside the line
            continue
        d = abs(float(np.median([signed_distance(pt, counter.p1, counter.p2)
                                 for pt in box_points(box, counter.mode)])))
        if d <= ZONE_FAR_FRAC * counter.band + 0.5 * (box[3] - box[1]):
            best = min(best, d)
    return best


def _totals_at(events, f):
    t_in = t_out = 0
    for ev in events:
        if int(ev["end_frame"]) <= f:
            t_in, t_out = int(ev["total_in"]), int(ev["total_out"])
    return t_in, t_out


def _event_items(counter, frame_info):
    """[(start, end, colour, label, banner, key_frame)] for counted crossings and not-counted passages."""
    items = []
    for i, ev in enumerate(counter.events, 1):
        d = str(ev["direction"]).upper()
        items.append([int(ev["start_frame"]), int(ev["end_frame"]), COL_COUNTED,
                      f"Crossing {i}: {d} x{ev['persons']}", f"CROSSING {d}"])
    for k, p in enumerate(sorted(counter.all_passages, key=lambda p: p.start), 1):
        if not p.used:
            items.append([int(p.start), int(p.last), COL_MISSED,
                          f"NOT counted ({p.strip}): {p.reason or 'no matching passage in the other zone'}",
                          "NOT COUNTED"])
    for it in items:
        window = range(it[0], max(it[0], it[1]) + 1)
        key = min(window, key=lambda f: _closest_to_line(counter, frame_info, f))
        if _closest_to_line(counter, frame_info, key) == float("inf"):
            key = (it[0] + it[1]) // 2
        it.append(key)
    return sorted(items, key=lambda it: it[0])


def _frame_style(f, items):
    """(colour, border width, banner or None, labels) for frame f."""
    colour, width, banner, labels = COL_NONE, 3, None, []
    for start, end, col, label, ban, key in items:
        if start <= f <= end:
            labels.append(label.split(":")[0])
            if col == COL_COUNTED or colour != COL_COUNTED:           # counted wins over not counted
                colour, width = col, max(width, 8)
            if f == key:
                width, banner = 16, ban
    return colour, width, banner, labels


def _render_cell(counter, frame_info, events, img, f, fps, style, cell_w):
    colour, bw, banner, labels = style
    counter.show_zones = True
    view = counter.draw(img.copy(), frame_info.get(f, []))
    h, w = view.shape[:2]
    t_in, t_out = _totals_at(events, f)
    cv2.rectangle(view, (0, 0), (w, 62), (0, 0, 0), -1)            # totals AT this frame (not the final ones)
    cv2.putText(view, f"frame {f}   t={f / fps:.2f}s   IN {t_in}  OUT {t_out}", (12, 44),
                cv2.FONT_HERSHEY_SIMPLEX, 1.3, (0, 255, 255), 3, cv2.LINE_AA)
    if labels:
        txt = ", ".join(labels)
        cv2.putText(view, txt, (w - 20 - cv2.getTextSize(txt, cv2.FONT_HERSHEY_SIMPLEX, 1.1, 3)[0][0], 44),
                    cv2.FONT_HERSHEY_SIMPLEX, 1.1, (255, 255, 255), 3, cv2.LINE_AA)
    view = cv2.resize(view, (cell_w, int(cell_w * h / w)))
    view = cv2.copyMakeBorder(view, bw, bw, bw, bw, cv2.BORDER_CONSTANT, value=colour)
    if banner:
        (tw, th), _ = cv2.getTextSize(banner, cv2.FONT_HERSHEY_SIMPLEX, 0.9, 2)
        cv2.rectangle(view, (bw, view.shape[0] - bw - th - 22), (bw + tw + 20, view.shape[0] - bw), colour, -1)
        cv2.putText(view, banner, (bw + 10, view.shape[0] - bw - 11), cv2.FONT_HERSHEY_SIMPLEX, 0.9,
                    (255, 255, 255), 2, cv2.LINE_AA)
    return view


def _page(title, subtitle, cells, colour):
    page = np.full((PAGE_H, PAGE_W, 3), 255, np.uint8)
    cv2.rectangle(page, (0, 0), (PAGE_W, 110), colour, -1)
    cv2.putText(page, title[:90], (30, 50), cv2.FONT_HERSHEY_SIMPLEX, 1.3, (255, 255, 255), 3, cv2.LINE_AA)
    if subtitle:
        cv2.putText(page, subtitle[:150], (30, 92), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2, cv2.LINE_AA)
    x0, y0, gap = 30, 140, 30
    for i, c in enumerate(cells):
        r, k = divmod(i, 2)
        y, x = y0 + r * (c.shape[0] + gap), x0 + k * (c.shape[1] + gap)
        y, x = min(y, PAGE_H - c.shape[0]), min(x, PAGE_W - c.shape[1])
        page[y:y + c.shape[0], x:x + c.shape[1]] = c
    return page


def _legend_page(summary_lines, items, mode, n_frames_shown, n_frames_total, skipped):
    page = np.full((PAGE_H, PAGE_W, 3), 255, np.uint8)
    y = 80
    cv2.putText(page, "NETRA - crossing frames", (60, y), cv2.FONT_HERSHEY_SIMPLEX, 1.8, COL_TEXT, 4, cv2.LINE_AA)
    for line in summary_lines:
        y += 48
        cv2.putText(page, line[:110], (60, y), cv2.FONT_HERSHEY_SIMPLEX, 0.9, COL_TEXT, 2, cv2.LINE_AA)
    y += 60
    what = "every frame of the video" if mode == "all" else "every frame of each crossing / not-counted passage"
    legend = [(COL_COUNTED, "GREEN border = frame belongs to a counted crossing"),
              (COL_MISSED, "RED border = frame belongs to a passage seen but NOT counted"),
              (COL_NONE, "grey border = no crossing activity"),
              ((90, 90, 90), "Thick border + banner = KEY frame: a person's point closest to the line"),
              ((90, 90, 90), f"Pages show {what}: {n_frames_shown} frames, 4 per page; IN/OUT = totals at that frame")]
    for col, text in legend:
        cv2.rectangle(page, (60, y - 30), (105, y + 5), col, -1)
        cv2.putText(page, text, (125, y), cv2.FONT_HERSHEY_SIMPLEX, 0.85, COL_TEXT, 2, cv2.LINE_AA)
        y += 52
    y += 20
    cv2.putText(page, "Crossings and passages (frames):", (60, y), cv2.FONT_HERSHEY_SIMPLEX, 0.9, COL_TEXT, 2, cv2.LINE_AA)
    for start, end, col, label, _b, key in items[:14]:
        y += 40
        cv2.rectangle(page, (60, y - 24), (90, y + 2), col, -1)
        cv2.putText(page, f"{start}-{end} (key {key}): {label}"[:115], (105, y), cv2.FONT_HERSHEY_SIMPLEX, 0.75,
                    COL_TEXT, 2, cv2.LINE_AA)
    if len(items) > 14:
        cv2.putText(page, f"... {len(items) - 14} more (see events.csv / passages.csv)", (105, y + 40),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.75, COL_TEXT, 2, cv2.LINE_AA)
    if skipped:
        cv2.putText(page, f"NOTE: {skipped} of {n_frames_total} frames left out (limit {PDF_MAX_PAGES} pages)",
                    (60, PAGE_H - 40), cv2.FONT_HERSHEY_SIMPLEX, 0.9, COL_MISSED, 2, cv2.LINE_AA)
    return page


def _write_jpeg_pdf(pdf_path, jpeg_paths, width_px, height_px, dpi=150):
    """Minimal PDF writer: one JPEG per page, streamed from disk (no Pillow, small memory)."""
    w_pt, h_pt = width_px * 72.0 / dpi, height_px * 72.0 / dpi
    n = len(jpeg_paths)
    offsets = []
    with open(pdf_path, "wb") as out:
        def obj(num, body):
            offsets.append((num, out.tell()))
            out.write(f"{num} 0 obj\n".encode() + body + b"\nendobj\n")
        out.write(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
        obj(1, b"<< /Type /Catalog /Pages 2 0 R >>")
        kids = " ".join(f"{3 + 3 * i} 0 R" for i in range(n))
        obj(2, f"<< /Type /Pages /Kids [{kids}] /Count {n} >>".encode())
        for i, jp in enumerate(jpeg_paths):
            pg, im, ct = 3 + 3 * i, 4 + 3 * i, 5 + 3 * i
            obj(pg, (f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {w_pt:.2f} {h_pt:.2f}] "
                     f"/Resources << /XObject << /Im0 {im} 0 R >> >> /Contents {ct} 0 R >>").encode())
            with open(jp, "rb") as fh:
                data = fh.read()
            obj(im, (f"<< /Type /XObject /Subtype /Image /Width {width_px} /Height {height_px} "
                     f"/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length {len(data)} >>\nstream\n"
                     ).encode() + data + b"\nendstream")
            content = f"q {w_pt:.2f} 0 0 {h_pt:.2f} 0 0 cm /Im0 Do Q".encode()
            obj(ct, f"<< /Length {len(content)} >>\nstream\n".encode() + content + b"\nendstream")
        xref = out.tell()
        total = 3 + 3 * n
        out.write(f"xref\n0 {total}\n0000000000 65535 f \n".encode())
        pos = dict(offsets)
        for num in range(1, total):
            out.write(f"{pos[num]:010d} 00000 n \n".encode())
        out.write(f"trailer\n<< /Size {total} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode())


def make_event_pdf(source, out_dir, counter, frame_info, fps, n_total, summary_lines, mode="all"):
    """Write <out_dir>/event_frames.pdf. Returns its path, or None."""
    if not (source and os.path.isfile(source)):
        print("event_frames.pdf: skipped (only for video files, not live cameras)")
        return None
    items = _event_items(counter, frame_info)

    # which frames, and how they are grouped into pages
    if mode == "events":
        pad = max(1, int(PDF_PAD_SECONDS * fps))
        groups = []                                # (title, subtitle, colour, [frames]) - one group per item
        for i, (start, end, col, label, _b, key) in enumerate(items):
            frames = list(range(max(1, start - pad), min(n_total, end + pad) + 1))
            groups.append((label, f"frames {start}-{end}, key frame {key}; shown {frames[0]}-{frames[-1]} "
                                  f"(+{PDF_PAD_SECONDS}s context)", col, frames))
    else:
        groups = [("All frames", "", COL_NONE, list(range(1, n_total + 1)))]
    pages = []                                     # (title, subtitle, colour, [4 frames])
    for title, sub, col, frames in groups:
        chunks = [frames[k:k + 4] for k in range(0, len(frames), 4)]
        for c_i, chunk in enumerate(chunks, 1):
            if mode == "all":
                here = [it for it in items if it[0] <= chunk[-1] and chunk[0] <= it[1]]
                colr = COL_COUNTED if any(it[2] == COL_COUNTED for it in here) else (COL_MISSED if here else COL_NONE)
                t = f"Frames {chunk[0]}-{chunk[-1]}  ({chunk[0] / fps:.2f}-{chunk[-1] / fps:.2f}s)"
                s_ = "; ".join(f"{it[3]} ({it[0]}-{it[1]})" for it in here)
                pages.append((t, s_, colr, chunk))
            else:
                pages.append((f"{title}   (page {c_i}/{len(chunks)})", sub, col, chunk))
    shown_total = sum(len(p[3]) for p in pages)
    skipped_frames = sum(len(p[3]) for p in pages[PDF_MAX_PAGES:])
    pages = pages[:PDF_MAX_PAGES]
    needed = sorted({f for p in pages for f in p[3]})

    tmp_dir = os.path.join(out_dir, "_pdf_pages")
    os.makedirs(tmp_dir, exist_ok=True)
    page_files = []

    def save(img):
        pth = os.path.join(tmp_dir, f"page_{len(page_files):05d}.jpg")
        cv2.imwrite(pth, img, [cv2.IMWRITE_JPEG_QUALITY, 70])
        page_files.append(pth)

    save(_legend_page(summary_lines, items, mode, shown_total - skipped_frames, shown_total, skipped_frames))
    cell_w = (PAGE_W - 30 * 3) // 2 - 32
    # read the video ONCE, in order; keep only frames still needed by upcoming pages
    cap = cv2.VideoCapture(source)
    cache, f_read, p_i = {}, 0, 0
    last_needed = needed[-1] if needed else 0
    while p_i < len(pages):
        title, sub, colr, frames = pages[p_i]
        while f_read < max(frames) and f_read < last_needed:
            if not cap.grab():
                last_needed = f_read
                break
            f_read += 1
            if f_read in frames or any(f_read in pg[3] for pg in pages[p_i:p_i + 40]):
                ok, im = cap.retrieve()
                if ok:
                    cache[f_read] = im
        cells = [_render_cell(counter, frame_info, counter.events, cache[fr], fr, fps, _frame_style(fr, items), cell_w)
                 for fr in frames if fr in cache]
        if cells:
            save(_page(title, sub, cells, colr))
        p_i += 1
        still = {f for pg in pages[p_i:p_i + 40] for f in pg[3]}
        for k in [k for k in cache if k not in still]:
            del cache[k]
    cap.release()

    pdf = os.path.join(out_dir, "event_frames.pdf")
    _write_jpeg_pdf(pdf, page_files, PAGE_W, PAGE_H)
    for pth in page_files:
        os.remove(pth)
    os.rmdir(tmp_dir)
    n_c = sum(1 for it in items if it[2] == COL_COUNTED)
    print(f"event_frames.pdf: {len(page_files)} pages, {shown_total - skipped_frames} frames "
          f"({mode}; {n_c} counted crossings, {len(items) - n_c} not-counted passages highlighted)")
    return pdf


def main(argv=None):
    ap = argparse.ArgumentParser(description="Tracker-free line counting from box points (two zones)")
    ap.add_argument("camera", nargs="?")
    ap.add_argument("--source")
    ap.add_argument("--name", help="line name in line_config.json")
    ap.add_argument("--line", help="use THIS line from line_config.json (e.g. --line test48) while the results keep "
                                   "the video's own name; for videos recorded from the same camera position")
    ap.add_argument("--point", choices=["bottom_center", "center", "five"], default="bottom_center")
    ap.add_argument("--logic", choices=["zones", "link", "track"], default="zones",
                    help="zones = two zones, no IDs (default); link = IDs from nearest-box linking (like "
                         "production notracker.py) + single line; track = IDs from ByteTrack + the same single line")
    ap.add_argument("--model", help="detector, e.g. LibreYOLOXs.pt or yolo26s.pt")
    ap.add_argument("--line-only", action="store_true",
                    help="DEMONSTRATION ONLY: the tracker's geometry (each side = everything past the band, up to "
                         "the image edge) without IDs - shows why bounded zones are needed; not for real counting")
    ap.add_argument("--show-zones", action="store_true",
                    help="draw the two zones (derived from the line) in the video; default: the line only")
    ap.add_argument("--true-in", type=int)
    ap.add_argument("--true-out", type=int)
    ap.add_argument("--show", action="store_true")
    ap.add_argument("--output", action="store_true", help="also save output.mp4 in the results folder")
    ap.add_argument("--band-px", type=float, default=None,
                    help="--logic link/track: fixed band in pixels (distance of each magenta line from the yellow "
                         "line); default = 2%% of the picture diagonal, fixed from the first frame")
    ap.add_argument("--track-activation", type=float, default=None,
                    help="--logic track: ByteTrack track_activation_threshold (lower = fewer people left untracked)")
    ap.add_argument("--no-pdf", action="store_true", help="do not make event_frames.pdf")
    ap.add_argument("--pdf-frames", choices=["all", "events"], default="all",
                    help="event_frames.pdf: every frame of the video (all, default) or every frame of each "
                         "crossing / not-counted passage (events)")
    args = ap.parse_args(argv)

    if args.source:
        source, name = args.source, args.name or Path(args.source).stem
    elif args.camera:
        cam = camera_by_name(args.camera)
        if cam is None:
            raise SystemExit(f"Unknown camera '{args.camera}'")
        source, name = cam["url"], args.name or args.camera
    else:
        raise SystemExit("Give a camera name or --source <video>")
    lines = load_all_lines()
    line_name = args.line or name
    if line_name not in lines:
        raise SystemExit(f"No line for '{line_name}' in line_config.json. Run netra_calibrate.py first.")
    line = lines[line_name]
    if line_name != name:
        print(f"Using the line of '{line_name}' for '{name}'")
    global ZONE_NEAR_FRAC, ZONE_FAR_FRAC, DEPTH_MIN_FRAC
    if args.line_only:
        ZONE_NEAR_FRAC, ZONE_FAR_FRAC, DEPTH_MIN_FRAC = 1.0, 1e6, 1.0     # = the tracker's sides of the line
        print("WARNING: --line-only is a DEMONSTRATION mode. Without track IDs, unbounded sides merge everyone on\n"
              "         the same side into long occupations, so counts break down (tested: 0-67% vs 100% with zones).\n"
              "         Use the default zones for real counting.")
    if args.model:
        S.MODEL = args.model
    from netra_core import PersonDetector
    detector = PersonDetector()

    cap = open_capture(source)
    ok, frame = cap.read()
    if not ok:
        raise SystemExit(f"Could not read {source}")
    h, w = frame.shape[:2]
    fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
    p1, p2 = (line["x1"] * w, line["y1"] * h), (line["x2"] * w, line["y2"] * h)
    band = S.COUNTING.hysteresis_band_frac * math.hypot(w, h)
    if args.band_px:
        global LINK_BAND_PX
        LINK_BAND_PX = args.band_px
    tracker = None
    if args.track_activation is not None:
        global TRACK_ACTIVATION
        TRACK_ACTIVATION = args.track_activation
    if args.logic == "track":
        sv_mod, tracker, trk_act, trk_buf = make_tracker(fps)
        print(f"Tracker: ByteTrack (activation {trk_act}, lost buffer {trk_buf} frames)")
    if args.logic in ("link", "track"):
        counter = LinkLineCounter(p1, p2, bool(line.get("invert", False)), frame.shape, fps, band, args.point)
    else:
        counter = PointZoneCounter(p1, p2, bool(line.get("invert", False)), frame.shape, fps, band, args.point)
    first_frame = frame.copy()
    if line.get("invert", False):
        counter.invert = True
    counter.show_zones = args.show_zones
    if args.logic == "track":
        counter.id_label = "ByteTrack IDs"

    model = Path(getattr(detector, "model_name", S.MODEL)).stem
    stamp = datetime.now().strftime("%H%M%S_%Y-%m-%d")
    mode_tag = "lineonly" if args.line_only else args.logic
    out_dir = os.path.join(RESULTS_DIR, f"{name}_{args.point}_{mode_tag}_{model}_{stamp}")
    os.makedirs(out_dir, exist_ok=True)
    det_log = open(os.path.join(out_dir, "detections.csv"), "w", newline="")
    dl = csv.writer(det_log)
    if args.logic in ("link", "track"):
        dl.writerow(["frame", "time_s", "x1", "y1", "x2", "y2", "conf", "side", "track_id"])
    else:
        dl.writerow(["frame", "time_s", "x1", "y1", "x2", "y2", "conf", "zone", "bin_lo", "bin_hi"])
    writer = None
    frame_info = {}                                    # frame -> [(box, zone, ext)] for event_frames.pdf
    n_group_boxes = 0
    n_duplicates = 0
    keep_frames = bool(args.source and os.path.isfile(args.source)) and not args.no_pdf   # live: never (memory)
    f, t0 = 0, time.time()
    far = "image edge" if ZONE_FAR_FRAC > 1e5 else f"{ZONE_FAR_FRAC * band:.0f}px"
    print(f"Tracker-free counter on {name} (point={args.point}, {mode_tag}): sides from "
          f"{ZONE_NEAR_FRAC * band:.0f}px to {far} from the line. Results -> {out_dir}")
    while ok:
        f += 1
        dets = detector.detect(frame)
        boxes = [tuple(float(v) for v in b) for b in dets.xyxy] if len(dets) else []
        confs = list(dets.confidence) if len(dets) and dets.confidence is not None else [""] * len(boxes)
        if len(boxes) > 1:
            keep = drop_duplicate_boxes(boxes, confs)
            n_duplicates += len(boxes) - len(keep)
            boxes, confs = [boxes[i] for i in keep], [confs[i] for i in keep]
        person_idx, group_idx = split_group_boxes(boxes) if FILTER_GROUPS else (list(range(len(boxes))), [])
        pboxes, pconfs = [boxes[i] for i in person_idx], [confs[i] for i in person_idx]
        if tracker is not None:                           # --logic track: ByteTrack gives the IDs
            tb, tids, tconfs, untracked = track_boxes(sv_mod, tracker, pboxes, pconfs)
            events, info = counter.update_boxes(tb, f, ids=tids)
            info = info + [(pboxes[i], "untracked", None) for i in untracked]
            pconfs = tconfs + [pconfs[i] for i in untracked]
        else:
            events, info = counter.update_boxes(pboxes, f)
        info = info + [(boxes[i], "group", None) for i in group_idx]
        confs = pconfs + [confs[i] for i in group_idx]
        n_group_boxes += len(group_idx)
        if info and keep_frames:
            frame_info[f] = info
        for (box, z, ext), cf in zip(info, confs):
            conf_txt = round(float(cf), 3) if cf != "" else ""
            if args.logic in ("link", "track"):
                dl.writerow([f, round(f / fps, 3), *[round(v, 1) for v in box], conf_txt, z or "", ext])
            else:
                dl.writerow([f, round(f / fps, 3), *[round(v, 1) for v in box], conf_txt,
                             z or "", ext[0] if ext else "", ext[1] if ext else ""])
        for ev in events:
            print(f"  frame {f}: {ev['direction'].upper()} x{ev['persons']}  -> IN {ev['total_in']} OUT {ev['total_out']}")
        if args.show or args.output:
            view = counter.draw(frame.copy(), info)
            if args.output:
                if writer is None:
                    writer = cv2.VideoWriter(os.path.join(out_dir, "output.mp4"), cv2.VideoWriter_fourcc(*"mp4v"),
                                             fps, (w, h))
                writer.write(view)
            if args.show:
                s = min(1.0, 960 / w)
                cv2.imshow("NETRA tracker-free counter (q = stop)", cv2.resize(view, (int(w * s), int(h * s))))
                if (cv2.waitKey(1) & 0xFF) == ord("q"):
                    break
        ok, frame = cap.read()
    for ev in counter.finish(f):
        print(f"  end: {ev['direction'].upper()} x{ev['persons']} -> IN {ev['total_in']} OUT {ev['total_out']}")
    cap.release()
    det_log.close()
    if writer is not None:
        writer.release()
    cv2.destroyAllWindows()

    with open(os.path.join(out_dir, "events.csv"), "w", newline="") as fh:
        cols = ["start_frame", "end_frame", "direction", "persons", "first_strip", "width_px", "lag_frames",
                "est_neg", "est_pos", "total_in", "total_out"]
        if args.logic in ("link", "track"):
            cols.insert(4, "track_id")
        wr = csv.DictWriter(fh, fieldnames=cols, extrasaction="ignore")
        wr.writeheader()
        wr.writerows(counter.events)
    with open(os.path.join(out_dir, "passages.csv"), "w", newline="") as fh:
        wr = csv.writer(fh)
        wr.writerow(["zone", "start_frame", "end_frame", "seconds", "bin_lo", "bin_hi", "counted", "reason"])
        for p in sorted(counter.all_passages, key=lambda p: p.start):
            wr.writerow([p.strip, p.start, p.last, round(p.frames / fps, 2), p.lo, p.hi, int(p.used), p.reason])
    if args.logic in ("link", "track"):
        counter.paths_image(os.path.join(out_dir, "paths.png"), first_frame)
    else:
        spacetime_image(counter, os.path.join(out_dir, "spacetime.png"))
    summary = [f"source: {name}   point: {args.point}   model: {model}   line: {line_name}   "
               f"mode: {'line-only (tracker geometry)' if args.line_only else {'link': 'link (nearest-box IDs + single line)', 'track': 'track (ByteTrack IDs + single line)'}.get(args.logic, 'zones')}",
               f"frames: {f}  ({time.time() - t0:.1f} s processing)",
               f"counted: IN {counter.total_in}  OUT {counter.total_out}",
               (f"line band: {counter.band:.0f}px each side (" +
                ("fixed with --band-px / LINK_BAND_PX" if LINK_BAND_PX else
                 "fixed: 2% of the picture diagonal" if not LINK_BAND_FROM_PEOPLE else
                 f"{LINK_BAND_PERSON_FRAC} x typical person width "
                 f"{float(np.median(counter.widths)) if counter.widths else 0:.0f}px, min {band:.0f}px") + "), "
                f"confirm {LINK_CONFIRM_FRAMES} frames; link: max {LINK_MAX_FRAC} x box diagonal, "
                f"memory {LINK_KEEP_S}s; IDs: {len(counter.all_tracks) + len(counter.tracks)}"
                if args.logic in ("link", "track") else
                f"zones: {ZONE_NEAR_FRAC * band:.0f}-{ZONE_FAR_FRAC * band:.0f}px each side of the line"),
               f"passages: {len(counter.all_passages)} ({sum(p.used for p in counter.all_passages)} counted)   "
               f"group boxes ignored: {n_group_boxes}   duplicate boxes removed: {n_duplicates}" +
               (f"   hand-offs counted: {counter.n_handoffs}"
                                                          if args.logic in ("link", "track") else "")]
    if args.true_in is not None and args.true_out is not None:
        tot = args.true_in + args.true_out
        err = abs(counter.total_in - args.true_in) + abs(counter.total_out - args.true_out)
        summary.append(f"truth: IN {args.true_in} OUT {args.true_out}  errors {err}  "
                       f"accuracy {100 * max(0, 1 - err / tot):.0f}%" if tot else f"truth: 0/0, errors {err}")
    with open(os.path.join(out_dir, "summary.txt"), "w") as fh:
        fh.write("\n".join(summary) + "\n")
    print("\n".join(summary))
    if not args.no_pdf and keep_frames:
        try:
            make_event_pdf(source, out_dir, counter, frame_info, fps, f, summary, args.pdf_frames)
        except Exception as e:  # noqa: BLE001  -- the PDF must never cost the counting results
            print(f"event_frames.pdf: not made ({e})")
    print(f"Saved: {out_dir}")
    return out_dir


if __name__ == "__main__":
    main()