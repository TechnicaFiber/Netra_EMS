#!/bin/bash
# Equivalence test 1 Dec 2026: normal run vs container on the 18 Nov 17:09 6-camera recording. Read-only on sources.
set -u
cd ~/Desktop/netra_overhead_versionB
R=/home/nvidia/Desktop/ai-video-layer-v4_overhead/bench/recordings/2026-11-18_17-09-47_nano6_B_pose2_ai10
CFG=tests/replay_eqtest_docker_2026-11-18_17-09-47.json
python3 - "$R" "$CFG" <<'PY'
import json, sys
R, out = sys.argv[1], sys.argv[2]
c = json.load(open("configs/sites/overhead_6cams.json"))
c["site_id"] = "replay-eqtest-docker-2026-11-18_17-09-47"; c["pipeline"]["ai_fps"] = 10
for room in c["rooms"]:
    for d in room["doors"]:
        for cam in d["cameras"]:
            cam["rtsp_url"] = "file://%s/%s_2026-11-18_17-09-47.mkv" % (R, cam["name"]); cam.pop("login", None)
json.dump(c, open(out, "w"), indent=2); print("config written", out)
PY
COMMON="--config $CFG --pgie-config configs/pgie/pgie_rfdetr_seg_nano_312_b6.txt --ai-fps 10 --replay-fast --no-display"
echo "=== HOST start $(date +%T)"
NETRA_WS=0 PYTHON=/home/nvidia/Desktop/ai-video-layer-v4_overhead/.venv/bin/python3 ./run.sh $COMMON --run-tag _eq_host > logs/eq_host_2026-12-01.log 2>&1
echo "=== HOST end $(date +%T) exit $?"
echo "=== DOCKER start $(date +%T)"
docker run --rm --name netra-eqtest --runtime nvidia --network host -e NETRA_WS=0 \
  -v $PWD/models_docker:/app/models -v $PWD/logs:/app/logs -v $PWD/tests:/app/tests:ro \
  -v $PWD/configs/secrets.json:/app/configs/secrets.json:ro -v $R:$R:ro \
  netra-overhead:B $COMMON --run-tag _eq_docker > logs/eq_docker_2026-12-01.log 2>&1
echo "=== DOCKER end $(date +%T) exit $?"
echo "=== COMPARE"
python3 tools/compare_events.py "logs/overhead/*_link_eq_host" "logs/overhead/*_link_eq_docker"; echo "compare exit $?"
echo ALL_DONE
