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
} = require("../socket/socketManager");
const { createAlarm } = require("../controllers/alarmController");
const { AlarmType } = require("../enums/alarmType");
const { getPointAtDistance } = require("../utils/zoneUtils");
const { sendAlarmEmail } = require("../emailservice/emailcontroller");

async function fetchDts() {
  try {
    const dts = await Dts.findAll({
      where: { connectionType: "Ethernet", isDeleted: false },
      attributes: ["id", "ipAddress", "port"],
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
    const { id: deviceId, ipAddress, port } = device;
    modbusClient = new Modbus();
    await modbusClient.connectTCP(ipAddress, { port });

    console.log(`Connected to Modbus device at ${deviceId}`);
    const registry = await fetchRegister(deviceId);
    const {
      systemStatusAddress,
      fibreBrokenAddress,
      fibreAlarmAddress,
      zoneAlarmAddress,
      zoneAlarmValueAddress,
      zoneRealTimeAddress,
    } = registry;
    const { channelCount, totalZoneCount } = registry.Dt;
    const zoneAlarmRegisterCount = 4;
    const numberOfRegisters =
      zoneAlarmAddress + totalZoneCount * zoneAlarmRegisterCount;
    const alarmStatusData = await modbusClient.readDiscreteInputs(
      0,
      numberOfRegisters,
    );

    // const alarmValuePositionData = await modbusClient.readHoldingRegisters(
    //   zoneAlarmValueAddress,
    //   totalZoneCount * 8 + channelCount * 3 + totalZoneCount * 3
    // );
    // Modbus 2.2

    const alarmValuePositionData = await modbusClient.readHoldingRegisters(
      zoneRealTimeAddress,
      zoneAlarmValueAddress + totalZoneCount * 8,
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
    const zoneAlaramdata = alarmValuePositionData.data.slice(
      totalZoneCount * 5 + channelCount * 3,
      totalZoneCount * 5 + channelCount * 3 + totalZoneCount * 8,
    );

    // const realtimetemperature = alarmValuePositionData.data.slice(
    //   totalZoneCount * 8 + channelCount * 3,
    //   totalZoneCount * 8 + channelCount * 3 + totalZoneCount * 8
    // );

    // modbus 2.2
    const realtimetemperature = alarmValuePositionData.data.slice(
      0,
      totalZoneCount * 5,
    );
    const zoneIds = await getZoneIds(deviceId);
    await updateTemperatureTable(realtimetemperature, zoneIds);

    await updateFibreBrokenStatus(fibreBroken, deviceId);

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
      // const currentZoneValues = alarmValuePositionData.data.slice(
      //   zoneStartIndex * 8,
      //   (zoneStartIndex + channel.zoneCount) * 8
      // );

      const currentZoneValues = zoneAlaramdata.slice(
        zoneStartIndex * 8,
        (zoneStartIndex + channel.zoneCount) * 8,
      );
      console.log(zoneAlaramdata, "zoneAlaramdata-----");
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
      // const currentZoneValues = alarmValuePositionData.data.slice(
      //   zoneStartIndex * 8,
      //   (zoneStartIndex + channel.zoneCount) * 8
      // );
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
  } finally {
    // Disconnect from the Modbus device
    await modbusClient.close();

    console.log(
      `Disconnected from Modbus device at ${device.ipAddress}:${device.port}`,
    );
  }
}

async function updateFibreBrokenStatus(fibreBroken, deviceId) {
  try {
    for (let index = 0; index < fibreBroken.length; index++) {
      const fibreBrokeStatus = fibreBroken[index];
      const channel = await Channel.findOne({
        where: { channelNumber: index + 1, deviceId, isDeleted: false },
        attributes: ["id"],
      });

      if (channel) {
        await Channel.update(
          { fibreBrokeStatus },
          { where: { id: channel.id } },
        );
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
        const { id: zoneId, zoneName } = zone;
        const updateValues = {
          maxTemperatureAlarmTriggered,
          rateAlarmTriggered,
          preAlarmTriggered,
          deviationAlarmTriggered,
          preAlarmValue: preAlarmValue * TEMP_OFFSET,
          preAlarmPosition,
          maxTemperatureAlarmValue: maxTemperatureAlarmValue * TEMP_OFFSET,
          maxTemperatureAlarmPosition,
          rateAlarmValue: rateAlarmValue * TEMP_OFFSET,
          rateAlarmPosition,
          deviationAlarmValue: deviationAlarmValue * TEMP_OFFSET,
          deviationAlarmPosition,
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
          preAlarmValue * TEMP_OFFSET,
          preAlarmPosition,
          zoneId,
          existingAlarmInfo ? existingAlarmInfo.preAlarmTriggered : false,
          existingAlarmInfo ? existingAlarmInfo.preAlarmPosition : 0,
        );
        await handleAlarm(
          AlarmType.MAX_TEMPERATURE_ALARM,
          maxTemperatureAlarmTriggered,
          maxTemperatureAlarmValue * TEMP_OFFSET,
          maxTemperatureAlarmPosition,
          zoneId,
          existingAlarmInfo
            ? existingAlarmInfo.maxTemperatureAlarmTriggered
            : false,
          existingAlarmInfo ? existingAlarmInfo.maxTemperatureAlarmPosition : 0,
        );
        await handleAlarm(
          AlarmType.RATE_ALARM,
          rateAlarmTriggered,
          rateAlarmValue * TEMP_OFFSET,
          rateAlarmPosition,
          zoneId,
          existingAlarmInfo ? existingAlarmInfo.rateAlarmTriggered : false,
          existingAlarmInfo ? existingAlarmInfo.rateAlarmPosition : 0,
        );
        await handleAlarm(
          AlarmType.DEVIATION_ALARM,
          deviationAlarmTriggered,
          deviationAlarmValue * TEMP_OFFSET,
          deviationAlarmPosition,
          zoneId,
          existingAlarmInfo ? existingAlarmInfo.deviationAlarmTriggered : false,
          existingAlarmInfo ? existingAlarmInfo.deviationAlarmPosition : 0,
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
) {
  try {
    const whereCondition = { zoneId, isCleared: false };
    const data = { alarmType, alarmValue, alarmPosition, zoneId };
    if (
      (alarmTriggered && !wasAlarmTriggered) ||
      (alarmTriggered &&
        wasAlarmTriggered &&
        existingAlarmposition != alarmPosition)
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
      await Zone.update({ alarmStatus: true }, { where: { id: zoneId } });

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
      const existingAlarm = await Alarm.findOne({ where: whereCondition });
      if (existingAlarm) {
        await Alarm.update(
          { isCleared: true },
          { where: { id: existingAlarm.id } },
        );
        await AlarmTimeline.create({
          alarmId: existingAlarm.id,
          alarmStatus: "Reset from DTS",
        });
        const remainingAlarms = await Alarm.count({
          where: { zoneId, isCleared: false },
        });
        if (remainingAlarms === 0) {
          await Zone.update({ alarmStatus: false }, { where: { id: zoneId } });
        }
      }
    }
  } catch (error) {
    console.error(error);
    throw error;
  }
}

async function updateTemperatureTable(realtimetemperature, zoneIds) {
  try {
    const TEMP_OFFSET = 0.1;
    // modbus 2.2

    for (let i = 0; i < realtimetemperature.length; i += 5) {
      // for (let i = 0; i < realtimetemperature.length; i += 3) {
      const maximumvalue = realtimetemperature[i] * TEMP_OFFSET;
      const temperatureratevalue = realtimetemperature[i + 1] * TEMP_OFFSET;
      const deviationvalue = realtimetemperature[i + 2] * TEMP_OFFSET;

      const zoneId = zoneIds[Math.floor(i / 5)];

      await Temperature.create({
        maximumvalue,
        temperatureratevalue,
        deviationvalue,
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
  readDataFromDevices,
};
