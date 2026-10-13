#!/usr/bin/env python3
"""site_line.py -- draw / flip / list counting lines in ai/site_config.json.

  python3 site_line.py list              every camera: room, door, invert
  python3 site_line.py draw camera6      grab a frame, click 2 points, see IN/OUT, save
  python3 site_line.py flip camera6      swap IN and OUT for that camera

While drawing: click point 1, click point 2. The IN side is shown in green and
OUT in red. Keys: f = flip IN/OUT, r = redraw, s or Enter = save, q or Esc = quit.
Redrawing keeps the camera's direction setting (no surprise flip).
"""
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "app"))
import site_config

CFG, SEC = site_config.DEFAULT_CONFIG, site_config.DEFAULT_SECRETS


def find(site, name):
    for c in site["cameras"]:
        if name in (c["name"], c["camera_id"]):
            return c
    sys.exit(f"{name}: not in {CFG} (try: python3 site_line.py list)")


def grab(uri):
    import cv2
    os.environ.setdefault("OPENCV_FFMPEG_CAPTURE_OPTIONS", "rtsp_transport;tcp")
    cap = cv2.VideoCapture(uri, cv2.CAP_FFMPEG)
    frame = None
    for _ in range(30):                  # skip the first frames (often grey)
        ok, f = cap.read()
        if ok:
            frame = f
    cap.release()
    if frame is None:
        sys.exit("could not read a frame from the camera (run the checker first)")
    return frame


def draw(name):
    import cv2
    site = site_config.load(CFG, SEC)
    cam = find(site, name)
    frame = grab(cam["uri"])
    h0, w0 = frame.shape[:2]
    sc = min(1.0, 1280 / w0)
    base = cv2.resize(frame, (int(w0 * sc), int(h0 * sc)))
    H, W = base.shape[:2]
    st = {"pts": [], "invert": cam["invert"]}
    if cam.get("line"):                  # start from the saved line
        L = cam["line"]
        st["pts"] = [(L["x1"] * W, L["y1"] * H), (L["x2"] * W, L["y2"] * H)]

    def on_mouse(ev, x, y, *_):
        if ev == cv2.EVENT_LBUTTONDOWN:
            if len(st["pts"]) >= 2:
                st["pts"] = []
            st["pts"].append((x, y))

    win = f"{cam['name']} ({cam['room_name']}, {cam['door_id']}) - click 2 points; f flip, s save, q quit"
    cv2.namedWindow(win)
    cv2.setMouseCallback(win, on_mouse)
    while True:
        img = base.copy()
        for p in st["pts"]:
            cv2.circle(img, (int(p[0]), int(p[1])), 6, (0, 255, 255), -1)
        if len(st["pts"]) == 2:
            (x1, y1), (x2, y2) = st["pts"]
            cv2.line(img, (int(x1), int(y1)), (int(x2), int(y2)), (0, 255, 255), 3)
            dx, dy = x2 - x1, y2 - y1
            L = math.hypot(dx, dy) or 1
            nx, ny = dy / L, -dx / L         # "pos" side, same rule as the pipeline
            mx, my = (x1 + x2) / 2, (y1 + y2) / 2
            off = 0.08 * math.hypot(W, H)
            pos_in = not st["invert"]
            for sgn, is_in in ((1, pos_in), (-1, not pos_in)):
                px, py = int(mx + sgn * nx * off), int(my + sgn * ny * off)
                col = (0, 200, 0) if is_in else (0, 0, 230)
                cv2.putText(img, "IN side" if is_in else "OUT side", (max(5, px - 50), max(25, min(H - 10, py))),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.9, col, 2)
        cv2.putText(img, "f = flip IN/OUT   s = save   r = redraw   q = quit", (10, H - 12),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2)
        cv2.imshow(win, img)
        k = cv2.waitKey(50) & 0xFF
        if k in (ord("q"), 27):
            print("not saved"); break
        if k == ord("r"):
            st["pts"] = []
        if k == ord("f"):
            st["invert"] = not st["invert"]
        if k in (ord("s"), 13) and len(st["pts"]) == 2:
            (x1, y1), (x2, y2) = st["pts"]
            line = {"x1": x1 / W, "y1": y1 / H, "x2": x2 / W, "y2": y2 / H}
            site_config.save_line(CFG, cam["name"], line=line, invert=st["invert"])
            print(f"saved {cam['name']}: line {line}, invert={st['invert']}")
            break
        if cv2.getWindowProperty(win, cv2.WND_PROP_VISIBLE) < 1:
            print("not saved"); break
    cv2.destroyAllWindows(); cv2.waitKey(1)


def main():
    if len(sys.argv) < 2 or sys.argv[1] not in ("list", "draw", "flip"):
        sys.exit(__doc__)
    try:
        if sys.argv[1] == "list":
            site = site_config.load(CFG, SEC)
            for c in site["cameras"]:
                print(f"{c['room_id']:<4} {c['door_id']:<7} {c['camera_id']:<8} {c['name']:<9} invert={c['invert']}")
        elif len(sys.argv) < 3:
            sys.exit(f"which camera? e.g. python3 site_line.py {sys.argv[1]} camera6")
        elif sys.argv[1] == "flip":
            site = site_config.load(CFG, SEC)
            cam = find(site, sys.argv[2])
            site_config.save_line(CFG, cam["name"], invert=not cam["invert"])
            print(f"{cam['name']}: invert {cam['invert']} -> {not cam['invert']}")
        else:
            draw(sys.argv[2])
    except site_config.ConfigError as e:
        sys.exit(f"[CONFIG] ERROR: {e}")


if __name__ == "__main__":
    main()
