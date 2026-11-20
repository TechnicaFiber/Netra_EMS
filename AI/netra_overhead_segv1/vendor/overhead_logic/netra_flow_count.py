"""
netra_flow_count.py - count line crossings WITHOUT tracking IDs (two-strip method).

Idea: two thin strips of pixels run parallel to the counting line, one on each side.
Anything walking through lights up one strip, then the other (background subtraction
= "what changed compared with the empty scene"). Which strip lights up FIRST gives the
direction; how WIDE (along the line) and how LONG (in time) the lit-up area is gives
the number of people. No detector, no tracker, no IDs - so no ID switches, broken tracks
or duplicate tracks - and it runs fast on a CPU without PyTorch.

Direction follows the rest of NETRA: moving from the line's negative side to its
positive side = IN (swapped if the line has "invert": true).

Usage (same lines as netra_calibrate.py / line_config.json):
    python netra_flow_count.py --source test47.mp4 --true-in 6 --true-out 6 --show
    python netra_flow_count.py camera4 --show                        (live camera)
    python netra_flow_count.py --source test47.mp4 --gap 30 --person-width 120
    python netra_flow_count.py --source test47.mp4 --detector         (only motion on detected people, and the
                                                                      people count per crossing = most boxes on
                                                                      the line at once - still no IDs; needs PyTorch)
Writes flow_results/<name>_<time>_<date>/:
    events.csv        one row per counted passage (frames, direction, width, persons, reason)
    passages.csv      every passage seen on each strip (incl. ones that did not cross)
    spacetime.png     the two strips over time (rows = frames) with the counted passages marked
    summary.txt       totals, settings, accuracy (if --true-in/--true-out given)
    output.mp4        (with --output) the video with strips and counts drawn
"""

import argparse
import csv
import math
import os
import time
from datetime import datetime
from pathlib import Path

import cv2
import numpy as np

import netra_settings as S
from netra_core import camera_by_name, load_all_lines, open_capture, signed_distance

# ------------------------------------------------------------------ settings
BINS = 64               # positions along the line
OCC_THRESHOLD = 0.35    # a bin is "occupied" when this fraction of its strip pixels changed
END_GAP = 2             # frames without activity before a passage on a strip is finished
                        # (short, so two people in a queue with a small gap become two passages)
MERGE_FRAC = 0.30       # occupied runs closer than this fraction of a person width are one blob (legs, arms)
LAG_SECONDS = 1.5       # max time between the two strips for one crossing
MAX_PASSAGE_SECONDS = 4.0   # longer = someone standing in the strip or a background change: not counted
MAX_PERSONS = 5         # never estimate more people than this for one blob
QUEUE_RATIO = 1.4       # a passage this many times longer than one person's crossing time = 2 people
                        # (people one behind the other; only used once that time has been learned)
MIN_WIDTH_FRAC = 0.35   # passages narrower than this fraction of a person width are fragments
WARMUP_SECONDS = 2.0    # live cameras: learn the background this long before counting


class Passage:
    """Something passing through ONE strip: a blob in space-time (bins x frames)."""

    def __init__(self, strip, f, lo, hi, n):
        self.strip, self.start, self.last = strip, f, f
        self.lo, self.hi = lo, hi
        self.area = n                       # occupied bin-frames
        self.used = False
        self.reason = ""
        self.profile = {f: n}               # occupied bins per frame

    def extend(self, f, lo, hi, n):
        self.last = f
        self.lo, self.hi = min(self.lo, lo), max(self.hi, hi)
        self.area += n
        self.profile[f] = self.profile.get(f, 0) + n

    @property
    def span_bins(self):
        return self.hi - self.lo + 1

    @property
    def width_bins(self):
        """Occupied width at the busiest moment (bins) - used for counting people."""
        return max(self.profile.values()) if self.profile else self.span_bins

    def absorb(self, other):
        self.start, self.last = min(self.start, other.start), max(self.last, other.last)
        self.lo, self.hi = min(self.lo, other.lo), max(self.hi, other.hi)
        self.area += other.area
        for f, n in other.profile.items():
            self.profile[f] = self.profile.get(f, 0) + n

    @property
    def frames(self):
        return self.last - self.start + 1

    @property
    def mid_frame(self):
        return (self.start + self.last) / 2

    def overlaps(self, other, tol=2):
        return self.lo <= other.hi + tol and other.lo <= self.hi + tol


