// src/utils/cameratemperature.js
const axios = require("axios");
const Camera = require("../models/camera");

async function fetchCameraTemperatureData() {
  try {
    const cameras = await Camera.findAll({
      where: {
        connectionType: "Api",
        isDeleted: false,
        // isOnline: true
      },
    });

    for (const camera of cameras) {
      const { ip } = camera;

      try {
        const response = await axios.get(`http://${ip}:/api/box/1.json`, {
          params: { pretty: true, tempUnit: "C" },
        });

        const data = response.data;

        // Update camera details
        await Camera.update(
          {
            averageTemp: data.avgT,
            maxTemp: data.maxT,
            // maxPosition: JSON.stringify(data.maxPos),
            minTemp: data.minT,
            // minPosition: JSON.stringify(data.minPos)
          },
          {
            where: { id: camera.id },
          }
        );
      } catch (error) {
        console.error(
          `Error fetching data for camera ${camera.name}:`,
          error.message
        );
      }
    }
  } catch (error) {
    console.error("Error fetching cameras from database:", error.message);
  }
}

module.exports = fetchCameraTemperatureData;
