r"""
netra_overhead_test.py - test videos for the OVERHEAD camera with overhead-only settings.

Runs netra_point_count.py (tracker-free two-zone counter) with the overhead settings below, and saves
every test exactly like point_results - same files, same folder naming - but in overhead_results/:

    overhead_results/<video>_<point>_zones_<model>_<HHMMSS>_<YYYY-MM-DD>/
        events.csv, passages.csv, spacetime.png, summary.txt, detections.csv, output.mp4
        settings_used.json   the overhead settings used for THIS test (no longer overwritten)
        run_info.json        command line, all options, timing, versions, file checksums
    overhead_results/results.csv / results.md   one row per test (summary lines + folder name)

netra_settings.py is NOT modified: the settings below are changed in memory for this run only, so
feet / centre / head tests keep their own values.

Usage (same options as netra_point_count.py, plus --videos for several videos):
    python netra_overhead_test.py --source test48.mp4 --true-in 6 --true-out 6 --show --model LibreYOLOXs.pt
    python netra_overhead_test.py --videos test47.mp4 test48.mp4 --model LibreYOLOXs.pt --point bottom_center
    python netra_overhead_test.py --source test48.mp4 --model LibreYOLOXs.pt --no-video
    python netra_overhead_test.py --camera camera57 --logic link --model LibreYOLOXs.pt     (LIVE, q = stop)
Test videos live in overhead_test/:
    python netra_overhead_test.py --folder --logic link --model LibreYOLOXs.pt      (EVERY video in overhead_test)
    python netra_overhead_test.py --source test48.mp4 ...                          (found in overhead_test too)
    overhead_test/truth.csv (optional):   video,true_in,true_out    e.g.  test48,6,6
Google Drive (ONLY when you add --drive): the test's output VIDEO is copied, nothing else.
    --drive                       -> G:\My Drive\Camera_Angle\Overhead\<video>\<test folder>.mp4
    --drive "G:\My Drive\X"       -> G:\My Drive\X\<video>\<test folder>.mp4
    --drive "G:\My Drive\X\a.mp4" -> exactly that file (one video only)
Without --drive everything stays in overhead_results/.
Defaults for overhead tests: --point center (the box centre; the feet point flips between feet and head
from straight above), and output.mp4 is saved (use --no-video to skip it).
--true-in / --true-out apply to every video given; for several videos with different truths, run them
one at a time.
"""

import csv
import datetime
import glob
import hashlib
import json
import os
import platform
import re
import shutil
import sys
import time
import traceback
from dataclasses import asdict

import netra_settings as S

# =============================================================================
# OVERHEAD-ONLY SETTINGS - edit these. Anything not listed keeps its value
# from netra_settings.py. Set a value to None to keep the netra_settings one.
# =============================================================================

# Detector
CONFIDENCE_THRESHOLD = None     # e.g. 0.25 (netra_settings default 0.30)
NMS_IOU_THRESHOLD = 0.6         # was 0.4: keep overlapping people (queues) as separate boxes

# Duplicate-track suppression
DUPLICATE_IOU_THRESHOLD = 0.75      # was 0.60: only suppress near-identical boxes
DUPLICATE_FEET_DISTANCE = 0.05      # was 0.08: and only when their points almost coincide

# Overhead mode (these only matter in overhead mode anyway)
RELINK_PERSON_WIDTHS = 1.0      # was 1.5: don't join a newcomer to the person who just left
RELINK_SECONDS = None           # e.g. 1.0
BAND_PERSON_FRAC = None         # e.g. 0.25
TRACK_ACTIVATION = None         # e.g. 0.35  (start tracks from weaker overhead detections)
LOST_TRACK_BUFFER = None        # e.g. 60
END_DECISION = None             # True / False - track-end decision on/off

RESULTS_DIR = "overhead_results"
DEFAULT_POINT = "center"        # used when --point is not given
VIDEO_DIR = "overhead_test"     # test videos: --folder tests all of them; --source NAME is also looked up here
DRIVE_DIR = r"G:\My Drive\Camera_Angle\Overhead"   # ONLY with --drive: output video copied to DRIVE_DIR\<video>\
TRUTH_FILE = "truth.csv"        # optional, in VIDEO_DIR: video,true_in,true_out  (used when --true-in/out not given)
VIDEO_EXT = (".mp4", ".avi", ".mkv", ".mov")

