const express = require('express');
const router = express.Router();
const { fetchCameraStreamUrl, getCameraById } = require('../camera/onvif');
const Camera = require('../models/camera');
const CrowdRoom = require('../models/crowdRoom');
const CrowdRoomCamera = require('../models/crowdRoomCamera');
const aiConfig = require('../crowdCounting/aiConfig');

router.get('/camera/:cameraId/rtsp-url', async (req, res) => {
  const expected = process.env.AI_VIDEO_INTERNAL_TOKEN || '';
  const supplied = req.get('x-ai-video-token') || '';
  if (expected && supplied !== expected) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }

  try {
    const camera = await getCameraById(req.params.cameraId);
    const rtspUrl = await fetchCameraStreamUrl(req.params.cameraId);
    if (!rtspUrl) {
      return res.status(404).json({ success: false, message: 'No RTSP URL available' });
    }
    return res.json({
      success: true,
      cameraId: camera.id,
      cameraName: camera.name,
      rtspUrl,
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
});

// Lists every non-deleted camera that CURRENTLY resolves to a live RTSP
// stream -- added for the AI-video layer's auto-discovery mode, so it can
// pick up whatever cameras actually work right now instead of a hand-
// maintained id list. A camera failing to resolve (offline, misconfigured,
// no stream) is simply left out of the result, not treated as an error.
router.get('/cameras', async (req, res) => {
  const expected = process.env.AI_VIDEO_INTERNAL_TOKEN || '';
  const supplied = req.get('x-ai-video-token') || '';
  if (expected && supplied !== expected) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }

  try {
    const allCameras = await Camera.findAll({ where: { isDeleted: false }, attributes: ['id', 'name'] });
    const results = [];
    for (const camera of allCameras) {
      try {
        const rtspUrl = await fetchCameraStreamUrl(camera.id);
        if (rtspUrl) {
          results.push({ cameraId: camera.id, cameraName: camera.name, rtspUrl });
        }
      } catch (error) {
        // Not currently reachable/resolvable -- excluded, not a request failure.
      }
    }
    return res.json({ success: true, cameras: results });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
});

// Room->camera-id config for AI-video/video-cpp (see room_config.hpp for the
// exact shape this must produce). The frontend's Crowd Counting pages write
// rooms/camera assignments to Postgres via crowdCountingRoute.js; this is
// where video-cpp reads that same data back at startup instead of a
// hand-edited rooms.json. A room with zero cameras assigned is left out
// entirely -- room_config.cpp's parser rejects an empty "camera_ids" array
// outright (unless auto_discover is set, which this DB-backed path never
// uses), so an empty room here would crash video-cpp's config load rather
// than just being an inactive room.
router.get('/rooms', async (req, res) => {
  const expected = process.env.AI_VIDEO_INTERNAL_TOKEN || '';
  const supplied = req.get('x-ai-video-token') || '';
  if (expected && supplied !== expected) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }

  try {
    const rooms = await CrowdRoom.findAll({
      where: { isDeleted: false },
      include: [{ model: CrowdRoomCamera, as: 'roomCameras', include: [{ model: Camera, attributes: ['id', 'isOnline'] }] }],
      order: [['id', 'ASC']],
    });

    const shaped = rooms
      .map((room) => ({
        room_id: room.roomId,
        camera_ids: room.roomCameras
          .slice()
          .sort((a, b) => a.displayIndex - b.displayIndex)
          .map((rc) => String(rc.cameraId)),
        // NETRA camera management's own green/red status (checked every few seconds): the counting
        // program only connects a camera while it is green here.
        online_camera_ids: room.roomCameras
          .filter((rc) => rc.Camera && rc.Camera.isOnline)
          .map((rc) => String(rc.cameraId)),
      }))
      .filter((room) => room.camera_ids.length > 0);

    return res.json({ rooms: shaped });
  } catch (error) {
    console.error('Error resolving room config for AI-video layer:', error);
    return res.status(500).json({ success: false, message: 'Failed to resolve room config.' });
  }
});

// What the crowd-counting AI program (netra_overhead) counts: the cameras added to Crowd Counting rooms,
// with their RTSP address, IP and counting line. See src/crowdCounting/aiConfig.js.
// The answer holds camera passwords (inside the RTSP addresses), so it is given ONLY to a program on this
// same machine (the AI container uses the host network), plus the token check when a token is set.
function isLocalRequest(req) {
  const addr = (req.socket && req.socket.remoteAddress) || "";
  return addr === "127.0.0.1" || addr === "::1" || addr === "::ffff:127.0.0.1";
}

router.get('/crowd/ai-config', async (req, res) => {
  const expected = process.env.AI_VIDEO_INTERNAL_TOKEN || '';
  const supplied = req.get('x-ai-video-token') || '';
  if (!isLocalRequest(req) || (expected && supplied !== expected)) {
    return res.status(403).json({ success: false, message: 'Forbidden' });
  }
  try {
    const cfg = await aiConfig.build({ summary: req.query.summary === '1' });
    return res.json({ success: true, ...cfg });
  } catch (error) {
    console.error('Error building the crowd-counting config for the AI program:', error.message);
    return res.status(500).json({ success: false, message: 'Failed to build the crowd-counting config.' });
  }
});

module.exports = router;
