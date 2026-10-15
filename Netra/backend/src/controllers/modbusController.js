const { log } = require("handlebars/runtime");
const {
  Dts,
  Registry,
  Zone,
  Channel,
  Alarm,
  AlarmTimeline,
} = require("../models/index");
const ZoneAlarmInfo = require("../models/zoneAlarmInfo");
const channelAlarmInfo = require("../models/channelAlarmInfo");
const Modbus = require("modbus-serial");
const { emitAlarmTriggered } = require("../socket/socketManager");
const { Op } = require("sequelize");
const rtu = require("../utils/rtuClient");
const DeviceCameraMapping = require("../models/deviceCamereMapping");

async function getDeviceDetails(data) {
  try {
    const { deviceId } = data;
    console.log(deviceId);
    const deviceDetails = await Dts.findOne({
      where: { id: deviceId },
      include: [
        {
          model: Registry,
          attributes: ["resetcontrol"],
          required: false,
        },
      ],
      attributes: ["ipAddress", "port", "slaveId", "com", "connectionType"],
    });
    if (!deviceDetails) {
      throw new Error("Device or registry not found");
    }
    console.log(deviceDetails);
    const { ipAddress, port, slaveId, connectionType, Registries, com } =
      deviceDetails.dataValues;
    const resetcontrol =
      Registries && Registries.length > 0
        ? Registries[0].dataValues.resetcontrol
        : null;
    console.log(ipAddress, port, resetcontrol);
    return {
      ipAddress,
      port,
      slaveId,
      com,
      connectionType,
      resetcontrol,
    };
  } catch (error) {
    console.log(error);
    throw error;
  }
}

async function resetcontrol(data, userId) {
  try {
    const value =
      data.action === "Reset" ? 1 : data.action === "Mute" ? 2 : null;
    if (value === null) {
      throw new Error("Invalid action specified.");
    }

    const { deviceId } = data;
    const deviceDetails = await getDeviceDetails(data);

    const { ipAddress, port, resetcontrol, slaveId, com, connectionType } =
      deviceDetails;

    if (connectionType == "Ethernet") {
      const modbusclient = new Modbus();

      await modbusclient.connectTCP(ipAddress, { port });

      await modbusclient.writeRegister(resetcontrol, value);
      console.log(
        `Successfully wrote value ${value} to register ${resetcontrol}`
      );
    } else if (connectionType == "RTU") {
      await rtu.writeCoil(com, 115200, slaveId, resetcontrol, value);
    }
    let whereCondition = { isCleared: false };
    const dts = await Alarm.findAll({
      include: [
        {
          model: Zone,
          attributes: ["zoneName"],
          include: {
            model: Channel,
            attributes: ["channelName"],
            where: { deviceId },
          },
          required: false,
        },
        {
          model: Channel,
          attributes: ["channelName"],
          where: { deviceId },
          required: false,
        },
      ],
      where: {
        ...whereCondition,
        [Op.or]: [
          { "$Zone->Channel.deviceId$": deviceId },
          { "$Channel.deviceId$": deviceId },
        ],
      },
    });
    console.log(dts);

    for (let alarm of dts) {
      if (data.action === "Reset") {
        alarm.isCleared = true;
        await alarm.save();

        await AlarmTimeline.create({
          alarmId: alarm.id,
          alarmStatus: "Reset from EMS",
          ActionTakenById: userId,
          comment: data.comment,
        });
      }
    }
    await resetAlarmsForDts(deviceId);
const relatedChannels = await Channel.findAll({ where: { deviceId }, attributes: ["id"] });
    const channelIds = relatedChannels.map((ch) => ch.id);

    if (channelIds.length > 0) {
      await DeviceCameraMapping.update(
        { latestAlarm: false },
        { where: { channelId: { [Op.in]: channelIds } } }
      );
      console.log(`Reset latestAlarm=false for ${channelIds.length} mapped channels.`);
    }
    emitAlarmTriggered();
    console.log(
      "Successfully updated alarms in the database and created alarm timelines."
    );
  } catch (error) {
    console.error("Error writing to registry or updating the database:", error);
    throw error;
  }
}

async function resetAlarmsForDts(dtsId) {
  try {

    await Channel.update(
      {
        fibreAlarmStatus: false,
        fibreBrokeStatus: false,
      },
      {
        where: {
          deviceId: dtsId,
          [Op.or]: [{ fibreAlarmStatus: true }, { fibreBrokeStatus: true }],
        },
      }
    );

    // Update Zone related fields
    const channels = await Channel.findAll({ where: { deviceId: dtsId } });
    const channelIds = channels.map((channel) => channel.id);

    await Zone.update(
      { alarmStatus: false },
      {
        where: {
          channelId: channelIds,
          alarmStatus: true,
        },
      }
    );

    // Update ChannelAlarmInfo related fields
    await channelAlarmInfo.update(
      {
        fault: false,
        FiberBreak: false,
        fiberBreakPosition: 0,
      },
      {
        where: {
          channelId: channelIds,
          [Op.or]: [{ fault: true }, { FiberBreak: true }],
        },
      }
    );

    // Update ZoneAlarmInfo related fields
    const zones = await Zone.findAll({ where: { channelId: channelIds } });
    const zoneIds = zones.map((zone) => zone.id);

    await ZoneAlarmInfo.update(
      {
        maxTemperatureAlarmTriggered: false,
        minTemperatureAlarmTriggered: false,
        rateAlarmTriggered: false,
        preAlarmTriggered: false,
        deviationAlarmTriggered: false,
      },
      {
        where: {
          zoneId: zoneIds,
          [Op.or]: [
            { maxTemperatureAlarmTriggered: true },
            { minTemperatureAlarmTriggered: true },
            { rateAlarmTriggered: true },
            { preAlarmTriggered: true },
            { deviationAlarmTriggered: true },
          ],
        },
      }
    );

    console.log("Alarms reset successfully.");
  } catch (error) {
    console.error("Error resetting alarms:", error);
  }
}

module.exports = { resetcontrol };
