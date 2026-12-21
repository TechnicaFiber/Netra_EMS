"""The application: reads the config, builds the state, the pipeline and the controls, runs the main loop,
and writes the results when it stops."""
import logging
import os
import sys
import threading
import time

# The RF-DETR mask reader (parser .so) must hand over the WHOLE mask of each person (rectangle = tight box around
# the mask), otherwise the centroid computed in Python would miss part of the mask. Read by the parser at run time.
os.environ["RFDETR_SEG_POINT"] = "box"

import gi  # noqa: E402

gi.require_version("Gst", "1.0")
from gi.repository import GLib, Gst  # noqa: E402

from . import __version__, netra_ws, site_config  # noqa: E402
from .cameras import CameraState, EventLog, Room  # noqa: E402
from .cli import parse_args  # noqa: E402
from .controls import Controls  # noqa: E402
from .display import layout as layout_mod  # noqa: E402
from .display.tables import TableData  # noqa: E402
from .pipeline import PipelineBuilder  # noqa: E402
from .probes import Probes  # noqa: E402
from .settings import PIPELINE  # noqa: E402
from .system_stats import SystemStats  # noqa: E402

log = logging.getLogger("netra_overhead")


class App:
    def __init__(self, args, pyds, site=None):
        self.args, self.pyds = args, pyds
        self.reload_reason = None          # set when NETRA's config changed: main() starts the program again
        self.mux_w, self.mux_h = PIPELINE.mux_width, PIPELINE.mux_height
        self.run_stamp = time.strftime("%Y-%m-%d_%H-%M-%S")
        self.log_dir = os.path.abspath(args.log_dir)
        os.makedirs(self.log_dir, exist_ok=True)

        try:
            self.site = site if site is not None else site_config.load(args.config, args.secrets)
            occ = site_config.parse_start_occ(args.start_occ, self.site["rooms"])
        except site_config.ConfigError as e:
            sys.exit(f"[CONFIG] ERROR: {e}")
        pipe = self.site["pipeline"]
        self.ai_fps = int(pipe["ai_fps"]) if args.ai_fps is None else args.ai_fps
        self.counting_fps = self.ai_fps if self.ai_fps > 0 else 25.0     # time windows of the counter
        self.queue_mode, self.queue_size = pipe["queue_mode"], int(pipe["queue_size"])
        self.debug_overlay = bool(pipe["debug_overlay"])
        self.is_live = all(c["uri"].startswith("rtsp://") for c in self.site["cameras"])

        # rooms and cameras (config order = source order)
        self.rooms, self.cams = [], []
        for r in self.site["rooms"]:
            room = Room(r["room_id"], r["name"], occ.get(r["room_id"], r["start_occupancy"]))
            self.rooms.append(room)
            for c in r["cameras"]:
                cam = CameraState(c, room, len(self.cams), self.log_dir)
                room.cams.append(cam)
                self.cams.append(cam)
        grid = args.grid or layout_mod.parse_grid(self.site["display"].get("grid", ""))
        self.layout = layout_mod.compute(self.cams, self.rooms, grid, PIPELINE.tiler_width, PIPELINE.tiler_height)
        self.events = EventLog(self.log_dir)
        self.stats = SystemStats()
        self.probes = Probes(self)
        self.table_data = TableData(self.cams, self.rooms, self.stats, self.probes.delay_text)
        self.builder = PipelineBuilder(self)

    def result_dir(self, camera_name):
        return os.path.join(self.log_dir, "overhead", f"{self.run_stamp}_{camera_name}_link{self.args.run_tag}")

    def report_count(self, cam, track_id, direction, frame_num, how=""):
        """One counted crossing -> crossings_<camera>.csv, events.csv, console, line flash."""
        _, _, room_occ = cam.room.totals()
        cam.log_crossing(track_id, direction, room_occ)
        self.events.write(cam, track_id, direction, frame_num)
        log.info("[COUNT] %s%s track %s: %s  IN=%d OUT=%d OCC=%d  | ROOM OCC=%d (frame %d)", cam.name, how, track_id,
                 direction, cam.count_in, cam.count_out, cam.occupancy, room_occ, frame_num)
        cam.flash = (cam.frame_index + 20, direction)

    def print_status(self):
        log.info(">>> AI fps limit: %s", self.ai_fps if self.ai_fps > 0 else "full")
        for c in self.cams:
            log.info(">>> %s: IN=%d OUT=%d OCC=%d", c.name, c.count_in, c.count_out, c.occupancy)
        for rm in self.rooms:
            t_in, t_out, occ = rm.totals()
            log.info(">>> %s: IN=%d OUT=%d OCC=%d", rm.name, t_in, t_out, occ)

    def finish(self):
        for c in self.cams:
            if c.oh is not None:
                try:
                    c.oh.finish()
                except Exception as e:  # noqa: BLE001
                    log.error("[OVERHEAD] %s: results not written: %s", c.name, e)
        log.info("===== FINAL COUNTS (screen numbers, since the last reset) =====")
        for c in self.cams:
            log.info("%s: IN=%d OUT=%d OCC=%d", c.name, c.count_in, c.count_out, c.occupancy)
            c.close()
        for rm in self.rooms:
            t_in, t_out, occ = rm.totals()
            log.info("%s: TOTAL IN=%d TOTAL OUT=%d OCCUPANCY=%d", rm.name, t_in, t_out, occ)
        self.events.close()


def _bus_call(bus, message, loop):
    t = message.type
    if t == Gst.MessageType.EOS:
        log.info("End-of-stream")
        loop.quit()
    elif t == Gst.MessageType.WARNING:
        err, _dbg = message.parse_warning()
        log.warning("Warning from %s: %s", message.src.get_name(), site_config.mask_url(err))
    elif t == Gst.MessageType.ERROR:
        err, dbg = message.parse_error()
        log.error("Error from %s: %s: %s", message.src.get_name(), site_config.mask_url(err), site_config.mask_url(dbg))
        loop.quit()
    return True


