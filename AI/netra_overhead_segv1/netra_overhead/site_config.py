"""Site configuration: rooms -> doors -> cameras (ids, RTSP address, counting line, direction).

Two files:
    site JSON   (configs/sites/*.json)  everything about the site; NO passwords
    secrets     (configs/secrets.json)  camera logins {"logins": {"<profile>": {"user": ..., "password": ...}}}
                A camera entry names its login profile with "login": "<profile>". Keep secrets.json out of git
                (see configs/secrets.example.json) - in Docker mount it read-only.

Site JSON format:
{
  "site_id": "...",
  "pipeline": {"ai_fps": 15, "queue_mode": "full", "queue_size": 1, "debug_overlay": true, "blur": false},
  "display":  {"grid": "2x3"},                         (optional: cameras in a grid = "layout B")
  "rooms": [{"room_id": "OH", "name": "...", "start_occupancy": 0,
             "doors": [{"door_id": "OH-D1", "name": "...",
                        "cameras": [{"camera_id": "CAM-55", "name": "camera9",
                                     "rtsp_url": "rtsp://192.168.1.55:554/...", "login": "cpplus_new",
                                     "line": {"x1": 0.24, "y1": 0.5, "x2": 0.77, "y2": 0.56},
                                     "invert": false}]}]}]
}
Line coordinates are fractions of the picture (0..1). "Up" (towards the line's 'neg' side) = IN unless invert.
"rtsp_url" may also be file:///abs/path.mkv to replay a recording.
Extra keys of the research config (link_predict, edge_count, ...) are box-mode options and are ignored here.
"""
import json
import os
import urllib.parse

PIPELINE_DEFAULTS = {"ai_fps": 15, "queue_mode": "full", "queue_size": 1, "debug_overlay": True, "blur": False}


class ConfigError(Exception):
    """The site config or the secrets file is wrong (message says what)."""


def _fail(msg):
    raise ConfigError(msg)


def with_login(url, login):
    """Put user:password into an rtsp:// address (URL-encoded). The result must never be printed."""
    if not login:
        return url
    u = urllib.parse.urlsplit(url)
    user = urllib.parse.quote(login["user"], safe="")
    pw = urllib.parse.quote(login["password"], safe="")
    host = u.hostname + (f":{u.port}" if u.port else "")
    return urllib.parse.urlunsplit((u.scheme, f"{user}:{pw}@{host}", u.path, u.query, u.fragment))


def mask_url(text):
    """'rtsp://user:secret@host' -> 'rtsp://user:****@host' (for every log line that may hold an address)."""
    import re
    return re.sub(r"(rtsp://[^:/@]+):[^@]*@", r"\1:****@", str(text))


def load(path, secrets_path=None):
    """Read and check the site config. Returns a dict:
        site_id, path, pipeline{...}, display{...},
        rooms   [{room_id, name, start_occupancy, cameras[...]}],
        cameras [{name, camera_id, door_id, door_name, room_id, room_name, uri, line{x1,y1,x2,y2}, invert}]
                 in screen order (room by room, door by door)."""
    try:
        with open(path) as fh:
            cfg = json.load(fh)
    except FileNotFoundError:
        _fail(f"{path} not found")
    except json.JSONDecodeError as e:
        _fail(f"{path}: not valid JSON ({e})")
    secrets = {}
    if secrets_path and os.path.exists(secrets_path):
        try:
            with open(secrets_path) as fh:
                secrets = json.load(fh).get("logins", {})
        except json.JSONDecodeError as e:
            _fail(f"{secrets_path}: not valid JSON ({e})")

    pipe = dict(PIPELINE_DEFAULTS)
    pipe.update(cfg.get("pipeline", {}))
    rooms, cams = [], []
    seen_room, seen_door, seen_cam, seen_name = set(), set(), set(), set()
    for room in cfg.get("rooms") or _fail("no rooms in the config"):
        rid = room.get("room_id") or _fail("a room has no room_id")
        if rid in seen_room:
            _fail(f"room_id {rid} is used twice")
        seen_room.add(rid)
        rname = room.get("name", rid)
        start = room.get("start_occupancy", 0)
        if not isinstance(start, int) or start < 0:
            _fail(f"{rid}: start_occupancy must be a whole number >= 0")
        rcams = []
        for door in room.get("doors") or _fail(f"{rid}: no doors"):
            did = door.get("door_id") or _fail(f"{rid}: a door has no door_id")
            if did in seen_door:
                _fail(f"door_id {did} is used twice")
            seen_door.add(did)
            for cam in door.get("cameras") or _fail(f"{did}: no cameras"):
                cid = cam.get("camera_id") or _fail(f"{did}: a camera has no camera_id")
                name = cam.get("name") or cid
                if cid in seen_cam or name in seen_name:
                    _fail(f"camera {cid} / {name} is listed twice")
                seen_cam.add(cid)
                seen_name.add(name)
                url = cam.get("rtsp_url") or _fail(f"{cid}: no rtsp_url")
                login = None
                if cam.get("login") and url.startswith("rtsp"):
                    login = secrets.get(cam["login"]) or _fail(
                        f"{cid}: login '{cam['login']}' not found in {secrets_path}")
                line = cam.get("line") or _fail(f"{cid}: no line")
                for k in ("x1", "y1", "x2", "y2"):
                    v = line.get(k)
                    if not isinstance(v, (int, float)) or not 0.0 <= v <= 1.0:
                        _fail(f"{cid}: line.{k} must be a number from 0 to 1")
                if cam.get("mode", "overhead") != "overhead":
                    _fail(f"{cid}: this program counts overhead cameras only (mode must be 'overhead')")
                c = {"name": name, "camera_id": cid, "door_id": did, "door_name": door.get("name", did),
                     "room_id": rid, "room_name": rname, "uri": with_login(url, login),
                     "line": {k: float(line[k]) for k in ("x1", "y1", "x2", "y2")},
                     "invert": bool(cam.get("invert", False))}
                rcams.append(c)
                cams.append(c)
        rooms.append({"room_id": rid, "name": rname, "start_occupancy": start, "cameras": rcams})
    return {"site_id": cfg.get("site_id", ""), "path": path, "pipeline": pipe,
            "display": dict(cfg.get("display", {})), "rooms": rooms, "cameras": cams}


