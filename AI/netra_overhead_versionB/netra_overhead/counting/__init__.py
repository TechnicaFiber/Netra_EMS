"""Counting logic of version B.

    mask_person.py   one detector mask -> one MaskPerson (centroid, size, area)
    kalman_link.py   gives every mask a person ID (constant-velocity Kalman filter per ID)
    line_counter.py  MaskLineCounter: the teammate's LinkLineCounter rules (line, band, side change,
                     confirmation, hand-off) fed with masks instead of boxes
    overhead_camera.py  one counter per camera + its result files (detections / events / passages / summary)

The teammate's code is imported from vendor/overhead_logic/ (copied unchanged). Those files import each other
as top-level modules (import netra_settings ...), so that folder is put on sys.path here, once.
"""
import os
import sys

VENDOR_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
                          "vendor", "overhead_logic")
if VENDOR_DIR not in sys.path:
    sys.path.append(VENDOR_DIR)        # appended: our own modules keep priority