class TwoStripCounter:
    def __init__(self, p1, p2, invert, frame_shape, fps, gap_px=None, thick_px=None, person_width_px=None):
        self.p1, self.p2, self.invert, self.fps = p1, p2, invert, fps or 25.0
        h, w = frame_shape[:2]
        diag = math.hypot(w, h)
        self.gap = gap_px or max(8.0, 0.02 * diag)          # strip distance from the line (each side)
        self.thick = thick_px or max(3.0, 0.004 * diag)
        L = math.hypot(p2[0] - p1[0], p2[1] - p1[1])
        self.bin_px = L / BINS
        ux, uy = (p2[0] - p1[0]) / L, (p2[1] - p1[1]) / L
        nx, ny = -uy, ux
        mid = ((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2)
        if signed_distance((mid[0] + nx, mid[1] + ny), p1, p2) < 0:   # make n point to the POSITIVE side
            nx, ny = -nx, -ny
        self.n = (nx, ny)
        # sample pixels: strip "neg" and strip "pos", BINS positions x a few rows of thickness
        self.samples = {}
        offs = np.linspace(-self.thick / 2, self.thick / 2, max(2, int(self.thick)))
        along = (np.arange(BINS) + 0.5) * self.bin_px
        sub = np.linspace(-0.4, 0.4, 3) * self.bin_px
        for name, sgn in (("neg", -1), ("pos", +1)):
            xs, ys = [], []
            for a in along:
                bx, by = [], []
                for s_ in sub:
                    for o in offs:
                        d = sgn * self.gap + o
                        bx.append(p1[0] + ux * (a + s_) + nx * d)
                        by.append(p1[1] + uy * (a + s_) + ny * d)
                xs.append(bx)
                ys.append(by)
            xs = np.clip(np.round(np.array(xs)).astype(int), 0, w - 1)
            ys = np.clip(np.round(np.array(ys)).astype(int), 0, h - 1)
            self.samples[name] = (ys, xs)
        self.open = {"neg": [], "pos": []}
        self.closed = {"neg": [], "pos": []}
        self.events, self.all_passages = [], []
        self.person_w_px = person_width_px          # None = learn from passages
        self._widths = []
        self.typical_area = None
        self._single_areas = []
        self.total_in = self.total_out = 0
        self.history = {"neg": [], "pos": []}       # occupancy rows for the space-time image
        self.det_counts = None                      # frame -> number of detection boxes on the line (optional)

    # ------------------------------------------------------------- per frame
    def occupancy(self, fg):
        occ = {}
        for name, (ys, xs) in self.samples.items():
            occ[name] = fg[ys, xs].mean(axis=1)      # fraction of changed pixels per bin
        return occ

    def update(self, fg, f):
        """Pixel version: occupancy from a foreground (changed-pixels) mask."""
        return self.update_rows(self.occupancy(fg), f)

    def update_rows(self, occ, f):
        """Crossing logic on per-strip occupancy rows ({'neg': row, 'pos': row}, BINS values 0-1).
        Shared by the pixel version and the box-point version (netra_point_count.py)."""
        new_events = []
        for name in ("neg", "pos"):
            row = occ[name]
            self.history[name].append((row * 255).astype(np.uint8))
            on = row >= OCC_THRESHOLD
            runs, i = [], 0
            while i < BINS:                                   # runs of occupied bins
                if on[i]:
                    j = i
                    while j + 1 < BINS and on[j + 1]:
                        j += 1
                    runs.append([i, j, int(on[i:j + 1].sum())])
                    i = j + 1
                else:
                    i += 1
            merged = []
            merge_gap = max(2, int(round(MERGE_FRAC * self._person_width_bins())))
            for r in runs:                                     # merge fragments of one person (legs, arms)
                if merged and r[0] - merged[-1][1] <= merge_gap:
                    merged[-1][1], merged[-1][2] = r[1], merged[-1][2] + r[2]
                else:
                    merged.append(r)
            new_runs = []
            for lo, hi, n in merged:
                match = next((p for p in self.open[name] if p.lo <= hi + 2 and lo <= p.hi + 2), None)
                if match:
                    match.extend(f, lo, hi, n)
                else:
                    new_runs.append((lo, hi, n))
            if new_runs:                     # e.g. two legs arriving together = one passage
                lo = min(r[0] for r in new_runs); hi = max(r[1] for r in new_runs)
                self.open[name].append(Passage(name, f, lo, hi, sum(r[2] for r in new_runs)))
            ops = self.open[name]            # passages that grew into each other (legs -> body) become one
            i = 0
            while i < len(ops):
                j = i + 1
                while j < len(ops):
                    if ops[i].lo <= ops[j].hi + 2 and ops[j].lo <= ops[i].hi + 2:
                        ops[i].absorb(ops.pop(j))
                    else:
                        j += 1
                i += 1
            still = []
            for p in self.open[name]:                          # finish passages that went quiet
                if f - p.last > END_GAP:
                    self.closed[name].append(p)
                    self.all_passages.append(p)
                    self._learn(p)
                    ev = self._try_pair(p, f)
                    if ev:
                        new_events.append(ev)
                else:
                    still.append(p)
            self.open[name] = still
        self._expire(f)
        return new_events

    def finish(self, f):
        """End of video: close everything still open."""
        out = []
        for name in ("neg", "pos"):
            for p in self.open[name]:
                self.closed[name].append(p)
                self.all_passages.append(p)
                self._learn(p)
            self.open[name] = []
        for name in ("neg", "pos"):
            for p in self.closed[name]:
                if not p.used:
                    ev = self._try_pair(p, f + 10 ** 6)
                    if ev:
                        out.append(ev)
        return out

    # ------------------------------------------------------------- logic
    def _width_known(self):
        return bool(self.person_w_px) or len(self._widths) >= 3

    def _person_width_bins(self):
        if self.person_w_px:
            return self.person_w_px / self.bin_px
        if len(self._widths) >= 3:
            return float(np.clip(np.median(self._widths), 0.06 * BINS, BINS))
        return 0.30 * BINS                                     # first guess: ~30% of the line length

    def _fragment_limit(self):
        """Narrower than this = a fragment (an arm, a leg, a shadow)."""
        return MIN_WIDTH_FRAC * self._person_width_bins() if self._width_known() else 0.06 * BINS

    def _learn(self, p):
        """Learn one person's width and crossing time from clean passages only."""
        secs = p.frames / self.fps
        upper = 1.6 * self._person_width_bins() if self._width_known() else BINS
        if self._fragment_limit() <= p.width_bins <= upper and 0.2 <= secs <= MAX_PASSAGE_SECONDS:
            if not self.person_w_px:
                self._widths.append(p.width_bins)
            self._single_areas.append(p.frames)                # duration of a single person's passage
            if len(self._single_areas) >= 3:
                self.typical_area = float(np.median(self._single_areas))

    def _estimate(self, p):
        if self.det_counts is not None:                        # detector: max boxes on the line during the passage
            n = max((self.det_counts.get(f, 0) for f in range(p.start, p.last + 1)), default=0)
            if n > 0:
                return int(min(n, MAX_PERSONS))
        if p.width_bins >= 0.75 * BINS:                        # blob covers most of the line
            by_width = 1
        else:
            by_width = int(np.floor(p.width_bins / self._person_width_bins() + 0.5))
        by_time = 1
        if self.typical_area:                                  # learned from 3+ clean single passages
            ratio = p.frames / self.typical_area
            if ratio >= QUEUE_RATIO:
                by_time = int(np.floor(ratio / QUEUE_RATIO)) + 1 if ratio < 2 * QUEUE_RATIO else int(np.floor(ratio + 0.5))
        return int(np.clip(max(by_width, by_time), 1, MAX_PERSONS))

    def _valid(self, p):
        if p.frames > MAX_PASSAGE_SECONDS * self.fps:
            p.reason = f"too long ({p.frames / self.fps:.1f}s): standing person or background change"
            return False
        if p.width_bins < self._fragment_limit():
            p.reason = "fragment (narrower than a person)"
            return False
        return True

    def _try_pair(self, p, now):
        if not self._valid(p):
            return None
        other = "pos" if p.strip == "neg" else "neg"
        lag = LAG_SECONDS * self.fps
        cands = [q for q in self.closed[other] if not q.used and p.overlaps(q)
                 and abs(q.mid_frame - p.mid_frame) <= lag and self._valid(q)]
        if not cands:
            if not p.reason:
                p.reason = "seen on one strip only (turned back, or the other strip missed it)"
            return None
        # pair by HAND-OVER: one zone's passage should start about when the other's ends (same person);
        # pairing by middle time can match one person's exit with the NEXT person's entry in a queue
        # (two passages that run at the SAME time in opposite zones are two different people)
        def handover_gap(q):
            return min(abs(q.start - p.last), abs(p.start - q.last))
        q = min(cands, key=handover_gap)
        first, second = (p, q) if p.start < q.start or (p.start == q.start and p.mid_frame <= q.mid_frame) else (q, p)
        p.used = q.used = True
        p.reason = q.reason = "counted"
        direction = "in" if first.strip == "neg" else "out"
        if self.invert:
            direction = "out" if direction == "in" else "in"
        persons = int(round((self._estimate(p) + self._estimate(q)) / 2))
        persons = max(1, persons)
        if direction == "in":
            self.total_in += persons
        else:
            self.total_out += persons
        ev = {"start_frame": min(p.start, q.start), "end_frame": max(p.last, q.last), "direction": direction,
              "persons": persons, "first_strip": first.strip,
              "width_px": round(max(p.width_bins, q.width_bins) * self.bin_px, 1),
              "lag_frames": round(second.mid_frame - first.mid_frame, 1),
              "est_neg": self._estimate(p if p.strip == "neg" else q),
              "est_pos": self._estimate(p if p.strip == "pos" else q),
              "total_in": self.total_in, "total_out": self.total_out}
        self.events.append(ev)
        return ev

    def _expire(self, f):
        lag = LAG_SECONDS * self.fps
        for name in ("neg", "pos"):
            self.closed[name] = [p for p in self.closed[name] if not p.used and f - p.last <= 2 * lag]

    # ------------------------------------------------------------- drawing
    def draw(self, img, occ=None):
        for name, col in (("neg", (255, 140, 0)), ("pos", (0, 140, 255))):
            ys, xs = self.samples[name]
            mid = xs.shape[1] // 2
            pts = np.stack([xs[:, mid], ys[:, mid]], axis=1).astype(np.int32)
            cv2.polylines(img, [pts], False, col, 3)
        cv2.line(img, tuple(map(int, self.p1)), tuple(map(int, self.p2)), (0, 255, 255), 2)
        cv2.putText(img, f"IN {self.total_in}  OUT {self.total_out}  (no IDs)", (12, 36),
                    cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 0, 0), 5, cv2.LINE_AA)
        cv2.putText(img, f"IN {self.total_in}  OUT {self.total_out}  (no IDs)", (12, 36),
                    cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 255, 255), 2, cv2.LINE_AA)
        return img


