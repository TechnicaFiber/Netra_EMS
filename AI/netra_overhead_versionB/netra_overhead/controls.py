"""Live controls - change things without restarting the pipeline.

    RESET COUNTS window   tools/reset_button.py (small GTK window, top right); it writes <log_dir>/reset_request.txt,
                          checked every 0.5 s. Every reset is logged in <log_dir>/resets.csv first.
    terminal (stdin)      fps <N> | fps 0 (no limit) | reset | status   then Enter
    ai_fps.txt            write a number into ./ai_fps.txt to change the AI fps (checked every 2 s)
    signals               SIGTERM / SIGINT (pkill, Ctrl+C, docker stop) stop the pipeline CLEANLY: the pipeline
                          goes to NULL (RTSP TEARDOWN to the cameras) and the result files are written.
"""
import atexit
import csv
import logging
import os
import signal
import subprocess
import sys
import time

from gi.repository import GLib

log = logging.getLogger(__name__)

PACKAGE_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FPS_FILE = "ai_fps.txt"


def _hms(t):
    return time.strftime("%H:%M:%S", time.localtime(t)) + f".{int((t % 1) * 1000):03d}"


class Controls:
    def __init__(self, app, loop):
        self.app, self.loop = app, loop
        self.reset_file = os.path.join(app.log_dir, "reset_request.txt")
        self._reset_mtime = self._mtime(self.reset_file)       # an old request file is not acted on
        self._fps_mtime = self._mtime(FPS_FILE)

    @staticmethod
    def _mtime(path):
        try:
            return os.path.getmtime(path)
        except OSError:
            return None

    def install(self):
        """Signals, stdin, file watchers and the RESET COUNTS window."""
        for sig in (signal.SIGTERM, signal.SIGINT):
            GLib.unix_signal_add(GLib.PRIORITY_DEFAULT, sig, self._on_signal, sig)
        if sys.stdin is not None and sys.stdin.isatty():
            GLib.io_add_watch(sys.stdin, GLib.IO_IN, self._on_stdin)
            log.info(">>> Live control: type  fps 15  |  fps 0 (full)  |  reset  |  status   then Enter")
        GLib.timeout_add_seconds(2, self._check_fps_file)
        GLib.timeout_add(500, self._check_reset_file)
        self._open_reset_button()

    def _on_signal(self, sig):
        log.info("Stopping (%s)...", signal.Signals(sig).name)
        self.loop.quit()
        return False

    # ------------------------------------------------------------------------------------------- reset
    def reset_counts(self, source="terminal"):
        app = self.app
        try:
            now = time.time()
            path = os.path.join(app.log_dir, "resets.csv")
            new = not os.path.exists(path)
            r_in, r_out = sum(c.count_in for c in app.cams), sum(c.count_out for c in app.cams)
            with open(path, "a", newline="") as fh:
                w = csv.writer(fh)
                if new:
                    w.writerow(["time", "camera", "in_before", "out_before", "room_in_before", "room_out_before"])
                for c in app.cams:
                    w.writerow([_hms(now), c.name, c.count_in, c.count_out, r_in, r_out])
            log.info("[RESET] %s counts before reset (%s): %s", _hms(now), source,
                     ", ".join(f"{c.name} IN={c.count_in} OUT={c.count_out}" for c in app.cams))
        except Exception as e:  # noqa: BLE001 - the reset itself still happens
            log.warning("[RESET] could not log the reset (counts are still reset): %s", e)
        for c in app.cams:
            c.reset()
        log.info(">>> Counts reset to 0 for all cameras")

    def _check_reset_file(self):
        m = self._mtime(self.reset_file)
        if m is not None and m != self._reset_mtime:
            self._reset_mtime = m
            self.reset_counts("button")
        return True

    def _open_reset_button(self):
        if self.app.args.no_display or os.environ.get("RESET_BUTTON", "1") == "0":
            log.info("[RESET] no button window - reset by typing  reset , or:  date +%%s > %s", self.reset_file)
            return
        btn = os.path.join(PACKAGE_ROOT, "tools", "reset_button.py")
        try:
            p = subprocess.Popen([sys.executable, btn, "--file", self.reset_file, "--parent", str(os.getpid())])
            atexit.register(lambda: p.poll() is None and p.terminate())
            log.info("[RESET] RESET COUNTS button opened (top right of the screen)")
        except Exception as e:  # noqa: BLE001
            log.warning("[RESET] could not open the button (%s) - type  reset  instead", e)

    # ------------------------------------------------------------------------------------------- fps
    def set_ai_fps(self, fps, source="terminal"):
        fps = max(0, int(fps))
        self.app.builder.set_ai_fps(fps)
        self.app.ai_fps = fps
        path = os.path.join(self.app.log_dir, "fps_changes.csv")
        new = not os.path.exists(path)
        with open(path, "a", newline="") as fh:
            w = csv.writer(fh)
            if new:
                w.writerow(["timestamp", "ai_fps", "source"])
            w.writerow([f"{time.time():.3f}", fps if fps > 0 else "full", source])
        log.info(">>> AI FPS set to %s for all cameras (%s)", fps if fps > 0 else "full", source)

    def _check_fps_file(self):
        m = self._mtime(FPS_FILE)
        if m is not None and m != self._fps_mtime:
            self._fps_mtime = m
            try:
                with open(FPS_FILE) as fh:
                    self.set_ai_fps(fh.read().strip(), source=FPS_FILE)
            except ValueError:
                log.warning(">>> %s must contain just a number, e.g. 15", FPS_FILE)
        return True

    # ------------------------------------------------------------------------------------------- stdin
    def _on_stdin(self, source, condition):
        line = sys.stdin.readline()
        if not line:
            return False
        parts = line.strip().lower().split()
        if not parts:
            return True
        try:
            if parts[0] == "fps" and len(parts) == 2:
                self.set_ai_fps(parts[1])
            elif parts[0] == "reset":
                self.reset_counts()
            elif parts[0] == "status":
                self.app.print_status()
            else:
                log.info(">>> commands: fps <N> | fps 0 | reset | status")
        except ValueError:
            log.info(">>> usage: fps 15")
        return True
