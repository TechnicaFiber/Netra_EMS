const rtu = require("../utils/rtuClient");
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
  emitActiveAlarmData,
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
      where: { connectionType: "RTU", isDeleted: false },
      attributes: ["id", "slaveId", "com"],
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
  try {
    const { id: deviceId, slaveId, com } = device;

    const registry = await fetchRegister(deviceId);

    if (!registry) {
      throw new Error(`No registry found for device ID ${deviceId}.`);
    }
    const {
      systemStatusAddress,
      fibreBrokenAddress,
      fibreAlarmAddress,
      zoneAlarmAddress,
      zoneAlarmValueAddress,
      fibreBrokenPositionAddress,
    } = registry;
    const { channelCount, totalZoneCount } = registry.Dt;
    const numberOfRegisters = zoneAlarmAddress + totalZoneCount * 4;

    const alarmStatusData = await rtu.readRegisters(
      com,
      115200,
      slaveId,
      0,
      numberOfRegisters,
      "discrete",
    );
    const alarmValuePositionData = await rtu.readRegisters(
      com,
      115200,
      slaveId,
      fibreBrokenPositionAddress,
      zoneAlarmValueAddress + totalZoneCount * 8,
      "input",
    );
    await Dts.update({ isOnline: true }, { where: { id: device.id } });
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
      zoneAlarmAddress + totalZoneCount * 4,
    );
    const FiberBrokePositionData = alarmValuePositionData.data.slice(
      0,
      channelCount,
    );

    const zoneAlaramdata = alarmValuePositionData.data.slice(
      zoneAlarmValueAddress,
      zoneAlarmValueAddress + totalZoneCount * 8,
    );

    const zoneIds = await getZoneIds(deviceId);

    await updateTemperatureTable(zoneAlaramdata, zoneIds);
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
        zoneStartIndex * 4,
        (zoneStartIndex + channel.zoneCount) * 4,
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
        zoneStartIndex * 4,
        (zoneStartIndex + channel.zoneCount) * 4,
      );
      const currentZoneValues = zoneAlaramdata.slice(
        zoneStartIndex * 8,
        (zoneStartIndex + channel.zoneCount) * 8,
      );
      await updateZoneAlarmInfo(channel, currentZoneStatus, currentZoneValues);
    });
  } catch (err) {
    console.error("Error reading Modbus data:", err);
    await Dts.update({ isOnline: false }, { where: { id: device.id } });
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
            FiberBreak: fiberBreakPosition !== 0 && fibreBrokeStatus,
            fiberBreakPosition:
              fiberBreakPosition !== 0 ? fiberBreakPosition : 0,
          });
        } else {
          await channelAlarmInfo.create({
            fault: fibreBrokeStatus,
            FiberBreak: fiberBreakPosition !== 0 && fibreBrokeStatus,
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
          emitAlarmTriggered();
          await triggerHooter({ channelId: channel.id });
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
    return zoneIds;
  } catch (error) {
    console.log(error);
    throw error;
  }
}

// Function to read data from each device sequentially
async function readDataFromDevicesRTU(batchSize = 1) {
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
        zoneStatus,
        maxTemperatureAlarmTriggered,
        minTemperatureAlarmTriggered,
        rateAlarmTriggered,
      ] = currentZoneStatus.slice(zoneStatusIndex, zoneStatusIndex + 4);
      const [
        zoneId,
        AverageValue,
        maxTemperatureAlarmValue,
        maxTemperatureAlarmPosition,
        minTemperatureAlarmValue,
        minTemperatureAlarmPosition,
        rateAlarmValue,
        rateAlarmPosition,
      ] = alarmValuePositionData.slice(alarmValueIndex, alarmValueIndex + 8);

      const zone = await getZone(channelId, i);
      const TEMP_OFFSET = 0.01;
      if (zone) {
        const {
          id: zoneId,
          zoneName,
          maxTempEnable,
          minTempEnable,
          tempRateEnable,
        } = zone;
        const updateValues = {
          maxTemperatureAlarmTriggered: maxTempEnable
            ? maxTemperatureAlarmTriggered
            : false,
          minTemperatureAlarmTriggered: minTempEnable
            ? minTemperatureAlarmTriggered
            : false,
          rateAlarmTriggered: tempRateEnable ? rateAlarmTriggered : false,
          maxTemperatureAlarmValue: maxTempEnable
            ? Number((maxTemperatureAlarmValue * TEMP_OFFSET).toFixed(2))
            : 0,
          maxTemperatureAlarmPosition: maxTempEnable
            ? maxTemperatureAlarmPosition
            : 0,
          minTemperatureAlarmValue: minTempEnable
            ? Number((minTemperatureAlarmValue * TEMP_OFFSET).toFixed(2))
            : 0,
          minTemperatureAlarmPosition: minTempEnable
            ? minTemperatureAlarmPosition
            : 0,
          rateAlarmValue: tempRateEnable
            ? Number((rateAlarmValue * TEMP_OFFSET).toFixed(2))
            : 0,
          rateAlarmPosition: tempRateEnable ? rateAlarmPosition : 0,
          zoneId: zoneId,
        };

        const existingAlarmInfo = await ZoneAlarmInfo.findOne({
          where: { zoneId },
        });

        await ZoneAlarmInfo.upsert(updateValues);

        // Check for each alarm type and create or clear the alarm as needed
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
          AlarmType.MINIMUM_TEMPERATURE_ALARM,
          minTemperatureAlarmTriggered,
          Number((minTemperatureAlarmValue * TEMP_OFFSET).toFixed(2)),
          minTemperatureAlarmPosition,
          zoneId,
          existingAlarmInfo
            ? existingAlarmInfo.minTemperatureAlarmTriggered
            : false,
          existingAlarmInfo ? existingAlarmInfo.minTemperatureAlarmPosition : 0,
          minTempEnable,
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
      emitAlarmTriggered();
      await triggerHooter({ zoneId: zoneId });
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

async function updateTemperatureTable(realtimetemperature, zoneIds) {
  try {
    const TEMP_OFFSET = 0.01;

    for (let i = 0; i < realtimetemperature.length; i += 8) {
      const AverageValue = Number(
        (realtimetemperature[i + 1] * TEMP_OFFSET).toFixed(2),
      );
      const maximumvalue = Number(
        (realtimetemperature[i + 2] * TEMP_OFFSET).toFixed(2),
      );
      const MaxTempPosition = realtimetemperature[i + 3];
      const minimumvalue = Number(
        (realtimetemperature[i + 4] * TEMP_OFFSET).toFixed(2),
      );
      const minimumPosition = realtimetemperature[i + 5];
      const temperatureratevalue = Number(
        (realtimetemperature[i + 6] * TEMP_OFFSET).toFixed(2),
      );
      const zoneId = zoneIds[Math.floor(i / 8)];

      await Temperature.create({
        AverageValue,
        maximumvalue,
        MaxTempPosition,
        minimumvalue,
        minimumPosition,
        temperatureratevalue,
        zoneId,
      });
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

module.exports = {
  readDataFromDevicesRTU,
};
