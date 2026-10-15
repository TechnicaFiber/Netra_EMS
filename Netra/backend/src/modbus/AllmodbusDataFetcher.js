const Modbus = require("modbus-serial");
const {
  Dts,
  Channel,
  Zone,
  Alarm,
  AlarmTimeline,
  User,
} = require("../models/index");
const Temperature = require("../models/Temperature");
const Registry = require("../models/registry");
const { Op } = require("sequelize");
const ZoneAlarmInfo = require("../models/zoneAlarmInfo");
const {
  TriggerSystemState,
  emitAlarmTriggered,
  emitNotification,
  emitAlarmCameraPopup,
  emitLatestAlarmCameraPopup,
} = require("../socket/socketManager");
const {
  createAlarm,
  listAlarmDetails,
} = require("../controllers/alarmController");
const { AlarmType } = require("../enums/alarmType");
const { getPointAtDistance } = require("../utils/zoneUtils");
const { sendAlarmEmail } = require("../emailservice/emailcontroller");
const channelAlarmInfo = require("../models/channelAlarmInfo");
const {
  getCameraPresetForAlarmPosition,
  getCameraPresetForChannel,
  clearDeviceMappingLatestAlarmZone,
  clearDeviceMappingLatestAlarmChannel,
} = require("../utils/cameraPopup");
const { controllCamera } = require("../camera/ptz");
const { triggerHooter } = require("../utils/hooterService");

async function fetchDts() {
  try {
    const dts = await Dts.findAll({
      where: { connectionType: "Ethernet", isDeleted: false },
      attributes: ["id", "ipAddress", "port", "version"],
      order: [["id", "ASC"]],
    });
    const dtsList = dts.map((d) => d.toJSON());
    return dtsList;
  } catch (error) {
    console.error("Error fetching DTS:", error);
    throw error;
  }
}

async function fetchRegister(deviceId) {
  const registry = await Registry.findOne({
    where: { deviceId },
    include: [{ model: Dts, attributes: ["channelCount", "totalZoneCount"] }],
  });
  return registry;
}

