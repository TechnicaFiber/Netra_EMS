"""Command-line options.

Typical runs (from the package folder):
    live, 4 cameras:   python3 -m netra_overhead --config configs/sites/overhead_4cams.json \
                           --pgie-config configs/pgie/pgie_rfdetr_seg_nano_312_b4.txt --camera-ntp
    live, 6 cameras:   ... --config configs/sites/overhead_6cams.json --pgie-config configs/pgie/..._b6.txt
    replay recordings as fast as possible, no window (accuracy tests):
                       ... --config <site with file:// urls> --replay-fast --no-display
    cameras, rooms and lines from NETRA (the installed service):
                       ... --netra-config http://127.0.0.1:3000/internal/crowd/ai-config                            --config configs/sites/overhead_6cams.json (pipeline/display settings only)                            --pgie-config configs/pgie/..._b6.txt --pgie-batch 6
"""
import argparse
import os

from .display.layout import parse_grid

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def parse_args(argv=None):
    p = argparse.ArgumentParser(prog="netra_overhead",
                                description="NETRA overhead people counter, version B (RF-DETR-Seg nano masks)")
    p.add_argument("--config", default=None,
                   help="site JSON (rooms -> doors -> cameras), see configs/sites/. With --netra-config only its "
                        "pipeline and display settings are used")
    p.add_argument("--netra-config", default=os.environ.get("NETRA_CONFIG_URL") or None, metavar="URL",
                   help="read cameras, rooms and counting lines from NETRA, e.g. "
                        "http://127.0.0.1:3000/internal/crowd/ai-config (or $NETRA_CONFIG_URL)")
    p.add_argument("--secrets", default=os.environ.get("NETRA_SECRETS", os.path.join(ROOT, "configs", "secrets.json")),
                   help="camera logins JSON (default configs/secrets.json or $NETRA_SECRETS)")
    p.add_argument("--pgie-config", required=True, help="nvinfer config of the detector, see configs/pgie/")
    p.add_argument("--pgie-batch", type=int, default=0,
                   help="detector batch if larger than the number of cameras (the ONNX has a fixed batch)")
    p.add_argument("--ai-fps", type=int, default=None,
                   help="frames per second per camera sent to the detector (default: site pipeline.ai_fps; 0 = all)")
    p.add_argument("--grid", type=parse_grid, default=None, metavar="RxC",
                   help="cameras in a grid, e.g. 2x3 (default: site display.grid, else one row)")
    p.add_argument("--camera-ntp", action="store_true",
                   help="read the camera capture time from RTSP (shows the DELAY; camera clocks must be right)")
    p.add_argument("--no-display", action="store_true", help="no window (fakesink)")
    p.add_argument("--replay-fast", action="store_true", help="file sources: process as fast as possible")
    p.add_argument("--start-occ", action="append", default=[], metavar="ROOM=N",
                   help="one-time start occupancy override, e.g. --start-occ OH=5")
    p.add_argument("--log-dir", default=os.environ.get("NETRA_LOG_DIR", "logs"),
                   help="where events.csv, crossings_*.csv and overhead/<run>/ go (default ./logs)")
    p.add_argument("--run-tag", default="", help="suffix of this run's result folders, e.g. _live4")
    p.add_argument("--person-class-id", type=int, default=0, help="class id of 'person' in the detector output")
    p.add_argument("--log-level", default=os.environ.get("NETRA_LOG_LEVEL", "INFO"))
    args = p.parse_args(argv)
    if not args.config and not args.netra_config:
        p.error("give --netra-config URL (cameras from NETRA) or --config SITE.json")
    return args
