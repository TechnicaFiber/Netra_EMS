# Crowd counting: WebSocket between the AI program and the NETRA backend

The AI program (Siddhika's counting app) does everything about the cameras: RTSP, decode, detector,
tracker, counting. **It owns the cameras and the counting lines** (`config/site_config.json`, drawn with its
own tools). NETRA does not send it any configuration. It only tells NETRA **how many people went IN and OUT
at each camera**. NETRA decides which room a camera belongs to, keeps the room totals, Set Occupancy and
Reset Count, and shows them on the pages.

```
cameras --RTSP--> AI program ==WebSocket (server, port 8600)==> NETRA backend (client) --socket.io--> NETRA pages
                  (own cameras, own lines)   per camera: IN / OUT      (rooms, totals, Set Occupancy, Reset Count)
                         ^                                                  |
                         +------------------ reset_counts ------------------+
```

* **AI program = WebSocket server.** `ws://<host>:8600/ws`.
* **NETRA backend = WebSocket client** (`backend/src/crowdCounting/aiLink.js`). It connects, and
  reconnects by itself (2 s, growing to 10 s). The AI program can run 24x7; the backend may start and stop
  whenever it likes.
* Backend setting: `AI_WS_URL` (default `ws://127.0.0.1:8600/ws`). If `AI_VIDEO_INTERNAL_TOKEN` is set in
  the backend `.env`, the backend sends it as header `x-ai-video-token` and the AI program must refuse a
  connection without it.
* Every message is **one JSON object in a text frame** with a `"type"`. Unknown types / fields are ignored.
* Keep-alive: the backend pings every 15 s and reconnects when nothing comes back. A normal server library answers by itself.

## A camera is identified by its IP address

`camera_ip` is the host of the camera's RTSP address, without port and login (`192.168.1.22`). It must be
the same text as the camera's IP in NETRA's camera management (Camera details). NETRA maps the IP to its own
camera and room. A camera that is in a NETRA room but not in the AI program's config shows 0 and inactive.

## AI program -> backend

### `hello` (first message after the connection is accepted)
```json
{"type":"hello","version":2,"session_id":"2026-10-08T16:30:11",
 "cameras":[{"camera_ip":"192.168.1.22","name":"CAM-22"}]}
```
`session_id`: text that is **new every time the AI program starts** and constant until it stops.

### `counts` (right after `hello`, then about once a second; also the heartbeat)
```json
{"type":"counts","session_id":"2026-10-08T16:30:11","ts":1791284434000,
 "cameras":[{"camera_ip":"192.168.1.22","name":"CAM-22","active":true,"fps":8.0,"in":12,"out":9,"epoch":0}]}
```
* `in`, `out`: the camera's **running counts** since the AI program started or since the camera was last reset.
* `active`: the camera delivered a frame in the last ~3 s. NETRA shows all cameras inactive when no message arrives for 6 s.
* `epoch`: starts at 0 and goes **up by 1 every time that camera's counters are zeroed** by `reset_counts`.

## Backend -> AI program

### `reset_counts` (Reset Count / Set Occupancy in NETRA)
```json
{"type":"reset_counts","camera_ips":["192.168.1.22","192.168.1.51"]}
{"type":"reset_counts","camera_ips":null}
```
Zero the counters of these cameras (`null` = all cameras), clear their track memory, add 1 to their `epoch`,
and send `counts` again at once. IPs it does not know are ignored. The AI program's own numbers and NETRA's
therefore stay identical after a reset.

## What NETRA does with it
* Per camera it follows `(session_id, epoch, in, out)`: same session and epoch -> the **increase** since the
  last message is added to what the pages show; anything else (the AI program restarted, or the camera was
  reset) -> a new run: all numbers of that message are added.
* camera occupancy = max(0, IN - OUT). Room total = set occupancy + all IN - all OUT of the room's cameras,
  never below 0 (the Live page sums it, using NETRA's rooms).
* Set Occupancy: that room's cameras show 0 IN / OUT (and are reset in the AI program) and the room starts at the number.
* Reset Count: every camera 0 (and reset in the AI program), every set occupancy forgotten.
* A reset that cannot reach the AI program (it is away) is sent when it is back, and its old numbers are not added back.
* Numbers, set occupancies and the last values seen are saved in the table `CrowdCounterStates` every 2 s and
  restored when the backend starts: after a backend restart the crossings counted meanwhile are added once.
* The pages get the numbers through socket.io (event `crowdState`, shape
  `{type:"state", ai_connected, cameras:{ "<ip>":{name,active,in,out,occupancy} }, room_base:{ "<roomId>": n }}`)
  and `GET /crowd-counting/state`.

## Testing without the real program
```bash
cd backend
node tools/fake_ai_server.js --port 8600 --cameras 192.168.1.22,192.168.1.51 --auto   # stand-in AI program
node tools/test_crowd_link.js                       # automatic test of the NETRA side (19 checks)
# in the AI program's folder:  python3 tools/netra_demo_server.py --auto ;  python3 tools/test_netra.py
```