async function readDataFromDevice(device) {
  let modbusClient;
  try {
    const { id: deviceId, ipAddress, port, version } = device;
    modbusClient = new Modbus();
    await modbusClient.connectTCP(ipAddress, { port });
    await Dts.update({ isOnline: true }, { where: { id: deviceId } });
    console.log(`Connected to Modbus device at ${deviceId}`);
    const registry = await fetchRegister(deviceId);
    const {
      systemStatusAddress,
      fibreBrokenAddress,
      fibreAlarmAddress,
      zoneAlarmAddress,
      fibreBrokenPositionAddress,
    } = registry;
    const { channelCount, totalZoneCount } = registry.Dt;
    const zoneAlarmRegisterCount = 4;
    const numberOfRegisters =
      zoneAlarmAddress + totalZoneCount * zoneAlarmRegisterCount;
    const alarmStatusData = await modbusClient.readDiscreteInputs(
      0,
      numberOfRegisters,
    );

    const holdingregisterstart = fibreBrokenPositionAddress;
    const holdingregistercount =
      version == "2.0"
        ? channelCount +
          totalZoneCount * 8 +
          channelCount * 3 +
          totalZoneCount * 3
        : channelCount +
          totalZoneCount * 5 +
          channelCount * 3 +
          totalZoneCount * 8;
    const alarmValuePositionData = await readRegistersInChunks(
      modbusClient,
      holdingregisterstart,
      holdingregistercount,
    );
    const systemStatus = alarmStatusData.data[systemStatusAddress];

    TriggerSystemState();
    await updateSystemStatus(deviceId, systemStatus);

    const fibreBroken = alarmStatusData.data.slice(
      fibreBrokenAddress,
      fibreBrokenAddress + channelCount,
    );
    const fibreAlarm = alarmStatusData.data.slice(
      fibreAlarmAddress,
      fibreAlarmAddress + channelCount,
    );
    const zoneAlarm = alarmStatusData.data.slice(
      zoneAlarmAddress,
      zoneAlarmAddress + totalZoneCount * zoneAlarmRegisterCount,
    );
    const FiberBrokePositionData = alarmValuePositionData.slice(
      0,
      channelCount,
    );

    const ZoneAlarmStartindex =
      version == "2.0"
        ? channelCount
        : channelCount + totalZoneCount * 5 + channelCount * 3;
    const zoneAlarmendindex =
      version == "2.0"
        ? channelCount + totalZoneCount * 8
        : channelCount +
          totalZoneCount * 5 +
          channelCount * 3 +
          totalZoneCount * 8;
    const zoneAlaramdata = alarmValuePositionData.slice(
      ZoneAlarmStartindex,
      zoneAlarmendindex,
    );

    const Tempstartindex =
      version == "2.0"
        ? channelCount + totalZoneCount * 8 + channelCount * 3
        : channelCount;
    const Tempendindex =
      version == "2.0"
        ? channelCount +
          totalZoneCount * 8 +
          channelCount * 3 +
          totalZoneCount * 3
        : channelCount * totalZoneCount * 5;
    const realtimetemperature = alarmValuePositionData.slice(
      Tempstartindex,
      Tempendindex,
    );

    const zoneIds = await getZoneIds(deviceId);
    await updateTemperatureTable(realtimetemperature, zoneIds, version);
    await updateFibreBrokenStatus(
      fibreBroken,
      deviceId,
      FiberBrokePositionData,
    );

    const fibreAlarmIndices = getTrueIndices(fibreAlarm);
    const fibreAlarmFalseIndices = getFalseIndices(fibreAlarm);
    fibreAlarmIndices.forEach(async (index) => {
      const channel = await Channel.findOne({
        where: { channelNumber: index, deviceId, isDeleted: false },
        attributes: ["id", "channelName", "channelNumber", "zoneCount"],
      });
      if (!channel) {
        return;
      }
      await Channel.update(
        { fibreAlarmStatus: true },
        { where: { id: channel.id } },
      );
      const zoneStartIndex = await getPreviousTotalZones(index, deviceId);
      const currentZoneStatus = zoneAlarm.slice(
        zoneStartIndex * zoneAlarmRegisterCount,
        (zoneStartIndex + channel.zoneCount) * zoneAlarmRegisterCount,
      );
      const currentZoneValues = zoneAlaramdata.slice(
        zoneStartIndex * 8,
        (zoneStartIndex + channel.zoneCount) * 8,
      );
      await updateZoneAlarmInfo(channel, currentZoneStatus, currentZoneValues);
    });

    fibreAlarmFalseIndices.forEach(async (index) => {
      const channel = await Channel.findOne({
        where: { channelNumber: index, deviceId, isDeleted: false },
        attributes: ["id", "channelName", "channelNumber", "zoneCount"],
      });
      if (!channel) {
        return;
      }
      await Channel.update(
        { fibreAlarmStatus: false },
        { where: { id: channel.id } },
      );
      const zoneStartIndex = await getPreviousTotalZones(index, deviceId);
      const currentZoneStatus = zoneAlarm.slice(
        zoneStartIndex * zoneAlarmRegisterCount,
        (zoneStartIndex + channel.zoneCount) * zoneAlarmRegisterCount,
      );
      const currentZoneValues = zoneAlaramdata.slice(
        zoneStartIndex * 8,
        (zoneStartIndex + channel.zoneCount) * 8,
      );
      await updateZoneAlarmInfo(channel, currentZoneStatus, currentZoneValues);
    });
  } catch (error) {
    await modbusClient.close();
    console.error(
      `Error communicating with Modbus device at ${device.ipAddress}:${device.port}:`,
      error,
    );
    await Dts.update({ isOnline: false }, { where: { id: device.id } });
  } finally {
    // Disconnect from the Modbus device
    await modbusClient.close();

    console.log(
      `Disconnected from Modbus device at ${device.ipAddress}:${device.port}`,
    );
  }
}

