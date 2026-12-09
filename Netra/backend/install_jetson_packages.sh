#!/usr/bin/env bash
set -euo pipefail

# NETRA Jetson runtime dependencies.
# Run on the Jetson Orin NX (Ubuntu 22.04/aarch64).

sudo apt update
sudo apt install -y \
  build-essential cmake pkg-config curl gjs \
  gstreamer1.0-tools \
  gstreamer1.0-plugins-base \
  gstreamer1.0-plugins-good \
  gstreamer1.0-plugins-bad \
  gstreamer1.0-plugins-ugly \
  gstreamer1.0-libav \
  gstreamer1.0-nice \
  gir1.2-gstreamer-1.0 \
  gir1.2-gst-plugins-base-1.0 \
  gir1.2-gst-plugins-bad-1.0 \
  libgstreamer1.0-dev \
  libgstreamer-plugins-base1.0-dev \
  libcurl4-openssl-dev

printf '\nChecking required GStreamer elements...\n'
for element in rtspsrc rtph264depay h264parse nvv4l2decoder nvv4l2h264enc webrtcbin; do
  if gst-inspect-1.0 "$element" >/dev/null 2>&1; then
    echo "OK  $element"
  else
    echo "MISSING  $element"
  fi
done

echo
echo "Node.js/npm are intentionally not installed by this script if already present."
echo "Install/use the Node version required by the existing Netra backend, then run npm ci."
echo "NVIDIA Jetson multimedia plugins (nvv4l2decoder/nvv4l2h264enc) must come from the installed JetPack/L4T image."
