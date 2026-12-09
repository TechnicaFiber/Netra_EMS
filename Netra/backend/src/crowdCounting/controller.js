// controller.js -- what the crowd counting pages ask for: the live numbers, Reset Count, Set Occupancy,
// and the counting lines (Configure Line) with the camera snapshot to draw them on.
const { execFile } = require("child_process");
const crowdState = require("./crowdState");
const aiLink = require("./aiLink");
const aiConfig = require("./aiConfig");
const CrowdCameraLine = require("../models/crowdCameraLine");
const CrowdRoom = require("../models/crowdRoom");
const CrowdRoomCamera = require("../models/crowdRoomCamera");
const Camera = require("../models/camera");
const CameraDetails = require("../models/cameraDetail");

function getState(req, res) {
  const p = crowdState.payload();
  res.json({ cameras: p.cameras, room_base: p.room_base, ai_connected: p.ai_connected });
}

function resetCounts(req, res) {
  const n = crowdState.resetAll();
  res.json({ success: true, cameras_reset: n });
}

// the IPs of the cameras NETRA has in this room (the AI program identifies a camera by its IP)
async function roomCameraIps(roomId) {
  const room = await CrowdRoom.findOne({
    where: { roomId, isDeleted: false },
    include: [{ model: CrowdRoomCamera, as: "roomCameras", include: [{ model: Camera, include: [CameraDetails] }] }],
  });
  if (!room) return null;
  return room.roomCameras
    .map((rc) => (rc.Camera && rc.Camera.CameraDetail ? rc.Camera.CameraDetail.ip : null))
    .filter(Boolean)
    .map(String);
}

async function setOccupancy(req, res) {
  const { room_id: roomId, occupancy } = req.body || {};
  if (!roomId || typeof roomId !== "string") {
    return res.status(400).json({ success: false, message: "room_id is required" });
  }
  if (!Number.isInteger(occupancy) || occupancy < 0 || occupancy > 100000) {
    return res.status(400).json({ success: false, message: "occupancy must be a whole number from 0 to 100000" });
  }
  try {
    const ips = await roomCameraIps(roomId);
    if (ips === null) return res.status(404).json({ success: false, message: `no room ${roomId}` });
    const n = crowdState.setOccupancy(roomId, occupancy, ips);
    res.json({ success: true, room_id: roomId, occupancy, cameras_reset: n });
  } catch (error) {
    console.error("Error setting the room occupancy:", error);
    res.status(500).json({ success: false, message: error.message });
  }
}

// ---- Counting lines (Crowd Counting > Add Room & Camera > Configure Line) ----

// { "<cameraId>": {x1, y1, x2, y2, invert} } for every camera that has a line
async function getLineConfig(req, res) {
  try {
    const out = {};
    for (const l of await CrowdCameraLine.findAll()) {
      out[l.cameraId] = { x1: l.x1, y1: l.y1, x2: l.x2, y2: l.y2, invert: l.invert };
    }
    res.json(out);
  } catch (error) {
    console.error("Error reading the counting lines:", error);
    res.status(500).json({ success: false, message: error.message });
  }
}

const isFraction = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1;

// body: { camera_id, p1: {x, y}, p2: {x, y}, invert }   (x, y = fractions of the picture, 0..1)
async function saveLineConfig(req, res) {
  const { camera_id: cameraId, p1, p2, invert } = req.body || {};
  const id = Number(cameraId);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, message: "camera_id is required" });
  }
  if (!p1 || !p2 || ![p1.x, p1.y, p2.x, p2.y].every(isFraction)) {
    return res.status(400).json({ success: false, message: "p1 and p2 need x and y from 0 to 1" });
  }
  if (Math.hypot(p2.x - p1.x, p2.y - p1.y) < 0.02) {
    return res.status(400).json({ success: false, message: "the two points are too close together" });
  }
  try {
    const camera = await Camera.findOne({ where: { id, isDeleted: false } });
    if (!camera) return res.status(404).json({ success: false, message: "camera not found" });
    await CrowdCameraLine.upsert({ cameraId: id, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, invert: !!invert });
    aiLink.reloadConfig();
    res.json({ success: true });
  } catch (error) {
    console.error("Error saving the counting line:", error);
    res.status(500).json({ success: false, message: error.message });
  }
}

// One JPEG picture of the camera (for drawing the line), taken with ffmpeg from its RTSP stream.
// Taken here and not by the AI program, so it also works for a camera the AI program does not watch yet.
async function cameraSnapshot(req, res) {
  const id = Number(req.params.id);
  try {
    const camera = await Camera.findOne({ where: { id, isDeleted: false }, include: [CameraDetails] });
    if (!camera) return res.status(404).json({ success: false, message: "camera not found" });
    const url = await aiConfig.rtspUrlFor(camera);
    if (!url) return res.status(502).json({ success: false, message: "this camera has no RTSP address (is it reachable?)" });
    execFile(
      process.env.FFMPEG_PATH || "ffmpeg",
      ["-hide_banner", "-loglevel", "error", "-rtsp_transport", "tcp", "-i", url,
        "-frames:v", "1", "-q:v", "3", "-f", "image2", "-vcodec", "mjpeg", "pipe:1"],
      { encoding: "buffer", timeout: 15000, maxBuffer: 20 * 1024 * 1024 },
      (error, stdout) => {
        if (error || !stdout || stdout.length === 0) {
          // (the message may hold the RTSP address with the password: not logged)
          console.warn(`[crowd] snapshot of camera ${id} failed${error && error.code === "ENOENT" ? ": ffmpeg is not installed" : ""}`);
          return res.status(502).json({ success: false, message: "Could not get a picture from this camera." });
        }
        res.set("Content-Type", "image/jpeg");
        res.set("Cache-Control", "no-store");
        res.send(stdout);
      }
    );
  } catch (error) {
    console.error("Error taking a camera snapshot:", error.message);
    res.status(500).json({ success: false, message: "Could not get a picture from this camera." });
  }
}

module.exports = { getState, resetCounts, setOccupancy, roomCameraIps, getLineConfig, saveLineConfig, cameraSnapshot };
