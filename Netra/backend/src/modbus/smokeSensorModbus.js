const Modbus = require("jsmodbus");
const net = require("net");
const { SmokePanel, loopCard, Camera, AlarmTimeline } = require("../models");
const SmokeSensor = require("../models/smokeSensor");
const { statusMappings } = require("../enums/smokeSensorStatus");
const { panelStatusMappings } = require("../enums/loopCardStatus");
const SmokeAlarm = require("../models/smokeAlarm");
const { Op, gte } = require("sequelize");
const DeviceCameraMapping = require("../models/deviceCamereMapping");
const { controllCamera } = require("../camera/ptz");
const { emitAlarmCameraPopup, emitNotification, emitAlarmTriggered, emitLatestAlarmCameraPopup } = require("../socket/socketManager");
const CameraPresets = require("../models/cameraPresets");
const { sendSmokeAlarmEmail } = require("../emailservice/emailcontroller");
const { listAlarmDetails } = require("../controllers/alarmController");
const { triggerHooter } = require("../utils/hooterService");

async function readFromAllSmokeSensors() {
  try {
    const panels = await SmokePanel.findAll({
      where: { isDeleted: false },
      include: {
        model: loopCard,
        where: { isDeleted: false },
        required: false,
      },
    });

    if (panels.length === 0) {
      console.log("No SmokePanels found");
      return;
    }

    for (const panel of panels) {
      console.log(`Processing SmokePanel: ${panel.name}`);
      try {
        await connectToPanel(panel); // Handle connection for this panel
      } catch (error) {
        console.error(`Failed to process SmokePanel ${panel.name}:`, error);
      }
    }
  } catch (error) {
    console.error("Error reading from smoke sensor:", error);
  }
}

async function connectToPanel(panel) {
  return new Promise((resolve, reject) => {
    const socket = new net.Socket();
    const client = new Modbus.client.TCP(socket, panel.slaveId);

    socket.connect({ host: panel.ipAddress, port: panel.port }, async () => {
      try {
        const panelStartingAddress = panel.startingAddress;
        const panelCount = 4;
        const panelResponse = await client.readHoldingRegisters(
          panelStartingAddress - 1,
          panelCount
        );
        const panelHexData = panelResponse.response._body.valuesAsArray
          .map((value) => value.toString(16).padStart(4, "0"))
          .join("");
        console.log(`Data from Panel ${panel.name}:`, panelHexData);
        await updatePanelStatus(panel, panelHexData);

        for (const loopCard of panel.loopCards) {
          const startingAddress = loopCard.startingAddress;

          const maxDevice = await SmokeSensor.findOne({
            where: { loopCardId: loopCard.id, isDeleted: false },
            order: [["deviceId", "DESC"]],
            attributes: ["deviceId"],
          });

          if (!maxDevice) {
            console.log(`No devices found for LoopCard ${loopCard.loopCardId}`);
            continue;
          }

          const count = Math.ceil(maxDevice.deviceId / 2);

          const hexData = await readMultipleRegisters(
            client,
            startingAddress,
            count
          );
          const statusCodes = hexToStatusCodes(hexData);

          await updateSmokeSensorStatus(loopCard.id, statusCodes);
        }

        panel.isOnline = true;
        await panel.save();
        resolve();
      } catch (error) {
        panel.isOnline = false;
        await panel.save();

        reject(error);
      } finally {
        socket.end();
      }
    });

    socket.on("error", async (err) => {
      console.error("Socket error:", err);
      panel.isOnline = false;
      await panel.save();
      reject(err);
    });
  });
}

async function readMultipleRegisters(client, startingAddress, count) {
  const MAX_REGISTERS = 125;
  const readOperations = [];

  for (let offset = 0; offset < count; offset += MAX_REGISTERS) {
    const quantity = Math.min(MAX_REGISTERS, count - offset);
    readOperations.push(
      client.readHoldingRegisters(startingAddress + offset, quantity)
    );
  }

  const responses = await Promise.all(readOperations);
  return responses
    .flatMap((response) => response.response._body.valuesAsArray)
    .map((value) => value.toString(16).padStart(4, "0"))
    .join("");
}

function hexToStatusCodes(hexString) {
  const statusCodes = [];
  for (let i = 0; i < hexString.length; i += 2) {
    const hexByte = hexString.substr(i, 2);
    const status = statusMappings[hexByte] || "Unknown";
    statusCodes.push(status);
  }
  return statusCodes;
}

