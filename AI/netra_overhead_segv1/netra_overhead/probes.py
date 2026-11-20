"""GStreamer pad probes - where the pipeline hands each batch to Python.

    counting   (sink pad of the 'tracker' pass-through, right after the detector): reads every camera's masks,
               runs the counter, updates the screen numbers, logs every crossing
    overlay    (sink pad of the tiler, still one frame per camera): line, band, person tags, camera tag,
               camera delay, [FPS] console line
    tables     (sink pad of nvdsosd, one tiled frame): hides object boxes, draws the table strip
A probe must never raise into GStreamer: errors are logged (first 3 in full) and the frame goes on.
"""
import logging
import time
import traceback

from gi.repository import Gst

from .counting.mask_person import read_people
from .counting.overhead_camera import OverheadCamera
from .display import overlay, tables
from .settings import DISPLAY

log = logging.getLogger(__name__)


def _frames(pyds, batch_meta):
    """Iterate the NvDsFrameMeta of a batch."""
    l_frame = batch_meta.frame_meta_list
    while l_frame is not None:
        try:
            yield pyds.NvDsFrameMeta.cast(l_frame.data)
        except StopIteration:
            return
        try:
            l_frame = l_frame.next
        except StopIteration:
            return


class Probes:
    def __init__(self, app):
        self.app = app
        self.pyds = app.pyds
        self.cam_by_pad = {c.pad: c for c in app.cams}
        self._errors = 0
        self._fps_t0 = time.monotonic()
        self._delay_raw = {}        # camera -> last delay (ms) = Jetson time - camera capture time
        self._delay = {}            # camera -> smoothed delay (ms)

    # ----------------------------------------------------------------------------------------------- counting
    def counting(self, pad, info, _u):
        buf = info.get_buffer()
        if not buf:
            return Gst.PadProbeReturn.OK
        batch_meta = self.pyds.gst_buffer_get_nvds_batch_meta(hash(buf))
        for fm in _frames(self.pyds, batch_meta):
            cam = self.cam_by_pad.get(fm.pad_index)
            if cam is None:
                continue
            try:
                self._count_frame(fm, cam)
            except Exception:  # noqa: BLE001 - never stops the pipeline
                self._errors += 1
                if self._errors <= 3:
                    log.error("[COUNT] error:\n%s", traceback.format_exc())
        return Gst.PadProbeReturn.OK

    def _count_frame(self, fm, cam):
        app = self.app
        if cam.line_px is None:
            cam.setup_line(app.mux_w, app.mux_h)
        if cam.oh is None:
            cam.oh = OverheadCamera(cam.name, app.mux_w, app.mux_h, cam.line_px, cam.invert, app.counting_fps,
                                    app.result_dir(cam.name))
        people, confs, n_nomask = read_people(self.pyds, fm, app.args.person_class_id)
        fnum = fm.frame_num
        events = cam.oh.update(people, confs, fnum, fm.buf_pts / 1e9, n_nomask)
        cam.frame_index += 1
        for ev in events:
            direction = str(ev["direction"]).upper()
            if direction == "IN":
                cam.count_in += 1
            else:
                cam.count_out += 1
            handoff = ", hand-off" if ">" in str(ev["track_id"]) else ""
            app.report_count(cam, ev["track_id"], direction, fnum,
                             f" (overhead, t={ev['video_s']:.2f}s{handoff})")

    # ----------------------------------------------------------------------------------------------- overlay
    def overlay(self, pad, info, _u):
        buf = info.get_buffer()
        if not buf:
            return Gst.PadProbeReturn.OK
        app, pyds = self.app, self.pyds
        batch_meta = pyds.gst_buffer_get_nvds_batch_meta(hash(buf))
        for fm in _frames(pyds, batch_meta):
            cam = self.cam_by_pad.get(fm.pad_index)
            if cam is None:
                continue
            cam.fps_frames += 1
            if not cam.logged_res:
                log.info("[SOURCE] %s: native %dx%d | mux canvas %dx%d", cam.name, fm.source_frame_width,
                         fm.source_frame_height, app.mux_w, app.mux_h)
                cam.logged_res = True
            if cam.line_px is None:
                cam.setup_line(app.mux_w, app.mux_h)
            try:
                if app.debug_overlay and cam.oh is not None:
                    overlay.draw_band_and_people(pyds, batch_meta, fm, cam.oh, app.mux_w, app.mux_h)
                self._camera_delay(fm, cam)
                overlay.draw_line_and_tag(pyds, batch_meta, fm, cam, app.mux_w, app.mux_h, app.layout.label_font)
            except Exception as e:  # noqa: BLE001 - drawing never stops the counting
                log.warning("[DRAW] %s: %s", cam.name, e)
            if fm.frame_num % 50 == 0:
                log.info("%s Frame=%d  IN=%d  OUT=%d  OCC=%d", cam.name, fm.frame_num, cam.count_in,
                         cam.count_out, cam.occupancy)
        self._fps_line()
        return Gst.PadProbeReturn.OK

    def _camera_delay(self, fm, cam):
        """Jetson time - camera capture time (needs --camera-ntp and correct camera clocks)."""
        if not self.app.args.camera_ntp or not fm.ntp_timestamp:
            return
        cam_s = fm.ntp_timestamp / 1e9
        if cam_s >= 1.6e9:                     # a real wall-clock time (RTCP sender report received)
            self._delay_raw[cam.name] = (time.time() - cam_s) * 1000.0

    def delay_text(self, name):
        """Smoothed delay for the table; 'n/a' without --camera-ntp or with a wrong camera clock."""
        d = self._delay_raw.get(name)
        if d is None or not self.app.args.camera_ntp or not (-5000 < d < 600000):
            return "  n/a"
        self._delay[name] = d if name not in self._delay else 0.8 * self._delay[name] + 0.2 * d
        return f"{self._delay[name] / 1000.0:5.2f} s"

    def _fps_line(self):
        now = time.monotonic()
        dt = now - self._fps_t0
        if dt < DISPLAY.fps_print_s:
            return
        app = self.app
        lim = app.ai_fps if app.ai_fps > 0 else "full"
        parts = [f"{rm.name}: " + " ".join(f"{c.name}={c.fps_frames / dt:.1f}" for c in rm.cams) for rm in app.rooms]
        log.info("[FPS] (AI limit: %s)  %s", lim, "  |  ".join(parts))
        app.table_data.last_fps.update({c.name: c.fps_frames / dt for c in app.cams})
        for c in app.cams:
            c.fps_frames = 0
        self._fps_t0 = now

    # ----------------------------------------------------------------------------------------------- tables
    def tables(self, pad, info, _u):
        buf = info.get_buffer()
        if not buf:
            return Gst.PadProbeReturn.OK
        pyds = self.pyds
        batch_meta = pyds.gst_buffer_get_nvds_batch_meta(hash(buf))
        l_frame = batch_meta.frame_meta_list
        if l_frame is None:
            return Gst.PadProbeReturn.OK
        fm = pyds.NvDsFrameMeta.cast(l_frame.data)
        try:
            overlay.hide_object_boxes(pyds, fm)
            self.app.stats.start()
            tables.draw(pyds, batch_meta, fm, self.app.layout, self.app.table_data)
        except Exception as e:  # noqa: BLE001
            log.warning("[TABLE] %s", e)
        return Gst.PadProbeReturn.OK
