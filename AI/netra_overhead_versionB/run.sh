#!/bin/bash
# Run version B on the Jetson host (no Docker).
#   ./run.sh                        4 cameras, live, AI 15 (site config), window on the Jetson screen
#   ./run.sh --config configs/sites/overhead_6cams.json --pgie-config configs/pgie/pgie_rfdetr_seg_nano_312_b6.txt --ai-fps 12
# Any option of  python3 -m netra_overhead --help  can be added; later options win.
# PYTHON can point to a venv that has pyds + gi + numpy + opencv + websockets (default: python3).
cd "$(dirname "$0")"
export LD_LIBRARY_PATH=/usr/local/cuda/lib64:${LD_LIBRARY_PATH}
export DISPLAY=${DISPLAY:-:0} XAUTHORITY=${XAUTHORITY:-$HOME/.Xauthority}
PY=${PYTHON:-python3}
exec "$PY" -m netra_overhead \
    --config configs/sites/overhead_4cams.json \
    --pgie-config configs/pgie/pgie_rfdetr_seg_nano_312_b4.txt \
    --camera-ntp "$@"
