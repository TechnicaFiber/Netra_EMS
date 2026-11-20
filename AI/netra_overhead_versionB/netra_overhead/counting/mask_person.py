"""Turn the detector's masks of one camera frame into MaskPerson objects.

Every person is ONLY its mask; no box is used for counting:
    counting point = the mask's centre of mass (centroid), computed from the mask pixels
    person size    = diameter of a circle with the mask's area: 2 * sqrt(area / pi)
The DeepStream object rectangle is only used to know WHERE the mask array lies in the picture (the mask reader
runs with RFDETR_SEG_POINT=box so the rectangle is the tight box around the whole mask) and where to draw the tag.
"""
import math

import numpy as np

from ..settings import MASK


class MaskPerson:
    """One person = one mask. cx, cy = centroid (mux px), area (mux px^2), size = 2*sqrt(area/pi)."""
    __slots__ = ("cx", "cy", "area", "size", "rect", "_m", "_cells", "conf")

    def __init__(self, cx, cy, area, rect, mask, conf=1.0):
        self.cx, self.cy, self.area = cx, cy, area
        self.size = 2.0 * math.sqrt(area / math.pi)
        self.rect = rect            # (left, top, w, h) of the mask array in mux px
        self._m = mask              # bool array (mask rows x cols)
        self._cells = None
        self.conf = conf            # detector confidence

    def cells(self):
        """Set of GRID x GRID mux-pixel cells the mask covers (for the mask-overlap test)."""
        if self._cells is None:
            grid = MASK.overlap_grid_px
            l, t, w, h = self.rect
            mh, mw = self._m.shape
            cw, ch = w / mw, h / mh
            s = set()
            for y, x in zip(*np.nonzero(self._m)):
                x0, y0 = l + x * cw, t + y * ch
                for gx in range(int(x0 // grid), int((x0 + cw) // grid) + 1):
                    for gy in range(int(y0 // grid), int((y0 + ch) // grid) + 1):
                        s.add((gx, gy))
            self._cells = s
        return self._cells

    def tag_box(self):
        """Display only: (x1, y1, x2, y2) where the P<id> tag is written."""
        l, t, w, h = self.rect
        return (l, t, l + w, t + h)

    def geom(self):
        """For detections.csv: centroid x, centroid y, size, area."""
        return (self.cx, self.cy, self.size, self.area)


def read_people(pyds, frame_meta, person_class_id):
    """Persons (masks) + confidences of one camera frame.

    Objects stay in the frame meta (they are needed to draw the masks on screen).
    Returns (people, confidences, number of objects skipped because they had no usable mask).
    """
    people, confs, n_nomask = [], [], 0
    l_obj = frame_meta.obj_meta_list
    while l_obj is not None:
        try:
            obj = pyds.NvDsObjectMeta.cast(l_obj.data)
        except StopIteration:
            break
        if obj.class_id == person_class_id:
            person = _person_of(obj)
            if person is None:
                n_nomask += 1
            else:
                people.append(person)
                confs.append(person.conf)
        try:
            l_obj = l_obj.next
        except StopIteration:
            break
    return people, confs, n_nomask


def _person_of(obj):
    """MaskPerson of one DeepStream object, or None when it has no usable mask."""
    mp, r = obj.mask_params, obj.rect_params
    if mp is None or mp.width <= 0 or mp.height <= 0 or r.width <= 0 or r.height <= 0:
        return None
    try:
        arr = np.asarray(mp.get_mask_array(), dtype=np.float32)
        m = arr[: mp.width * mp.height].reshape(mp.height, mp.width) >= MASK.mask_threshold
    except Exception:  # noqa: BLE001 - a broken mask is skipped, never stops the pipeline
        return None
    if not m.any():
        return None
    ys, xs = np.nonzero(m)
    cw, ch = r.width / mp.width, r.height / mp.height
    cx = float(r.left) + (xs.mean() + 0.5) * cw
    cy = float(r.top) + (ys.mean() + 0.5) * ch
    area = float(len(xs)) * cw * ch
    return MaskPerson(cx, cy, area, (float(r.left), float(r.top), float(r.width), float(r.height)), m,
                      conf=float(obj.confidence))
