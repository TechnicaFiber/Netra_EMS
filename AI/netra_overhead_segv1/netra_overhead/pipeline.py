"""Builds the DeepStream pipeline.

    camera i:  uridecodebin (RTSP over TCP, NVDEC + extra surfaces) -> queue (leaky when live: drops the OLDEST
               frame) -> videorate (drop-only, max = AI fps) -> nvstreammux sink_<tile>
    nvstreammux (batch = cameras) -> queue -> nvinfer (RF-DETR-Seg nano, TensorRT FP16, masks)
      -> queue -> identity "tracker" [counting probe] -> queue -> nvmultistreamtiler [overlay probe]
      -> queue -> nvvideoconvert (RGBA, grid on a taller canvas for the table strip) -> nvdsosd (masks)
      [tables probe] -> queue (leaky when live) -> nv3dsink | fakesink (--no-display)

No object tracker: person IDs come from the Kalman link in Python (counting/kalman_link.py). The element is
still named "tracker" (a pass-through) so the counting probe sits at the same place as in the research code.
"""
import logging
import sys

from gi.repository import Gst

from .settings import PIPELINE
from .site_config import mask_url

log = logging.getLogger(__name__)


def _make(factory, name):
    el = Gst.ElementFactory.make(factory, name)
    if not el:
        sys.exit(f"Unable to create GStreamer element {factory} (is DeepStream installed?)")
    return el


def _queue(name, leaky=False, max_buffers=4):
    """Bounded queue; leaky = when full, drop the OLDEST buffer instead of blocking (no growing lag)."""
    q = _make("queue", name)
    q.set_property("max-size-buffers", max_buffers)
    q.set_property("max-size-bytes", 0)
    q.set_property("max-size-time", 0)
    if leaky:
        q.set_property("leaky", 2)
    return q


def _request_pad(element, name):
    fn = getattr(element, "request_pad_simple", None) or element.get_request_pad
    return fn(name)


def _link_chain(*elements):
    for a, b in zip(elements, elements[1:]):
        if not a.link(b):
            sys.exit(f"Failed to link {a.get_name()} -> {b.get_name()}")


