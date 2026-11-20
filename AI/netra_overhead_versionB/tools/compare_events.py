#!/usr/bin/env python3
"""Compare the counts of two runs, camera by camera (e.g. this package vs the research pipeline on the same
recordings).

    python3 tools/compare_events.py <run A folder pattern> <run B folder pattern> [--tol 0.0]

A pattern selects one result folder per camera, e.g.
    logs/overhead/2026-11-20_13-00-00_*_link_eq_new      (this package)
    ~/old/logs/overhead/2026-11-20_12-40-00_*_link_eq_old (research pipeline)
The camera name is taken from the folder name (<stamp>_<camera>_link<tag>). For every camera it prints
IN / OUT of both runs and every crossing that is only in one run (video time, direction, ID).
Exit code 0 = identical events (same video time within --tol seconds and same direction), 1 = different.
"""
import argparse
import csv
import glob
import os
import re
import sys


def load(pattern):
    runs = {}
    for d in sorted(glob.glob(os.path.expanduser(pattern))):
        m = re.match(r"\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d_(.+?)_link", os.path.basename(d))
        if m and os.path.exists(os.path.join(d, "events.csv")):
            with open(os.path.join(d, "events.csv")) as fh:
                runs[m.group(1)] = [(float(r["video_s"]), r["direction"], r["track_id"]) for r in csv.DictReader(fh)]
    return runs


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("a")
    ap.add_argument("b")
    ap.add_argument("--tol", type=float, default=0.0, help="allowed time difference (s) for the same crossing")
    args = ap.parse_args()
    A, B = load(args.a), load(args.b)
    if not A or not B:
        sys.exit(f"no result folders found: A={len(A)} B={len(B)}")
    same = True
    print(f"{'camera':<10} {'A IN':>5} {'A OUT':>6} {'B IN':>5} {'B OUT':>6}  only in A / only in B")
    for cam in sorted(set(A) | set(B)):
        ea, eb = A.get(cam, []), B.get(cam, [])
        used = set()
        only_a = []
        for t, d, tid in ea:
            hit = next((j for j, (t2, d2, _) in enumerate(eb) if j not in used and d2 == d and abs(t2 - t) <= args.tol + 1e-6), None)
            if hit is None:
                only_a.append((t, d, tid))
            else:
                used.add(hit)
        only_b = [e for j, e in enumerate(eb) if j not in used]
        n = lambda ev, dd: sum(1 for _, d, _ in ev if d == dd)
        print(f"{cam:<10} {n(ea, 'in'):>5} {n(ea, 'out'):>6} {n(eb, 'in'):>5} {n(eb, 'out'):>6}  "
              f"{len(only_a)} / {len(only_b)}")
        for t, d, tid in only_a:
            print(f"    only A: {t:9.3f} s {d:<3} ID {tid}")
        for t, d, tid in only_b:
            print(f"    only B: {t:9.3f} s {d:<3} ID {tid}")
        same = same and not only_a and not only_b and cam in A and cam in B
    print("RESULT:", "IDENTICAL" if same else "DIFFERENT")
    return 0 if same else 1


if __name__ == "__main__":
    sys.exit(main())
