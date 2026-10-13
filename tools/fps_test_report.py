#!/usr/bin/env python3
"""
fps_test_report.py -- results of the live fps test (same method as before, real camera feed)

During the test the pipeline runs live; you change the AI fps with "fps N" in its terminal.
This script splits everything by the fps that was active at each moment:
  logs/fps_changes.csv     when the fps was changed            (written by the pipeline)
  logs/events.csv          every counted crossing              (written by the pipeline)
  ~/fps_test/ts.log        tegrastats: GPU, CPU, RAM, power
  ~/fps_test/proc.log      CPU of the pipeline process
  ~/fps_test/run.log       pipeline terminal output: real fps per camera
  ~/fps_test/actual.csv    YOUR true counts per fps and camera (template made on first run)

  python3 tools/fps_test_report.py            # first time: makes actual.csv to fill in
  python3 tools/fps_test_report.py            # after filling it: prints + saves the 3 tables
Tables are saved in output/fps_test/ (fps_table.csv, camera_table.csv, combined_table.csv).
"""
import csv, os, re, sys, time, statistics as st
from datetime import datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = os.path.expanduser("~/fps_test")
CHG = os.path.join(ROOT, "logs", "fps_changes.csv")
EVT = os.path.join(ROOT, "logs", "events.csv")
import glob
TS_FILES = sorted(glob.glob(os.path.join(T, "ts*.log")))
TS = TS_FILES[0] if TS_FILES else os.path.join(T, "ts.log")
PROC, RUN, ACT = (os.path.join(T, n) for n in ("proc.log", "run.log", "actual.csv"))
OUT = os.path.join(ROOT, "output", "fps_test")
SETTLE = 10          # seconds ignored after each fps change (pipeline settling)

# camera stream resolutions (from the pre-start checker); they do not change with AI fps
RES = {"camera1": "640x480", "camera7": "1280x720", "camera3": "1280x960", "camera2": "640x480",
       "camera4": "1280x720", "camera5": "1280x720", "camera6": "1280x720"}

if not os.path.exists(CHG):
    sys.exit(f"{CHG} not found -- change the fps at least once during the test ('fps 25' ...)")
changes = sorted((float(r["timestamp"]), r["ai_fps"]) for r in csv.DictReader(open(CHG)))
# only the changes of THIS test (from the start of the tegrastats log)
if os.path.exists(TS):
    first = open(TS).readline()
    m = re.match(r"(\d\d-\d\d-\d{4} \d\d:\d\d:\d\d)", first)
    if m:
        t0 = time.mktime(datetime.strptime(m.group(1), "%m-%d-%Y %H:%M:%S").timetuple())
        changes = [c for c in changes if c[0] >= t0]   # only this test's fps commands

_starts = [c[0] for c in changes]
_keep = {}
for i, (ct, f) in enumerate(changes):
    _keep[f] = i                       # last block of each fps value wins
KEPT = set(_keep.values())

def fps_at(t):
    """fps of the block that contains time t, or None if t is in an ignored (earlier) block."""
    idx = None
    for i, ct in enumerate(_starts):
        if ct <= t:
            idx = i
        else:
            break
    if idx is None or idx not in KEPT:
        return None, 0.0
    return changes[idx][1], t - changes[idx][0]

def order_key(f):
    return -999 if f == "full" else -int(f)

# ---------- camera tags R1-C1 ... (same order as the screen) ----------
sys.path.insert(0, os.path.join(ROOT, "app"))
tag, cams = {}, []
try:
    import json
    site = json.load(open(os.path.join(ROOT, "config", "site_config.json")))
    for r, room in enumerate(site["rooms"]):
        j = 0
        for door in room["doors"]:
            for cam in door["cameras"]:
                j += 1
                tag[cam["name"]] = f"R{r + 1}-C{j}"
                cams.append(cam["name"])
except Exception as e:
    sys.exit(f"cannot read config/site_config.json: {e}")

# ---------- counted crossings per fps + camera ----------
counted = {}
if os.path.exists(EVT):
    for r in csv.DictReader(open(EVT)):
        f, age = fps_at(float(r["timestamp"]))
        if f is None:
            continue
        d = counted.setdefault((f, r["camera_name"]), {"IN": 0, "OUT": 0})
        d[r["direction"]] = d.get(r["direction"], 0) + 1