def spacetime_image(counter, path):
    """Two strips over time, side by side (rows = frames), counted passages outlined."""
    rows = {k: np.array(v) if v else np.zeros((1, BINS), np.uint8) for k, v in counter.history.items()}
    scale = 6
    imgs = []
    for name in ("neg", "pos"):
        im = cv2.resize(rows[name], (BINS * scale, rows[name].shape[0]), interpolation=cv2.INTER_NEAREST)
        im = cv2.cvtColor(255 - im, cv2.COLOR_GRAY2BGR)
        for p in counter.all_passages:
            if p.strip == name:
                col = (0, 160, 0) if p.used else (0, 0, 220)
                cv2.rectangle(im, (p.lo * scale, p.start), ((p.hi + 1) * scale, p.last), col, 2)
        cv2.putText(im, f"strip {name}", (5, 15), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (200, 0, 0), 1)
        imgs.append(im)
    sep = np.full((imgs[0].shape[0], 12, 3), 128, np.uint8)
    cv2.imwrite(path, cv2.hconcat([imgs[0], sep, imgs[1]]))


# ---------------------------------------------------------------------- run
def main():
    ap = argparse.ArgumentParser(description="ID-free line-crossing counter (two strips)")
    ap.add_argument("camera", nargs="?", help="camera name from netra_settings.CAMERAS")
    ap.add_argument("--source", help="video file (or RTSP URL)")
    ap.add_argument("--name", help="line name in line_config.json (default: camera or video file name)")
    ap.add_argument("--gap", type=float, help="strip distance from the line, px (default 2%% of the diagonal)")
    ap.add_argument("--thick", type=float, help="strip thickness, px")
    ap.add_argument("--person-width", type=float, help="width of one person along the line, px (default: learned)")
    ap.add_argument("--detector", action="store_true", help="only accept motion on detected people (needs PyTorch)")
    ap.add_argument("--model", help="detector for --detector, e.g. LibreYOLOXs.pt")
    ap.add_argument("--true-in", type=int)
    ap.add_argument("--true-out", type=int)
    ap.add_argument("--show", action="store_true")
    ap.add_argument("--output", action="store_true", help="also save output.mp4 in the results folder")
    ap.add_argument("--tag", default="flow", help="name for the results folder (e.g. flow_v1)")
    args = ap.parse_args()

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
    if name not in lines:
        raise SystemExit(f"No line for '{name}' in line_config.json. Run netra_calibrate.py first.")
    line = lines[name]

    cap = open_capture(source)
    ok, frame = cap.read()
    if not ok:
        raise SystemExit(f"Could not read {source}")
    h, w = frame.shape[:2]
    fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
    p1 = (line["x1"] * w, line["y1"] * h)
    p2 = (line["x2"] * w, line["y2"] * h)
    counter = TwoStripCounter(p1, p2, bool(line.get("invert", False)), frame.shape, fps,
                              args.gap, args.thick, args.person_width)
    bg = cv2.createBackgroundSubtractorMOG2(history=400, varThreshold=32, detectShadows=True)
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    warmup_live = 0
    if total > 50:
        # video: learn the empty scene from frames spread over the WHOLE video, so walking people
        # average out, then start counting from the beginning
        idx = np.linspace(0, total - 1, 61).astype(int)
        samples = []
        for i in idx:
            cap.set(cv2.CAP_PROP_POS_FRAMES, int(i))
            okb, fb = cap.read()
            if okb:
                samples.append(fb)
        empty = np.median(np.stack(samples), axis=0).astype(np.uint8)   # median: people present <50% vanish
        for _ in range(60):                                              # start the model from the clean picture
            bg.apply(empty, learningRate=1.0 / 20)
        cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
        ok, frame = cap.read()
    else:
        warmup_live = int(WARMUP_SECONDS * fps)                 # live: learn first, count afterwards
    k_open = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    k_close = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))

    detector = None
    if args.detector:
        if args.model:
            S.MODEL = args.model
        from netra_core import PersonDetector
        detector = PersonDetector()
        counter.det_counts = {}

    stamp = datetime.now().strftime("%H%M%S_%Y-%m-%d")
    out_dir = os.path.join("flow_results", f"{name}_{args.tag}_{stamp}")
    os.makedirs(out_dir, exist_ok=True)
    writer = None
    f, t0 = 0, time.time()
    print(f"Two-strip counter on {name}: strips {counter.gap:.0f}px from the line, "
          f"{counter.thick:.0f}px thick. Results -> {out_dir}")
    while ok:
        f += 1
        # video: the background was learned from the whole video -> keep it fixed (people walking the same path
        # again must not slowly become "background"); live: adapt very slowly to lighting changes
        rate = (0.0 if total > 50 else 0.0005) if f > warmup_live else -1
        fg = bg.apply(frame, learningRate=rate)
        if f <= warmup_live:
            ok, frame = cap.read()
            continue
        fg = (fg == 255).astype(np.uint8)                 # 255 = moving, 127 = shadow (ignored)
        fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, k_open)
        fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, k_close)
        if detector is not None:                          # optional: only motion on people + people count
            mask = np.zeros_like(fg)
            dets = detector.detect(frame)
            on_line = 0
            for x1, y1, x2, y2 in dets.xyxy.astype(int):
                mask[max(0, y1 - 10):y2 + 10, max(0, x1 - 10):x2 + 10] = 1
                fx, fy = (x1 + x2) / 2, y2
                d = signed_distance((fx, fy), p1, p2)
                L = math.hypot(p2[0] - p1[0], p2[1] - p1[1])
                t = ((fx - p1[0]) * (p2[0] - p1[0]) + (fy - p1[1]) * (p2[1] - p1[1])) / (L * L)
                if abs(d) <= 2.5 * counter.gap and -0.15 <= t <= 1.15:
                    on_line += 1
            counter.det_counts[f] = on_line
            fg &= mask
        for ev in counter.update(fg, f):
            print(f"  frame {f}: {ev['direction'].upper()} x{ev['persons']}  (width {ev['width_px']}px, "
                  f"first strip {ev['first_strip']})  -> IN {ev['total_in']} OUT {ev['total_out']}")
        if args.show or args.output:
            view = counter.draw(frame.copy())
            if args.output:
                if writer is None:
                    writer = cv2.VideoWriter(os.path.join(out_dir, "output.mp4"),
                                             cv2.VideoWriter_fourcc(*"mp4v"), fps, (w, h))
                writer.write(view)
            if args.show:
                s = min(1.0, 960 / w)
                cv2.imshow("NETRA two-strip counter (q = stop)", cv2.resize(view, (int(w * s), int(h * s))))
                if (cv2.waitKey(1) & 0xFF) == ord("q"):
                    break
        ok, frame = cap.read()
    for ev in counter.finish(f):
        print(f"  end: {ev['direction'].upper()} x{ev['persons']} -> IN {ev['total_in']} OUT {ev['total_out']}")
    cap.release()
    if writer is not None:
        writer.release()
    cv2.destroyAllWindows()

    # ---- outputs
    with open(os.path.join(out_dir, "events.csv"), "w", newline="") as fh:
        cols = ["start_frame", "end_frame", "direction", "persons", "first_strip", "width_px", "lag_frames",
                "est_neg", "est_pos", "total_in", "total_out"]
        wr = csv.DictWriter(fh, fieldnames=cols)
        wr.writeheader()
        wr.writerows(counter.events)
    with open(os.path.join(out_dir, "passages.csv"), "w", newline="") as fh:
        wr = csv.writer(fh)
        wr.writerow(["strip", "start_frame", "end_frame", "seconds", "bin_lo", "bin_hi", "width_px", "area",
                     "counted", "reason"])
        for p in sorted(counter.all_passages, key=lambda p: p.start):
            wr.writerow([p.strip, p.start, p.last, round(p.frames / counter.fps, 2), p.lo, p.hi,
                         round(p.width_bins * counter.bin_px, 1), p.area, int(p.used), p.reason])
    spacetime_image(counter, os.path.join(out_dir, "spacetime.png"))
    counted = [p for p in counter.all_passages if p.used]
    wide = sum(p.width_bins >= 0.75 * BINS for p in counted)
    warn = []
    if counted and wide >= 0.5 * len(counted):
        warn.append(f"WARNING: {wide} of {len(counted)} counted passages span the whole line - the line is about one "
                    f"person wide, so people side by side cannot be told apart from blob width. Use a longer line, "
                    f"--detector for the people count, or --person-width.")
    lines_out = [f"source: {name}", f"frames: {f}  ({time.time() - t0:.1f} s processing)",
                 f"counted: IN {counter.total_in}  OUT {counter.total_out}",
                 f"strips: gap {counter.gap:.1f}px, thickness {counter.thick:.1f}px, bins {BINS}",
                 f"person width used: {counter._person_width_bins() * counter.bin_px:.0f}px",
                 f"passages: {len(counter.all_passages)} ({sum(p.used for p in counter.all_passages)} counted)",
                 f"detector: {'on (gating + people count per passage)' if detector else 'off'}"] + warn
    if args.true_in is not None and args.true_out is not None:
        err = abs(counter.total_in - args.true_in) + abs(counter.total_out - args.true_out)
        tot = args.true_in + args.true_out
        lines_out.append(f"truth: IN {args.true_in} OUT {args.true_out}  errors {err}  "
                         f"accuracy {100 * max(0, 1 - err / tot):.0f}%" if tot else "")
    with open(os.path.join(out_dir, "summary.txt"), "w") as fh:
        fh.write("\n".join(lines_out) + "\n")
    print("\n".join(lines_out))
    print(f"Saved: {out_dir}")


if __name__ == "__main__":
    main()