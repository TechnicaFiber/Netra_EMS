#!/usr/bin/env python3
"""Split a tegrastats log (and optional process-CPU log) by the AI fps that
was active at each moment (from logs/fps_changes.csv) and print averages."""
import csv, re, sys, time, statistics as st
from datetime import datetime

TS = sys.argv[1] if len(sys.argv) > 1 else "/home/nvidia/ts_fps.log"
PROC = sys.argv[2] if len(sys.argv) > 2 else "/home/nvidia/proc_fps.log"
CHG = sys.argv[3] if len(sys.argv) > 3 else "/home/nvidia/Desktop/ai-video-layer/logs/fps_changes.csv"
SETTLE = 5  # ignore the first N seconds after each change

changes = []
try:
    for r in csv.DictReader(open(CHG)):
        changes.append((float(r["timestamp"]), r["ai_fps"]))
except FileNotFoundError:
    pass
changes.sort()

def fps_at(t):
    cur, since = "full", 0.0
    for ct, f in changes:
        if ct <= t:
            cur, since = f, ct
        else:
            break
    return cur, t - since

groups = {}
for line in open(TS):
    m = re.match(r"(\d\d-\d\d-\d{4} \d\d:\d\d:\d\d)", line)
    if not m:
        continue
    t = time.mktime(datetime.strptime(m.group(1), "%m-%d-%Y %H:%M:%S").timetuple())
    f, age = fps_at(t)
    if changes and age < SETTLE:
        continue
    g = groups.setdefault(f, {"gpu": [], "cpu": [], "core": [], "ram": [], "pw": [], "proc": []})
    gm = re.search(r"GR3D_FREQ (\d+)%", line)
    c = re.search(r"CPU \[(.*?)\]", line)
    if gm: g["gpu"].append(int(gm.group(1)))
    if c:
        v = [int(x.split("%")[0]) for x in c.group(1).split(",") if "%" in x]
        g["cpu"].append(st.mean(v)); g["core"].append(max(v))
    r = re.search(r"RAM (\d+)/", line)
    if r: g["ram"].append(int(r.group(1)))
    p = re.search(r"VDD_IN (\d+)mW", line)
    if p: g["pw"].append(int(p.group(1)))

try:
    for line in open(PROC):
        parts = line.split()
        if len(parts) < 10:
            continue
        t, cpu = float(parts[0]), float(parts[9])
        f, age = fps_at(t)
        if changes and age < SETTLE:
            continue
        groups.setdefault(f, {"gpu": [], "cpu": [], "core": [], "ram": [], "pw": [], "proc": []})["proc"].append(cpu)
except FileNotFoundError:
    pass

def avg(x, fmt="{:.0f}"):
    return fmt.format(st.mean(x)) if x else "-"

order = sorted(groups, key=lambda k: 999 if k == "full" else -int(k))
print(f"{'AI fps':>7} | {'samples':>7} | {'GPU avg':>7} | {'GPU max':>7} | {'CPU avg':>7} | {'busiest core':>12} | {'pipeline CPU':>12} | {'RAM MB':>7} | {'Power W':>7}")
print("-" * 100)
for k in order:
    g = groups[k]
    print(f"{k:>7} | {len(g['gpu']):>7} | {avg(g['gpu'])+'%':>7} | {(str(max(g['gpu']))+'%') if g['gpu'] else '-':>7} | "
          f"{avg(g['cpu'])+'%':>7} | {avg(g['core'])+'%':>12} | {avg(g['proc'])+'% of 1':>12} | {avg(g['ram']):>7} | "
          f"{(avg([p/1000 for p in g['pw']], '{:.1f}')):>7}")