tested = sorted({f for _, f in changes}, key=order_key)
print('Blocks used (an fps tested twice -> only its last block):')
for i, (ct, f) in enumerate(changes):
    end = changes[i + 1][0] if i + 1 < len(changes) else time.time()
    print(f"  {time.strftime('%H:%M:%S', time.localtime(ct))}-{time.strftime('%H:%M:%S', time.localtime(end))}  fps {f:>4}  "
          + ('USED' if i in KEPT else 'ignored (tested again later)'))

# ---------- actual counts (you fill these in) ----------
if not os.path.exists(ACT):
    os.makedirs(T, exist_ok=True)
    with open(ACT, "w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["ai_fps", "tile", "camera", "actual_in", "actual_out"])
        for f in tested:
            for c in cams:
                w.writerow([f, tag[c], c, "", ""])
    print(f"Made {ACT}\nFill in actual_in / actual_out (the true number of people) for every fps and camera,")
    print("then run this script again.  Counted by the system so far, for reference:")
    for f in tested:
        print(f"  fps {f:>4}: " + "  ".join(f"{tag[c]} {counted.get((f, c), {}).get('IN', 0)}/"
                                           f"{counted.get((f, c), {}).get('OUT', 0)}" for c in cams))
    sys.exit(0)
actual = {}
for r in csv.DictReader(open(ACT)):
    if r["actual_in"].strip() == "" and r["actual_out"].strip() == "":
        continue
    actual[(r["ai_fps"], r["camera"])] = (int(r["actual_in"] or 0), int(r["actual_out"] or 0))

# ---------- resources per fps ----------
res = {}
def g(f):
    return res.setdefault(f, {"gpu": [], "cpu": [], "ram": [], "pw": [], "proc": [], "rfps": {}})
for _tsf in TS_FILES:
    for line in open(_tsf):
        m = re.match(r"(\d\d-\d\d-\d{4} \d\d:\d\d:\d\d)", line)
        if not m:
            continue
        f, age = fps_at(time.mktime(datetime.strptime(m.group(1), "%m-%d-%Y %H:%M:%S").timetuple()))
        if f is None or age < SETTLE:
            continue
        x = g(f)
        if (v := re.search(r"GR3D_FREQ (\d+)%", line)): x["gpu"].append(int(v.group(1)))
        if (v := re.search(r"CPU \[(.*?)\]", line)):
            x["cpu"].append(st.mean(int(p.split("%")[0]) for p in v.group(1).split(",") if "%" in p))
        if (v := re.search(r"RAM (\d+)/", line)): x["ram"].append(int(v.group(1)))
        if (v := re.search(r"VDD_IN (\d+)mW", line)): x["pw"].append(int(v.group(1)) / 1000)
if os.path.exists(PROC):
    for line in open(PROC):
        p = line.split()
        if len(p) >= 10:
            try:
                f, age = fps_at(float(p[0]))
                if f is not None and age >= SETTLE:
                    g(f)["proc"].append(float(p[9]))
            except ValueError:
                pass
if os.path.exists(RUN):                      # [FPS] (AI limit: 8)  Room 1: camera1=8.0 ...
    for line in open(RUN, errors="ignore"):
        m = re.search(r"\[FPS\] \(AI limit: (\w+)\)\s+(.*)", line)
        if m:
            lim = m.group(1)
            for name, v in re.findall(r"(\w+)=([\d.]+)", m.group(2)):
                v = float(v)
                if lim != "full" and v > float(lim) * 1.1 + 0.3:
                    continue           # limit not applied (live change that did not take effect)
                g(lim)["rfps"].setdefault(name, []).append(v)

def med(x):
    x = [v for v in x if v > 0.5]
    return round(st.median(x), 1) if x else None

def avg(x, d=0):
    return round(st.mean(x), d) if x else None

# ---------- accuracy ----------
def acc(cnt, act):
    ai, ao = act
    tot = ai + ao
    if tot == 0:
        return None
    err = abs(cnt["IN"] - ai) + abs(cnt["OUT"] - ao)
    return max(0.0, 100.0 * (1 - err / tot))

cam_rows, fps_rows = [], []
for f in tested:
    s_cnt_in = s_cnt_out = s_act_in = s_act_out = s_err = 0
    per = []
    for c in cams:
        if (f, c) not in actual:
            continue
        cnt = counted.get((f, c), {"IN": 0, "OUT": 0})
        a = acc(cnt, actual[(f, c)])
        ai, ao = actual[(f, c)]
        s_cnt_in += cnt["IN"]; s_cnt_out += cnt["OUT"]; s_act_in += ai; s_act_out += ao
        s_err += abs(cnt["IN"] - ai) + abs(cnt["OUT"] - ao)
        rf = med(res.get(f, {}).get("rfps", {}).get(c, []))
        cam_rows.append({"ai_fps": f, "tile": tag[c], "camera": c, "resolution": RES.get(c, ""),
                         "real_fps": rf, "actual_in": ai, "counted_in": cnt["IN"],
                         "actual_out": ao, "counted_out": cnt["OUT"],
                         "accuracy_%": None if a is None else round(a, 1)})
        if a is not None:
            per.append((a, tag[c]))
    tot = s_act_in + s_act_out
    x = res.get(f, {})
    rf_all = [med(vs) for vs in x.get("rfps", {}).values() if vs]
    fps_rows.append({"ai_fps": f, "real_fps_avg": round(st.mean(rf_all), 1) if rf_all else None, "gpu_%": avg(x.get("gpu", [])),
                     "cpu_jetson_%": avg(x.get("cpu", [])), "pipeline_cpu_%_of_1_core": avg(x.get("proc", [])),
                     "ram_mb": avg(x.get("ram", [])), "power_w": avg(x.get("pw", []), 1),
                     "actual_in": s_act_in, "counted_in": s_cnt_in, "actual_out": s_act_out,
                     "counted_out": s_cnt_out,
                     "accuracy_%": round(max(0.0, 100 * (1 - s_err / tot)), 1) if tot else None,
                     "best_camera": max(per)[1] if per else "", "worst_camera": min(per)[1] if per else ""})

# camera ranking: mean accuracy over all fps, and how much it drops at the lowest tested fps
rank = []
for c in cams:
    rs = [r for r in cam_rows if r["camera"] == c and r["accuracy_%"] is not None]
    if not rs:
        continue
    by = {r["ai_fps"]: r["accuracy_%"] for r in rs}
    low = sorted(by, key=order_key)[-1]
    rank.append({"tile": tag[c], "camera": c, "resolution": RES.get(c, ""),
                 "mean_accuracy_%": round(st.mean(by.values()), 1), "worst_accuracy_%": min(by.values()),
                 **{f"acc@{f}": by.get(f) for f in tested},
                 "drop_full_to_lowest": (round(by[tested[0]] - by[low], 1) if tested[0] in by else None)})
rank.sort(key=lambda r: -r["mean_accuracy_%"])

# ---------- save + print ----------
os.makedirs(OUT, exist_ok=True)
def save(name, rows):
    if rows:
        with open(os.path.join(OUT, name), "w", newline="") as fh:
            w = csv.DictWriter(fh, fieldnames=list(rows[0].keys()))
            w.writeheader(); w.writerows(rows)
def show(title, rows):
    if not rows:
        return
    keys = list(rows[0].keys())
    wd = {k: max(len(k), *(len(str("" if r[k] is None else r[k])) for r in rows)) for k in keys}
    print(f"\n{title}\n" + " | ".join(k.ljust(wd[k]) for k in keys))
    print("-+-".join("-" * wd[k] for k in keys))
    for r in rows:
        print(" | ".join(str("-" if r[k] is None else r[k]).ljust(wd[k]) for k in keys))

save("fps_table.csv", fps_rows)
save("camera_detail.csv", cam_rows)
save("camera_table.csv", rank)
show("TABLE 1 - per AI fps (whole system)", fps_rows)
show("TABLE 2 - per camera (ranked by mean accuracy)", rank)
show("DETAIL - per fps and camera", cam_rows)

# combined: best fps = lowest fps whose accuracy is within 2 points of the best
ok = [r for r in fps_rows if r["accuracy_%"] is not None]
if ok:
    best = max(r["accuracy_%"] for r in ok)
    good = [r for r in ok if r["accuracy_%"] >= best - 2]
    pick = sorted(good, key=lambda r: order_key(r["ai_fps"]))[-1]
    comb = [{"ai_fps": r["ai_fps"], "accuracy_%": r["accuracy_%"], "gpu_%": r["gpu_%"],
             "cpu_jetson_%": r["cpu_jetson_%"], "power_w": r["power_w"], "real_fps_avg": r["real_fps_avg"],
             "best_camera": r["best_camera"], "worst_camera": r["worst_camera"],
             "note": "SUGGESTED" if r is pick else ""} for r in fps_rows]
    save("combined_table.csv", comb)
    show("TABLE 3 - combined", comb)
    print(f"\nSuggested AI fps: {pick['ai_fps']} (accuracy {pick['accuracy_%']}%, within 2 points of the best "
          f"{best}%, GPU {pick['gpu_%']}%, power {pick['power_w']} W)")
print(f"\nSaved in {OUT}/")