# ------------------------------------------------------------------------------------- config from NETRA
NETRA_WAIT_S = 15          # how often to ask again while NETRA is not reachable or has no cameras to count
NETRA_CHECK_S = 30         # how often to check whether NETRA's config changed (in case a message was missed)


def _netra_token():
    return os.environ.get("AI_VIDEO_INTERNAL_TOKEN", "")


def wait_for_netra(args):
    """Ask NETRA for the cameras to count until it answers with at least one camera."""
    last_msg = None
    while True:
        try:
            data = site_config.fetch_netra(args.netra_config, _netra_token())
            site = site_config.from_netra(data, args.config)
            for s in site["skipped"]:
                log.warning("[NETRA] camera %s (%s, room %s) is not counted: %s", s.get("name"), s.get("camera_id"),
                            s.get("room_id"), s.get("reason"))
            if site["cameras"]:
                return site
            msg = "NETRA has no camera with a counting line in a Crowd Counting room yet -- waiting"
        except site_config.ConfigError as e:
            msg = f"{e} -- waiting"
        if msg != last_msg:
            log.info("[NETRA] %s (asking again every %d s)", msg, NETRA_WAIT_S)
            last_msg = msg
        time.sleep(NETRA_WAIT_S)


class NetraWatcher:
    """While counting: starts the program again when NETRA's config changes -- told by NETRA over the
    WebSocket ("reload_config"), or noticed by comparing the config fingerprint every NETRA_CHECK_S seconds.
    A camera that had no RTSP address at the start (camera off) is looked for again every 5 minutes."""

    def __init__(self, app, loop):
        self.app, self.loop = app, loop
        self.busy = False
        self.ticks = 0

    def request_reload(self, reason):
        """Thread-safe: stop the main loop; main() then starts the program again with the new config."""
        def _quit():
            if self.app.reload_reason is None:
                self.app.reload_reason = reason
                log.info("[NETRA] %s -- restarting with the new cameras / lines", reason)
                self.loop.quit()
            return False
        GLib.idle_add(_quit)

    def install(self):
        GLib.timeout_add_seconds(NETRA_CHECK_S, self._tick)

    def _tick(self):
        if not self.busy:
            self.busy = True
            self.ticks += 1
            threading.Thread(target=self._check, name="netra-config-check", daemon=True).start()
        return True

    def _check(self):
        try:
            site = self.app.site
            data = site_config.fetch_netra(self.app.args.netra_config, _netra_token(), summary=True, timeout=20)
            if data.get("fingerprint") != site.get("fingerprint"):
                self.request_reload("the crowd-counting config changed in NETRA")
                return
            missing = [s for s in site.get("skipped", []) if "RTSP" in str(s.get("reason", ""))]
            if missing and self.ticks % 10 == 0:
                fresh = site_config.from_netra(site_config.fetch_netra(self.app.args.netra_config, _netra_token()))
                if len(fresh["cameras"]) > len(site["cameras"]):
                    self.request_reload("a camera that was not reachable at the start is reachable now")
        except site_config.ConfigError as e:
            log.debug("[NETRA] config check skipped: %s", e)
        except Exception:  # noqa: BLE001 - the check must never stop the counting
            log.exception("[NETRA] config check failed")
        finally:
            self.busy = False


def main(argv=None):
    args = parse_args(argv)
    logging.basicConfig(level=getattr(logging, str(args.log_level).upper(), logging.INFO), format="%(message)s",
                        stream=sys.stdout)
    import pyds                        # DeepStream Python bindings (only importable on a DeepStream machine)

    site = wait_for_netra(args) if args.netra_config else None
    app = App(args, pyds, site)
    log.info("[VERSION] netra_overhead %s: RF-DETR-Seg nano masks, Kalman-linked IDs, line counting", __version__)
    log.info("[CONFIG] %s: site %s, %d room(s), %d cameras, detector %s", app.site["path"], app.site["site_id"],
             len(app.rooms), len(app.cams), args.pgie_config)
    for rm in app.rooms:
        log.info("[CONFIG] %s %s: start occupancy %d, %s", rm.room_id, rm.name, rm.start,
                 ", ".join(f"{c.name}({c.site['door_id']}, tile {c.tag})" for c in rm.cams))

    try:
        netra_ws.start(app)
    except Exception as e:  # noqa: BLE001 - counting never depends on the NETRA output
        log.warning("[NETRA] WebSocket output not started: %s", e)

    pipeline = app.builder.build()
    loop = GLib.MainLoop()
    bus = pipeline.get_bus()
    bus.add_signal_watch()
    bus.connect("message", _bus_call, loop)
    controls = Controls(app, loop)
    controls.install()
    if args.netra_config:
        watcher = NetraWatcher(app, loop)
        watcher.install()
        netra_ws.set_reload_handler(watcher.request_reload)

    log.info("Starting pipeline...")
    pipeline.set_state(Gst.State.PLAYING)
    try:
        loop.run()
    except KeyboardInterrupt:
        log.info("Stopping...")
    finally:
        pipeline.set_state(Gst.State.NULL)
        app.finish()
        netra_ws.stop()
    if app.reload_reason:
        # start again as a new process: a clean pipeline with the new cameras (NETRA keeps the room totals)
        sys.stdout.flush()
        os.execv(sys.executable, [sys.executable, "-m", "netra_overhead"] +
                 (list(argv) if argv is not None else sys.argv[1:]))
    return 0
