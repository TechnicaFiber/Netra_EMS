const { Op, fn, col, literal } = require("sequelize");
const { Dts, HumiditySensor, Camera, CameraDetails, SmokePanel } = require("../models");
const net = require('net');
const ping = require("ping");
const Hooter = require("../models/hooter");
/**
 * Check if a camera is online via TCP port.
 * @param {string} ip 
 * @param {number} port 
 * @returns {Promise<boolean>}
 */

async function healthCheck() {
  try {
    // DTS counts
    const dtsCounts = await Dts.findAll({
      attributes: [
        [fn("COUNT", literal(`CASE WHEN "isDeleted" = false THEN 1 END`)), "availableCount"],
        [fn("COUNT", literal(`CASE WHEN "isOnline" = true AND "isDeleted" = false THEN 1 END`)), "onlineCount"],
      ],
      raw: true,
    });

    const dtsDevices = await Dts.findAll({
      where: { isDeleted: false },
      raw: true,
    });

    // Humidity Sensor counts
    const humidityCounts = await HumiditySensor.findAll({
      attributes: [
        [fn('COUNT', literal(`CASE WHEN "isDeleted" = false THEN 1 END`)), 'availableCount'],
        [fn('COUNT', literal(`CASE WHEN "isDeleted" = false AND "isOnline" = true THEN 1 END`)), 'onlineCount'],
      ],
      raw: true,
    });

    const humidityDevices = await HumiditySensor.findAll({
      where: { isDeleted: false },
      raw: true,
    });

    // Camera counts
  const cameraDetails = await CameraDetails.findAll({
      where: { isDeleted: false },
      raw: true,
    });

    // Fetch every camera in one query instead of one query per device (was N+1).
    const allCameras = await Camera.findAll({
      where: {
        isDeleted: false,
        nvrId: cameraDetails.map((d) => d.id),
      },
      attributes: ["id", "nvrId", "isOnline"],
      raw: true,
    });

    const camerasByNvrId = {};
    for (const cam of allCameras) {
      (camerasByNvrId[cam.nvrId] ||= []).push(cam);
    }

    const deviceSummary = [];

    for (const detail of cameraDetails) {
      const cams = camerasByNvrId[detail.id] || [];

      if (detail.type === "Camera") {
        // Standalone camera → check online status directly
        deviceSummary.push({
          id: detail.id,
          name: detail.name,
          type: "Camera",
          isOnline: cams[0] ? cams[0].isOnline : false
        });

      } else if (detail.type === "nvr") {
        // NVR → aggregate based on child cameras
        deviceSummary.push({
          id: detail.id,
          name: detail.name,
          type: "nvr",
          isOnline: cams.some(cam => cam.isOnline),
          totalCameras: cams.length
        });
      }
    }

    // Device count
    const totalDevices = deviceSummary.length;
    const onlineDevices = deviceSummary.filter(d => d.isOnline).length;

    // Smoke Panel counts
    const pannelCounts = await SmokePanel.findAll({
      attributes: [
        [fn('COUNT', literal(`CASE WHEN "isDeleted" = false THEN 1 END`)), 'totalCount'],
        [fn('COUNT', literal(`CASE WHEN "isDeleted" = false AND "isOnline" = true THEN 1 END`)), 'onlineCount'],
      ],
      raw: true,
    });

    const pannelDevices = await SmokePanel.findAll({
      where: { isDeleted: false },
      raw: true,
    });
    // ================= HOOTER =================
    const hooterCounts = await Hooter.findAll({
      attributes: [
        [fn("COUNT", literal(`1`)), "availableCount"],
        [fn("COUNT", literal(`CASE WHEN "isOnline" = true THEN 1 END`)), "onlineCount"],
      ],
      raw: true,
    });

    const hooterDevices = await Hooter.findAll({
      raw: true,
    });
const now = new Date();
const serverTime = now.toLocaleString()
    // Final object
    return {
      time : serverTime,
      dts: {
        counts: dtsCounts[0],
        devices: dtsDevices,
      },
      humiditySensors: {
        counts: humidityCounts[0],
        devices: humidityDevices,
      },
      cameras: {
        counts:{ availableCount: totalDevices,
       onlineCount:onlineDevices},
       devices: deviceSummary
      },
      smokePanels: {
        counts: pannelCounts[0],
        devices: pannelDevices,
      },
      hooters: {
        counts: hooterCounts[0],
        devices: hooterDevices,
      }
    };

  } catch (error) {
    console.error(error);
    throw new Error("Failed to fetch all device data");
  }
}

async function checkCameraStatus() {
  const cameras = await Camera.findAll({
    include: {
      model: CameraDetails,
      attributes: ['ip', 'port']
    }
  });

  // Check all cameras concurrently instead of one at a time: sequential awaits meant
  // N cameras x up to 3s timeout each could take far longer than the 5s scheduler
  // interval this runs on (e.g. 30 cameras with a few offline -> up to ~90s per run).
  await Promise.all(cameras.map(async (camera) => {
    const ip = camera.CameraDetail?.ip;
    const port = camera.CameraDetail?.port;

    if (!ip || !port) return;

    const online = await isCameraOnline(ip, port);

    await camera.update({ isOnline: online });
  }));

  console.log('Camera statuses updated.');
}

function isCameraOnline(ip, port) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(3000); // 3 seconds timeout

    socket.on('connect', () => {
      socket.destroy();
      resolve(true);
    });

    socket.on('error', () => {
      resolve(false);
    });

    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });

    socket.connect(port, ip);
  });
}


async function updateHooterStatus() {
  try {

    const hooters = await Hooter.findAll({
      attributes: ["id", "ipAddress"]
    });

    // Ping all hooters concurrently instead of one at a time (same reasoning as
    // checkCameraStatus: this runs on a 5s scheduler interval).
    await Promise.all(hooters.map(async (hooter) => {

      if (!hooter.ipAddress) return;

      try {

        const result = await ping.promise.probe(hooter.ipAddress, {
          timeout: 2
        });

        const isOnline = result.alive;

        await Hooter.update(
          { isOnline },
          { where: { id: hooter.id } }
        );

        console.log(
          `Hooter ${hooter.ipAddress} is ${isOnline ? "ONLINE" : "OFFLINE"}`
        );

      } catch (err) {

        await Hooter.update(
          { isOnline: false },
          { where: { id: hooter.id } }
        );

        console.log(`Ping failed for ${hooter.ipAddress}`);

      }

    }));

  } catch (error) {
    console.error("Error updating hooter status:", error);
  }
}

module.exports = {
   healthCheck,
   checkCameraStatus,
   updateHooterStatus
}