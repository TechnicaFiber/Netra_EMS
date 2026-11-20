"""MaskLineCounter: the teammate's LinkLineCounter counting rules, fed with masks.

The rules themselves come unchanged from vendor/overhead_logic/netra_point_count.py (LinkLineCounter):
  * one counting line with a band on each side (2 % of the picture diagonal, ~44 px at 1080p);
    inside the band a person has no side
  * a person is counted IN / OUT when its ID changes side and stays on the new side for
    LINK_CONFIRM_FRAMES frames in a row (neg -> pos = IN, unless the camera is 'invert')
  * points up to 15 % beyond the line ends still count
  * hand-off: an ID lost at the line + a new ID that appears on the other side close by within 1.5 s and walks
    away = one crossing (detector gap while crossing)

What is different from the box version (only the places that used a box):
  * point          = mask centroid, size = mask size (instead of box centre / box width)
  * linking        = KalmanLinker (kalman_link.py) instead of nearest last point
  * hand-off "sitting on another person" test = mask overlap (share of the smaller mask)
  * K4: an ID that was already counted (by a hand-off or by itself) is not counted a second time for the same
    crossing (no hand-off for a counted ID; no own count in the direction its hand-off already counted)
"""
import numpy as np

from . import VENDOR_DIR  # noqa: F401  (puts the teammate's code on sys.path)
import netra_point_count as P  # noqa: E402  teammate's counting code, unchanged

from ..settings import COUNTING
from .kalman_link import KalmanLinker


