const {
  createPage,
  updatePage,
  listPage,
  removePage,
  infoPage,
  createLines,
  dashboardPage,
  updateLines,
  listPagesForRoom,
  getRealTimeTemperatureLine,
  removeLine,
  createSensorIcons,
  removeSensorIcon,
  connectSensorIcons,
  createLabel,
  updateLabel,
  removeLabel,
  createPageWithChildren,
  importMultiplePages,
} = require("../controllers/pageController");
const { emitLivePageDashboardData } = require("../socket/socketManager");

let pageDashboardInterval = null;
const addPage = async (req, res) => {
  try {
    const page = await createPage(req.body);
    res.status(200).json({
      success: true,
      message: "Page added successfully",
      pageId: page.id,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const editPage = async (req, res) => {
  try {
    const { id: pageId, ...remainingData } = req.body;
    await updatePage(pageId, remainingData);
    res
      .status(200)
      .json({ success: true, message: "Page updated successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getPageInfo = async (req, res) => {
  try {
    const pageId = req.body.id;
    const page = await infoPage(pageId);
    res.status(200).json({ success: true, data: page });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAllPage = async (req, res) => {
  try {
    const allPage = await listPage(req.body);
    res.status(200).json({ success: true, data: allPage });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const deletePage = async (req, res) => {
  try {
    const pageId = req.body.id;
    await removePage(pageId);
    res
      .status(200)
      .json({ success: true, message: "Page deleted successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const addLines = async (req, res) => {
  try {
    const pageId = req.body.pageId;
    await createLines(pageId, req.body);
    res
      .status(200)
      .json({ success: true, message: "Lines added successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getDashboardPage = async (req, res) => {
  try {
    const pageId = req.body.id;
    const page = await dashboardPage(pageId);
    clearDashboardPageIntervalId();
    if (!pageDashboardInterval) {
      pageDashboardInterval = setInterval(async () => {
        try {
          const data = await dashboardPage(pageId);
          emitLivePageDashboardData(data);
        } catch (err) {
          console.error(err);
          clearDashboardPageIntervalId();
        }
      }, 10000);
    }
    res.status(200).json({ success: true, data: page });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const editLine = async (req, res) => {
  try {
    await updateLines(req.body);
    res
      .status(200)
      .json({ success: true, message: "Line updated successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAllPagesForRoom = async (req, res) => {
  try {
    const pages = await listPagesForRoom(req.body);
    res.status(200).json({ success: true, data: pages });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getTemperatureForLine = async (req, res) => {
  try {
    const pages = await getRealTimeTemperatureLine(req.body);
    res.status(200).json({ success: true, data: pages });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const deleteLine = async (req, res) => {
  try {
    const lineId = req.body.id;
    await removeLine(lineId);
    res
      .status(200)
      .json({ success: true, message: "Fiber path deleted successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const addSensorIcons = async (req, res) => {
  try {
    await createSensorIcons(req.body);
    res
      .status(200)
      .json({ success: true, message: "SensorIcons added successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const deleteSensorIcon = async (req, res) => {
  try {
    const sensorIconId = req.body.id;
    await removeSensorIcon(sensorIconId);
    res
      .status(200)
      .json({ success: true, message: "SensorIcon deleted successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const mappingSensorIcons = async (req, res) => {
  try {
    await connectSensorIcons(req.body);
    res
      .status(200)
      .json({ success: true, message: "SensorIcons connected successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const clearDashboardPageIntervalId = () => {
  if (pageDashboardInterval) {
    clearInterval(pageDashboardInterval);
    pageDashboardInterval = null;
  }
};

const addLabel = async (req, res) => {
  try {
    await createLabel(req.body);
    res.status(200).json({
      success: true,
      message: "Label added successfully",
      // labelId: label.id,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const editLabel = async (req, res) => {
  try {
    const { id: labelId, ...remainingData } = req.body;
    await updateLabel(labelId, remainingData);
    res
      .status(200)
      .json({ success: true, message: "Label updated successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};
const deleteLabel = async (req, res) => {
  try {
    const labelId = req.body.id;
    await removeLabel(labelId);
    res
      .status(200)
      .json({ success: true, message: "Label deleted successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

async function importPage(req, res) {
  try {
    const payload = req.body; // your JSON payload
    const rootPage = await importMultiplePages(payload);
    res
      .status(201)
      .json({ message: "Page imported successfully", page: rootPage });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
}
module.exports = {
  addPage,
  editPage,
  getPageInfo,
  getAllPage,
  deletePage,
  addLines,
  getDashboardPage,
  editLine,
  getAllPagesForRoom,
  getTemperatureForLine,
  deleteLine,
  addSensorIcons,
  deleteSensorIcon,
  mappingSensorIcons,
  clearDashboardPageIntervalId,
  addLabel,
  editLabel,
  deleteLabel,
  importPage,
};
