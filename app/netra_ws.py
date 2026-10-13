"""netra_ws.py -- tells the NETRA backend how many people crossed each camera's line, over a WebSocket.

people_counter.main() calls start() once, after it has read its config and before it builds the pipeline
(that call is the only change in people_counter.py). Nothing else of people_counter.py is touched: the
counting, tracking, lines and display are exactly as they were. This file only READS the counters of
people_counter.py (count_in, count_out, frame_index) and, when NETRA says "reset_counts", zeroes the named
cameras' counters the same way the "reset" command typed in the terminal does.

This program is the WebSocket SERVER (port 8600, path /ws); the NETRA backend is the client and connects
by itself whenever it is running. One JSON object per text message, with a "type":

  this program -> NETRA   hello    session_id (new at every start) + the cameras: camera_ip, name
                          counts   about once a second, per camera: camera_ip, name, active, fps, in, out, epoch
  NETRA -> this program   reset_counts   {"camera_ips": [...]} or {"camera_ips": null} = all cameras

A camera is identified by its IP (the host of its RTSP address). "in" / "out" are the running counts of
people_counter.py's own counters for that camera; "epoch" goes up by 1 each time that camera is reset by NETRA.
NETRA decides which room a camera belongs to and keeps the room totals.

Settings (environment variables, all optional):
  NETRA_WS=0                      switch the NETRA output off
  NETRA_WS_HOST / NETRA_WS_PORT   where NETRA connects (default 0.0.0.0 / 8600)
  AI_VIDEO_INTERNAL_TOKEN         if set, NETRA must send it as header x-ai-video-token

If the output cannot start (port in use, websockets missing) people_counter.py prints a line and carries on
without it; counting is never affected. Needs the "websockets" package.
"""
import asyncio
import json
import logging
import os
import threading
import time
from urllib.parse import urlsplit

try:                                                    # websockets >= 13
    from websockets.asyncio.server import serve as _serve
except ImportError:                                     # older versions
    from websockets import serve as _serve

log = logging.getLogger("netra_ws")

PROTOCOL_VERSION = 2
COUNTS_EVERY_S = 1.0
MAX_QUEUE = 200             # a client this far behind is dropped (it reconnects)
ACTIVE_WITHIN_S = 3.0       # a camera is active when it processed a frame this recently


class CountsReporter:
    """The numbers sent in "counts": running IN / OUT per camera, whether frames arrive, fps, and the epoch.
    get_cameras() -> [{"camera_ip", "name", "in", "out", "frames"}] ("frames" = frames processed so far)
    zero_counters(camera_ips or None) zeroes those cameras' counters."""

    def __init__(self, get_cameras, zero_counters):
        self._get = get_cameras
        self._zero = zero_counters
        self._epoch = {}
        self._seen = {}                    # ip -> {"frames", "t", "changed", "fps"}
        self._lock = threading.Lock()

    def sample(self):
        """Look at every camera's frame count (called once a second): active and fps come from this."""
        now = time.monotonic()
        with self._lock:
            for c in self._get():
                ip = str(c["camera_ip"])
                frames = int(c["frames"])
                s = self._seen.get(ip)
                if s is None:
                    self._seen[ip] = {"frames": frames, "t": now, "changed": now if frames > 0 else None, "fps": 0.0}
                    continue
                if frames > s["frames"]:
                    s["fps"] = (frames - s["frames"]) / max(now - s["t"], 1e-6)
                    s["changed"] = now
                else:
                    s["fps"] = 0.0
                s["frames"], s["t"] = frames, now

    def counts(self):
        now = time.monotonic()
        out = []
        with self._lock:
            for c in self._get():
                ip = str(c["camera_ip"])
                s = self._seen.get(ip) or {"fps": 0.0, "changed": None}
                out.append({"camera_ip": ip, "name": c.get("name", ""),
                            "active": s["changed"] is not None and now - s["changed"] <= ACTIVE_WITHIN_S,
                            "fps": round(s["fps"], 1), "in": int(c["in"]), "out": int(c["out"]),
                            "epoch": self._epoch.get(ip, 0)})
        return out

    def reset(self, camera_ips=None):
        with self._lock:
            known = [str(c["camera_ip"]) for c in self._get()]
            affected = known if camera_ips is None else [ip for ip in known if ip in set(camera_ips)]
            self._zero(None if camera_ips is None else affected)
            for ip in affected:
                self._epoch[ip] = self._epoch.get(ip, 0) + 1


