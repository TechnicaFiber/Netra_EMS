#!/usr/bin/env python3
"""
preflight.py -- camera check BEFORE starting the people-counter pipeline.

For every camera (checked in parallel):
  1. RTSP reachable?          (OPTIONS request, no login)
  2. Camera clock vs Jetson    (ONVIF GetSystemDateAndTime, 1-second precision)
  3. Real stream FPS + size    (reads frames for a few seconds)
  4. Snapshot                  (preflight/<camera>.jpg + preflight/all_cameras.jpg)
Then prints one table and a verdict: are the camera clocks in sync, and is
every camera delivering video.

usage (one room):
  python3 preflight.py camera1="rtsp://..." camera7="rtsp://..." camera3="rtsp://..."
usage (several rooms -- clock sync and fps are judged PER ROOM):
  python3 preflight.py "room=Room 1" camera1="rtsp://..." camera7="rtsp://..." \
                       "room=Room 2" camera2="rtsp://..." camera4="rtsp://..."
options: [--seconds 6] [--show] [--sync-tolerance 2]
The snapshot grid (preflight/all_cameras.jpg) has one row per room.
exit code 0 = all OK, 1 = a problem was found
"""
import argparse, base64, hashlib, math, os, re, socket, ssl, sys, threading, time
import urllib.parse, urllib.request
from datetime import datetime, timezone
import cv2
import numpy as np

os.environ.setdefault("OPENCV_FFMPEG_CAPTURE_OPTIONS", "rtsp_transport;tcp")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "output", "preflight")
sys.path.insert(0, os.path.join(ROOT, "app"))          # site_config lives in app/
CTX = ssl._create_unverified_context()


# ---------------------------------------------------------------- RTSP ----
def rtsp_options(host, port):
    try:
        s = socket.create_connection((host, port), timeout=5)
        s.sendall(f"OPTIONS rtsp://{host}:{port}/ RTSP/1.0\r\nCSeq: 1\r\n\r\n".encode())
        line = s.recv(200).decode(errors="replace").splitlines()
        s.close()
        if line and line[0].startswith("RTSP/1.0"):
            return True, line[0]
        return False, "no RTSP reply"
    except Exception as e:
        return False, str(e)


# --------------------------------------------------------------- ONVIF ----
def _wsse(user, pw):
    nonce = os.urandom(16)
    created = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    dig = base64.b64encode(hashlib.sha1(nonce + created.encode() + pw.encode()).digest()).decode()
    return ('<s:Header><Security xmlns="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd">'
            f'<UsernameToken><Username>{user}</Username>'
            '<Password Type="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-username-token-profile-1.0#PasswordDigest">'
            f'{dig}</Password><Nonce EncodingType="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-soap-message-security-1.0#Base64Binary">'
            f'{base64.b64encode(nonce).decode()}</Nonce>'
            f'<Created xmlns="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-utility-1.0.xsd">{created}</Created>'
            '</UsernameToken></Security></s:Header>')

def camera_clock(host, user, pw, http_port=80):
    """Returns (offset_seconds_camera_minus_jetson, camera_utc_string) or (None, reason)."""
    body = '<s:Body><GetSystemDateAndTime xmlns="http://www.onvif.org/ver10/device/wsdl"/></s:Body>'
    last = "no ONVIF reply"
    for scheme in ("http", "https"):
        for header in ("", _wsse(user, pw)):
            env = ('<?xml version="1.0" encoding="UTF-8"?><s:Envelope xmlns:s="http://www.w3.org/2003/05/soap-envelope">'
                   + header + body + '</s:Envelope>')
            port = f":{http_port}" if (scheme == "http" and http_port != 80) else ""
            req = urllib.request.Request(f"{scheme}://{host}{port}/onvif/device_service", data=env.encode(),
                                         headers={"Content-Type": "application/soap+xml; charset=utf-8"})
            try:
                t0 = time.time()
                try:
                    xml = urllib.request.urlopen(req, timeout=5, context=CTX).read().decode(errors="replace")
                except urllib.error.HTTPError as e:
                    xml = e.read().decode(errors="replace")
                t1 = time.time()
            except Exception as e:
                last = str(e); continue
            m = re.search(r"UTCDateTime>(.*?)</[\w:]*UTCDateTime", xml, re.S)
            if not m:
                last = "ONVIF reply without time"; continue
            blk = m.group(1)
            def g(tag):
                v = re.search(rf"<[\w:]*{tag}>(\d+)</", blk)
                return int(v.group(1)) if v else None
            parts = [g(t) for t in ("Year", "Month", "Day", "Hour", "Minute", "Second")]
            if None in parts:
                last = "incomplete time in reply"; continue
            cam = datetime(*parts, tzinfo=timezone.utc).timestamp()
            mid = (t0 + t1) / 2.0            # Jetson time when the camera answered
            return cam - mid, datetime.fromtimestamp(cam).strftime("%H:%M:%S")
    return None, last


