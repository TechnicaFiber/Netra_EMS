const {
  createZone,
  updateZone,
  listZone,
  removeZone,
  zoneInfo,
  getTemperatureZoneDistance,
  listFilterZone,
  getAlarmZoneDetail,
  fetchCoordinates,
  createZoneCoordinates,
} = require("../controllers/zoneController");

const addZone = async (req, res) => {
  try {
    const zone = await createZone(req.body);
    res
      .status(200)
      .json({
        success: true,
        message: "Zone added successfully",
        zoneId: zone.id,
      });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const editZone = async (req, res) => {
  try {
    const { id: zoneId, ...remainingData } = req.body;
    await updateZone(zoneId, remainingData, req.body);
    res
      .status(200)
      .json({ success: true, message: "Zone updated successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getZoneInfo = async (req, res) => {
  try {
    const zoneId = req.body.id;
    const zone = await zoneInfo(zoneId);
    res.status(200).json({ success: true, data: zone });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAllZone = async (req, res) => {
  try {
    const allZone = await listZone(req.body);
    res.status(200).json({ success: true, data: allZone });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const deleteZone = async (req, res) => {
  try {
    const zoneId = req.body.id;
    await removeZone(zoneId);
    res
      .status(200)
      .json({ success: true, message: "Zone deleted successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getZoneDistances = async (req, res) => {
  try {
    const zoneDistances = await getTemperatureZoneDistance(req.body);
    res.status(200).json({ success: true, data: zoneDistances });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAllFilterZone = async (req, res) => {
  try {
    const allZone = await listFilterZone(req.body);
    res.status(200).json({ success: true, data: allZone });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getZoneDetail = async (req, res) => {
  try {
    const zoneDetail = await getAlarmZoneDetail(req.body);
    res.status(200).json({ success: true, data: zoneDetail });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getZoneCordinates = async (req, res) => {
  try {
    const zoneCordinates = await fetchCoordinates(req.body);
    res.status(200).json({ success: true, data: zoneCordinates });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const addZoneCordinates = async (req, res) => {
  try {
    await createZoneCoordinates(req.body);
    res
      .status(200)
      .json({ success: true, message: "Zone Cordinates created successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

module.exports = {
  addZone,
  editZone,
  getZoneInfo,
  getAllZone,
  deleteZone,
  getZoneDistances,
  getAllFilterZone,
  getZoneDetail,
  getZoneCordinates,
  addZoneCordinates,
};
