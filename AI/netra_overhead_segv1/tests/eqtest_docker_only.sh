#!/bin/bash
# Equivalence test part 2 (1 Dec 2026): container replay of the 18 Nov 17:09 recording, then compare with the host run (_eq_host).
set -u
cd ~/Desktop/netra_overhead_versionB
R=/home/nvidia/Desktop/ai-video-layer-v4_overhead/bench/recordings/2026-11-18_17-09-47_nano6_B_pose2_ai10
CFG=tests/replay_eqtest_docker_2026-11-18_17-09-47.json
COMMON="--config $CFG --pgie-config configs/pgie/pgie_rfdetr_seg_nano_312_b6.txt --ai-fps 10 --replay-fast --no-display"
echo "=== DOCKER start $(date +%T)"
docker run --rm --name netra-eqtest --runtime nvidia --network host -e NETRA_WS=0 \
  -v $PWD/models_docker:/app/models -v $PWD/logs:/app/logs -v $PWD/tests:/app/tests:ro \
  -v $PWD/configs/secrets.json:/app/configs/secrets.json:ro -v $R:$R:ro \
  netra-overhead:B $COMMON --run-tag _eq_docker > logs/eq_docker_2026-12-01_jetpack.log 2>&1
echo "=== DOCKER end $(date +%T) exit $?"
echo "=== COMPARE"
python3 tools/compare_events.py "logs/overhead/*_link_eq_host" "logs/overhead/*_link_eq_docker"; echo "compare exit $?"
echo ALL_DONE
