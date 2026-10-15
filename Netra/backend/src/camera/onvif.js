const onvif = require("onvif");
const { getCameraById } = require("../camera/cameraService");
const Camera = require("../models/camera");
const express = require("express");
const axios = require("axios");
const http = require("http");
const WebSocket = require("ws");
const CameraPresets = require("../models/cameraPresets");
const { Op } = require('sequelize');
const app = express();
const port = 2000;

let currentServer = null;
let currentInterval = null;

app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*"); // Allow requests from any origin (replace '*' with your domain if specific)
  res.header("Access-Control-Allow-Methods", "GET, POST"); // Allow GET and POST requests
  res.header(
    "Access-Control-Allow-Headers",
    "Origin, X-Requested-With, Content-Type, Accept, Authorization"
  ); // Allow necessary headers
  next();
});

async function fetchCameraStreamUrl(cameraId) {
  try {
    const camera = await getCameraById(cameraId);
    console.log(camera.connectionType);

    if (camera.connectionType == "Onvif") {
      if (camera.rtsplink) {
        console.log("Returning stored RTSP link:", camera.rtsplink);
        return camera.rtsplink;
      }
      if (camera.CameraDetail.type == "nvr") {
        const subtype = camera.CameraDetail. streamType === "Assist Stream" ? 1 : 0;
        const rtspUrl = `rtsp://${camera.CameraDetail.username}:${camera.CameraDetail.password}@${camera.CameraDetail.ip}:554/cam/realmonitor?channel=${camera.channel}&subtype=${subtype}`;
        return rtspUrl;
      }
      return new Promise((resolve, reject) => {
        console.log(
          camera.CameraDetail.ip,
          camera.CameraDetail.username,
          camera.CameraDetail.password,
          camera.CameraDetail.port
        );
        new onvif.Cam(
          {
            hostname: camera.CameraDetail.ip,
            username: camera.CameraDetail.username,
            password: camera.CameraDetail.password,
          },
          function (err) {
            if (err) {
              console.error("Failed to connect to camera:", err);
              Camera.update({ isOnline: false }, { where: { id: camera.id } })
              //   .then(() => {
              //     console.log("Camera status updated to offline");
              //   })
              //   .catch((updateErr) => {
              //     console.error("Failed to update camera status:", updateErr);
              //   });
              // reject(err);
              // return;
              return resolve(null);
            }
            Camera.update({ isOnline: true }, { where: { id: camera.id } })
              .then(() => {
                console.log("Camera status updated to online");
              })
              .catch((updateErr) => {
                console.error("Failed to update camera status:", updateErr);
              });
            // Fetch the RTSP stream URL
            this.getStreamUri({ protocol: "RTSP" }, function (err, stream) {
              if (err) {
                console.error("Failed to get stream URI:", err);
                reject(err);
                return;
              }
              let newUrl = stream.uri.replace(
                "rtsp://",
                `rtsp://${camera.CameraDetail.username}:${camera.CameraDetail.password}@`
              );
              if (camera.CameraDetail. streamType === "Assist Stream") {
                newUrl = newUrl.replace("subtype=0", "subtype=1");
              }
              console.log("RTSP Stream URL:", newUrl);
              resolve(newUrl);
            });
          }
        );
      });
    } else if (camera.connectionType == "Api") {
      const cameraIp = camera.CameraDetail.ip;
      function startServer(cameraIp) {
        if (currentServer) {
          console.log("Stopping current server...");
          currentServer.close(() => {
            console.log("Current server stopped.");
          });

          if (currentInterval) {
            clearInterval(currentInterval);
            console.log("Current interval cleared.");
          }
        }

        const server = http.createServer(app);
        const wss = new WebSocket.Server({ server });

        wss.on("connection", (ws) => {
          console.log("Client connected");

          currentInterval = setInterval(async () => {
            try {
              const response = await axios.get(
                `http://${cameraIp}/api/image/current`,
                {
                  params: { imgformat: "JPEG", overlay: "on" },
                  responseType: "arraybuffer",
                }
              );
              const imageData = Buffer.from(response.data).toString("base64");
              ws.send(imageData);
              Camera.update({ isOnline: true }, { where: { id: camera.id } })
                .then(() => {
                  console.log("Camera status updated to online");
                })
                .catch((updateErr) => {
                  console.error("Failed to update camera status:", updateErr);
                });
            } catch (error) {
              console.error("Error fetching image data:", error.message);
              Camera.update({ isOnline: false }, { where: { id: camera.id } })
                .then(() => {
                  console.log("Camera status updated to offline");
                })
                .catch((updateErr) => {
                  console.error("Failed to update camera status:", updateErr);
                });
            }
          }, 2000);

          ws.on("close", () => {
            clearInterval(currentInterval);
            console.log("Client disconnected");
          });
        });

        server.listen(port, () => {
          console.log(`Server is running on http://localhost:${port}`);
        });

        currentServer = server;
      }

      startServer(cameraIp);
    }
  } catch (error) {
    console.error("Error fetching camera stream URL:", error);
    throw error;
  }
}