async function updateFibreBrokenStatus(
  fibreBroken,
  deviceId,
  FiberBrokePositionData,
) {
  try {
    for (let index = 0; index < fibreBroken.length; index++) {
      const fibreBrokeStatus = fibreBroken[index];
      const fiberBreakPosition = FiberBrokePositionData[index];
      const channel = await Channel.findOne({
        where: { channelNumber: index + 1, deviceId, isDeleted: false },
      });

      if (channel) {
        await Channel.update(
          { fibreBrokeStatus },
          { where: { id: channel.id } },
        );

        const existingAlarmInfo = await channelAlarmInfo.findOne({
          where: { channelId: channel.id },
        });

        const wasFiberBreak = existingAlarmInfo
          ? existingAlarmInfo.FiberBreak
          : false;
        const newFiberBreak = fibreBrokeStatus;

        if (wasFiberBreak && !newFiberBreak) {
          const alarm = await Alarm.findOne({
            where: {
              channelId: channel.id,
              alarmType: "Fibre Break",
              isCleared: false,
            },
          });
          if (alarm) {
            await alarm.update({ isCleared: true });
            await AlarmTimeline.create({
              alarmId: alarm.id,
              alarmStatus: "Reset from DTS",
            });
            emitAlarmTriggered();
          }
        }

        // Update or create record in channelAlarmInfo
        if (existingAlarmInfo) {
          await existingAlarmInfo.update({
            fault: fibreBrokeStatus,
            FiberBreak: fiberBreakPosition !== 0,
            fiberBreakPosition:
              fiberBreakPosition !== 0 ? fiberBreakPosition : 0,
          });
        } else {
          await channelAlarmInfo.create({
            fault: fibreBrokeStatus,
            FiberBreak: fiberBreakPosition !== 0,
            fiberBreakPosition:
              fiberBreakPosition !== 0 ? fiberBreakPosition : 0,
            channelId: channel.id,
          });
        }

        // If new fiber break, create alarm and alarm timeline
        if (!wasFiberBreak && newFiberBreak && fiberBreakPosition !== 0) {
          const alarm = await Alarm.create({
            alarmType: AlarmType.FIBRE_BREAK,
            alarmValue: 0,
            alarmPosition: fiberBreakPosition,
            channelId: channel.id,
            isCleared: false,
          });

          await AlarmTimeline.create({
            alarmId: alarm.id,
            alarmStatus: "Pending",
          });
          await triggerHooter({ channelId: channel.id });
          emitAlarmTriggered();
          const cameraDetials = await getCameraPresetForChannel(
            channel.id,
            fiberBreakPosition,
          );
          if (cameraDetials) {
            const ptzDta = {
              cameraId: cameraDetials.cameraId,
              action: "start",
              channel: cameraDetials.channel,
              code: "GotoPreset",
              arg1: 0,
              arg2: cameraDetials.presetId,
              arg3: 0,
            };
            if (cameraDetials.cameraType == true) {
              try {
                await controllCamera(ptzDta);
              } catch (error) {
               console.log("PTZ failed for camera ", error);
              }
            }
            emitAlarmCameraPopup(cameraDetials.cameraId);
            emitLatestAlarmCameraPopup(cameraDetials.cameraId);
          }
        }
      }
    }
  } catch (error) {
    console.log(error);
    throw error;
  }
}

async function getZoneIds(deviceId) {
  try {
    const channels = await Channel.findAll({
      where: { deviceId, isDeleted: false },
      include: [
        {
          model: Zone,
          where: { isDeleted: false },
          required: true,
          order: [["zoneNumber", "ASC"]],
          separate: true,
        },
      ],
      order: [["channelNumber", "ASC"]],
    });

    // Extract zone IDs in the order specified by the channels and their zones
    const zoneIds = channels.reduce((acc, channel) => {
      const sortedZoneIds = channel.Zones.map((zone) => zone.id);
      return acc.concat(sortedZoneIds);
    }, []);
    console.log(zoneIds);
    return zoneIds;
  } catch (error) {
    console.log(error);
    throw error;
  }
}

// Function to read data from each device sequentially
async function readDataFromDevices(batchSize = 1) {
  try {
    const devices = await fetchDts();
    console.log(devices);

    // Process devices in batches
    for (let i = 0; i < devices.length; i += batchSize) {
      const batch = devices.slice(i, i + batchSize);
      await Promise.all(batch.map((device) => readDataFromDevice(device)));
    }

    console.log("All devices processed successfully.");
  } catch (error) {
    console.log("Error reading data from devices:", error);
    throw error;
  }
}

