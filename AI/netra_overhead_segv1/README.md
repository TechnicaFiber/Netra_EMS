# NETRA overhead people counter — version B

This program counts people walking IN and OUT through doors, using cameras mounted straight overhead. It runs on an NVIDIA Jetson with DeepStream.

- **Detector:** RF-DETR-Seg **nano**. It is a segmentation model, so it finds a mask for every person. It runs as TensorRT FP16.
- **Counting:** each person is only their mask. The counting point is the mask's centre. Each mask gets a person ID from a Kalman filter, and the person is counted when that ID crosses a line drawn on the picture.
- **Output:** IN / OUT per camera and occupancy per room. These go on screen, into CSV files, and to the NETRA backend over a WebSocket (port 8600).

This package is the cleaned-up, modular form of **version B** of the research pipeline. That is `first_v1/app/people_counter_v1.py` run with the version-B switches. The counting gives the same results: see "Equivalence test" below and `docs/VERSION_B.md`.

---

## 1. Requirements

| | Tested with |
|---|---|
| Hardware | Jetson Orin NX 16 GB, power mode MAXN |
| OS / JetPack | Ubuntu 22.04, L4T R36.5 (JetPack 6) |
| CUDA / TensorRT | 12.6 / 10.3.0.30 |
| DeepStream | 7.1 |
| Python | 3.10, with `pyds` 1.2.0, `gi` (PyGObject), numpy 1.26, opencv, websockets |
| Cameras | RTSP, H.265 1920×1080 25 fps (CP Plus), RTSP over TCP |

Speed measured on the Orin NX (live, display on, no recording):

| Cameras | AI fps | GPU (average) | Result |
|---|---|---|---|
| 4 | 15 | ~66–68 % | steady 15 fps, delay flat |
| 6 | 10 | ~63 % | steady 10 fps |
| 6 | 12 | ~76–79 % | steady 12 fps, delay flat (~0.6–1.5 s) |
| 6 | 15 | over the limit | the delay grows: don't use |

**Rule:** the AI fps must stay at or below what the GPU can process. Otherwise the backlog builds up before the decoder and the delay grows without limit.

## 2. Folder structure

```
netra_overhead/            the program (python3 -m netra_overhead)
  app.py                   start-up, main loop, shutdown
  cli.py                   command-line options
  settings.py              ALL fixed numbers of version B (counting, Kalman, display, pipeline)
  site_config.py           reads configs/sites/*.json + configs/secrets.json
  cameras.py               per-camera / per-room numbers, crossings logs
  pipeline.py              DeepStream pipeline
  probes.py                pad probes: counting, overlay, tables
  controls.py              reset button, terminal commands, ai_fps.txt, signals
  netra_ws.py              WebSocket output to the NETRA backend
  system_stats.py          GPU / CPU / temperature for the screen
  counting/                mask -> person, Kalman link, line counter, result files
  display/                 layout + drawing
vendor/overhead_logic/     teammate's LinkLineCounter code, copied UNCHANGED (do not edit)
configs/sites/             site configs (rooms, doors, cameras, lines) - no passwords
configs/pgie/              detector (nvinfer) configs, batch 4 and batch 6
configs/secrets.example.json   template for configs/secrets.json (camera logins, NOT in git)
parser/                    C++ mask reader for nvinfer (make -C parser)
models/rfdetr_seg_nano/    ONNX + TensorRT engine (NOT in git, see models/README.md)
tools/                     reset button window, model export, run comparison
tests/                     unit tests of the counting logic
docker/                    Dockerfile + docker-compose.yml (starting point, not tested yet)
docs/VERSION_B.md          what version B is, mapping from the research switches
```

## 3. Setup on a Jetson (no Docker)

```bash
# 1. DeepStream 7.1 + pyds 1.2.0 + python3-gi installed (as on the test Jetson)
pip3 install -r requirements.txt
# 2. build the mask reader
make -C parser
# 3. model files into models/rfdetr_seg_nano/  (see models/README.md)
# 4. camera logins
cp configs/secrets.example.json configs/secrets.json   # fill in user / password; never commit it
# 5. check the lines / IPs in configs/sites/overhead_4cams.json
./run.sh                                               # 4 cameras, AI 15, window on the Jetson screen
```

On the first start without a `.engine` file, DeepStream builds the TensorRT engine. That takes 3–5 minutes. An engine only works on the GPU and TensorRT version it was built with.

## 4. Running

```bash
# 4 cameras, live (site pipeline.ai_fps = 15)
python3 -m netra_overhead --config configs/sites/overhead_4cams.json \
    --pgie-config configs/pgie/pgie_rfdetr_seg_nano_312_b4.txt --camera-ntp

# 6 cameras, live, grid layout 2x3, AI 12
python3 -m netra_overhead --config configs/sites/overhead_6cams.json \
    --pgie-config configs/pgie/pgie_rfdetr_seg_nano_312_b6.txt --ai-fps 12 --grid 2x3 --camera-ntp

# replay recordings (site config with "rtsp_url": "file:///abs/path/x.mkv"), every frame, no window
python3 -m netra_overhead --config my_replay.json --pgie-config configs/pgie/pgie_rfdetr_seg_nano_312_b4.txt \
    --replay-fast --no-display --run-tag _replay
```

