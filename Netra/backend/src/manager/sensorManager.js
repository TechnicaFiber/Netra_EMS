const { listAllsensors } = require("../controllers/sensorController");

const getAllSensorType = async (req, res) => {
  try {
    const Allsensors = await listAllsensors();
    res.status(200).json({ success: true, data: Allsensors });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

module.exports = { getAllSensorType };