async function updateSystemStatus(deviceId, systemStatus) {
  try {
    console.log("UpdateSystemStatus");
    const status = systemStatus ? true : false;
    await Dts.update({ status }, { where: { id: deviceId } });
  } catch (error) {
    console.log(error);
    throw error;
  }
}

function getTrueIndices(array) {
  const trueIndices = [];
  array.forEach((value, index) => {
    if (value === true) {
      trueIndices.push(index + 1);
    }
  });
  return trueIndices;
}

function getFalseIndices(array) {
  const falseIndices = [];
  array.forEach((value, index) => {
    if (value === false) {
      falseIndices.push(index + 1);
    }
  });
  return falseIndices;
}

async function getPreviousTotalZones(channelNumber, deviceId) {
  try {
    const totalPreviousZones = await Channel.sum("zoneCount", {
      where: {
        channelNumber: {
          [Op.lt]: channelNumber,
        },
        deviceId,
        isDeleted: false,
      },
    });
    return totalPreviousZones || 0;
  } catch (error) {
    throw error;
  }
}

async function updateZoneAlarmInfo(
  channel,
  currentZoneStatus,
  alarmValuePositionData,
) {
  try {
    const { zoneCount, id: channelId } = channel;
    for (let i = 0; i < zoneCount; i++) {
      const zoneStatusIndex = i * 4;
      const alarmValueIndex = i * 8;
      const [
        preAlarmTriggered,
        maxTemperatureAlarmTriggered,
        rateAlarmTriggered,
        deviationAlarmTriggered,
      ] = currentZoneStatus.slice(zoneStatusIndex, zoneStatusIndex + 4);
      const [
        preAlarmValue,
        preAlarmPosition,
        maxTemperatureAlarmValue,
        maxTemperatureAlarmPosition,
        rateAlarmValue,
        rateAlarmPosition,
        deviationAlarmValue,
        deviationAlarmPosition,
      ] = alarmValuePositionData.slice(alarmValueIndex, alarmValueIndex + 8);

      const zone = await getZone(channelId, i);
      const TEMP_OFFSET = 0.1;
      if (zone) {
        const {
          id: zoneId,
          zoneName,
          maxTempEnable,
          tempRateEnable,
          prealarmEnable,
          deviationAlarmEnable,
        } = zone;
        const updateValues = {
          maxTemperatureAlarmTriggered: maxTempEnable
            ? maxTemperatureAlarmTriggered
            : false,
          rateAlarmTriggered: tempRateEnable ? rateAlarmTriggered : false,
          preAlarmTriggered: prealarmEnable ? preAlarmTriggered : false,
          deviationAlarmTriggered: deviationAlarmEnable
            ? deviationAlarmTriggered
            : false,
          preAlarmValue: prealarmEnable
            ? Number((preAlarmValue * TEMP_OFFSET).toFixed(2))
            : 0,
          preAlarmPosition: prealarmEnable ? preAlarmPosition : 0,
          maxTemperatureAlarmValue: maxTempEnable
            ? Number((maxTemperatureAlarmValue * TEMP_OFFSET).toFixed(2))
            : 0,
          maxTemperatureAlarmPosition: maxTempEnable
            ? maxTemperatureAlarmPosition
            : 0,
          rateAlarmValue: tempRateEnable
            ? Number((rateAlarmValue * TEMP_OFFSET).toFixed(2))
            : 0,
          rateAlarmPosition: tempRateEnable ? rateAlarmPosition : 0,
          deviationAlarmValue: deviationAlarmEnable
            ? Number((deviationAlarmValue * TEMP_OFFSET).toFixed(2))
            : 0,
          deviationAlarmPosition: deviationAlarmEnable
            ? deviationAlarmPosition
            : 0,
          zoneId,
        };

        const existingAlarmInfo = await ZoneAlarmInfo.findOne({
          where: { zoneId },
        });

        await ZoneAlarmInfo.upsert(updateValues);

        // Check for each alarm type and create or clear the alarm as needed
        await handleAlarm(
          AlarmType.PRE_ALARM,
          preAlarmTriggered,
          Number((preAlarmValue * TEMP_OFFSET).toFixed(2)),
          preAlarmPosition,
          zoneId,
          existingAlarmInfo ? existingAlarmInfo.preAlarmTriggered : false,
          existingAlarmInfo ? existingAlarmInfo.preAlarmPosition : 0,
          prealarmEnable,
        );
        await handleAlarm(
          AlarmType.MAX_TEMPERATURE_ALARM,
          maxTemperatureAlarmTriggered,
          Number((maxTemperatureAlarmValue * TEMP_OFFSET).toFixed(2)),
          maxTemperatureAlarmPosition,
          zoneId,
          existingAlarmInfo
            ? existingAlarmInfo.maxTemperatureAlarmTriggered
            : false,
          existingAlarmInfo ? existingAlarmInfo.maxTemperatureAlarmPosition : 0,
          maxTempEnable,
        );
        await handleAlarm(
          AlarmType.RATE_ALARM,
          rateAlarmTriggered,
          Number((rateAlarmValue * TEMP_OFFSET).toFixed(2)),
          rateAlarmPosition,
          zoneId,
          existingAlarmInfo ? existingAlarmInfo.rateAlarmTriggered : false,
          existingAlarmInfo ? existingAlarmInfo.rateAlarmPosition : 0,
          tempRateEnable,
        );
        await handleAlarm(
          AlarmType.DEVIATION_ALARM,
          deviationAlarmTriggered,
          Number((deviationAlarmValue * TEMP_OFFSET).toFixed(2)),
          deviationAlarmPosition,
          zoneId,
          existingAlarmInfo ? existingAlarmInfo.deviationAlarmTriggered : false,
          existingAlarmInfo ? existingAlarmInfo.deviationAlarmPosition : 0,
          deviationAlarmEnable,
        );

        console.log(
          `Updated alarm conditions for ${zoneName} in channel ${channel.channelName}`,
        );
      } else {
        console.warn(
          `Zone ${i + 1} not found in channel ${channel.channelNumber}`,
        );
      }
    }
  } catch (error) {
    console.error("Error updating zone alarm conditions:", error);
    throw error;
  }
}

