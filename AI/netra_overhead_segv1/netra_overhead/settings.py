"""All fixed numbers of version B, in one place.

Version B was chosen on 17 Nov 2026 (live test) and is defined in the research code by these switches:

    OH_MASK_ONLY=1 OH_MASK_KALMAN=1 OH_KF_K1=1 OH_KF_K2=0 OH_KF_K3=0 OH_MASK_K4=1 OH_KF_KEEP_S=0.4
    OH_KF_G1=1 OH_MASK_LOWCONT=1 OH_KF_NOBACK=1  + detector confidence 0.15
    V4_NO_TRACKER=1 OVERHEAD_KEEP_OBJ=1 V4_SEG_MASKS=1 V4_TILE_TABLE=1 V4_DEC_EXTRA=8

In this package those switches no longer exist: version B is the ONLY behaviour, and its numbers live here
as frozen dataclasses. Change a number here only together with a new accuracy test.
"""
from dataclasses import dataclass


@dataclass(frozen=True)
class MaskSettings:
    """How a detector mask becomes a 'person'."""
    mask_threshold: float = 0.5        # mask cell belongs to the person when its probability >= this
    diag_per_size: float = 1.6         # a box diagonal ~ 1.6 x mask size (keeps the old link distance scale)
    overlap_grid_px: int = 16          # cell size (mux px) for the mask-overlap test of the hand-off rule
    low_conf_threshold: float = 0.3    # masks below this confidence may only CONTINUE an ID, never start one


@dataclass(frozen=True)
class KalmanSettings:
    """Constant-velocity Kalman linking of masks to person IDs (research switch OH_MASK_KALMAN=1).

    Version B choices: real frame times (K1 on), no 'young ID' rule (K2 off), wide gate (K3 off),
    split-piece IDs do not coast (G1 on), no backward jumps (NOBACK on), weak masks only continue (LOWCONT on).
    """
    gate: float = 9.21                 # Mahalanobis distance^2 gate (99 %)
    max_k: float = 1.2                 # plain distance <= max_k x mask size, +25 % per missed frame ...
    cap_k: float = 2.5                 # ... but never more than cap_k x mask size (K3 off = 2.5)
    keep_s: float = 0.4                # an unseen ID coasts on its prediction this long
    r_frac: float = 0.08               # measurement noise, fraction of mask size
    q_frac: float = 0.05               # process noise, fraction of mask size
    v0_frac: float = 0.5               # initial speed uncertainty, fraction of mask size
    min_dt_frames: float = 0.25        # smallest time step (in frames) used by the real-time prediction
    split_k: float = 0.6               # G1: a new ID born closer than split_k x size to a person = split piece
    split_hits: int = 8                # G1: ... it may not coast until it was seen this many frames
    noback_k: float = 0.25             # NOBACK: no jump back more than noback_k x size against the walk direction
    noback_min_v: float = 0.02         # NOBACK: only for IDs moving faster than this x size per frame
    noback_min_hits: int = 3           # NOBACK: only for IDs seen at least this many frames


@dataclass(frozen=True)
class CountingSettings:
    """Line counting (teammate's LinkLineCounter rules) as used by version B."""
    confirm_s: float = 0.1             # a side change counts after this long on the new side
    no_double_count: bool = True       # K4: an ID that was counted by a hand-off is not counted again by itself


@dataclass(frozen=True)
class DisplaySettings:
    """Screen layout and overlay."""
    segment_margin_display: float = 0.20   # green end pieces drawn beyond the line ends (display only)
    row_line_height: int = 32              # row layout: one table line (px)
    grid_tile_h: int = 475                 # grid layout ("layout B"): tile height
    grid_strip_h: int = 62                 # grid layout: IN / OUT strip inside each tile
    grid_bottom_h: int = 70                # grid layout: bottom row (occupancy / GPU / CPU / FPS)
    flash_frames: int = 20                 # the line flashes this many frames after a count
    fps_print_s: float = 5.0               # [FPS] console line interval


@dataclass(frozen=True)
class PipelineSettings:
    """DeepStream / GStreamer settings."""
    mux_width: int = 1920
    mux_height: int = 1080
    tiler_width: int = 1920
    tiler_height: int = 1080
    rtsp_latency_ms: int = 200
    source_queue_buffers: int = 4      # leaky queue after each decoder (drops OLDEST frame when live)
    sink_queue_buffers: int = 2        # leaky queue before the display
    decoder_extra_surfaces: int = 8    # nvv4l2decoder num-extra-surfaces
    no_limit_fps: int = 1000           # videorate max-rate meaning "no AI fps limit"


MASK = MaskSettings()
KALMAN = KalmanSettings()
COUNTING = CountingSettings()
DISPLAY = DisplaySettings()
PIPELINE = PipelineSettings()