# =============================================================================
# NOTE: netra_point_count.py has no tracker, so the duplicate-track and overhead-mode (relink, track)
# settings above do not change its counts; the detector settings (confidence, NMS) do. They are all
# applied and saved anyway, so settings_used.json always shows the complete picture.


def apply_overrides():
    """Change the shared settings for THIS run only (in memory)."""
    changed = {}

    def put(obj, attr, value, label):
        if value is None:
            return
        old = getattr(obj, attr)
        setattr(obj, attr, value)
        changed[label] = f"{old} -> {value}"

    put(S, "CONFIDENCE_THRESHOLD", CONFIDENCE_THRESHOLD, "detector confidence")
    put(S, "NMS_IOU_THRESHOLD", NMS_IOU_THRESHOLD, "detector NMS IoU")
    put(S.DUPLICATE, "iou_threshold", DUPLICATE_IOU_THRESHOLD, "duplicate IoU")
    put(S.DUPLICATE, "feet_distance_frac", DUPLICATE_FEET_DISTANCE, "duplicate point distance")
    put(S.OVERHEAD, "relink_person_widths", RELINK_PERSON_WIDTHS, "relink distance (person widths)")
    put(S.OVERHEAD, "relink_seconds", RELINK_SECONDS, "relink time (s)")
    put(S.OVERHEAD, "band_person_frac", BAND_PERSON_FRAC, "band (person widths)")
    put(S.OVERHEAD, "track_activation_threshold", TRACK_ACTIVATION, "track start confidence")
    put(S.OVERHEAD, "lost_track_buffer", LOST_TRACK_BUFFER, "lost-track memory (frames)")
    put(S.OVERHEAD, "end_decision", END_DECISION, "track-end decision")
    return changed


# ---------------------------------------------------------------------------------------------- #
def take_flag(args, name):
    return (name in args), [a for a in args if a != name]


def take_list(args, name):
    if name not in args:
        return [], args
    i = args.index(name)
    j = i + 1
    while j < len(args) and not args[j].startswith("--"):
        j += 1
    return args[i + 1:j], args[:i] + args[j:]


def option_value(args, name):
    if name in args:
        i = args.index(name)
        if i + 1 < len(args) and not args[i + 1].startswith("--"):
            return args[i + 1]
    return None


def sha256(path):
    try:
        h = hashlib.sha256()
        with open(path, "rb") as f:
            for chunk in iter(lambda: f.read(1 << 20), b""):
                h.update(chunk)
        return h.hexdigest()[:16]
    except OSError:
        return None


def pkg_version(name):
    try:
        from importlib.metadata import version
        return version(name)
    except Exception:  # noqa: BLE001
        return None


def existing_folders():
    return {d for d in glob.glob(os.path.join(RESULTS_DIR, "*")) if os.path.isdir(d)}


def read_summary(out_dir):
    p = os.path.join(out_dir, "summary.txt")
    if not os.path.exists(p):
        return {}, []
    with open(p, encoding="utf-8", errors="replace") as f:
        lines = [ln.rstrip("\n") for ln in f]
    text = "\n".join(lines)
    info = {}
    for key, pat in (("source", r"source:\s*(\S+)"), ("point", r"point:\s*(\S+)"), ("model", r"model:\s*(\S+)"),
                     ("frames", r"frames:\s*(\d+)"), ("counted_in", r"counted:\s*IN\s*(\d+)"),
                     ("counted_out", r"counted:.*OUT\s*(\d+)"), ("true_in", r"truth:\s*IN\s*(\d+)"),
                     ("true_out", r"truth:.*OUT\s*(\d+)"), ("errors", r"errors\s*(\d+)"),
                     ("accuracy", r"accuracy\s*(\d+%)"), ("passages", r"passages:\s*(.+)"),
                     ("zones", r"zones:\s*(.+)")):
        m = re.search(pat, text)
        info[key] = m.group(1).strip() if m else ""
    return info, lines


