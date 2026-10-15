const express = require("express");
const router = express.Router();
const jwtAuthenticate = require("../middleware/jwtMiddleware");
const {
  addRoom,
  editRoom,
  getRoomInfo,
  getAllRoom,
  deleteRoom,
  getTableRooms,
  getDtsForRoom,
  getTableRoomsDts,
  getCamerasForRoom,
} = require("../manager/roomManager");
const { isUserOrAdmin } = require("../middleware/userMiddleware");

router.use("/room", jwtAuthenticate);
router.post("/room/add", isUserOrAdmin, addRoom);
router.post("/room/edit", isUserOrAdmin, editRoom);
router.post("/room/info", getRoomInfo);
router.post("/room/list", getAllRoom);
router.post("/room/delete", isUserOrAdmin, deleteRoom);
router.post("/room/table", getTableRooms);
router.post("/room/table/dts", getTableRoomsDts);
router.post("/room/dts", getDtsForRoom);
router.post("/room/cameras", getCamerasForRoom);

module.exports = router;
