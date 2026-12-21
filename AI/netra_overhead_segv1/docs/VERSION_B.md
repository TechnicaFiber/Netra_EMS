# Version B — what it is, and how this package maps to the research pipeline

Version B was chosen after the version A/B comparison on 17 Nov 2026. It was live-tested on 4 and 6 cameras on 17–19 Nov 2026.

## Research command (for reference)
```
P=first_v1/config/pgie_overhead_rfdetr_seg_n_312_b4_maskcount_conf015_TEST.txt
OH_MASK_KALMAN=1 OH_KF_K1=1 OH_KF_K2=0 OH_KF_K3=0 OH_MASK_K4=1 OH_KF_KEEP_S=0.4 OH_KF_G1=1 OH_MASK_LOWCONT=1 OH_KF_NOBACK=1 \
V4_DEC_EXTRA=8 V4_TILE_TABLE=1 OH_MASK_ONLY=1 V4_NO_TRACKER=1 OVERHEAD_KEEP_OBJ=1 V4_SEG_MASKS=1 \
./run_v4.sh config/sites/overhead_4cams.json 15 --pgie-config $P --camera-ntp
```

## Switch → this package

| Research switch | Meaning | Here |
|---|---|---|
| detector conf 0.15 (`..._conf015_TEST.txt`) | masks from 0.15 confidence | `configs/pgie/*.txt` `pre-cluster-threshold=0.15` |
| `OH_MASK_ONLY=1` | person = mask; point = mask centroid; size = 2·sqrt(area/π); box filters and box fixes off | `counting/mask_person.py`, `counting/line_counter.py` (the only mode) |
| `OH_MASK_KALMAN=1` | Kalman link instead of nearest last point | `counting/kalman_link.py` |
| `OH_KF_K1=1` | prediction uses the real time between frames | `KalmanLinker.link` (`dt_of`) |
| `OH_KF_K2=0` | no "young ID / previous frame first" rule | not present |
| `OH_KF_K3=0` | gate up to 2.5 × size; best pair = smallest Mahalanobis distance | `KALMAN.cap_k = 2.5` |
| `OH_KF_KEEP_S=0.4` | an unseen ID coasts 0.4 s | `KALMAN.keep_s` |
| `OH_KF_G1=1` | split piece born next to a person does not coast (< 8 hits) | `KALMAN.split_k / split_hits` |
| `OH_MASK_LOWCONT=1` | masks < 0.3 only continue an ID | `MASK.low_conf_threshold` |
| `OH_KF_NOBACK=1` | no backward ID jump (> 0.25 × size against the walk direction) | `KALMAN.noback_*` |
| `OH_MASK_K4=1` | no double count of one ID (hand-off + own crossing) | `COUNTING.no_double_count` |
| `V4_NO_TRACKER=1` | no nvtracker (identity pass-through) | `pipeline.py` |
| `OVERHEAD_KEEP_OBJ=1`, `V4_SEG_MASKS=1` | masks kept and drawn, no boxes | `pipeline.py` (display-mask), `display/overlay.py` |
| `V4_TILE_TABLE=1` | IN / OUT / DELAY table + Occupancy / GPU / CPU / FPS row | `display/tables.py` ("row" layout) |
| `V4_GRID=2x3 V4_GRID_TILE_TABLE=1` | 6-camera layout B | `--grid 2x3` / `display.grid` ("grid" layout) |
| `V4_DEC_EXTRA=8` | 8 extra decoder surfaces | `PIPELINE.decoder_extra_surfaces` |
| `--camera-ntp` | camera capture time → DELAY | `--camera-ntp` |

**Not carried over:**
- these switches, all OFF in B: `OH_MASK_F1`, `OH_MASK_E1`, `OH_KF_F3`, `OH_MASK_F4(_STRICT)`, `OH_MASK_OPOC`, `OH_POSE`
- the angled-camera code (`linecount.py`, tracker, PeopleNet)
- the box-mode fixes (H1 … SP, N1): they don't run in mask-only mode
- the frame-by-frame debug log (`debug_log.py`, angled cameras only)
- privacy blur: OFF in B
- table-only mode

**Unchanged:** the teammate's `overhead_logic` files are in `vendor/overhead_logic/` with the same md5:

| File | md5 |
|---|---|
| netra_point_count.py | 4761fb4e |
| netra_settings.py | 92206714 (camera passwords replaced by <password>; otherwise unchanged from 4f0fc957) |
| netra_core.py | 2d156d9a |
| netra_flow_count.py | e1aa71a6 |
| netra_overhead_test.py | 4b43852f |

## Equivalence test
The same raw recordings were replayed with the research pipeline (version-B switches) and with this package, using every frame (`--replay-fast`), AI 15 and no display. The two `events.csv` files were compared with `tools/compare_events.py`.

### Result (20 Nov 2026, Jetson Orin NX)

**Recording:** `bench/recordings/2026-11-18_15-02-50_nano_B_pose2`. This is 4 raw camera files of 336 s each, with real people walking. The replay config is `tests/replay_eqtest_2026-11-18_15-02-50.json`.

| Camera | Research pipeline IN / OUT | This package IN / OUT | events.csv | passages.csv |
|---|---|---|---|---|
| camera9 (C1) | 12 / 9 | 12 / 9 | byte-identical | byte-identical |
| camera4 (C2) | 11 / 10 | 11 / 10 | byte-identical | byte-identical |
| camera5 (C3) | 9 / 9 | 9 / 9 | byte-identical | byte-identical |
| camera6 (C4) | 10 / 9 | 10 / 9 | byte-identical | byte-identical |

**detections.csv:** about 4,650 rows (every mask, every frame). Only 1 confidence value differs: 0.190 vs 0.189.

**GPU run-to-run noise:**
- The research pipeline run twice gave identical files.
- The first run of this package after a Jetson restart had small confidence differences (±0.001) in many rows. Those changed some ID numbers, but not a single crossing time or direction.
- The second run of the package matched the research pipeline as in the table above.

**Live:** 4 cameras, AI 15, display on, 20 Nov 2026 12:25. It ran at 14.8–15.3 fps on all cameras with delays of 0.4–0.9 s, and the NETRA WebSocket and RESET button were working.