async function handleAlarm(
  alarmType,
  alarmTriggered,
  alarmValue,
  alarmPosition,
  zoneId,
  wasAlarmTriggered,
  existingAlarmposition,
  alarmEnabled,
) {
  try {
    const whereCondition = { zoneId, isCleared: false };
    const data = { alarmType, alarmValue, alarmPosition, zoneId };
    if (
      ((alarmTriggered && !wasAlarmTriggered) ||
        (alarmTriggered &&
          wasAlarmTriggered &&
          existingAlarmposition != alarmPosition)) &&
      alarmEnabled
    ) {
      // Create a new alarm if it is triggered and wasn't previously triggered
      const newAlarm = await createAlarm({
        alarmType,
        alarmValue,
        alarmPosition,
        zoneId,
      });
      await AlarmTimeline.create({
        alarmId: newAlarm.id,
        alarmStatus: "Pending",
      });
      await triggerHooter({ zoneId: zoneId });
      emitAlarmTriggered();
      await Zone.update({ alarmStatus: true }, { where: { id: zoneId } });
      const cameraDetials = await getCameraPresetForAlarmPosition(
        zoneId,
        alarmPosition,
      );
      if (cameraDetials) {
        const ptzDta = {
          cameraId: cameraDetials.cameraId,
          action: "start",
          channel: cameraDetials.channel,
          code: "GotoPreset",
          arg1: 0,
          arg2: cameraDetials.presetId,
          arg3: 0,
        };
        if (cameraDetials.cameraType == true) {
          try {
            await controllCamera(ptzDta);
          } catch (error) {
            console.log("PTZ failed for camera ", error);
          }
        }
        emitAlarmCameraPopup(cameraDetials.cameraId);
        emitLatestAlarmCameraPopup(cameraDetials.cameraId);
      }
      const users = await User.findAll({
        where: { isActive: true, isDeleted: false },
      });
      const emailAddresses = users.map((user) => user.email);
      const zoneDetails = await getAlarmZoneDetails(zoneId);
      const emailData = {
        ...data,
        ...zoneDetails,
      };
      sendAlarmEmail(emailData, emailAddresses);
    } else if (!alarmTriggered && wasAlarmTriggered) {
      // Clear the alarm if it was previously triggered and is no longer triggered
      const existingAlarm = await Alarm.findAll({ where: whereCondition });
      if (existingAlarm) {
        for (const alarm of existingAlarm) {
          await Alarm.update({ isCleared: true }, { where: { id: alarm.id } });
          await AlarmTimeline.create({
            alarmId: alarm.id,
            alarmStatus: "Reset from DTS",
          });
        }
        const remainingAlarms = await Alarm.count({
          where: { zoneId, isCleared: false },
        });
        if (remainingAlarms === 0) {
          await Zone.update({ alarmStatus: false }, { where: { id: zoneId } });
        }
        emitAlarmTriggered();
      }
    }
  } catch (error) {
    console.error(error);
    throw error;
  }
}

