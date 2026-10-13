# People counting on Jetson (DeepStream)

Counts people crossing a line at each door camera, adds them up per room, and
shows every camera plus the room totals on one screen.

## Run it
    ./run_site.sh                              # all rooms from config/site_config.json
    ./run_site.sh --start-occ R1=5             # Room 1 starts with 5 people (this run only)
    ./run_site.sh --config config/sites/three_cameras.json   # another camera setup
While running, type `fps 10`, `status` or `reset` and press Enter. Ctrl+C stops.

## Folders
| Folder | What is in it |
|---|---|
| `app/` | the running system: `people_counter.py` (DeepStream pipeline + counting), `site_config.py` (reads and checks the config) |
| `config/` | everything you edit: `site_config.json` (rooms, doors, cameras, lines, start occupancy), `secrets.json` (camera logins), AI model settings (`pgie_peoplenet_bN.txt`), tracker settings, `sites/` (other camera setups) |
| `tools/` | helpers: `preflight.py` (camera check), `site_line.py` (draw / flip counting lines), `sntp_server.py` (time server for the cameras), `onvif_uri.py`, `rtsp_probe.py`, `fps_summary.py` |
| `models/` | PeopleNet detector and the tracker's ReID model, with their TensorRT engines |
| `logs/` | `events.csv` (every crossing with room, door and camera ids), per-camera crossing logs, fps changes |
| `output/preflight/` | snapshots from the last camera check |
| `docs/` | how the pipeline works |
| `archive/` | not used by the running system: `legacy/` (older versions, still runnable), `backups/`, `cpu_pipeline/` (old YOLO version), `models_unused/`, `trash/` (safe to delete) |

## Common jobs
- Draw or fix a camera's line: `python3 tools/site_line.py draw camera6` (f = flip IN/OUT, s = save)
- Swap IN/OUT: `python3 tools/site_line.py flip camera6`
- List cameras: `python3 tools/site_line.py list`
- Check the config: `python3 app/site_config.py`
- Check the cameras only: `python3 tools/preflight.py --config config/site_config.json`
- Add a camera / door / room: add a block in `config/site_config.json`, then draw its line.

## Pipeline in one line
camera -> RTSP -> NVDEC decode -> leaky queue -> 8 fps limiter -> one batch of all cameras
-> PeopleNet -> NvDeepSORT tracker -> counting per camera, totals per room -> 3x4 tiled screen.
More: `docs/pipeline_explained.html`.

## Old versions
`archive/legacy/` keeps v1-v6 and their launchers (`run3.sh`, `run4.sh`, `run_rooms.sh`, `run_cam8.sh`)
with their own copies of the old config files, e.g. `archive/legacy/run3.sh`.
