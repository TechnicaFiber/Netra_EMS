const {
  createDts,
  updateDts,
  listDts,
  removeDts,
  dtsInfo,
  listSerialPorts,
  deleteOldData,
  gettemperatureAverage,
  listAllDtsDashboard,
  listFilterDts,
  getMAxtemperature,
  listDtsPublic,
  listTemperatureByDts,
  listTemperatureByChannelOrZone,
  moveDataToExcel,
  moveDataToParquet,
} = require("../controllers/dtsController");

const addDts = async (req, res) => {
  try {
    const dts = await createDts(req.body);

    res.status(200).json({
      success: true,
      message: "DTS added successfully",
      dtsId: dts.id,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const editDts = async (req, res) => {
  try {
    const { id: dtsId, ...remainingData } = req.body;
    await updateDts(dtsId, remainingData);
    res
      .status(200)
      .json({ success: true, message: "DTS updated successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getDtsInfo = async (req, res) => {
  try {
    const dtsId = req.body.id;
    const dts = await dtsInfo(dtsId);
    res.status(200).json({ success: true, data: dts });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAllDts = async (req, res) => {
  try {
    const allDts = await listDts();
    res.status(200).json({ success: true, data: allDts });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const deleteDts = async (req, res) => {
  try {
    const dtsId = req.body.id;
    await removeDts(dtsId);
    res
      .status(200)
      .json({ success: true, message: "DTS deleted successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const listComs = async (req, res) => {
  try {
    const coms = await listSerialPorts();
    res.status(200).json({ success: true, data: coms });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const temperatureAverage = async (req, res) => {
  try {
    const temperature = await gettemperatureAverage(req.body);
    res.json({ success: true, message: { data: temperature } });
  } catch (error) {
    console.error("Error in temperatureAverage:", error);
    res.status(400).json({ success: false, message: error.message });
  }
};

const temperatureMaximum = async (req, res) => {
  try {
    const temperature = await getMAxtemperature(req.body);
    res.json({ success: true, message: { data: temperature } });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const deleteoldtemperaturedata = async (req, res) => {
  try {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const formattedDate = `${sevenDaysAgo.getFullYear()}-${String(
      sevenDaysAgo.getMonth() + 1
    ).padStart(2, "0")}-${String(sevenDaysAgo.getDate()).padStart(2, "0")}`;
    // Move data to parquete before deletion
      await moveDataToParquet(formattedDate)
    // Delete the old data
     await deleteOldData(formattedDate);
  } catch (error) {
    console.log(error);
  }
};

const getAllFilterDts = async (req, res) => {
  try {
    const allDts = await listFilterDts(req.body);
    res.status(200).json({ success: true, data: allDts });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAllDashboard = async (req, res) => {
  try {
    const allDts = await listAllDtsDashboard(req.body);
    res.status(200).json({ success: true, data: allDts });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAllDtsPublic = async (req, res) => {
  try {
    const allDts = await listDtsPublic();
    res.status(200).json({ success: true, data: allDts });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getLatestTemperatureForDts = async (req, res) => {
  try {
    const allTemperature = await listTemperatureByDts(req.body);
    res.status(200).json({ success: true, data: allTemperature });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getLatestTemperatureForZoneOrChannel = async (req, res) => {
  try {
    const allTemperature = await listTemperatureByChannelOrZone(req.body);
    res.status(200).json({ success: true, data: allTemperature });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

module.exports = {
  addDts,
  editDts,
  getDtsInfo,
  getAllDts,
  deleteDts,
  listComs,
  deleteoldtemperaturedata,
  temperatureAverage,
  getAllFilterDts,
  getAllDashboard,
  temperatureMaximum,
  getAllDtsPublic,
  getLatestTemperatureForDts,
  getLatestTemperatureForZoneOrChannel,
};