def update_master_table(row):
    master = os.path.join(RESULTS_DIR, "results.csv")
    rows = []
    if os.path.exists(master):
        with open(master, newline="", encoding="utf-8") as f:
            rows = list(csv.DictReader(f))
    rows.append(row)
    fields = []
    for r in rows:
        for k in r:
            if k not in fields:
                fields.append(k)
    tmp = master + ".tmp"
    with open(tmp, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore")
        w.writeheader()
        for r in rows:
            w.writerow({k: r.get(k, "") for k in fields})
    os.replace(tmp, master)
    with open(os.path.join(RESULTS_DIR, "results.md"), "w", encoding="utf-8") as f:
        f.write("# Overhead tests (one row per test; files in each folder)\n\n")
        f.write("| " + " | ".join(fields) + " |\n|" + "|".join("---" for _ in fields) + "|\n")
        for r in rows:
            f.write("| " + " | ".join(str(r.get(k, "")).replace("|", "/") for k in fields) + " |\n")


def load_truth():
    """{video stem: (true_in, true_out)} from VIDEO_DIR/TRUTH_FILE, or {}."""
    p = os.path.join(VIDEO_DIR, TRUTH_FILE)
    out = {}
    if os.path.exists(p):
        with open(p, newline="", encoding="utf-8-sig") as f:
            for r in csv.DictReader(f):
                try:
                    name = os.path.splitext(os.path.basename(r["video"].strip()))[0]
                    out[name] = (int(r["true_in"]), int(r["true_out"]))
                except (KeyError, ValueError):
                    print(f"   [WARN] {p}: skipped row {r}")
    return out


def resolve_video(v):
    """A video path as given, or the same name inside VIDEO_DIR."""
    if os.path.exists(v):
        return v
    alt = os.path.join(VIDEO_DIR, v)
    if os.path.exists(alt):
        return alt
    if not os.path.splitext(v)[1]:
        for ext in VIDEO_EXT:
            if os.path.exists(alt + ext):
                return alt + ext
    return v                                   # netra_point_count.py reports it if it really is missing


def copy_to_drive(out_dir, drive_dir):
    """Copy ONLY the test's output.mp4 to drive_dir/<video>/<test folder>.mp4
    (or to drive_dir itself if it ends in .mp4). Returns the copy's path or None."""
    if not drive_dir:
        return None
    src = os.path.join(out_dir, "output.mp4")
    if not os.path.exists(src):
        print("    [WARN] --drive: this test has no output.mp4 (was --no-video used?) - nothing copied")
        return None
    root = os.path.splitdrive(os.path.abspath(drive_dir))[0]
    if root and not os.path.isdir(root + os.sep):
        print(f"    [WARN] Google Drive not found ({drive_dir}) - video kept only in {out_dir}")
        return None
    name = os.path.basename(out_dir.rstrip("\\/"))
    summ, _ = read_summary(out_dir)
    video = summ.get("source") or name.split("_")[0]
    if drive_dir.lower().endswith(".mp4"):
        dest = drive_dir
    else:
        dest = os.path.join(drive_dir, video, name + ".mp4")
    try:
        os.makedirs(os.path.dirname(os.path.abspath(dest)), exist_ok=True)
        shutil.copyfile(src, dest)
        print(f"    output video copied to Google Drive: {dest}")
        return dest
    except OSError as e:
        print(f"    [WARN] copy to Google Drive failed ({e}) - video kept in {out_dir}")
        return None


# ---------------------------------------------------------------------------------------------- #
def run_one(P, source, pass_args, settings_snapshot, changed, argv_full, camera=None):
    args = ([camera] if camera else ["--source", source]) + pass_args
    source = camera or source
    print(f"\n=== overhead test: {source}")
    print(f"    netra_point_count.py {' '.join(args)}")
    started = time.time()
    before = existing_folders()                  # a failed test may only claim a folder created during it
    status, error, out_dir = "ok", None, None
    try:
        out_dir = P.main(args)
    except SystemExit as e:
        if e.code not in (None, 0):
            status, error = "failed", str(e.code)
            print(f"    [ERROR] {e.code}")
    except KeyboardInterrupt:
        status, error = "stopped", "KeyboardInterrupt"
    except Exception:  # noqa: BLE001
        status, error = "failed", traceback.format_exc()
        print(error)
    seconds = round(time.time() - started, 1)

    if out_dir is None:                          # failed part-way: the folder it created, if any
        new = sorted(existing_folders() - before, key=os.path.getmtime)
        out_dir = new[-1] if new else None
    if out_dir is None:
        print(f"    nothing saved ({status})")
        return status, None

    with open(os.path.join(out_dir, "settings_used.json"), "w") as f:
        json.dump(settings_snapshot, f, indent=2)
    summ, _lines = read_summary(out_dir)
    info = {
        "status": status,
        "error": error,
        "started": datetime.datetime.fromtimestamp(started).strftime("%Y-%m-%d %H:%M:%S"),
        "seconds": seconds,
        "command_line": " ".join(argv_full),
        "options_passed_to_netra_point_count": args,
        "video": os.path.abspath(source) if os.path.exists(source) else source,
        "video_checksum": sha256(source) if os.path.exists(source) else None,
        "summary": summ,
        "overhead_settings_changed": changed,
        "code_checksums": {n: sha256(n) for n in ("netra_point_count.py", "netra_settings.py", "netra_core.py",
                                                   "netra_flow_count.py", os.path.basename(__file__))},
        "versions": {"python": platform.python_version(), "libreyolo": pkg_version("libreyolo"),
                     "ultralytics": pkg_version("ultralytics"), "torch": pkg_version("torch"),
                     "opencv": pkg_version("opencv-python")},
        "computer": platform.node(),
    }
    with open(os.path.join(out_dir, "run_info.json"), "w") as f:
        json.dump(info, f, indent=2)

    if status != "ok":
        failed_dir = out_dir.rstrip("\\/") + f"_{status.upper()}"
        try:
            os.rename(out_dir, failed_dir)
            out_dir = failed_dir
        except OSError:
            pass
    else:
        update_master_table({
            "folder": os.path.basename(out_dir), "video": summ.get("source", ""), "point": summ.get("point", ""),
            "model": summ.get("model", ""), "in": summ.get("counted_in", ""), "out": summ.get("counted_out", ""),
            "true_in": summ.get("true_in", ""), "true_out": summ.get("true_out", ""),
            "errors": summ.get("errors", ""), "accuracy": summ.get("accuracy", ""),
            "passages": summ.get("passages", ""), "frames": summ.get("frames", ""), "seconds": seconds,
            "changed_settings": "; ".join(f"{k}: {v}" for k, v in changed.items()),
        })
    print(f"    saved: {out_dir}  ({status}, {seconds}s)")
    return status, out_dir


def main():
    changed = apply_overrides()
    print("Overhead test - settings changed for this run only (netra_settings.py untouched):")
    for k, v in changed.items():
        print(f"   {k}: {v}")
    if not changed:
        print("   (none - using netra_settings.py values)")
    settings_snapshot = {
        "changed_for_overhead_test": changed,
        "detector": {"CONFIDENCE_THRESHOLD": getattr(S, "CONFIDENCE_THRESHOLD", None),
                     "NMS_IOU_THRESHOLD": getattr(S, "NMS_IOU_THRESHOLD", None),
                     "MODEL": getattr(S, "MODEL", None)},
        "duplicate": asdict(S.DUPLICATE),
        "overhead": asdict(S.OVERHEAD),
        "counting": asdict(S.COUNTING),
    }

    import netra_point_count as P
    P.RESULTS_DIR = RESULTS_DIR
    os.makedirs(RESULTS_DIR, exist_ok=True)

    argv_full = list(sys.argv)
    args = sys.argv[1:]
    if "-h" in args or "--help" in args:
        print(__doc__)
        P.main(["--help"])
        return

    no_video, args = take_flag(args, "--no-video")
    _, args = take_flag(args, "--no-drive")              # old option: copying is off by default now
    drive_dir = None
    if "--drive" in args:                                  # --drive            -> DRIVE_DIR
        i = args.index("--drive")                          # --drive "G:\..."   -> that folder (or .mp4 file)
        if i + 1 < len(args) and not args[i + 1].startswith("--"):
            drive_dir, args = args[i + 1], args[:i] + args[i + 2:]
        else:
            drive_dir, args = DRIVE_DIR, args[:i] + args[i + 1:]
    use_folder = "--folder" in args
    if use_folder:
        i = args.index("--folder")
        if i + 1 < len(args) and not args[i + 1].startswith("--"):
            globals()["VIDEO_DIR"] = args[i + 1]
            args = args[:i] + args[i + 2:]
        else:
            args = args[:i] + args[i + 1:]
    camera = option_value(args, "--camera")
    if camera:
        i = args.index("--camera")
        args = args[:i] + args[i + 2:]
    _, args = take_flag(args, "--output")            # video is saved by default (netra_point_count --output)
    videos, args = take_list(args, "--videos")
    src = option_value(args, "--source")
    if src:
        videos.append(src)
        i = args.index("--source")
        args = args[:i] + args[i + 2:]
    for old in ("--tilts", "--only"):                 # options of netra_angle_test.py, not used here
        vals, args = take_list(args, old)
        if vals or old in sys.argv[1:]:
            print(f"   ({old} ignored: not an option of netra_point_count.py)")
    if use_folder:
        found = sorted(os.path.join(VIDEO_DIR, n) for n in os.listdir(VIDEO_DIR)
                       if n.lower().endswith(VIDEO_EXT)) if os.path.isdir(VIDEO_DIR) else []
        if not found:
            sys.exit(f"[ERROR] no videos found in {VIDEO_DIR}")
        videos += found
        print(f"   {len(found)} videos in {VIDEO_DIR}: {', '.join(os.path.basename(v) for v in found)}")
    videos = [resolve_video(v) for v in videos]
    if camera and videos:
        sys.exit("[ERROR] give either --camera NAME (live) or a video, not both")
    if not videos and not camera:
        sys.exit("[ERROR] give a video: --source test48.mp4  (or --videos test47.mp4 test48.mp4, "
                 "or --camera NAME for a live test)")
    if "--point" not in args:
        args += ["--point", DEFAULT_POINT]
    if not no_video:
        args += ["--output"]

    truth = load_truth()
    user_truth = "--true-in" in args or "--true-out" in args
    if truth and not user_truth:
        print(f"   truth counts from {os.path.join(VIDEO_DIR, TRUTH_FILE)} ({len(truth)} videos)")
    print(f"   Google Drive: {('output video -> ' + drive_dir) if drive_dir else 'off (add --drive to copy the output video)'}")
    if drive_dir and "--output" not in args:
        print("   [WARN] --drive with --no-video: there is no output video to copy")
    if drive_dir and drive_dir.lower().endswith(".mp4") and len(videos) > 1:
        sys.exit("[ERROR] --drive <file>.mp4 works with one video; give a folder for several videos")

    def args_for(v):
        stem = os.path.splitext(os.path.basename(v))[0]
        if not user_truth and stem in truth:
            return args + ["--true-in", str(truth[stem][0]), "--true-out", str(truth[stem][1])]
        if not user_truth and len(videos) > 1:
            print(f"   [NOTE] no truth for {stem} in {TRUTH_FILE}: tested without accuracy")
        return args

    results = []
    if camera:
        print(f"LIVE test on camera '{camera}': press q in the video window to stop and save "
              f"(Ctrl+C loses the counts). The PDF is only made for video files.")
        if "--show" not in args:
            args += ["--show"]
        st, od = run_one(P, None, args, settings_snapshot, changed, argv_full, camera)
        results.append((camera, st, copy_to_drive(od, drive_dir) if od else None))
    for v in videos:
        st, od = run_one(P, v, args_for(v), settings_snapshot, changed, argv_full)
        results.append((v, st, copy_to_drive(od, drive_dir) if od else None))
        if st == "stopped":
            break
    print("\n=== done ===")
    for v, st, drive_copy in results:
        print(f"   {v}: {st}" + (f"   (Drive: {drive_copy})" if drive_copy else ""))
    print(f"   all tests: {os.path.join(RESULTS_DIR, 'results.md')}")


if __name__ == "__main__":
    main()