# -------------------------------------------------------------- stream ----
def measure_stream(url, seconds):
    cap = cv2.VideoCapture(url, cv2.CAP_FFMPEG) if url.startswith("rtsp") else cv2.VideoCapture(url)
    if not cap.isOpened():
        return None, 0.0, None, "stream did not open"
    frame, n, t_start = None, 0, None
    deadline = time.time() + seconds + 10          # time to connect + measure
    while time.time() < deadline:
        ok, f = cap.read()
        if not ok:
            break
        if t_start is None:                          # first frame: start the clock
            t_start = time.time(); frame = f; continue
        n += 1; frame = f
        if time.time() - t_start >= seconds:
            break
    cap.release()
    if frame is None:
        return None, 0.0, None, "no frames"
    dur = time.time() - t_start if t_start else 0
    fps = n / dur if dur > 0 else 0.0
    return frame, fps, (frame.shape[1], frame.shape[0]), ""


# --------------------------------------------------------------- main -----
def check_camera(name, url, seconds, res):
    u = urllib.parse.urlsplit(url)
    host, port = u.hostname, u.port or 554
    user = urllib.parse.unquote(u.username or "")
    pw = urllib.parse.unquote(u.password or "")
    r = {"name": name, "host": host or "-", "reach": "-", "offset": None, "cam_time": "-",
         "fps": 0.0, "size": None, "note": ""}
    if u.scheme.startswith("rtsp"):
        ok, msg = rtsp_options(host, port)
        r["reach"] = "OK" if ok else "FAIL"
        if not ok:
            r["note"] = f"RTSP: {msg} (check 'RTSP over TLS' / firewall on the camera)"
            res[name] = r; return
        off, info = camera_clock(host, user, pw)
        if off is None:
            r["note"] = f"clock: {info}"
        else:
            r["offset"], r["cam_time"] = off, info
    frame, fps, size, err = measure_stream(url, seconds)
    r["fps"], r["size"] = fps, size
    if frame is None:
        r["note"] = (r["note"] + "; " if r["note"] else "") + f"stream: {err}"
    else:
        os.makedirs(OUT_DIR, exist_ok=True)
        lab = frame.copy()
        txt = f"{name} {host}  {size[0]}x{size[1]}  {fps:.1f} fps  {datetime.now().strftime('%H:%M:%S')}"
        sc = max(0.6, lab.shape[1] / 1280)
        cv2.rectangle(lab, (0, 0), (lab.shape[1], int(40 * sc)), (0, 0, 0), -1)
        cv2.putText(lab, txt, (10, int(28 * sc)), cv2.FONT_HERSHEY_SIMPLEX, 0.8 * sc, (0, 255, 255), 2)
        cv2.imwrite(os.path.join(OUT_DIR, f"{name}.jpg"), lab)
        r["frame"] = lab
    res[name] = r


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cameras", nargs="*", help='name="rtsp://..." pairs, optionally "room=NAME" before each group')
    ap.add_argument("--config", default=None, help="ai/site_config.json: check all its cameras, per room")
    ap.add_argument("--secrets", default=os.path.join(ROOT, "config", "secrets.json"))
    ap.add_argument("--seconds", type=float, default=6, help="how long to measure fps")
    ap.add_argument("--sync-tolerance", type=float, default=2.0, help="max clock spread (s) counted as in sync (1 s is rounding)")
    ap.add_argument("--show", action="store_true", help="show the snapshot grid on the Jetson screen")
    a = ap.parse_args()
    if a.config:
        import site_config
        try:
            site = site_config.load(a.config, a.secrets)
        except site_config.ConfigError as e:
            sys.exit(f"[CONFIG] ERROR: {e}")
        a.cameras = []
        for r in site["rooms"]:
            a.cameras.append(f"room={r['name']}")
            a.cameras += [f"{c['name']}={c['uri']}" for c in r["cameras"]]
    if not a.cameras:
        ap.error("give cameras (name=rtsp://...) or --config ai/site_config.json")
    cams, rooms, room = [], [], "Room"
    for c in a.cameras:
        if "=" not in c:
            sys.exit(f"bad argument {c!r}: use name=url")
        n, u = c.split("=", 1)
        if n == "room":
            room = u; continue
        if not u:
            sys.exit(f"{n}: empty address (did you 'source ~/cams.sh'?)")
        if room not in rooms:
            rooms.append(room)
        cams.append((room, n, u))
    multi = len(rooms) > 1

    print(f"\n=== PREFLIGHT: checking {len(cams)} cameras in {len(rooms)} room(s) (about {a.seconds + 5:.0f} s) ===")
    res, th = {}, []
    for _, n, u in cams:
        t = threading.Thread(target=check_camera, args=(n, u, a.seconds, res)); t.start(); th.append(t)
    for t in th:
        t.join()

    jet = datetime.now().strftime("%H:%M:%S")
    problems = []
    for rm in rooms:
        rc = [n for r_, n, _ in cams if r_ == rm]
        tag = f"[{rm}] " if multi else ""
        if multi:
            print(f"\n################ {rm}  ({len(rc)} cameras) ################")
        print(f"\n{'camera':<9} {'ip':<15} {'rtsp':<5} {'camera clock':<13} {'vs Jetson':>10} {'fps':>6}  {'size':<10} note")
        print("-" * 95)
        for n in rc:
            r = res[n]
            off = f"{r['offset']:+.0f} s" if r["offset"] is not None else "?"
            size = f"{r['size'][0]}x{r['size'][1]}" if r["size"] else "-"
            print(f"{n:<9} {r['host']:<15} {r['reach']:<5} {r['cam_time']:<13} {off:>10} {r['fps']:>6.1f}  {size:<10} {r['note']}")
            if r["size"] is None:
                problems.append(f"{tag}{n}: no video")
            elif r["fps"] < 8:
                problems.append(f"{tag}{n}: low fps ({r['fps']:.1f})")

        offs = {n: res[n]["offset"] for n in rc if res[n]["offset"] is not None}
        print(f"\n--- {tag}Clock sync (camera clocks, 1-second precision) ---")
        if len(offs) >= 2:
            spread = max(offs.values()) - min(offs.values())
            verdict = "IN SYNC" if spread <= a.sync_tolerance else ("SLIGHTLY OFF" if spread <= a.sync_tolerance + 1 else "NOT IN SYNC")
            print(f"Spread between cameras: {spread:.0f} s  ->  {verdict}")
            if verdict != "IN SYNC":
                problems.append(f"{tag}camera clocks differ by {spread:.0f} s (Sync PC / NTP on the cameras)")
        else:
            print("Not enough camera clocks read to compare (ONVIF time not available).")

        fpss = [res[n]["fps"] for n in rc if res[n]["size"]]
        if fpss:
            print(f"--- {tag}FPS --- min {min(fpss):.1f}  max {max(fpss):.1f}"
                  + ("   (cameras send different frame rates)" if max(fpss) - min(fpss) > 3 else ""))
    print(f"\n(Jetson clock now: {jet})")

    # snapshot grid: one row per room (single room: square-ish grid as before)
    tw, tht, bar = 640, 360, 40
    if multi:
        rows_l = [[res[n].get("frame") for r_, n, _ in cams if r_ == rm] for rm in rooms]
        labels = rooms
    else:
        fr = [res[n].get("frame") for _, n, _ in cams]
        cols = math.ceil(math.sqrt(len(fr)))
        rows_l = [fr[i:i + cols] for i in range(0, len(fr), cols)]
        labels = [None] * len(rows_l)
    grid = None
    if any(f is not None for row in rows_l for f in row):
        cols = max(len(r) for r in rows_l)
        rh = tht + (bar if multi else 0)
        grid = np.zeros((len(rows_l) * rh, cols * tw, 3), np.uint8)
        for ri, row in enumerate(rows_l):
            y = ri * rh
            if labels[ri]:
                cv2.putText(grid, labels[ri], (10, y + 30), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 255, 0), 2)
                y += bar
            for ci, f in enumerate(row):
                if f is None:
                    cv2.putText(grid, "NO VIDEO", (ci * tw + 220, y + 190), cv2.FONT_HERSHEY_SIMPLEX, 1.2, (0, 0, 255), 3)
                else:
                    grid[y:y + tht, ci * tw:(ci + 1) * tw] = cv2.resize(f, (tw, tht))
        gp = os.path.join(OUT_DIR, "all_cameras.jpg")
        os.makedirs(OUT_DIR, exist_ok=True)
        cv2.imwrite(gp, grid)
        print(f"\nSnapshots saved: {OUT_DIR}/<camera>.jpg and {gp}")

    print("\n=== RESULT: " + ("ALL OK ===" if not problems else "PROBLEMS FOUND ==="))
    for p in problems:
        print("  - " + p)
    if a.show and grid is not None:
        try:
            win = "Preflight - press any key to close"
            if grid.shape[1] > 1900:                       # fit the screen
                sc = 1900 / grid.shape[1]
                grid = cv2.resize(grid, (1900, int(grid.shape[0] * sc)))
            cv2.imshow(win, grid)
            print("\n(snapshot window open - press any key in it, or close it, to continue)")
            while cv2.waitKey(200) == -1:
                if cv2.getWindowProperty(win, cv2.WND_PROP_VISIBLE) < 1:
                    break
            cv2.destroyAllWindows(); cv2.waitKey(1)
        except Exception:
            print("(could not open a window here - open the jpg instead)")
    sys.exit(0 if not problems else 1)


if __name__ == "__main__":
    main()
