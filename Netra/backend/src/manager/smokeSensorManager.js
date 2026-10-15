const {
  createPanel,
  createSensor,
  updateSmokeSensor,
  listSmokePanel,
  infoSmokeSensor,
  listloopCard,
  updateSmokePanel,
  listSmokeSensor,
  removeSmokePanel,
  getAllAlarm,
  listAllsensorsType,
  listsensorType,
  getPanelsWithSensorsByType,
  createVandorConfig,
  listVendors,
  updateVendor,
  removeVendor,
  listSmokeAlarm,
} = require("../controllers/smokeSensorController");

const addPanel = async (req, res) => {
  try {
    const Panel = await createPanel(req.body);
    res.status(200).json({
      success: true,
      message: "Panel added successfully",
      PanelId: Panel.id,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};
const addSensor = async (req, res) => {
  try {
    const Sensor = await createSensor(req.body);
    res.status(200).json({
      success: true,
      message: "Sensors added successfully",
      SensorId: Sensor.id,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};
const editSmokePanel = async (req, res) => {
  try {
    await updateSmokePanel(req.body);
    res
      .status(200)
      .json({ success: true, message: "Smoke Panel updated successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};
const editSmokeSensor = async (req, res) => {
  try {
    await updateSmokeSensor(req.body);
    res
      .status(200)
      .json({ success: true, message: "Smoke Sensors updated successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getSmokeSensorInfo = async (req, res) => {
  try {
    const smokeSensorId = req.body.id;
    const smokeSensor = await infoSmokeSensor(smokeSensorId);
    res.status(200).json({ success: true, data: smokeSensor });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAllSmokePanel = async (req, res) => {
  try {
    const allSmokePanel = await listSmokePanel(req.body);
    res.status(200).json({ success: true, data: allSmokePanel });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAllSmokeSensor = async (req, res) => {
  try {
    const allSmokeSensor = await listSmokeSensor(req.body, req.roleId);
    res.status(200).json({ success: true, data: allSmokeSensor });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const deleteSmokePanel = async (req, res) => {
  try {
    const smokePanelId = req.body.id;
    await removeSmokePanel(smokePanelId);
    res
      .status(200)
      .json({ success: true, message: "Smoke Panel deleted successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};
const getloopcard = async (req, res) => {
  try {
    const loopcard = await listloopCard(req.body);
    res.status(200).json({ success: true, data: loopcard });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getsmokeAlarm = async (req, res) => {
  try {
    const getAlarm = await getAllAlarm(req.body);
    res.status(200).json({ success: true, data: getAlarm });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getPannelsensorType = async (req, res) => {
  try {
    const Allsensors = await listAllsensorsType();
    res.status(200).json({ success: true, data: Allsensors });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};
const gesensorType = async (req, res) => {
  try {
    const Allsensors = await listsensorType();
    res.status(200).json({ success: true, data: Allsensors });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getpannelwithsensor = async (req, res) => {
  try {
    const Allsensors = await getPanelsWithSensorsByType();
    res.status(200).json({ success: true, data: Allsensors });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const addVendorConfig = async (req, res) => {
  try {
    await createVandorConfig(req);
    res
      .status(200)
      .json({
        success: true,
        message: "Vendor added successfully",
      });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAllVendor = async (req, res) => {
  try {
    const AllVendors = await listVendors();
    res.status(200).json({ success: true, data: AllVendors });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const editVendordetials = async (req, res) => {
  try {
    await updateVendor(req);
    res
      .status(200)
      .json({ success: true, message: "Vendor Detials updated successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const deleteVendordetials = async (req, res) => {
  try {
    const { id } = req.body;
    await removeVendor(id);
    res
      .status(200)
      .json({ success: true, message: "Vendor Detials Deleted successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getsmokeSensorAlarm = async (req, res) => {
  try {
    const smokePanelId = req.body.id;
    const Alarm = await listSmokeAlarm(smokePanelId);
    res.status(200).json({ success: true, data: Alarm });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};
module.exports = {
  addPanel,
  addSensor,
  editSmokePanel,
  editSmokeSensor,
  getSmokeSensorInfo,
  getAllSmokePanel,
  getAllSmokeSensor,
  deleteSmokePanel,
  getloopcard,
  getsmokeAlarm,
  getPannelsensorType,
  gesensorType,
  getpannelwithsensor,
  addVendorConfig,
  getAllVendor,
  editVendordetials,
  deleteVendordetials,
  getsmokeSensorAlarm
};
