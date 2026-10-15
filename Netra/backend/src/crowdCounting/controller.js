// controller.js -- what the crowd counting pages ask for: the live numbers, Reset Count, Set Occupancy.
// (Counting lines are NOT handled here: they are set only in the AI program.)
const crowdState = require("./crowdState");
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

module.exports = { getState, resetCounts, setOccupancy, roomCameraIps };
