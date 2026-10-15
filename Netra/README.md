# NETRA (Jetson)

Two folders here (backend and frontend). The AI program lives next to them, outside this folder:

| Folder | What it is |
|---|---|
| `backend/` | the NETRA backend (Node / Express, port 3000) and its database access. Also holds `logs/` and `temperature_backups/`. Crowd counting lives in `backend/src/crowdCounting/`. |
| `frontend/` | the NETRA web app (Angular, dev server on port 4200). |
| `~/Desktop/ai-video-layer_2/` | the **AI program** (Siddhika's people counter, run for NETRA: her grid window + the NETRA output). It is outside this folder on purpose. `~/Desktop/ai-video-layer/` is her original and is not touched. |

## Start and stop

```
./netra.sh start        # backend + frontend
./netra.sh stop
./netra.sh restart
./netra.sh status
```
The AI program is separate and runs by itself (24x7 if you want):
```
systemctl --user start|stop|restart|status netra-ai      # runs ~/Desktop/ai-video-layer_2/run_netra.sh
~/Desktop/ai-video-layer_2/run_netra.sh                  # or by hand in a terminal
```
It opens **her camera grid window and sends the numbers to NETRA, together, in one program** (the window is on the
Jetson's own screen, so a desktop session must be logged in). `run_netra.sh --headless` runs without any window.
`systemctl --user enable netra-ai` makes it start at boot (not enabled now).

## How crowd counting works now

```
cameras -> AI program (ai-video-layer_2: RTSP, NVDEC, detector, tracker, counting, its own lines)
              ==WebSocket :8600 (AI program = server)==> NETRA backend (client) --socket.io--> NETRA pages
```
* The AI program owns the cameras and the **counting lines** (`config/site_config.json`, `tools/site_line.py`).
  The NETRA pages cannot change lines any more (Configure Line is switched off).
* It sends, about once a second, each camera's IP and its running IN / OUT. The backend maps a camera to its
  room by IP (rooms are set on the Add Room & Camera page) and keeps room totals, Set Occupancy and Reset Count.
  Reset Count / Set Occupancy also zero the AI program's counters, so both always show the same numbers.
* A camera that is in a NETRA room but not in the AI program's `site_config.json` shows 0 / inactive.
* Messages: `backend/docs/CROWD_COUNTING_WS_PROTOCOL.md`. Tests: `node backend/tools/test_crowd_link.js`
  (backend side), `python3 tools/test_netra.py` in the AI program's folder.

## Logs
* `backend/logs/backend-service.log`, `frontend-service.log`
* `~/Desktop/ai-video-layer_2/logs/netra_counting.log` (the AI program)

## Notes
- Changed on 2026-10-08: the old Python counting layer was replaced by Siddhika's program; NETRA's old start
  scripts and the `netra-counting` unit were removed.
- `README` of the AI program: `~/Desktop/ai-video-layer_2/NETRA_INTEGRATION.md`.
