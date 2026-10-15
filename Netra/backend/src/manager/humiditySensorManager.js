const {
  createHumiditySensor,
  updateHumiditySensor,
  listHumiditySensor,
  removeHumiditySensor,
  infoHumiditySensor,
  fetchAlarm,
  listHumidityAlarm,
} = require("../controllers/humiditySensorController");

const addHumiditySensor = async (req, res) => {
  try {
    const humiditySensor = await createHumiditySensor(req.body);
    res.status(200).json({
      success: true,
      message: "Humidity Sensor added successfully",
      humiditySensorId: humiditySensor.id,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const editHumiditySensor = async (req, res) => {
  try {
    const { id: humiditySensorId, ...remainingData } = req.body;
    await updateHumiditySensor(humiditySensorId, remainingData);
    res
      .status(200)
      .json({ success: true, message: "Humidity Sensor updated successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getHumiditySensorInfo = async (req, res) => {
  try {
    const humiditySensorId = req.body.id;
    const humiditySensor = await infoHumiditySensor(humiditySensorId);
    res.status(200).json({ success: true, data: humiditySensor });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAllHumiditySensor = async (req, res) => {
  try {
    const allHumiditySensor = await listHumiditySensor(req.body);
    res.status(200).json({ success: true, data: allHumiditySensor });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const deleteHumiditySensor = async (req, res) => {
  try {
    const humiditySensorId = req.body.id;
    await removeHumiditySensor(humiditySensorId);
    res
      .status(200)
      .json({ success: true, message: "Humidity Sensor deleted successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getHumidityAlarm = async (req, res) => {
  try {
    const getAlarm = await fetchAlarm(req.body);
    res.status(200).json({ success: true, data: getAlarm });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getHumiditySensorAlarm = async (req, res) => {
  try {
    const humiditySensorId = req.body.id;
    const Aalrm = await listHumidityAlarm(humiditySensorId);
    res.status(200).json({ success: true, data: Aalrm });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};
module.exports = {
  addHumiditySensor,
  editHumiditySensor,
  getHumiditySensorInfo,
  getAllHumiditySensor,
  deleteHumiditySensor,
  getHumidityAlarm,
  getHumiditySensorAlarm
};
