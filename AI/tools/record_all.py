#!/usr/bin/env python3
"""
record_all.py -- record all cameras of the site at the same time (no re-encoding)

  python3 tools/record_all.py --minutes 15            # all cameras in config/site_config.json
  python3 tools/record_all.py --minutes 1 --test      # 1-minute trial

Writes:
  bench/recordings/<camera>.mkv         the camera's own video, copied as-is (H.264/H.265)
  bench/recordings/info.json            start time, length, camera list
  config/sites/replay.json              same site config, but every camera reads its
                                        recording (file://...) -> used for the fps tests
The recording uses almost no CPU (no decode, no encode). Ctrl+C stops early (files stay valid).
"""
import argparse, json, os, signal, subprocess, sys, time, copy

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "app"))
from site_config import with_login            # same login handling as the pipeline

ap = argparse.ArgumentParser()
ap.add_argument("--config", default=os.path.join(ROOT, "config", "site_config.json"))
ap.add_argument("--secrets", default=os.path.join(ROOT, "config", "secrets.json"))
ap.add_argument("--minutes", type=float, default=15)
ap.add_argument("--out", default=os.path.join(ROOT, "bench", "recordings"))
ap.add_argument("--test", action="store_true", help="write to bench/recordings_test instead")
a = ap.parse_args()
if a.test:
    a.out = a.out.rstrip("/") + "_test"

site = json.load(open(a.config))
logins = json.load(open(a.secrets)).get("logins", {}) if os.path.exists(a.secrets) else {}
os.makedirs(a.out, exist_ok=True)

cams = []
for room in site["rooms"]:
    for door in room["doors"]:
        for cam in door["cameras"]:
            cams.append(cam)

import shutil
FFMPEG = shutil.which("ffmpeg")
print(f"[rec] recorder: {'ffmpeg' if FFMPEG else 'gstreamer'}")
procs = {}
for cam in cams:
    url = with_login(cam["rtsp_url"], logins.get(cam.get("login")) if cam.get("login") else None)
    out = os.path.join(a.out, f"{cam['name']}.mkv")
    if os.path.exists(out):
        os.remove(out)
    if FFMPEG:      # copy the camera's video as-is (no re-encode), video only, over TCP
        cmd = [FFMPEG, "-nostdin", "-hide_banner", "-loglevel", "warning",
               "-rtsp_transport", "tcp", "-i", url,
               "-map", "0:v:0", "-c", "copy", "-f", "matroska", out]
    else:           # only the VIDEO stream of the camera (audio pad left out)
        cmd = ["gst-launch-1.0", "-e", "-q",
               "rtspsrc", f"location={url}", "protocols=tcp", "latency=200", "name=src",
               "src.", "!", "application/x-rtp,media=video", "!", "parsebin",
               "!", "matroskamux", "!", "filesink", f"location={out}"]
    log = open(os.path.join(a.out, f"{cam['name']}.log"), "w")
    procs[cam["name"]] = (subprocess.Popen(cmd, stdout=log, stderr=log), out)
    print(f"[rec] {cam['name']:<8} -> {out}")

t0 = time.time()
stop = {"now": False}
signal.signal(signal.SIGINT, lambda *_: stop.update(now=True))
end = t0 + a.minutes * 60
print(f"[rec] recording {len(procs)} cameras for {a.minutes:g} min  (Ctrl+C = stop early)")
while time.time() < end and not stop["now"]:
    time.sleep(10)
    left = int(end - time.time())
    sizes = "  ".join(f"{n}:{os.path.getsize(o) / 1e6 if os.path.exists(o) else 0:.1f}MB"
                      for n, (p, o) in procs.items())
    dead = [n for n, (p, o) in procs.items() if p.poll() is not None]
    print(f"[rec] {max(0, left):4d}s left  {sizes}" + (f"  STOPPED: {', '.join(dead)}" if dead else ""))

for n, (p, o) in procs.items():                 # SIGINT -> clean end of file (ffmpeg and gst -e)
    if p.poll() is None:
        p.send_signal(signal.SIGINT)
for n, (p, o) in procs.items():
    try:
        p.wait(timeout=20)
    except subprocess.TimeoutExpired:
        p.kill()
length = time.time() - t0

json.dump({"start_epoch": t0, "start": time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(t0)),
           "seconds": round(length, 1), "cameras": [c["name"] for c in cams]},
          open(os.path.join(a.out, "info.json"), "w"), indent=2)

replay = copy.deepcopy(site)                     # same rooms/doors/lines, files instead of RTSP
replay["site_id"] = site.get("site_id", "site") + "-replay"
for room in replay["rooms"]:
    for door in room["doors"]:
        for cam in door["cameras"]:
            cam["rtsp_url"] = "file://" + os.path.abspath(os.path.join(a.out, f"{cam['name']}.mkv"))
            cam.pop("login", None)
rp = os.path.join(ROOT, "config", "sites", "replay_test.json" if a.test else "replay.json")
json.dump(replay, open(rp, "w"), indent=2)

print(f"\n[rec] done: {length:.0f} s")
for n, (p, o) in procs.items():
    sz = os.path.getsize(o) / 1e6 if os.path.exists(o) else 0
    ok = sz > max(2.0, length / 60 * 5)          # a camera gives tens of MB per minute
    print(f"  {n:<8} {sz:7.1f} MB  {'OK' if ok else 'TOO SMALL - check ' + n + '.log'}")
print(f"[rec] replay config: {rp}")
