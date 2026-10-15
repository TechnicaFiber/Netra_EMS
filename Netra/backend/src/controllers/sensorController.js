const { SensorType } = require("../enums/sensorTypes");

async function listAllsensors() {
  try {
    const sensorTypeValues = Object.values(SensorType);
    return sensorTypeValues;
  } catch (error) {
    console.error("Failed to get sensors", error);
    throw error;
  }
}
module.exports = { listAllsensors };