async function connectToCamera(cameraDetail) {
  return new Promise((resolve, reject) => {
    new onvif.Cam({
      hostname: cameraDetail.ip,
      username: cameraDetail.username,
      password: cameraDetail.password,
    }, function (err) {
      if (err) return reject(err);
      resolve(this);
    });
  });
}

// === Set a Preset ===
async function setPreset(camera, profileToken, presetName = 'Entrance Door') {
  return new Promise((resolve, reject) => {
    camera.setPreset({
      profileToken,
      presetName,
    }, (err, result) => {
      if (err) return reject(err);
      resolve(result);
    });
  });
}

// === Get All Presets ===
async function getPresets(camera, profileToken) {
  return new Promise((resolve, reject) => {
    camera.getPresets({ profileToken }, (err, presets) => {
      if (err) return reject(err);

      if (!Array.isArray(presets)) {
        if (presets && typeof presets === 'object') {
          presets = [presets];
        } else {
          return resolve([]);
        }
      }

      resolve(presets);
    });
  });
}

// === Delete a Preset ===
async function deletePreset(camera, profileToken, presetToken) {
  return new Promise((resolve, reject) => {
    camera.removePreset({ profileToken, presetToken }, (err, result) => {
      if (err) return reject(err);
      resolve(result);
    });
  });
}

async function setpresetz(data) {
  try {
    const { cameraId, action, presetName, presetId } = data;

    const cameradata = await getCameraById(cameraId);
    const cameraDetail = cameradata.CameraDetail;

    const camera = await connectToCamera(cameraDetail);
    const profileToken = camera.defaultProfile['$'].token;

    switch (action) {
      case 'setPreset': { 
        const result = await setPreset(camera, profileToken, presetName);
        const saved = await CameraPresets.create({
          cameraId,
          presetId: result[0].setPresetResponse[0].presetToken,
          presetName: presetName,
        });
        console.log('Preset set and saved:', saved);
        return { message: 'Preset set and saved to DB', preset: saved };
      }

      case 'getPreset': {
        const presets = await getPresets(camera, profileToken);
        if (!Array.isArray(presets) || presets.length === 0) return;

  const presetObj = presets[0];
  const cameraTokens = [];

  for (const [presetName, presetId] of Object.entries(presetObj)) {
    cameraTokens.push(presetId);

    await CameraPresets.upsert({
      cameraId,
      presetId,
      presetName,
      presetToken: presetId.toString()
    });
  }

  await CameraPresets.destroy({
    where: {
      cameraId,
      presetId: { [Op.notIn]: cameraTokens }
    }
  });
         return { message: 'Presets fetched', presets };
      }

      case 'deletePreset': {
        if (!presetId) throw new Error('presetToken is required to delete a preset.');

        const result = await deletePreset(camera, profileToken, presetId);

        const deleted = await CameraPresets.destroy({
          where: {
            cameraId,
            presetId,
          },
        });

        console.log('Preset deleted:', result, 'DB rows affected:', deleted);
        return { message: 'Preset deleted from camera and DB', result };
      }

      default:
        throw new Error('Invalid action. Use "set", "get", or "delete".');
    }
  } catch (error) {
    console.error('Camera operation failed:', error.message);
    throw error;
  }
}

async function syncpresets(cameraId) {
  try {
    let whereCondition = { ptz: true, isDeleted: false };

    if (cameraId) {
      whereCondition.id = cameraId; // restrict to a single camera
    }
    const cameras = await Camera.findAll({
      where: whereCondition,
      include: ['CameraDetail']
    });

    await Promise.allSettled(
  cameras.map(async (camera) => {
    const data = { cameraId: camera.id, action: "getPreset" };
    try {
      await setpresetz(data);
    } catch (err) {
      console.error(`Camera ID ${camera.id} failed:`, err.message);
    }
  })
);
  } catch (error) {
    console.error("Error Syncing cameras:", error.message);
  }
}


module.exports = {
  fetchCameraStreamUrl,
  getCameraById,
  setpresetz,
  syncpresets
};