class PipelineBuilder:
    def __init__(self, app):
        self.app = app
        self.args = app.args
        self.rate_elems = []          # one videorate per camera (AI fps can be changed live)
        self.streammux = None

    # ------------------------------------------------------------------------------------------- sources
    def _on_pad_added(self, decodebin, pad, ghost_bin):
        caps = pad.get_current_caps() or pad.query_caps()
        if caps.get_structure(0).get_name().find("video") == -1:
            return
        if caps.get_features(0).contains("memory:NVMM"):
            if not ghost_bin.get_static_pad("src").set_target(pad):
                log.error("Failed to link decoder src pad to source bin ghost pad")
        else:
            log.error("decodebin did not pick an NVMM (hardware) decoder")

    def _on_child_added(self, child_proxy, obj, name, user_data):
        if name.find("decodebin") != -1:
            obj.connect("child-added", self._on_child_added, user_data)
        if name.startswith("nvv4l2decoder") and obj.find_property("num-extra-surfaces") is not None:
            obj.set_property("num-extra-surfaces", PIPELINE.decoder_extra_surfaces)
            log.info("[DECODER] %s: num-extra-surfaces = %d", name, PIPELINE.decoder_extra_surfaces)

    def _on_source_setup(self, uridecodebin, source, _u):
        """RTSP: small jitter buffer, TCP (no lost packets), late packets are not thrown away."""
        if source.find_property("latency") is not None:
            source.set_property("latency", PIPELINE.rtsp_latency_ms)
        if source.find_property("protocols") is not None:
            source.set_property("protocols", 4)          # 4 = TCP
        if source.find_property("drop-on-latency") is not None:
            source.set_property("drop-on-latency", False)

    def _source_bin(self, index, uri):
        nbin = Gst.Bin.new(f"source-bin-{index:02d}")
        dec = _make("uridecodebin", f"uri-decode-bin-{index:02d}")
        dec.set_property("uri", uri)
        dec.connect("pad-added", self._on_pad_added, nbin)
        dec.connect("child-added", self._on_child_added, nbin)
        dec.connect("source-setup", self._on_source_setup, None)
        if self.args.camera_ntp and uri.startswith("rtsp") and hasattr(self.app.pyds, "configure_source_for_ntp_sync"):
            self.app.pyds.configure_source_for_ntp_sync(hash(dec))   # camera capture time -> ntp_timestamp
        Gst.Bin.add(nbin, dec)
        ghost = Gst.GhostPad.new_no_target("src", Gst.PadDirection.SRC)
        nbin.add_pad(ghost)
        return nbin

    # ------------------------------------------------------------------------------------------- pipeline
    def build(self):
        app, args = self.app, self.args
        Gst.init(None)
        pipeline = Gst.Pipeline.new("netra-overhead-B")
        n = len(app.cams)
        live = app.is_live
        sync = not live and not args.replay_fast       # files at real speed, unless --replay-fast

        mux = self.streammux = _make("nvstreammux", "stream-muxer")
        mux.set_property("width", app.mux_w)
        mux.set_property("height", app.mux_h)
        mux.set_property("batch-size", n)
        mux.set_property("batched-push-timeout", int(1_000_000 / app.ai_fps) if app.ai_fps > 0 else 40000)
        if live:
            mux.set_property("live-source", 1)
        if args.camera_ntp:
            mux.set_property("attach-sys-ts", 0)       # frame time = camera NTP time, not arrival time
        pipeline.add(mux)

        for i, cam in enumerate(app.cams):
            src = self._source_bin(i, cam.site["uri"])
            q = _queue(f"src-queue-{i:02d}", leaky=live, max_buffers=PIPELINE.source_queue_buffers)
            rate = _make("videorate", f"ai-rate-{i:02d}")
            rate.set_property("drop-only", True)
            rate.set_property("max-rate", app.ai_fps if app.ai_fps > 0 else PIPELINE.no_limit_fps)
            for el in (src, q, rate):
                pipeline.add(el)
            if src.get_static_pad("src").link(q.get_static_pad("sink")) != Gst.PadLinkReturn.OK:
                sys.exit(f"Failed to link source {i} to its queue")
            if not q.link(rate):
                sys.exit(f"Failed to link queue {i} to videorate")
            if rate.get_static_pad("src").link(_request_pad(mux, f"sink_{cam.pad}")) != Gst.PadLinkReturn.OK:
                sys.exit(f"Failed to link source {i} to the streammux")
            self.rate_elems.append(rate)
            log.info("[SOURCE %d] %s (%s): %s, tile %d", i, cam.name, cam.room.name, mask_url(cam.site["uri"]),
                     cam.pad)

        pgie = _make("nvinfer", "primary-inference")
        pgie.set_property("config-file-path", args.pgie_config)
        pgie.set_property("batch-size", max(n, args.pgie_batch))   # the ONNX has a FIXED batch (4 or 6)
        tracker = _make("identity", "tracker")         # pass-through: IDs come from the Kalman link
        tracker.get_static_pad("sink").add_probe(Gst.PadProbeType.BUFFER, app.probes.counting, 0)

        lay = app.layout
        tiler = _make("nvmultistreamtiler", "tiler")
        tiler.set_property("rows", lay.rows)
        tiler.set_property("columns", lay.cols)
        tiler.set_property("width", lay.grid_w)
        tiler.set_property("height", lay.grid_h)
        conv = _make("nvvideoconvert", "convertor")
        conv.set_property("dest-crop", f"0:0:{lay.grid_w}:{lay.grid_h}")    # grid on top, table strip below
        caps = _make("capsfilter", "rgba-caps")
        caps.set_property("caps", Gst.Caps.from_string(
            f"video/x-raw(memory:NVMM), format=RGBA, width={lay.grid_w}, height={lay.grid_h + lay.strip_h}"))
        osd = _make("nvdsosd", "onscreendisplay")
        osd.set_property("display-mask", True)          # draw the segmentation masks

        if args.no_display:
            sink = _make("fakesink", "sink")
        else:
            sink = _make("nv3dsink", "nv3d-sink")
            for prop, val in (("window-x", 0), ("window-y", lay.window_y),
                              ("window-width", lay.window_w), ("window-height", lay.window_h)):
                try:
                    sink.set_property(prop, val)
                except Exception as e:  # noqa: BLE001
                    log.warning("[DISPLAY] window %s: %s", prop, e)
        sink.set_property("sync", sync)

        qs = app.queue_size
        if app.queue_mode == "single":
            chain = (_queue("q-after-batch", max_buffers=qs), pgie, tracker, tiler, conv, caps, osd, sink)
        else:
            chain = (_queue("q-before-pgie", max_buffers=qs), pgie,
                     _queue("q-before-tracker", max_buffers=qs), tracker,
                     _queue("q-before-tiler", max_buffers=qs), tiler,
                     _queue("q-before-conv", max_buffers=qs), conv, caps, osd,
                     _queue("q-before-sink", leaky=live, max_buffers=PIPELINE.sink_queue_buffers), sink)
        for el in chain:
            pipeline.add(el)
        _link_chain(mux, *chain)
        tiler.get_static_pad("sink").add_probe(Gst.PadProbeType.BUFFER, app.probes.overlay, 0)
        osd.get_static_pad("sink").add_probe(Gst.PadProbeType.BUFFER, app.probes.tables, 0)

        log.info("[PIPELINE] %d room(s), %d cameras, batch=%d, %s layout %dx%d (%dx%d + strip %d), queues %s "
                 "(size %d), live=%s, ai-fps=%s", len(app.rooms), n, n, lay.style, lay.rows, lay.cols, lay.grid_w,
                 lay.grid_h, lay.strip_h, app.queue_mode, qs, live, app.ai_fps if app.ai_fps > 0 else "full")
        return pipeline

    # ------------------------------------------------------------------------------------------- live changes
    def set_ai_fps(self, fps):
        for r in self.rate_elems:
            r.set_property("max-rate", fps if fps > 0 else PIPELINE.no_limit_fps)
        if self.streammux is not None:
            self.streammux.set_property("batched-push-timeout", int(1_000_000 / fps) if fps > 0 else 40000)
