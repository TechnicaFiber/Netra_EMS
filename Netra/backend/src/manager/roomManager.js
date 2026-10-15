const {
  createRoom,
  updateRoom,
  listRoom,
  removeRoom,
  infoRoom,
  tableRoom,
  listDtsForRoom,
  tableRoomDts,
  listCamerasForRoom,
} = require("../controllers/roomController");
const {
  emitLiveRoomData,
  emitLiveRoomInfoData,
  emitLiveRoomDtsData,
} = require("../socket/socketManager");
let intervalId;
let infoTableRoomIntervalId;
let tableRoomDtsIntervalId;
const addRoom = async (req, res) => {
  try {
    const room = await createRoom(req.body);
    if (room) {
      res.status(200).json({
        success: true,
        message: "Room added successfully",
      });
    } else {
      res.status(400).json({ success: false, message: error.message });
    }
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const editRoom = async (req, res) => {
  try {
    const { id: roomId, ...remainingData } = req.body;
    await updateRoom(roomId, remainingData);
    res
      .status(200)
      .json({ success: true, message: "Room updated successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getRoomInfo = async (req, res) => {
  try {
    const roomId = req.body.id;
    const room = await infoRoom(roomId);
    res.status(200).json({ success: true, data: room });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAllRoom = async (req, res) => {
  try {
    const allRoom = await listRoom(req.body);
    res.status(200).json({ success: true, data: allRoom });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const deleteRoom = async (req, res) => {
  try {
    const roomId = req.body.id;
    await removeRoom(roomId);
    res
      .status(200)
      .json({ success: true, message: "Room deleted successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getTableRooms = async (req, res) => {
  try {
    const { roomId } = req.body;
    const roomsWithSensors = await tableRoom(roomId);
    if (!intervalId && !roomId) {
      intervalId = setInterval(async () => {
        emitLiveRoomData(await tableRoom());
      }, 10000);
    }
    if (!infoTableRoomIntervalId && roomId) {
      infoTableRoomIntervalId = setInterval(async () => {
        emitLiveRoomInfoData(await tableRoom(roomId));
      }, 10000);
    }
    res.status(200).json({ success: true, data: roomsWithSensors });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getTableRoomsDts = async (req, res) => {
  try {
    const { roomId } = req.body;
    const roomsWithDts = await tableRoomDts(roomId);
    if (!tableRoomDtsIntervalId) {
      tableRoomDtsIntervalId = setInterval(async () => {
        emitLiveRoomDtsData(await tableRoomDts());
      }, 7000);
    }
    res.status(200).json({ success: true, data: roomsWithDts });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getDtsForRoom = async (req, res) => {
  try {
    const dtsList = await listDtsForRoom(req.body.id);
    res.status(200).json({ success: true, data: dtsList });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getCamerasForRoom = async (req, res) => {
  try {
    const cameraList = await listCamerasForRoom();
    res.status(200).json({ success: true, data: cameraList });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const clearIntervalId = () => {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
};

const clearRoomInfoIntervalId = () => {
  if (infoTableRoomIntervalId) {
    clearInterval(infoTableRoomIntervalId);
    infoTableRoomIntervalId = null;
  }
};

const clearRoomDtsIntervalId = () => {
  if (tableRoomDtsIntervalId) {
    clearInterval(tableRoomDtsIntervalId);
    tableRoomDtsIntervalId = null;
  }
};

module.exports = {
  addRoom,
  editRoom,
  getRoomInfo,
  getAllRoom,
  deleteRoom,
  getTableRooms,
  getDtsForRoom,
  getTableRoomsDts,
  getCamerasForRoom,
  clearIntervalId,
  clearRoomInfoIntervalId,
  clearRoomDtsIntervalId,
};