class MaskLineCounter(P.LinkLineCounter):
    """LinkLineCounter for one camera, fed with MaskPerson objects."""

    def __init__(self, p1, p2, invert, frame_shape, fps, band_px):
        super().__init__(p1, p2, invert, frame_shape, fps, band_px, "center")
        self.id_label = "Kalman-linked mask IDs, mask centroid"
        self.linker = KalmanLinker(fps)
        self.now_s = None                       # time of the current frame (s), set by update_people()

    # ------------------------------------------------------------------ geometry: the mask, never a box
    def point(self, p):
        return (p.cx, p.cy)

    def _dist(self, p):
        return float(P.signed_distance((p.cx, p.cy), self.p1, self.p2))

    def _overlap(self, a, b):
        """Mask overlap as a share of the SMALLER mask."""
        ca, cb = a.cells(), b.cells()
        small = min(len(ca), len(cb))
        return len(ca & cb) / small if small else 0.0

    def _update_band(self, people):
        """Remember recent person sizes (typical size for hand-off distances). The band itself stays fixed."""
        for p in people:
            self.widths.append(p.size)
        if P.LINK_BAND_PX:
            self.band = float(P.LINK_BAND_PX)
        elif not P.LINK_BAND_FROM_PEOPLE:
            self.band = self.base_band
        elif not self.band_frozen and len(self.widths) >= P.LINK_BAND_WARMUP:
            self.band = max(self.base_band, P.LINK_BAND_PERSON_FRAC * float(np.median(self.widths)))
            self.band_frozen = True

    def _link(self, people, f):
        return self.linker.link(self, people, f, self.now_s)

    # ------------------------------------------------------------------ direction helper
    def _direction(self, from_side):
        """'in' when leaving the 'neg' side (flipped for an inverted camera)."""
        d = "in" if from_side == "neg" else "out"
        if self.invert:
            d = "out" if d == "in" else "in"
        return d

    def _add(self, direction):
        if direction == "in":
            self.total_in += 1
        else:
            self.total_out += 1

    # ------------------------------------------------------------------ hand-off (mask size + mask overlap)
    def _try_handoff(self, tid, tr, side, f, p):
        if not P.HANDOFF or tr.get("from_handoff"):
            return None
        if COUNTING.no_double_count and tr["counted"]:          # K4: this ID already counted itself
            return None
        typical_w = float(np.median(self.widths)) if self.widths else p.size
        near = P.HANDOFF_NEAR_WIDTHS * typical_w
        min_move = P.HANDOFF_MIN_MOVE * typical_w
        if abs(tr["first_d"]) > near:
            return None
        if abs(self._d_pt(self.point(p))) - abs(tr["first_d"]) < min_move:      # new ID not moving away
            return None
        for oid_, op in self.frame_boxes:                                       # sitting on another person?
            if oid_ != tid and self._overlap(p, op) >= P.HANDOFF_MAX_OVERLAP:
                return None
        width = p.size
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
            if along > P.HANDOFF_ALONG * max(width, o["last_w"]):
                continue
            score = gap + along / max(width, 1.0)
            if best is None or score < best[0]:
                best = (score, oid, o)
        if best is None:
            return None
        _s, oid, o = best
        direction = self._direction(o["side"])
        self._add(direction)
        self.n_handoffs += 1
        o["handed_off"], o["counted"] = True, o["counted"] + 1
        tr["from_handoff"], tr["counted"] = True, tr["counted"] + 1
        tr["ho_dir"] = direction                                                # K4
        ev = {"start_frame": o["side_f"], "end_frame": f, "direction": direction, "persons": 1,
              "track_id": f"{oid}>{tid}", "first_strip": o["side"], "width_px": round(width, 1),
              "lag_frames": f - o["side_f"], "est_neg": "", "est_pos": "",
              "total_in": self.total_in, "total_out": self.total_out}
        self.events.append(ev)
        self.all_passages.append(P._Passage(o["side"], o["side_f"], f, 1,
                                            f"counted by hand-off: P{oid} lost at the line, P{tid} continued "
                                            f"on the other side ({tr['first'] - o['last']} frames later)"))
        return ev

    # ------------------------------------------------------------------ one frame
    def update_people(self, people, f, now_s):
        """Count one camera frame. Returns (new events, info) where info = [(person, side, id)] for drawing
        and logging (side 'weak' / id None = weak mask without an ID)."""
        self.now_s = now_s
        self._update_band(people)
        ids = self._link(people, f)
        self.frame_boxes = [(i, p) for i, p in zip(ids, people) if i is not None]
        events, info = [], []
        for p, tid in zip(people, ids):
            if tid is None:                                  # weak mask that could not continue an ID
                info.append((p, "weak", None))
                continue
            d = self._dist(p)
            along = self._along(p)
            side = None
            if along:
                side = "pos" if d > self.band else "neg" if d < -self.band else None
            tr = self.tracks.get(tid)
            pt = self.point(p)
            if tr is None:
                tr = self.tracks[tid] = {"first": f, "last": f, "age": 0, "side": None, "side_f": f,
                                         "min_d": float("inf"), "counted": 0, "path": [],
                                         "first_pt": pt, "first_d": d}
            tr["last"], tr["age"] = f, tr["age"] + 1
            tr["last_pt"], tr["last_d"], tr["last_w"] = pt, d, p.size
            tr["path"].append((f, pt))
            if along:
                tr["min_d"] = min(tr["min_d"], abs(d))
            if side is not None:
                if tr["side"] is None:                       # first clear side
                    tr["side"], tr["side_f"] = side, f
                    if f - tr["first"] <= self.handoff_frames:      # young ID: maybe a continuation across
                        tr["ho_until"] = f + self.judge_frames      # the line -> judge it over the next 0.5 s
                elif side != tr["side"]:                     # side change: needs confirmation frames
                    if tr.get("pend_side") == side:
                        tr["pend_n"] += 1
                    else:
                        tr["pend_side"], tr["pend_n"] = side, 1
                    if tr["pend_n"] < P.LINK_CONFIRM_FRAMES:
                        info.append((p, side, tid))
                        continue
                    tr["pend_side"], tr["pend_n"] = None, 0
                    direction = self._direction(tr["side"])
                    k4_block = COUNTING.no_double_count and tr.get("ho_dir") == direction
                    if tr["age"] >= P.LINK_MIN_AGE and not k4_block:
                        self._add(direction)
                        ev = {"start_frame": tr["side_f"], "end_frame": f, "direction": direction, "persons": 1,
                              "track_id": tid, "first_strip": tr["side"], "width_px": round(p.size, 1),
                              "lag_frames": f - tr["side_f"], "est_neg": "", "est_pos": "",
                              "total_in": self.total_in, "total_out": self.total_out}
                        events.append(ev)
                        self.events.append(ev)
                        self.all_passages.append(P._Passage(tr["side"], tr["side_f"], f, 1, f"counted: ID {tid}"))
                        tr["counted"] += 1
                    tr["side"], tr["side_f"] = side, f
                else:                                        # still on its own side
                    tr["side_f"] = f
                    tr["pend_side"], tr["pend_n"] = None, 0
                    if tr.get("ho_until"):                   # judge a possible hand-off
                        if f > tr["ho_until"]:
                            tr["ho_until"] = None
                        else:
                            ev = self._try_handoff(tid, tr, side, f, p)
                            if ev:
                                tr["ho_until"] = None
                                events.append(ev)
            info.append((p, side, tid))
        for tid in [t for t, tr in self.tracks.items() if f - tr["last"] > self.memory]:
            self._close(tid, self.tracks.pop(tid))
        return events, info
