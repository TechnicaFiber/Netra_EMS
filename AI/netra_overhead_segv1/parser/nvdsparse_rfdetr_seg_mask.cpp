// RF-DETR-Seg person reader that COUNTS FROM THE MASK (12 Nov 2026).
// Same model output as nvdsparse_rfdetr_seg_person.cpp (LibreYOLO 1.5.0 export, deepstream=True):
//   per image [queries, 6 + (netH/4)*(netW/4)] = x1 y1 x2 y2 score class + mask (whole canvas, quarter size, 0..1)
//   RF-DETR uses COCO category ids: PERSON = 1 (env RFDETR_PERSON_CLASS to override)
// What is different: the box handed to DeepStream (and so to the counting) is made FROM THE MASK,
// the same steps as Shranya's netra_overhead_seg_test.py:
//   1. person + score >= pre-cluster-threshold; mask pixel = probability > RFDETR_MASK_THR (0.5)
//   2. NMS on the MASKS: mask IoU >= RFDETR_MASK_NMS (0.4) -> keep the higher score (her NMS_IOU_THRESHOLD 0.4)
//   3. merge body parts: a mask <= RFDETR_PART_FRAC (0.5) of a bigger mask's area that touches it
//      (within RFDETR_TOUCH mask cells, 1 cell = 4 network px ~ 20x11 px on 1920x1080) is joined to it
//   4. box = tight box around the mask; RFDETR_SEG_POINT=centroid (default) moves it so its CENTRE is the mask's
//      centre of mass -> the counting point "center" = the mask centroid.  RFDETR_SEG_POINT=box: not moved.
//   An empty mask (rare) falls back to the model's own box.
// The mask handed to DeepStream for the screen is the merged mask, cropped to that box.
#include <algorithm>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <vector>
#include "nvdsinfer_custom_impl.h"

namespace {
float envf(const char *n, float d) { const char *v = std::getenv(n); return v ? static_cast<float>(std::atof(v)) : d; }
int envi(const char *n, int d) { const char *v = std::getenv(n); return v ? std::atoi(v) : d; }

struct Cand {
    float score;
    float bx1, by1, bx2, by2;          // model box, network px (fallback)
    std::vector<uint8_t> m;            // mask cells (mh * mw)
    int area;
    int gx0, gy0, gx1, gy1;            // mask cell rectangle, inclusive
};

void rect_of(Cand &c, int mw, int mh) {
    c.area = 0; c.gx0 = mw; c.gy0 = mh; c.gx1 = -1; c.gy1 = -1;
    for (int y = 0; y < mh; ++y)
        for (int x = 0; x < mw; ++x)
            if (c.m[y * mw + x]) {
                ++c.area;
                c.gx0 = std::min(c.gx0, x); c.gx1 = std::max(c.gx1, x);
                c.gy0 = std::min(c.gy0, y); c.gy1 = std::max(c.gy1, y);
            }
}

float box_iou(float a1, float b1, float a2, float b2, float c1, float d1, float c2, float d2) {
    const float iw = std::max(0.f, std::min(a2, c2) - std::max(a1, c1));
    const float ih = std::max(0.f, std::min(b2, d2) - std::max(b1, d1));
    const float in = iw * ih, un = (a2 - a1) * (b2 - b1) + (c2 - c1) * (d2 - d1) - in;
    return un > 0.f ? in / un : 0.f;
}

float overlap(const Cand &a, const Cand &b, int mw) {
    if (a.area == 0 || b.area == 0)
        return box_iou(a.bx1, a.by1, a.bx2, a.by2, b.bx1, b.by1, b.bx2, b.by2);
    if (a.gx0 > b.gx1 || b.gx0 > a.gx1 || a.gy0 > b.gy1 || b.gy0 > a.gy1)
        return 0.f;
    int in = 0;
    for (int y = std::max(a.gy0, b.gy0); y <= std::min(a.gy1, b.gy1); ++y)
        for (int x = std::max(a.gx0, b.gx0); x <= std::min(a.gx1, b.gx1); ++x)
            in += a.m[y * mw + x] & b.m[y * mw + x];
    return static_cast<float>(in) / static_cast<float>(a.area + b.area - in);
}

bool touching(const Cand &s, const Cand &b, int mw, int mh, int t) {
    if (s.gx0 > b.gx1 + t || b.gx0 > s.gx1 + t || s.gy0 > b.gy1 + t || b.gy0 > s.gy1 + t)
        return false;
    for (int y = s.gy0; y <= s.gy1; ++y)
        for (int x = s.gx0; x <= s.gx1; ++x) {
            if (!s.m[y * mw + x]) continue;
            for (int yy = std::max(0, y - t); yy <= std::min(mh - 1, y + t); ++yy)
                for (int xx = std::max(0, x - t); xx <= std::min(mw - 1, x + t); ++xx)
                    if (b.m[yy * mw + xx]) return true;
        }
    return false;
}
}  // namespace