| Option | Meaning |
|---|---|
| `--ai-fps N` | frames per second per camera sent to the detector (default: `pipeline.ai_fps` of the site config) |
| `--grid RxC` | cameras in a grid (`display.grid` in the site config does the same) |
| `--camera-ntp` | read the camera capture time (shows the DELAY column; camera clocks must be synced by NTP) |
| `--no-display` | no window |
| `--log-dir DIR` | output folder (default `./logs`) |
| `--run-tag _x` | suffix of the per-run result folders |
| `--start-occ OH=5` | start occupancy of a room for this run |
| `--pgie-batch N` | detector batch when there are fewer cameras than the ONNX's fixed batch (e.g. 3 cameras with the batch-4 model: `--pgie-batch 4`) |

**Live controls:**
- **RESET COUNTS window** (top right of the screen): resets every camera's IN / OUT.
- **Terminal:** `fps 12`, `fps 0`, `reset`, `status`, then Enter.
- **File:** `echo 12 > ai_fps.txt` changes the AI fps.
- **Stop cleanly:** Ctrl+C, `kill -TERM <pid>` or `docker stop`. The result files are written on stop.

Environment variables:
- `NETRA_WS=0` switches the NETRA output off.
- `NETRA_WS_PORT` (default 8600) and `AI_VIDEO_INTERNAL_TOKEN` (header `x-ai-video-token`) configure it.
- `RESET_BUTTON=0` disables the reset window.
- `NETRA_SECRETS` is the path to the secrets file.

## 5. Output

| File | Content |
|---|---|
| `logs/events.csv` | one row per crossing: time, room / door / camera ids, direction, room totals + occupancy |
| `logs/crossings_<camera>.csv` | one row per crossing of that camera |
| `logs/resets.csv`, `logs/fps_changes.csv` | every reset (counts before it) / AI fps change |
| `logs/overhead/<stamp>_<camera>_link<tag>/` | per run and camera: `detections.csv` (every mask per frame: centroid, size, area, confidence, side, ID), `events.csv` (every count with video time), `passages.csv` (counted + not counted near the line, with reason), `paths.png`, `summary.txt` |
| WebSocket `ws://<jetson>:8600/ws` | `hello`, then `counts` every second (per camera: camera_ip, name, active, fps, in, out, epoch); accepts `reset_counts` |

The screen numbers, NETRA and `crossings_*.csv` are reset by the RESET button. The per-run `overhead/` files always hold the whole run.

## 6. Site config

See the docstring of `netra_overhead/site_config.py`.

- Lines are fractions of the picture (0..1).
- Crossing from the line's "neg" side to its "pos" side is **IN**. With the line drawn left to right, walking up the picture is IN.
- `"invert": true` flips IN and OUT for that camera.
- Passwords are never in the site file. A camera names a login profile (`"login": "cpplus_new"`), and the profile lives in `configs/secrets.json`.

## 7. Docker (status: written, NOT built or tested yet)

```bash
docker build -f docker/Dockerfile -t netra-overhead:B .
xhost +local:                                  # allow the container to open a window on the Jetson screen
docker compose -f docker/docker-compose.yml up
```

The image is based on `nvcr.io/nvidia/deepstream:7.1-triton-multiarch` and installs the pyds 1.2.0 wheel. It also builds the parser.

These are mounted into the container, not copied into it:
- the models folder
- `configs/secrets.json`
- the site configs
- `logs/`

Points to check when building it:
- the pyds wheel URL / asset name for DeepStream 7.1 aarch64
- `--runtime nvidia` on the Jetson
- that the engine is built once and kept in the mounted models folder

## 8. Tests

```bash
python3 -m pytest tests/              # counting logic with synthetic masks (no GPU needed)
python3 tools/compare_events.py "logs/overhead/<stampA>_*_link<tagA>" "<other>/logs/overhead/<stampB>_*_link<tagB>"
```

**Equivalence test:** replay the same recordings with this package and with the research pipeline (version-B switches), then compare `events.csv` camera by camera. The result of the test done on 20 Nov 2026 is in `docs/VERSION_B.md`.

## 9. Known limits (from the live tests)

- Most misses happen when the **detector gives no mask** while a person crosses. Typical cases: top view, dark hair or clothes on the speckled floor, queues, IR at night. The counting logic cannot fix a missing mask. The real fix is a detector fine-tuned on top-view pictures (the licence must allow commercial use).
- **Two people walking very close** can become one mask, so one of them is missed.
- Counts are "system counts". Accuracy is only known where people's crossings were counted by hand.
