#!/usr/bin/env bash
set -u
printf '%-22s %s\n' "Element" "Status"
for element in rtspsrc rtph264depay h264parse nvv4l2decoder nvv4l2h264enc webrtcbin; do
  if gst-inspect-1.0 "$element" >/dev/null 2>&1; then
    printf '%-22s %s\n' "$element" "OK"
  else
    printf '%-22s %s\n' "$element" "MISSING"
  fi
done