async function updateTemperatureTable(
  realtimetemperature,
  zoneIds,
  dtsversion,
) {
  try {
    const TEMP_OFFSET = 0.1;
    if (dtsversion == "2.0") {
      for (let i = 0; i < realtimetemperature.length; i += 3) {
        const maximumvalue = Number(
          (realtimetemperature[i] * TEMP_OFFSET).toFixed(2),
        );
        const temperatureratevalue = Number(
          (realtimetemperature[i + 1] * TEMP_OFFSET).toFixed(2),
        );
        const deviationvalue = Number(
          (realtimetemperature[i + 2] * TEMP_OFFSET).toFixed(2),
        );

        const zoneId = zoneIds[Math.floor(i / 3)];

        await Temperature.create({
          maximumvalue,
          temperatureratevalue,
          deviationvalue,
          zoneId,
        });
      }
    } else {
      for (let i = 0; i < realtimetemperature.length; i += 5) {
        const maximumvalue = Number(
          (realtimetemperature[i] * TEMP_OFFSET).toFixed(2),
        );
        const temperatureratevalue = Number(
          (realtimetemperature[i + 1] * TEMP_OFFSET).toFixed(2),
        );
        const deviationvalue = Number(
          (realtimetemperature[i + 2] * TEMP_OFFSET).toFixed(2),
        );
        const AverageValue = Number(
          (realtimetemperature[i + 3] * TEMP_OFFSET).toFixed(2),
        );
        const MaxTempPosition = realtimetemperature[i + 4];

        const zoneId = zoneIds[Math.floor(i / 5)];

        await Temperature.create({
          maximumvalue,
          temperatureratevalue,
          deviationvalue,
          AverageValue,
          MaxTempPosition,
          zoneId,
        });
      }
    }

    console.log("Temperature table updated successfully.");
  } catch (error) {
    console.error("Error updating Temperature table:", error);
    throw error;
  }
}

async function getZone(channelId, index) {
  return await Zone.findOne({
    where: {
      channelId,
      zoneNumber: index + 1,
      isDeleted: false,
    },
  });
}
async function getAlarmZoneDetails(zoneId) {
  try {
    const zone = await Zone.findOne({
      where: { id: zoneId },
      include: {
        model: Channel,
        attributes: ["id", "channelName"],
        include: {
          model: Dts,
          attributes: ["id", "dtsName"],
        },
      },
    });

    if (!zone) {
      throw new Error("Zone not found");
    }
    const zoneDetails = {
      zoneName: zone.zoneName,
      channelName: zone.Channel.channelName,
      dtsName: zone.Channel.Dt.dtsName,
    };

    return zoneDetails;
  } catch (error) {
    console.error("Error fetching zone and DTS details:", error);
    throw error;
  }
}

async function readRegistersInChunks(
  modbusClient,
  startAddress,
  totalRegisters,
) {
  const MAX_REGISTERS = 125;
  let allData = [];
  let currentAddress = startAddress;
  let remainingRegisters = totalRegisters;

  while (remainingRegisters > 0) {
    const registersToRead = Math.min(MAX_REGISTERS, remainingRegisters);
    const chunkData = await modbusClient.readHoldingRegisters(
      currentAddress,
      registersToRead,
    );

    allData = allData.concat(chunkData.data);
    currentAddress += registersToRead;
    remainingRegisters -= registersToRead;
  }

  return allData;
}

module.exports = {
  readDataFromDevices,
};
