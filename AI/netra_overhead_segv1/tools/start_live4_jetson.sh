#!/bin/bash
# Test-Jetson helper: start the 4-camera live run in the background (display on the Jetson screen, no recording).
# Uses the research venv (pyds, gi, numpy, opencv, websockets). Stop: kill -INT <pid>  (or the GUI window close).
cd "$(dirname "$0")/.."
pgrep -f "[p]eople_counter_v1.py" >/dev/null && { echo "STOP: the research pipeline is running"; exit 1; }
pgrep -f "[p]ython3 -m netra_overhead" >/dev/null && { echo "STOP: netra_overhead is already running"; exit 1; }
mkdir -p logs
PYTHON=${PYTHON:-$HOME/Desktop/ai-video-layer-v4_overhead/.venv/bin/python3} PYTHONUNBUFFERED=1 \
  setsid nohup ./run.sh --run-tag _live4 "$@" > logs/live4_$(date +%H-%M).log 2>&1 < /dev/null &
echo "started $(date +%T)"
