const { Op } = require("sequelize");
const DeviceCameraMapping = require("../models/deviceCamereMapping");
const { Channel, Dts, Camera, Zone } = require("../models");
const CameraPresets = require("../models/cameraPresets");

async function getCameraPresetForAlarmPosition(zoneId, alarmPosition) {
  try {
    const channel = await Zone.findByPk(zoneId, {
      include: [
        {
          model: Channel,
          include: [
            {
              model: Dts,
            },
          ],
        },
      ],
    });

    if (!channel) {
      console.log(`No channel found for zoneId: ${zoneId}`);
      return null;
    }
    const channelId = channel.Channel.id;
    const deviceId = channel.Channel.Dt.id;

    const mapping = await DeviceCameraMapping.findOne({
      where: {
        deviceId,
        channelId,
        fromLength: { [Op.lte]: alarmPosition },
        toLength: { [Op.gte]: alarmPosition },
      },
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

    if (!mapping) {
      console.log(
        `No DeviceCameraMapping found for deviceId: ${deviceId} and alarmPosition: ${alarmPosition}`
      );
      return null;
    }

    return {
      cameraId: mapping.cameraId,
      presetId: mapping.CameraPreset?.presetId || 0,
      channel: mapping.Camera.channel,
      cameraType: mapping.Camera.ptz
    };
  } catch (err) {
    console.error("Error in getCameraPresetForAlarmPosition:", err);
    return null;
  }
}

async function getCameraPresetForChannel(channelid, alarmPosition) {
  try {
    const channel = await Channel.findByPk(channelid, {
      include: [
        {
          model: Dts,
        },
      ],
    });

    if (!channel) {
      console.log(`No channel found`);
      return null;
    }
    const channelId = channel.id;
    const deviceId = channel.Dt.id;

    const mapping = await DeviceCameraMapping.findOne({
      where: {
        deviceId,
        channelId,
        fromLength: { [Op.lte]: alarmPosition },
        toLength: { [Op.gte]: alarmPosition },
      },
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

    if (!mapping) {
      console.log(
        `No DeviceCameraMapping found for deviceId: ${deviceId} and alarmPosition: ${alarmPosition}`
      );
      return null;
    }
    return {
      cameraId: mapping.cameraId,
      presetId: mapping.CameraPreset?.presetId || 0,
      channel: mapping.Camera.channel,
      cameraType :mapping.Camers.ptz
    };
  } catch (err) {
    console.error("Error in getCameraPresetForAlarmPosition:", err);
    return null;
  }
}

async function clearDeviceMappingLatestAlarmChannel(channelid, alarmPosition) {
  try {
    const channel = await Channel.findByPk(channelid, {
      include: [
        {
          model: Dts,
        },
      ],
    });

    if (!channel) {
      console.log(`No channel found`);
      return null;
    }
    const channelId = channel.id;
    const deviceId = channel.Dt.id;

    const mapping = await DeviceCameraMapping.findOne({
      where: {
        deviceId,
        channelId,
        fromLength: { [Op.lte]: alarmPosition },
        toLength: { [Op.gte]: alarmPosition },
      },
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

    if (!mapping) {
      console.log(
        `No DeviceCameraMapping found for deviceId: ${deviceId} and alarmPosition: ${alarmPosition}`
      );
      return null;
    }
 
    await DeviceCameraMapping.update(
      { latestAlarm: false },
      { where: { id: mapping.id } }
    );
  
  } catch (err) {
    console.error("Error in getCameraPresetForAlarmPosition:", err);
    return null;
  }
}

async function clearDeviceMappingLatestAlarmZone(zoneId, alarmPosition) {
  try {
    const channel = await Zone.findByPk(zoneId, {
      include: [
        {
          model: Channel,
          include: [
            {
              model: Dts,
            },
          ],
        },
      ],
    });

    if (!channel) {
      console.log(`No channel found for zoneId: ${zoneId}`);
      return null;
    }
    const channelId = channel.Channel.id;
    const deviceId = channel.Channel.Dt.id;

    const mapping = await DeviceCameraMapping.findOne({
      where: {
        deviceId,
        channelId,
        fromLength: { [Op.lte]: alarmPosition },
        toLength: { [Op.gte]: alarmPosition },
      },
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

    if (!mapping) {
      console.log(
        `No DeviceCameraMapping found for deviceId: ${deviceId} and alarmPosition: ${alarmPosition}`
      );
      return null;
    }

    await DeviceCameraMapping.update(
      { latestAlarm: false },
      { where: { id: mapping.id } }
    );

  } catch (err) {
    console.error("Error in getCameraPresetForAlarmPosition:", err);
    return null;
  }
}

module.exports = {
  getCameraPresetForAlarmPosition,
  getCameraPresetForChannel,
  clearDeviceMappingLatestAlarmChannel,
  clearDeviceMappingLatestAlarmZone
};
