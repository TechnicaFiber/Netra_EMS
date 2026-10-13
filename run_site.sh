#!/bin/bash
# run_site.sh : start the people counter. Everything comes from ONE config file.
#   ./run_site.sh                                   normal run (config/site_config.json)
#   ./run_site.sh --start-occ R1=5                  Room 1 starts at 5 people (this run only)
#   ./run_site.sh --config config/sites/three_cameras.json   another camera setup
#   any pipeline option works too, e.g. --ai-fps 10
cd "$(dirname "$(readlink -f "$0")")" && source .venv/bin/activate
export DISPLAY=${DISPLAY:-:0} XAUTHORITY=${XAUTHORITY:-/home/nvidia/.Xauthority}

CONFIG=config/site_config.json
ARGS=()
while [ $# -gt 0 ]; do
  case "$1" in
    --config) CONFIG="$2"; shift 2 ;;
    --config=*) CONFIG="${1#--config=}"; shift ;;
    *) ARGS+=("$1"); shift ;;
  esac
done

python3 app/site_config.py "$CONFIG" config/secrets.json || exit 1        # 1) check the config file

python3 tools/preflight.py --config "$CONFIG" --show 2>/dev/null          # 2) check the cameras
if [ $? -ne 0 ]; then
  read -p "Preflight found problems. Start the pipeline anyway? (y/n) " ans
  [ "$ans" = "y" ] || { echo "Stopped."; exit 1; }
fi
sleep 5   # let the cameras close the checker connections first

SCR=$(xrandr 2>/dev/null | awk '/\*/{print $1; exit}')
SW=${SCR%x*}; SH=${SCR#*x}
[[ "$SW" =~ ^[0-9]+$ && "$SH" =~ ^[0-9]+$ ]] || { SW=1920; SH=1080; }

python3 app/people_counter.py --config "$CONFIG" \
  --person-class-id 0 --tiler-width $SW --tiler-height $SH "${ARGS[@]}"   # 3) run