async function updateSmokeSensorStatus(loopCardId, statusCodes) {
  try {
    const sensors = await SmokeSensor.findAll({
      where: { loopCardId, isDeleted: false },
      order: [["deviceId", "ASC"]],
    });
    if (!sensors || sensors.length === 0) {
      console.log(`No smoke sensors found for LoopCard ${loopCardId}`);
      return;
    }

    for (const [index, sensor] of sensors.entries()) {
      const newStatus = statusCodes[index] || "Unknown";
      const previousStatus = sensor.status;
      sensor.status = newStatus;
      await sensor.save();
      console.log(
        `Updated SmokeSensor ${sensor.id}, ${sensor.deviceId} status to ${sensor.status}`
      );

      // Check if the status is "fire" or "pre-alarm" and create an alarm if so
      console.log(previousStatus);
      console.log(newStatus);
      if (
        (newStatus === "Fire" || newStatus === "Pre Alarm") &&
        previousStatus !== newStatus
      ) {
        console.log("inside alarm");

        await createSmokeSensorAlarm(sensor.id, newStatus,sensor.name);
      }
      else {
         const existingMapping = await DeviceCameraMapping.findAll({
    where: { smokeSensorId: sensor.id, latestAlarm: true },
  });

    }
  }
  } catch (error) {
    console.error(
      `Error updating smoke sensor status for LoopCard ${loopCardId}:`,
      error
    );
  }
}

async function updatePanelStatus(panel, hexData) {
  const statusFields = [
    "MainsStatus",
    "BatteryStatus",
    "ChargerStatus",
    "NAC1Status",
    "NAC2Status",
  ];
  const statusValues = hexData.match(/.{1,2}/g);

  if (statusValues.length < 7) {
    console.error(`Insufficient data to update panel statuses: ${hexData}`);
    return;
  }

  try {
    console.log(panelStatusMappings.mainsStatus[statusValues[1].toLowerCase()]);
    panel.MainsStatus =
      panelStatusMappings.mainsStatus[statusValues[1].toLowerCase()] ?? null;
    panel.BatteryStatus =
      panelStatusMappings.batteryStatus[statusValues[2].toLowerCase()] ?? null;
    panel.ChargerStatus =
      panelStatusMappings.chargerStatus[statusValues[4].toLowerCase()] ?? null;
    panel.NAC1Status =
      panelStatusMappings.nac1Status[statusValues[5].toLowerCase()] ?? null;
    panel.NAC2Status =
      panelStatusMappings.nac2Status[statusValues[6].toLowerCase()] ?? null;

    await panel.save();
    console.log(`Updated SmokePanel ${panel.name} statuses.`);
  } catch (error) {
    console.error(
      `Error updating statuses for SmokePanel ${panel.name}:`,
      error
    );
  }
}

async function createSmokeSensorAlarm(smokeSensorId, alarmType,sensorName) {
  try {

   const createALarm =  await SmokeAlarm.create({
      alarmType,
      smokeSensorId,
    });
    await AlarmTimeline.create({
            smokealarmId: createALarm.id,
            alarmStatus: "Pending",
          });
    console.log(`Alarm created for SmokeSensor ${smokeSensorId}: ${alarmType}`);
    await triggerHooter({ smokeSensorId : smokeSensorId });
 await sendSmokeAlarmEmail({alarmType,sensorName})
    const mappedCamera = await DeviceCameraMapping.findOne({
      where: { smokeSensorId },
      order: [["id", "DESC"]],
      include: [
        {
          model: Camera,
        },
        {
                model: CameraPresets,
                attributes: ["presetId"],
              },
      ],
    });
    if (mappedCamera) {

      const data = {
        cameraId: mappedCamera.cameraId,
        action: "start",
        channel: mappedCamera.Camera.channel,
        code: "GotoPreset",
        arg1: 0,
        arg2: mappedCamera.CameraPreset.presetId || 0,
        arg3: 0,
      };
      if(mappedCamera.Camera.ptz == true){
      try {
               await controllCamera(data);
               } catch (error) {
        console.log("PTZ failed for camera ", error)
               }
      }

      emitAlarmTriggered();
      emitAlarmCameraPopup(mappedCamera.cameraId);
      emitLatestAlarmCameraPopup(mappedCamera.cameraId)
    }
    // }
  } catch (error) {
    console.error(
      `Error creating alarm for SmokeSensor ${smokeSensorId}:`,
      error
    );
  }
}

module.exports = readFromAllSmokeSensors;
