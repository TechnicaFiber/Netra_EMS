# NETRA video setup on Jetson Orin NX

## Architecture

Browser video is owned by the Node.js backend camera service:

```text
CCTV -> RTSP -> GStreamer -> NVDEC -> NVMM -> NVENC -> RTP -> WebRTC -> Netra
```

The AI-video service is independent and stops at decoded NVMM frames:

```text
CCTV -> RTSP -> GStreamer -> NVDEC -> decoded NVMM -> AI later
```

## Jetson packages

From this directory:

```bash
./install_jetson_packages.sh
```

The script installs the generic Ubuntu/GStreamer/GJS build/runtime packages and
checks the NVIDIA elements. `nvv4l2decoder` and `nvv4l2h264enc` must be supplied
by the JetPack/L4T image on the Jetson.

## Backend

```bash
npm ci
npm start
```

The WebRTC signaling endpoint is:

```text
ws://<backend-ip>:3000/webrtc?cameraId=<camera-id>
```

The Node backend spawns `gjs` only for GStreamer/GObject WebRTC callbacks. The
application/API layer remains Node.js. No FFmpeg process is used by the active
camera streaming path.

## Important checks

```bash
gst-inspect-1.0 rtspsrc
gst-inspect-1.0 nvv4l2decoder
gst-inspect-1.0 nvv4l2h264enc
gst-inspect-1.0 webrtcbin
gjs --version
node --version
```

If `nvv4l2decoder` or `nvv4l2h264enc` is missing, do not replace them with a CPU
fallback. Fix the JetPack/L4T multimedia installation instead.