extern "C" bool NvDsInferParseRfdetrSegMask(
    std::vector<NvDsInferLayerInfo> const &outputLayersInfo,
    NvDsInferNetworkInfo const &networkInfo,
    NvDsInferParseDetectionParams const &detectionParams,
    std::vector<NvDsInferInstanceMaskInfo> &objectList)
{
    if (outputLayersInfo.empty())
        return false;
    const NvDsInferLayerInfo &layer = outputLayersInfo[0];
    if (layer.inferDims.numDims != 2)
        return false;
    const int numQ = layer.inferDims.d[0];
    const int numCh = layer.inferDims.d[1];
    const int netW = static_cast<int>(networkInfo.width);
    const int netH = static_cast<int>(networkInfo.height);
    const int mw = netW / 4, mh = netH / 4;
    if (numCh != 6 + mw * mh)
        return false;
    const float thresh = detectionParams.perClassPreclusterThreshold.empty()
        ? 0.3f : detectionParams.perClassPreclusterThreshold[0];
    const int personCls = envi("RFDETR_PERSON_CLASS", 1);
    const float mthr = envf("RFDETR_MASK_THR", 0.5f);
    const float nmsIou = envf("RFDETR_MASK_NMS", 0.4f);
    const bool merge = envi("RFDETR_MERGE", 1) != 0;
    const float partFrac = envf("RFDETR_PART_FRAC", 0.5f);
    const int touch = envi("RFDETR_TOUCH", 1);
    const char *sp = std::getenv("RFDETR_SEG_POINT");
    const bool centroid = !(sp && std::strcmp(sp, "box") == 0);
    const float *out = static_cast<const float *>(layer.buffer);
    const float fW = static_cast<float>(netW), fH = static_cast<float>(netH);

    // 1. people with their binary masks
    std::vector<Cand> cands;
    for (int q = 0; q < numQ; ++q) {
        const float *p = out + static_cast<size_t>(q) * numCh;
        if (static_cast<int>(p[5] + 0.5f) != personCls || p[4] < thresh)
            continue;
        Cand c;
        c.score = p[4];
        c.bx1 = std::max(0.f, std::min(fW, p[0])); c.by1 = std::max(0.f, std::min(fH, p[1]));
        c.bx2 = std::max(0.f, std::min(fW, p[2])); c.by2 = std::max(0.f, std::min(fH, p[3]));
        c.m.assign(static_cast<size_t>(mw) * mh, 0);
        const float *m = p + 6;
        for (int i = 0; i < mw * mh; ++i)
            c.m[i] = m[i] > mthr ? 1 : 0;
        rect_of(c, mw, mh);
        if (c.area == 0 && (c.bx2 - c.bx1 < 1.f || c.by2 - c.by1 < 1.f))
            continue;
        cands.push_back(std::move(c));
    }

    // 2. NMS on the masks (higher score first)
    std::sort(cands.begin(), cands.end(), [](const Cand &a, const Cand &b) { return a.score > b.score; });
    std::vector<Cand> kept;
    for (auto &c : cands) {
        bool dup = false;
        for (const auto &k : kept)
            if (overlap(c, k, mw) >= nmsIou) { dup = true; break; }
        if (!dup)
            kept.push_back(std::move(c));
    }

    // 3. merge body parts into the bigger mask they touch (biggest first)
    std::vector<Cand> people;
    if (merge) {
        std::sort(kept.begin(), kept.end(), [](const Cand &a, const Cand &b) { return a.area > b.area; });
        for (auto &c : kept) {
            Cand *target = nullptr;
            if (c.area > 0)
                for (auto &k : people)
                    if (k.area > 0 && c.area <= partFrac * k.area && touching(c, k, mw, mh, touch)) { target = &k; break; }
            if (!target) { people.push_back(std::move(c)); continue; }
            for (size_t i = 0; i < target->m.size(); ++i)
                target->m[i] |= c.m[i];
            rect_of(*target, mw, mh);
        }
    } else {
        people = std::move(kept);
    }

    // 4. box from the mask (+ centroid), mask cropped to that box for the screen
    for (const auto &c : people) {
        float x1, y1, x2, y2;
        if (c.area > 0) {
            x1 = c.gx0 * 4.f; x2 = (c.gx1 + 1) * 4.f;
            y1 = c.gy0 * 4.f; y2 = (c.gy1 + 1) * 4.f;
            if (centroid) {
                double sx = 0, sy = 0;
                for (int y = c.gy0; y <= c.gy1; ++y)
                    for (int x = c.gx0; x <= c.gx1; ++x)
                        if (c.m[y * mw + x]) { sx += x; sy += y; }
                const float cx = static_cast<float>((sx / c.area + 0.5) * 4.0);
                const float cy = static_cast<float>((sy / c.area + 0.5) * 4.0);
                const float hw = (x2 - x1) / 2.f, hh = (y2 - y1) / 2.f;
                x1 = cx - hw; x2 = cx + hw; y1 = cy - hh; y2 = cy + hh;
            }
        } else {
            x1 = c.bx1; y1 = c.by1; x2 = c.bx2; y2 = c.by2;
        }
        x1 = std::max(0.f, std::min(fW, x1)); x2 = std::max(0.f, std::min(fW, x2));
        y1 = std::max(0.f, std::min(fH, y1)); y2 = std::max(0.f, std::min(fH, y2));
        const float w = x2 - x1, h = y2 - y1;
        if (w < 1.f || h < 1.f)
            continue;
        NvDsInferInstanceMaskInfo o;
        o.classId = 0;
        o.left = x1; o.top = y1; o.width = w; o.height = h;
        o.detectionConfidence = c.score;
        const int bw = std::max(1, static_cast<int>(w / 4.f + 0.5f));
        const int bh = std::max(1, static_cast<int>(h / 4.f + 0.5f));
        o.mask_width = bw;
        o.mask_height = bh;
        o.mask = new float[bw * bh];
        for (int yy = 0; yy < bh; ++yy) {
            const int sy = std::min(mh - 1, std::max(0, static_cast<int>((y1 + (yy + 0.5f) * h / bh) / 4.f)));
            for (int xx = 0; xx < bw; ++xx) {
                const int sx = std::min(mw - 1, std::max(0, static_cast<int>((x1 + (xx + 0.5f) * w / bw) / 4.f)));
                o.mask[yy * bw + xx] = c.area > 0 ? static_cast<float>(c.m[sy * mw + sx]) : 1.f;
            }
        }
        o.mask_size = sizeof(float) * bw * bh;
        objectList.push_back(o);
    }
    return true;
}

CHECK_CUSTOM_INSTANCE_MASK_PARSE_FUNC_PROTOTYPE(NvDsInferParseRfdetrSegMask);
