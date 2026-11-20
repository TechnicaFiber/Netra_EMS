"""Kalman-filter linking: which mask belongs to which person ID.

Only the ID assignment lives here. Counting (line, band, sides, confirmation, hand-off) is in line_counter.py
and counts ONLY from real masks, never from predictions.

Every ID has a constant-velocity Kalman filter (x, y, vx, vy). For each new frame:
  1. predict every live ID to the frame time (the REAL time since it was last seen, in frame units)
  2. a mask may take an ID only if it is close to that ID's predicted position:
        plain distance <= min(cap_k, max_k * (1 + 0.25 * (gap - 1))) x size     (gap = frames since seen)
        Mahalanobis distance^2 <= gate
        NOBACK: an ID that walks in a clear direction may not jump back against it (> noback_k x size)
  3. candidate pairs are taken best-first (smallest Mahalanobis distance), one mask per ID
  4. masks left over start a new ID - except weak masks (confidence < low_conf_threshold): they may only
     continue an existing ID, never start one (they get no ID and are not counted)
  5. an ID with no mask coasts on its prediction for keep_s seconds; a "split piece" (an ID born right next to
     another person, i.e. a second mask on one person) does not coast until it was seen split_hits frames (G1)
"""
import math

import numpy as np

from ..settings import KALMAN as K, MASK

_H = np.array([[1.0, 0, 0, 0], [0, 1.0, 0, 0]])


class _Track:
    """Kalman state of one ID. Velocity is in pixels per frame-unit (1 frame-unit = 1 / fps seconds)."""
    __slots__ = ("s", "P", "f", "t", "size", "hits", "split")

    def __init__(self, x, y, size, f, t):
        self.s = np.array([x, y, 0.0, 0.0])
        r, v = (K.r_frac * size) ** 2, (K.v0_frac * size) ** 2
        self.P = np.diag([r, r, v, v])
        self.f, self.t, self.size, self.hits = f, t, size, 1
        self.split = False

    def predict(self, dt):
        F = np.array([[1, 0, dt, 0], [0, 1, 0, dt], [0, 0, 1, 0], [0, 0, 0, 1.0]])
        q = (K.q_frac * self.size) ** 2 * max(dt, 1.0)
        return F @ self.s, F @ self.P @ F.T + np.diag([q, q, q, q])

    def update(self, dt, f, t, x, y, size):
        s, P = self.predict(dt)
        R = np.eye(2) * (K.r_frac * size) ** 2
        S = _H @ P @ _H.T + R
        gain = P @ _H.T @ np.linalg.inv(S)
        self.s = s + gain @ (np.array([x, y]) - _H @ s)
        self.P = (np.eye(4) - gain @ _H) @ P
        self.f, self.t, self.size, self.hits = f, t, size, self.hits + 1


class KalmanLinker:
    """Assigns IDs to the masks of one camera, frame by frame. One instance per camera."""

    def __init__(self, fps):
        self.fps = float(fps) or 15.0
        self.tracks = {}                      # id -> _Track
        self.keep_frames = max(1, int(round(K.keep_s * self.fps)))

    def link(self, counter, people, f, now_s):
        """One ID per mask (None = weak mask that could not continue an ID).

        counter: the MaskLineCounter (gives next_id and the forget time 'memory'); f: frame number;
        now_s: frame time in seconds (buffer PTS).
        """
        fps = self.fps

        def dt_of(trk):                       # time since the ID was last seen, in frame-units
            if now_s is not None and trk.t is not None:
                return max(K.min_dt_frames, (now_s - trk.t) * fps)
            return float(f - trk.f)

        live = {}
        for tid, trk in self.tracks.items():
            if not (0 < f - trk.f <= self.keep_frames):
                continue
            if trk.split and trk.hits < K.split_hits and f - trk.f > 1:   # G1: split piece does not coast
                continue
            live[tid] = trk

        cand = []                             # (cost, mask index, id)
        for tid, trk in live.items():
            dt = dt_of(trk)
            s, P = trk.predict(dt)
            gap = max(1.0, dt)
            vx, vy = float(trk.s[2]), float(trk.s[3])
            speed = math.hypot(vx, vy)
            back_ok = not (trk.hits >= K.noback_min_hits and speed >= K.noback_min_v * trk.size)
            for i, p in enumerate(people):
                dx, dy = p.cx - s[0], p.cy - s[1]
                if not back_ok:               # NOBACK: is the mask behind the ID (against its walk direction)?
                    along = ((p.cx - trk.s[0]) * vx + (p.cy - trk.s[1]) * vy) / speed
                    if along < -K.noback_k * max(p.size, trk.size, 1.0):
                        continue
                e = math.hypot(dx, dy)
                sz = max(p.size, trk.size, 1.0)
                grow = K.max_k * (1.0 + 0.25 * (gap - 1.0))
                if e > min(K.cap_k, grow) * sz:
                    continue
                S = P[:2, :2] + np.eye(2) * (K.r_frac * p.size) ** 2
                d = np.array([dx, dy])
                m2 = float(d @ np.linalg.solve(S, d))
                if m2 > K.gate:
                    continue
                cand.append((0, m2, i, tid))  # leading 0 keeps the research code's sort order
        cand.sort()

        ids, used = [None] * len(people), set()
        for _prio, _cost, i, tid in cand:
            if ids[i] is None and tid not in used:
                ids[i] = tid
                used.add(tid)

        for i, p in enumerate(people):
            if ids[i] is None and p.conf < MASK.low_conf_threshold:     # weak mask: never starts an ID
                continue
            if ids[i] is None:
                ids[i] = counter.next_id
                counter.next_id += 1
                trk = self.tracks[ids[i]] = _Track(p.cx, p.cy, p.size, f, now_s)
                for j, q in enumerate(people):                         # G1: born next to another person?
                    if j != i and math.hypot(q.cx - p.cx, q.cy - p.cy) < K.split_k * max(q.size, p.size):
                        trk.split = True
                        break
            else:
                trk = self.tracks[ids[i]]
                trk.update(dt_of(trk), f, now_s, p.cx, p.cy, p.size)

        for tid in [t for t, trk in self.tracks.items() if f - trk.f > counter.memory]:
            del self.tracks[tid]
        counter.prev = [(ids[i], f, (p.cx, p.cy)) for i, p in enumerate(people) if ids[i] is not None]
        return ids