def parse_start_occ(items, rooms):
    """['OH=5'] -> {room_id: 5}; a room may be named by room_id or by name."""
    out = {}
    for it in items or []:
        if "=" not in it:
            _fail(f"--start-occ {it!r}: use ROOM=NUMBER, e.g. OH=5")
        key, val = it.rsplit("=", 1)
        try:
            n = int(val)
        except ValueError:
            _fail(f"--start-occ {it!r}: {val!r} is not a whole number")
        if n < 0:
            _fail(f"--start-occ {it!r}: must be >= 0")
        match = [r for r in rooms if key.strip() in (r["room_id"], r["name"])]
        if not match:
            _fail(f"--start-occ {it!r}: no room called {key!r}")
        out[match[0]["room_id"]] = n
    return out


# ----------------------------------------------------------------------------------------- config from NETRA
# The cameras to count, their counting lines and rooms come from NETRA (Crowd Counting > Add Room & Camera):
#   GET <url>            -> {"success": true, "fingerprint": "...", "skipped": [...],
#                            "rooms": [{"room_id", "name", "cameras": [{"camera_id", "name", "ip", "rtsp_url",
#                                                                       "line": {x1, y1, x2, y2}, "invert"}]}]}
#   GET <url>?summary=1  -> {"fingerprint": "...", "cameras": N}   (fast: to notice changes)
# rtsp_url already holds the camera login (NETRA keeps it): never print it without mask_url().
# The site JSON (--config), when given too, still supplies the pipeline and display settings.

def fetch_netra(url, token="", summary=False, timeout=60):
    """GET the crowd-counting config from NETRA. Raises ConfigError when NETRA cannot be reached."""
    import urllib.request
    import urllib.error
    full = url + ("&" if "?" in url else "?") + "summary=1" if summary else url
    req = urllib.request.Request(full, headers={"x-ai-video-token": token} if token else {})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        _fail(f"NETRA answered {e.code} for {url}")
    except (urllib.error.URLError, OSError, ValueError) as e:
        _fail(f"NETRA not reachable at {url} ({e})")
    if not isinstance(data, dict) or "fingerprint" not in data:
        _fail(f"unexpected answer from {url}")
    return data


def from_netra(data, base_path=None):
    """NETRA's answer -> the same dict as load() (each camera is its own door). Rooms without cameras are
    left out; the result may have no cameras at all (then there is nothing to count yet)."""
    base = {}
    if base_path:
        try:
            with open(base_path) as fh:
                base = json.load(fh)
        except (OSError, json.JSONDecodeError) as e:
            _fail(f"{base_path}: {e}")
    pipe = dict(PIPELINE_DEFAULTS)
    pipe.update(base.get("pipeline", {}))
    rooms, cams, seen_name = [], [], set()
    for room in data.get("rooms") or []:
        rid = str(room.get("room_id") or "")
        if not rid:
            continue
        rname = room.get("name") or rid
        rcams = []
        for n, cam in enumerate(room.get("cameras") or [], start=1):
            cid = str(cam.get("camera_id") or "")
            url = cam.get("rtsp_url") or ""
            line = cam.get("line") or {}
            if not cid or not url:
                continue
            if not all(isinstance(line.get(k), (int, float)) and 0.0 <= line[k] <= 1.0 for k in ("x1", "y1", "x2", "y2")):
                continue
            name = cam.get("name") or cid
            if name in seen_name:                      # names must be unique (logs / screen)
                name = f"{name}-{cid}"
            seen_name.add(name)
            c = {"name": name, "camera_id": cid, "door_id": f"{rid}-D{n}", "door_name": name,
                 "room_id": rid, "room_name": rname, "uri": url,
                 "line": {k: float(line[k]) for k in ("x1", "y1", "x2", "y2")},
                 "invert": bool(cam.get("invert", False))}
            rcams.append(c)
            cams.append(c)
        if rcams:
            rooms.append({"room_id": rid, "name": rname, "start_occupancy": 0, "cameras": rcams})
    return {"site_id": "netra", "path": "NETRA", "pipeline": pipe, "display": dict(base.get("display", {})),
            "rooms": rooms, "cameras": cams, "fingerprint": data.get("fingerprint", ""),
            "skipped": data.get("skipped") or []}