class _Client:
    def __init__(self, ws):
        self.ws = ws
        self.queue = asyncio.Queue()
        self.dead = False

    def put(self, obj):
        if self.queue.qsize() >= MAX_QUEUE:
            self.dead = True
            return
        self.queue.put_nowait(json.dumps(obj))


def _header(ws, name):
    request = getattr(ws, "request", None)                  # websockets >= 13
    headers = getattr(request, "headers", None) or getattr(ws, "request_headers", None)
    return headers.get(name, "") if headers is not None else ""


def _path(ws):
    request = getattr(ws, "request", None)
    return getattr(request, "path", None) or getattr(ws, "path", "/ws")


class NetraWsServer:
    def __init__(self, host="0.0.0.0", port=8600, token="", reporter=None, get_cameras=None, session_id=None):
        self.host = host
        self.port = port
        self.token = token
        self.reporter = reporter
        self.get_cameras = get_cameras or (lambda: [])       # for hello: [{"camera_ip", "name"}]
        self.session_id = session_id or time.strftime("%Y-%m-%dT%H:%M:%S")   # new on every start of the program
        self._loop = None
        self._thread = None
        self._ready = threading.Event()
        self._stop = None
        self._clients = set()
        self.error = None

    def start(self, wait_s=5.0):
        self._thread = threading.Thread(target=lambda: asyncio.run(self._main()), name="netra-ws", daemon=True)
        self._thread.start()
        if not self._ready.wait(wait_s) or self.error:
            raise RuntimeError(f"the WebSocket server could not start on {self.host}:{self.port}: {self.error}")

    def stop(self):
        if self._loop is not None and self._stop is not None:
            self._loop.call_soon_threadsafe(self._stop.set)
        if self._thread is not None:
            self._thread.join(3.0)

    def client_count(self):
        return len(self._clients)

    async def _main(self):
        self._loop = asyncio.get_running_loop()
        self._stop = asyncio.Event()
        try:
            async with _serve(self._handler, self.host, self.port):
                self._ready.set()
                counts_task = asyncio.ensure_future(self._counts_loop())
                await self._stop.wait()
                counts_task.cancel()
        except Exception as e:  # noqa: BLE001
            self.error = e
            self._ready.set()
            log.error("the WebSocket server stopped: %s", e)

    def _counts_message(self):
        try:
            cams = self.reporter.counts()
        except Exception:  # noqa: BLE001
            log.exception("could not build the counts message")
            return None
        return {"type": "counts", "session_id": self.session_id, "ts": int(time.time() * 1000), "cameras": cams}

    def _send_counts_now(self):
        msg = self._counts_message()
        if msg is not None:
            for c in list(self._clients):
                c.put(msg)

    async def _counts_loop(self):
        while True:
            await asyncio.sleep(COUNTS_EVERY_S)
            try:
                self.reporter.sample()
            except Exception:  # noqa: BLE001
                log.exception("could not sample the cameras")
            if self._clients:
                self._send_counts_now()

    async def _sender(self, client):
        try:
            while True:
                text = await client.queue.get()
                await client.ws.send(text)
                if client.dead:
                    await client.ws.close(1011, "too slow")
                    return
        except Exception:  # noqa: BLE001
            pass                                  # the connection is gone; _handler cleans up

    def _authorized(self, ws):
        return not self.token or _header(ws, "x-ai-video-token") == self.token

    async def _handler(self, ws, path=None):
        if (path or _path(ws)) not in ("/ws", "/"):
            await ws.close(1008, "use /ws")
            return
        if not self._authorized(ws):
            log.warning("a connection without the right token was refused")
            await ws.close(1008, "bad token")
            return
        client = _Client(ws)
        sender = asyncio.ensure_future(self._sender(client))
        try:
            try:
                cameras = list(self.get_cameras())
            except Exception:  # noqa: BLE001
                log.exception("could not list the cameras for hello")
                cameras = []
            client.put({"type": "hello", "version": PROTOCOL_VERSION, "session_id": self.session_id, "cameras": cameras})
            msg = self._counts_message()
            if msg is not None:
                client.put(msg)
            self._clients.add(client)
            log.info("the NETRA backend connected (%d connected)", len(self._clients))
            async for raw in ws:
                await self._on_message(raw)
        except Exception:  # noqa: BLE001
            pass                                   # normal when the backend goes away
        finally:
            self._clients.discard(client)
            sender.cancel()
            log.info("the NETRA backend disconnected (%d connected)", len(self._clients))

    async def _on_message(self, raw):
        try:
            msg = json.loads(raw)
        except (TypeError, ValueError):
            return
        if not isinstance(msg, dict) or msg.get("type") != "reset_counts":
            return                                 # unknown types are ignored
        ips = msg.get("camera_ips")
        ips = [str(i) for i in ips] if isinstance(ips, list) else None
        try:
            await asyncio.get_running_loop().run_in_executor(None, self.reporter.reset, ips)
            log.info("reset_counts: %s", "all cameras" if ips is None else f"{len(ips)} camera(s)")
        except Exception:  # noqa: BLE001
            log.exception("reset_counts failed")
        self._send_counts_now()                    # the new numbers (epoch + 1) right away


