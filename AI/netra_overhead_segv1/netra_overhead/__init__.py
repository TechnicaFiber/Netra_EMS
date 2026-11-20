"""NETRA overhead people counter - "version B" (RF-DETR-Seg nano, mask-only counting).

Package layout (each module has one job):

    netra_overhead/
        cli.py            command-line arguments
        app.py            wires everything together and runs the GLib main loop
        settings.py       every fixed number of version B in one place (counting, Kalman, display)
        site_config.py    reads the site JSON (rooms -> doors -> cameras) + camera logins
        cameras.py        per-camera runtime state (IN / OUT shown on screen, crossing logs)
        pipeline.py       builds the DeepStream / GStreamer pipeline
        probes.py         GStreamer pad probes: counting, per-camera overlay, tables
        controls.py       live controls: reset button / file, ai_fps.txt, stdin commands, signals
        netra_ws.py       WebSocket output to the NETRA backend (counts + reset)
        system_stats.py   GPU / CPU / temperature sampler for the on-screen table
        counting/         the counting logic (mask person, Kalman link, line counter, result files)
        display/          layout of the screen and drawing helpers (pyds display meta)
    vendor/overhead_logic/  teammate's counting code (LinkLineCounter), copied UNCHANGED

Behaviour is identical to the research pipeline (first_v1/app/people_counter_v1.py) started with the
version-B switches; see docs/VERSION_B.md for the mapping from the old switches to this code.
"""

__version__ = "1.0.0-B"
