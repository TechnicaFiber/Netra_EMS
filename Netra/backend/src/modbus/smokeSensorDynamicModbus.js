const Modbus = require("jsmodbus");
const net = require("net");
const { Op } = require("sequelize");

const { SmokePanel, loopCard, Camera } = require("../models");
const SmokeSensor = require("../models/smokeSensor");
const { statusMappings } = require("../enums/smokeSensorStatus");
const { panelStatusMappings } = require("../enums/loopCardStatus");
const SmokeAlarm = require("../models/smokeAlarm");
const DeviceCameraMapping = require("../models/deviceCamereMapping");
const { controllCamera } = require("../camera/ptz");
const { emitAlarmCameraPopup, emitNotification } = require("../socket/socketManager");
const CameraPresets = require("../models/cameraPresets");
const PannelVendor = require("../models/pannelVendor");

async function readFromAllSmokeSensorsDynamic() {
  try {
    const panels = await SmokePanel.findAll({
      where: { isDeleted: false },
      include: [
        { model: loopCard, where: { isDeleted: false }, required: false },
        { model: PannelVendor, attributes: ["configData"] },
      ],
    });

    if (panels.length === 0) {
      console.log("No SmokePanels found");
      return;
    }

    for (const panel of panels) {
      console.log(`Processing SmokePanel: ${panel.name}`);
      try {
        await connectToPanel(panel);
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
        const vendorConfig = panel.PannelVendor?.configData;
        if (!vendorConfig) {
          throw new Error(`No config found for panel ${panel.name}`);
        }

        // ---- PANEL STATUS ----
        const { startingAddress, count } = vendorConfig.panelRegisters;
        const panelResponse = await client.readHoldingRegisters(startingAddress - 1, count);
        const panelHexData = panelResponse.response._body.valuesAsArray
          .map((value) => value.toString(16).padStart(4, "0"))
          .join("");
        await updatePanelStatus(panel, panelHexData);

        // ---- LOOP CARDS ----
        for (const loopCard of panel.loopCards) {
          const loopConfig = vendorConfig.loopCardRegisters.find(
            (lc) => lc.loopCardId === loopCard.id
          );
          if (!loopConfig) {
            console.warn(`No config found for LoopCard ${loopCard.id}`);
            continue;
          }

          const sensors = await SmokeSensor.findAll({
            where: { loopCardId: loopCard.id, isDeleted: false },
            order: [["deviceId", "ASC"]],
          });

          if (sensors.length === 0) {
            console.log(`No sensors found for LoopCard ${loopCard.id}`);
            continue;
          }

          const count = sensors.length * loopConfig.registersPerDevice;
          const hexData = await readMultipleRegisters(client, loopConfig.startingAddress, count);

          const statusCodes = hexToStatusCodes(hexData, vendorConfig.sensorMappings);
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
    readOperations.push(client.readHoldingRegisters(startingAddress + offset, quantity));
  }

  const responses = await Promise.all(readOperations);
  return responses
    .flatMap((response) => response.response._body.valuesAsArray)
    .map((value) => value.toString(16).padStart(4, "0"))
    .join("");
}

function hexToStatusCodes(hexString, sensorMappings = {}) {
  const statusCodes = [];
  for (let i = 0; i < hexString.length; i += 2) {
    const hexByte = hexString.substr(i, 2).toUpperCase();
    const status = sensorMappings[hexByte] || statusMappings[hexByte] || "Unknown";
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

    if (sensors.length === 0) {
      console.log(`No smoke sensors found for LoopCard ${loopCardId}`);
      return;
    }

    for (const [index, sensor] of sensors.entries()) {
      const newStatus = statusCodes[index] || "Unknown";
      const previousStatus = sensor.status;
      sensor.status = newStatus;
      await sensor.save();

      if (
        (newStatus === "Fire" || newStatus === "Pre Alarm") &&
        previousStatus !== newStatus
      ) {
        await createSmokeSensorAlarm(sensor.id, newStatus);
      }
    }
  } catch (error) {
    console.error(`Error updating smoke sensor status for LoopCard ${loopCardId}:`, error);
  }
}

async function updatePanelStatus(panel, hexData) {
  const statusValues = hexData.match(/.{1,2}/g);

  if (!statusValues || statusValues.length < 7) {
    console.error(`Insufficient data to update panel statuses: ${hexData}`);
    return;
  }

  try {
    panel.MainsStatus = panelStatusMappings.mainsStatus[statusValues[1].toLowerCase()] ?? null;
    panel.BatteryStatus = panelStatusMappings.batteryStatus[statusValues[2].toLowerCase()] ?? null;
    panel.ChargerStatus = panelStatusMappings.chargerStatus[statusValues[4].toLowerCase()] ?? null;
    panel.NAC1Status = panelStatusMappings.nac1Status[statusValues[5].toLowerCase()] ?? null;
    panel.NAC2Status = panelStatusMappings.nac2Status[statusValues[6].toLowerCase()] ?? null;

    await panel.save();
    console.log(`Updated SmokePanel ${panel.name} statuses.`);
  } catch (error) {
    console.error(`Error updating statuses for SmokePanel ${panel.name}:`, error);
  }
}

async function createSmokeSensorAlarm(smokeSensorId, alarmType) {
  try {
    await SmokeAlarm.create({ alarmType, smokeSensorId });

    const mappedCamera = await DeviceCameraMapping.findOne({
      where: { smokeSensorId },
      include: [
        { model: Camera },
        { model: CameraPresets, attributes: ["presetId"] },
      ],
    });

    if (mappedCamera) {
      const data = {
        cameraId: mappedCamera.cameraId,
        action: "start",
        channel: mappedCamera.Camera.channel,
        code: "GotoPreset",
        arg1: 0,
        arg2: mappedCamera.CameraPreset.presetId,
        arg3: 0,
      };
      await controllCamera(data);
      emitNotification();
      emitAlarmCameraPopup(mappedCamera.cameraId);
    }
  } catch (error) {
    console.error(`Error creating alarm for SmokeSensor ${smokeSensorId}:`, error);
  }
}

module.exports = readFromAllSmokeSensorsDynamic;