# ----------------------------------------------------------------- the call people_counter.main() makes

_server = None


def camera_ip(uri):
    """'rtsp://user:pass@192.168.1.22:554/x' -> '192.168.1.22'"""
    return urlsplit(uri).hostname or ""


def start(pc):
    """Start the NETRA output for the people_counter module `pc`. A second call does nothing."""
    global _server
    if _server is not None:
        return _server
    if os.environ.get("NETRA_WS", "1") == "0":
        print("[NETRA] WebSocket output is off (NETRA_WS=0)")
        return None

    def cameras():
        """[(camera_ip, name, CameraCounter)] -- the cameras people_counter.py found in its config"""
        out = []
        for counter in pc.CAMS:
            site = pc.SITE_CAM.get(counter.name)
            if site is not None:
                out.append((camera_ip(site["uri"]), site.get("camera_id", counter.name), counter))
        return out

    def get_cameras():
        return [{"camera_ip": ip, "name": name, "in": c.count_in, "out": c.count_out, "frames": c.frame_index}
                for ip, name, c in cameras()]

    def zero(ips):
        """what people_counter.reset_counts() does, for the cameras whose IP is in ips (None = all)"""
        for ip, _, c in cameras():
            if ips is None or ip in ips:
                c.count_in = c.count_out = 0
                c.track_side.clear()
                c.suppressed_total = 0
        print(f"\n>>> Counts reset to 0 ({'all cameras' if ips is None else ', '.join(ips)}) by NETRA\n")

    server = NetraWsServer(
        os.environ.get("NETRA_WS_HOST", "0.0.0.0"), int(os.environ.get("NETRA_WS_PORT", "8600")),
        os.environ.get("AI_VIDEO_INTERNAL_TOKEN", ""),
        reporter=CountsReporter(get_cameras, zero),
        get_cameras=lambda: [{"camera_ip": c["camera_ip"], "name": c["name"]} for c in get_cameras()])
    server.start()                                 # raises if the port is taken: people_counter.main() prints it
    _server = server
    print(f"[NETRA] WebSocket output on ws://{server.host}:{server.port}/ws (session {server.session_id})")
    return server


def stop():
    global _server
    if _server is not None:
        _server.stop()
        _server = None
