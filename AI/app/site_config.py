"""site_config.py -- ONE config file for the whole counting site.

ai/site_config.json  : rooms -> doors -> cameras (ids, address, line, direction),
                       start occupancy per room, pipeline settings.
ai/secrets.json      : camera logins, kept out of the main file.
Read ONCE at start by the pipeline, the checker and the line tool. Later the
same JSON can be downloaded from NETRA instead of read from disk.
"""
import glob, json, os, re, sys, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # ai-video-layer/

DEFAULT_CONFIG = os.path.join(ROOT, "config", "site_config.json")
DEFAULT_SECRETS = os.path.join(ROOT, "config", "secrets.json")
PIPELINE_DEFAULTS = {"ai_fps": 8, "queue_mode": "full", "queue_size": 1,
                     "tracker_config": "config/tracker_nvdeepsort.yml",
                     "debug_overlay": False, "blur": False}


class ConfigError(Exception):
    pass


def _fail(msg):
    raise ConfigError(msg)


def with_login(url, login):
    """Put user:password into an rtsp:// address (password URL-encoded)."""
    if not login:
        return url
    u = urllib.parse.urlsplit(url)
    user = urllib.parse.quote(login["user"], safe="")
    pw = urllib.parse.quote(login["password"], safe="")
    host = u.hostname + (f":{u.port}" if u.port else "")
    return urllib.parse.urlunsplit((u.scheme, f"{user}:{pw}@{host}", u.path, u.query, u.fragment))


def load(path=DEFAULT_CONFIG, secrets_path=DEFAULT_SECRETS):
    """Read + check the site config. Returns a dict:
       site_id, pipeline{...}, rooms[{room_id,name,start_occupancy,cameras[...]}],
       cameras[{name,camera_id,door_id,door_name,room_id,room_name,uri,line,invert}] (screen order)."""
    try:
        cfg = json.load(open(path))
    except FileNotFoundError:
        _fail(f"{path} not found (copy one from config/sites/)")
    except json.JSONDecodeError as e:
        _fail(f"{path}: not valid JSON ({e})")
    secrets = {}
    if os.path.exists(secrets_path):
        try:
            secrets = json.load(open(secrets_path)).get("logins", {})
        except json.JSONDecodeError as e:
            _fail(f"{secrets_path}: not valid JSON ({e})")

    pipe = dict(PIPELINE_DEFAULTS)
    pipe.update(cfg.get("pipeline", {}))
    rooms_in = cfg.get("rooms") or _fail("no rooms in the config")
    rooms, cams = [], []
    seen_room, seen_door, seen_cam, seen_name = set(), set(), set(), set()
    for room in rooms_in:
        rid = room.get("room_id") or _fail("a room has no room_id")
        if rid in seen_room:
            _fail(f"room_id {rid} is used twice")
        seen_room.add(rid)
        rname = room.get("name", rid)
        start = room.get("start_occupancy", 0)
        if not isinstance(start, int) or start < 0:
            _fail(f"{rid}: start_occupancy must be a whole number >= 0")
        doors = room.get("doors") or _fail(f"{rid}: no doors")
        rcams = []
        for door in doors:
            did = door.get("door_id") or _fail(f"{rid}: a door has no door_id")
            if did in seen_door:
                _fail(f"door_id {did} is used twice")
            seen_door.add(did)
            for cam in door.get("cameras") or _fail(f"{did}: no cameras"):
                cid = cam.get("camera_id") or _fail(f"{did}: a camera has no camera_id")
                name = cam.get("name") or cid
                if cid in seen_cam or name in seen_name:
                    _fail(f"camera {cid} / {name} is listed twice")
                seen_cam.add(cid); seen_name.add(name)
                url = cam.get("rtsp_url") or _fail(f"{cid}: no rtsp_url")
                login = None
                if cam.get("login"):
                    login = secrets.get(cam["login"]) or _fail(
                        f"{cid}: login '{cam['login']}' not found in {secrets_path}")
                line = cam.get("line") or _fail(f"{cid}: no line (draw it: python3 site_line.py draw {name})")
                for k in ("x1", "y1", "x2", "y2"):
                    v = line.get(k)
                    if not isinstance(v, (int, float)) or not 0.0 <= v <= 1.0:
                        _fail(f"{cid}: line.{k} must be a number from 0 to 1")
                c = {"name": name, "camera_id": cid, "door_id": did, "door_name": door.get("name", did),
                     "room_id": rid, "room_name": rname, "uri": with_login(url, login),
                     "line": {k: float(line[k]) for k in ("x1", "y1", "x2", "y2")},
                     "invert": bool(cam.get("invert", False))}
                rcams.append(c); cams.append(c)
        rooms.append({"room_id": rid, "name": rname, "start_occupancy": start, "cameras": rcams})
    return {"site_id": cfg.get("site_id", ""), "pipeline": pipe, "rooms": rooms, "cameras": cams,
            "path": path}


