"""GPU load, CPU load and GPU temperature for the on-screen table (Jetson sysfs / procfs).

A background thread samples every second: GPU % = average of 10 readings of the GPU load file (0..1000),
CPU % = all cores from /proc/stat, temperature = the thermal zone whose type starts with "gpu".
Missing files are shown as n/a; the sampler never raises.
"""
import logging
import os
import threading
import time

log = logging.getLogger(__name__)

GPU_LOAD_FILES = ("/sys/devices/platform/17000000.gpu/load",
                  "/sys/devices/platform/bus@0/17000000.gpu/load",
                  "/sys/devices/gpu.0/load")


class SystemStats:
    def __init__(self):
        self._lock = threading.Lock()
        self._v = {"gpu": None, "cpu": None, "temp": None}
        self._started = False

    def start(self):
        """Start the sampler thread once (called on the first drawn frame)."""
        if not self._started:
            self._started = True
            threading.Thread(target=self._loop, name="system-stats", daemon=True).start()

    def snapshot(self):
        with self._lock:
            return dict(self._v)

    def _loop(self):
        gp = next((p for p in GPU_LOAD_FILES if os.path.exists(p)), None)
        if gp is None:
            log.warning("[STATS] GPU load file not found - GPU %% shown as n/a")
        tz = _gpu_thermal_zone()

        def cpu_now():
            with open("/proc/stat") as fh:
                v = [int(x) for x in fh.readline().split()[1:]]
            return sum(v), v[3] + (v[4] if len(v) > 4 else 0)

        t0, i0 = cpu_now()
        while True:
            g = []
            for _ in range(10):
                if gp:
                    try:
                        with open(gp) as fh:
                            g.append(int(fh.read().strip()) / 10.0)       # 0..1000 -> %
                    except Exception:  # noqa: BLE001
                        pass
                time.sleep(0.1)
            t1, i1 = cpu_now()
            temp = None
            if tz:
                try:
                    with open(tz) as fh:
                        temp = int(fh.read().strip()) / 1000.0
                except Exception:  # noqa: BLE001
                    temp = None
            with self._lock:
                self._v["cpu"] = 100.0 * (1.0 - (i1 - i0) / max(1, t1 - t0))
                self._v["gpu"] = sum(g) / len(g) if g else None
                if temp is not None:
                    self._v["temp"] = temp
            t0, i0 = t1, i1


def _gpu_thermal_zone():
    try:
        for d in sorted(os.listdir("/sys/devices/virtual/thermal")):
            if d.startswith("thermal_zone"):
                with open(f"/sys/devices/virtual/thermal/{d}/type") as fh:
                    if fh.read().strip().lower().startswith("gpu"):
                        return f"/sys/devices/virtual/thermal/{d}/temp"
    except Exception:  # noqa: BLE001
        return None
    return None
