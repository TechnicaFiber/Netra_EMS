const express = require("express");
const router = express.Router();
const jwtAuthenticate = require("../middleware/jwtMiddleware");
const { isUserOrAdmin } = require("../middleware/userMiddleware");
const CrowdRoom = require("../models/crowdRoom");
const CrowdRoomCamera = require("../models/crowdRoomCamera");
const Camera = require("../models/camera");
const CameraDetails = require("../models/cameraDetail");

router.use("/crowd-counting", jwtAuthenticate);

// Lists rooms with their assigned cameras (name/ip for display -- credentials stay in
// CameraDetails, never sent here). The Live page matches a camera to the numbers of the AI
// program by this camera's IP. This is what CrowdCountingConfigService fetches on load.
router.post("/crowd-counting/room/list", async (req, res) => {
  try {
    const rooms = await CrowdRoom.findAll({
      where: { isDeleted: false },
      include: [
        {
          model: CrowdRoomCamera,
          as: "roomCameras",
          include: [{ model: Camera, include: [CameraDetails] }],
        },
      ],
      order: [["id", "ASC"]],
    });
    res.json({ success: true, rooms: rooms.map((room) => room.toJSON()) });
  } catch (error) {
    console.error("Error listing crowd-counting rooms:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post("/crowd-counting/room/create", isUserOrAdmin, async (req, res) => {
  try {
    const { name, roomId } = req.body;
    if (!name || !roomId) {
      return res.status(400).json({ success: false, message: "name and roomId are required" });
    }
    // room ids (room1, room2, ...) are unique in the database, and a deleted room only gets isDeleted=true,
    // so its id stays taken. Adding a room with that id again brings the old record back (empty) instead of failing.
    let room = await CrowdRoom.findOne({ where: { roomId } });
    if (room && !room.isDeleted) {
      return res.status(409).json({ success: false, message: `Room id ${roomId} already exists` });
    }
    if (room) {
      await CrowdRoomCamera.destroy({ where: { crowdRoomId: room.id } });
      room.name = name;
      room.isDeleted = false;
      await room.save();
    } else {
      room = await CrowdRoom.create({ name, roomId });
    }
    res.json({ success: true, room });
  } catch (error) {
    console.error("Error creating crowd-counting room:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post("/crowd-counting/room/update", isUserOrAdmin, async (req, res) => {
  try {
    const { id, name } = req.body;
    const room = await CrowdRoom.findOne({ where: { id, isDeleted: false } });
    if (!room) return res.status(404).json({ success: false, message: "Room not found" });
    if (name) room.name = name;
    await room.save();
    res.json({ success: true, room });
  } catch (error) {
    console.error("Error updating crowd-counting room:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post("/crowd-counting/room/remove", isUserOrAdmin, async (req, res) => {
  try {
    const { id } = req.body;
    await CrowdRoom.update({ isDeleted: true }, { where: { id } });
    await CrowdRoomCamera.destroy({ where: { crowdRoomId: id } });
    res.json({ success: true });
  } catch (error) {
    console.error("Error removing crowd-counting room:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post("/crowd-counting/room/camera/add", isUserOrAdmin, async (req, res) => {
  try {
    const { crowdRoomId, cameraId, displayIndex } = req.body;
    if (!crowdRoomId || !cameraId) {
      return res.status(400).json({ success: false, message: "crowdRoomId and cameraId are required" });
    }
    const resolvedIndex = displayIndex || ((await CrowdRoomCamera.count({ where: { crowdRoomId } })) + 1);
    const link = await CrowdRoomCamera.create({ crowdRoomId, cameraId, displayIndex: resolvedIndex });
    res.json({ success: true, link });
  } catch (error) {
    console.error("Error adding camera to crowd-counting room:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Flat list of every registered (non-deleted) Netra camera, for the "pick a
// camera" dropdown on the Add Room & Camera page -- deliberately a clean,
// purpose-built shape rather than reusing /camera/list's NVR-nested one, so
// the frontend doesn't have to guess at that shape. No credentials in the
// response, just what's needed to identify a camera in a dropdown.
//
// Filters on BOTH Camera.isDeleted AND its parent CameraDetails.isDeleted --
// deleting a device (NVR/camera) in Device Management only ever marked the
// device itself deleted, never cascaded to its channel rows (fixed
// separately in cameraController.js's removeNvrOrCamera for new deletes),
// so a channel whose device was deleted could still show up here as a
// pickable camera even though it no longer exists in Camera Management.
router.post("/crowd-counting/camera/list", async (req, res) => {
  try {
    const cameras = await Camera.findAll({
      where: { isDeleted: false },
      include: [{ model: CameraDetails, where: { isDeleted: false }, required: true }],
      order: [["id", "ASC"]],
    });
    const shaped = cameras.map((cam) => ({
      id: cam.id,
      name: cam.name,
      ip: cam.CameraDetail ? cam.CameraDetail.ip : null,
      port: cam.CameraDetail ? cam.CameraDetail.port : null,
    }));
    res.json({ success: true, cameras: shaped });
  } catch (error) {
    console.error("Error listing cameras for crowd-counting picker:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post("/crowd-counting/room/camera/remove", isUserOrAdmin, async (req, res) => {
  try {
    const { id } = req.body; // CrowdRoomCamera row id
    await CrowdRoomCamera.destroy({ where: { id } });
    res.json({ success: true });
  } catch (error) {
    console.error("Error removing camera from crowd-counting room:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