def parse_start_occ(items, rooms):
    """['R1=5', 'Room 2=3'] -> {room_id: 5, ...}; room_id or room name accepted."""
    out = {}
    for it in items or []:
        if "=" not in it:
            _fail(f"--start-occ {it!r}: use ROOM=NUMBER, e.g. R1=5")
        key, val = it.rsplit("=", 1)
        try:
            n = int(val)
        except ValueError:
            _fail(f"--start-occ {it!r}: {val!r} is not a whole number")
        if n < 0:
            _fail(f"--start-occ {it!r}: must be >= 0")
        match = [r for r in rooms if key.strip() in (r["room_id"], r["name"])]
        if not match:
            _fail(f"--start-occ {it!r}: no room called {key!r} "
                  f"(rooms: {', '.join(r['room_id'] for r in rooms)})")
        out[match[0]["room_id"]] = n
    return out


def ensure_pgie(n, folder=os.path.join(ROOT, "config")):
    """pgie_peoplenet_b<n>.txt for a batch of n; made from an existing one if missing."""
    want = os.path.join(folder, f"pgie_peoplenet_b{n}.txt")
    if os.path.exists(want):
        return want
    templates = sorted(glob.glob(os.path.join(folder, "pgie_peoplenet_b*.txt")))
    if not templates:
        _fail(f"{want} missing and no pgie_peoplenet_b*.txt to copy it from")
    s = open(templates[0]).read()
    s = re.sub(r"(?m)^batch-size=.*$", f"batch-size={n}", s)
    s = re.sub(r"_b\d+_gpu", f"_b{n}_gpu", s)
    open(want, "w").write(s)
    print(f"[CONFIG] made {want} from {os.path.basename(templates[0])} "
          f"(first start builds a new AI engine: a few minutes)")
    return want


def save_line(path, camera_name, line=None, invert=None):
    """Update one camera's line and/or direction in site_config.json (keeps everything else)."""
    cfg = json.load(open(path))
    for room in cfg["rooms"]:
        for door in room["doors"]:
            for cam in door["cameras"]:
                if camera_name in (cam.get("name"), cam.get("camera_id")):
                    if line is not None:
                        cam["line"] = {k: round(float(line[k]), 6) for k in ("x1", "y1", "x2", "y2")}
                    if invert is not None:
                        cam["invert"] = bool(invert)
                    tmp = path + ".tmp"
                    json.dump(cfg, open(tmp, "w"), indent=2)
                    os.replace(tmp, path)
                    return cam
    _fail(f"camera {camera_name} not in {path}")


if __name__ == "__main__":            # python3 site_config.py  -> check the file and print a summary
    try:
        s = load(*(sys.argv[1:3] or []))
    except ConfigError as e:
        sys.exit(f"[CONFIG] ERROR: {e}")
    print(f"[CONFIG] OK: {s['path']}  site={s['site_id']}  {len(s['rooms'])} rooms, {len(s['cameras'])} cameras")
    for r in s["rooms"]:
        print(f"  {r['room_id']} {r['name']}  start_occupancy={r['start_occupancy']}")
        for c in r["cameras"]:
            print(f"     {c['door_id']:<7} {c['camera_id']:<8} {c['name']:<9} invert={c['invert']}")
    print("  pipeline:", s["pipeline"])
