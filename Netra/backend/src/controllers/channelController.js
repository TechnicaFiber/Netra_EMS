const Channel = require("../models/channel");
const Dts = require("../models/dts");
const sequelize = require("../config/database");
const { Op } = require("sequelize");
const ChannelCoordinate = require("../models/channelCordinates");
const { findPointAlongLines } = require("../utils/channelUtils");
const { Alarm, Zone } = require("../models");
const { findSubzoneByDistance } = require("../utils/subzoneUtil");

async function createChannel(data) {
  try {
    const { deviceId, zoneCount } = data;
    const whereCondition = { where: { deviceId, isDeleted: false } };
    const numberOfChannels = await Channel.count(whereCondition);
    const dts = await Dts.findByPk(deviceId, { isDeleted: false });
    if (!dts || dts.isDeleted) {
      throw new Error("DTS not found");
    }
    if (numberOfChannels >= dts.channelCount) {
      throw new Error("Maximum number of Channels reached");
    }
    const totalZoneCount = await Channel.sum("zoneCount", whereCondition);
    if (totalZoneCount + zoneCount > dts.totalZoneCount) {
      throw new Error(
        `DTS  has reached its maximum zone limit. You can add only ${
          dts.totalZoneCount - totalZoneCount
        } more zone(s).`
      );
    }
    await validateChannelUniqueness(data);
    const newChannelNumber = await getChannelNumber(deviceId);
    const channel = await Channel.create({
      ...data,
      channelNumber: newChannelNumber,
    });
    return channel;
  } catch (error) {
    console.log(error);
    throw error;
  }
}
async function validateChannelUniqueness(data) {
  const { deviceId, channelName } = data;
  const whereCondition = {
    deviceId,
    isDeleted: false,
  };

  if (channelName !== undefined && channelName !== null) {
    whereCondition.channelName = channelName;
  }
  const existingchannelName = await Channel.findOne({ where: whereCondition });
  if (existingchannelName) {
    throw new Error("Channel with same Name already exists");
  }
}

async function updateChannel(channelId, updatedChannelData, data) {
  try {
    const channelToUpdate = await Channel.findByPk(channelId);
    if (!channelToUpdate || channelToUpdate.isDeleted) {
      throw new Error("Channel not found");
    }
    const whereCondition = {
      where: { deviceId: channelToUpdate.deviceId, isDeleted: false },
    };
    const dts = await Dts.findByPk(channelToUpdate.deviceId);
    const totalZoneCount = await Channel.sum("zoneCount", whereCondition);
    if (
      totalZoneCount -
        channelToUpdate.zoneCount +
        updatedChannelData.zoneCount >
      dts.totalZoneCount
    ) {
      throw new Error(
        `DTS  has reached its maximum zone limit. You can add only ${
          dts.totalZoneCount - totalZoneCount
        } more zone(s).`
      );
    }
    if (data.hasOwnProperty("channelName")) {
      await validateChannelUniqueness(data);
    }
    const updateData = {
      channelName: updatedChannelData.channelName,
      zoneCount: updatedChannelData.zoneCount,
      channelLength: updatedChannelData.channelLength,
    };
    await channelToUpdate.update(updateData);
    return channelToUpdate;
  } catch (error) {
    console.error("Failed to edit Channel:", error);
    throw error;
  }
}

async function removeChannel(channelId) {
  try {
    const channelToDelete = await Channel.findByPk(channelId);
    if (!channelToDelete || channelToDelete.isDeleted) {
      throw new Error("Channel not found");
    }
    await updateChannelNumberOnSoftDelete(
      channelToDelete.channelNumber,
      channelToDelete.deviceId
    );
    await channelToDelete.update({ isDeleted: true });
    return { success: true, message: "Channel deleted successfully" };
  } catch (error) {
    console.log(error);
    throw new Error("Failed to delete Channel");
  }
}

async function listChannel(channelData) {
  try {
    const { deviceId } = channelData;
    const whereCondition = {
      isDeleted: false,
    };

    if (deviceId) {
      whereCondition.deviceId = deviceId;
    }

    const allChannel = await Channel.findAll({
      where: whereCondition,
      order: [["createdAt", "ASC"]],
      include: [
        {
          model: Dts,
          attributes: ["dtsName", "connectionType"],
        },
      ],
      attributes: {
        exclude: ["isDeleted", "createdAt", "updatedAt"],
      },
    });

    return allChannel;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to fetch all Channel");
  }
}

async function channelInfo(ChannelId) {
  try {
    const channelInfo = await Channel.findByPk(ChannelId, {
      include: [
        {
          model: Dts,
          attributes: ["dtsName"],
        },
      ],
      attributes: {
        exclude: ["createdAt", "updatedAt"],
      },
    });
    if (!channelInfo || channelInfo.isDeleted) {
      throw new Error("Channel not found");
    }
    return channelInfo;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to get Channel info");
  }
}

async function getChannelNumber(deviceId) {
  const maxChannelNumber = await Channel.max("channelNumber", {
    where: {
      deviceId: deviceId,
      isDeleted: false,
    },
  });
  return maxChannelNumber ? maxChannelNumber + 1 : 1;
}

async function updateChannelNumberOnSoftDelete(deletedChannelNumber, deviceId) {
  await Channel.update(
    { channelNumber: sequelize.literal('"channelNumber" - 1') },
    {
      where: {
        channelNumber: { [Op.gt]: deletedChannelNumber },
        deviceId: deviceId,
        isDeleted: false,
      },
    }
  );
}

async function listFilterChannel(channelData) {
  try {
    const { deviceId, channelNames } = channelData;
    const whereCondition = {
      isDeleted: false,
    };

    if (deviceId) {
      whereCondition.deviceId = deviceId;
    }

    if (channelNames && channelNames.length > 0) {
      whereCondition.channelName = {
        [Op.in]: channelNames,
      };
    }

    const allChannel = await Channel.findAll({
      where: whereCondition,
      order: [["createdAt", "DESC"]],
      include: [
        {
          model: Dts,
          attributes: ["dtsName"],
        },
      ],
      attributes: {
        exclude: ["isDeleted", "createdAt", "updatedAt"],
      },
    });

    return allChannel;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to fetch all Channel");
  }
}

async function createChannelCoordinates(data) {
  try {
    const { channelId, coordinates } = data;
    if (coordinates && coordinates.length > 0) {
      await deleteCoordinatesForChannel(channelId);
      await Promise.all(
        coordinates.map(async (coord) => {
          // Create new coordinates
          await ChannelCoordinate.create({
            channelId,
            startX: coord.startX,
            startY: coord.startY,
            endX: coord.endX,
            endY: coord.endY,
          });
        })
      );
    }
  } catch (error) {
    console.log(error);
    throw new Error("Failed to create channel coordinates");
  }
}

async function deleteCoordinatesForChannel(channelId) {
  try {
    await ChannelCoordinate.destroy({ where: { channelId } });
    console.log(`Coordinates for channel ${channelId} deleted successfully.`);
  } catch (error) {
    console.log(error);
    throw new Error(`Failed to delete coordinates for channel ${channelId}`);
  }
}

async function fetchChannelCoordinates(data) {
  try {
    const { deviceId, channelId } = data;
    const dts = await Dts.findByPk(deviceId);
    if (!dts) {
      throw new Error("Dts not found");
    }
    let whereCondition = { isDeleted: false };
    if (deviceId) {
      whereCondition.deviceId = deviceId;
    }
    if (channelId) {
      whereCondition.id = channelId;
    }

    // Fetch zones with coordinates
    const channelsWithCoordinates = await ChannelCoordinate.findAll({
      include: [
        {
          model: Channel,
          attributes: ["channelName"],
          where: whereCondition,
          order: [["channelNumber", "ASC"]],
        },
      ],
      order: [["id", "ASC"]],
      attributes: ["startX", "startY", "endX", "endY"],
    });

    const alarms = await Alarm.findAll({
      where: { isCleared: false },
      include: [
        {
          attributes: ["zoneName", "channelId"],
          model: Zone,
          where: channelId ? { channelId } : {},
          include: [
            {
              model: Channel,
              attributes: ["channelName"],
              where: { deviceId },
              include: [
                {
                  model: Dts,
                  attributes: ["dtsName"],
                },
              ],
            },
          ],
        },
      ],
      attributes: {
        exclude: ["createdAt", "updatedAt", "id", "isCleared"],
        include: [
          ["createdAt", "dateTime"],
          [sequelize.literal('"Zone"."zoneName"'), "zoneName"],
          [sequelize.literal('"Zone->Channel"."channelName"'), "channelName"],
          [sequelize.literal('"Zone->Channel->Dt"."dtsName"'), "dtsName"],
        ],
      },
    });

    const alarmPositions = await Promise.all(
      alarms.map(async (alarm) => {
        const point = await findPointAlongLines(
          alarm.Zone.channelId,
          alarm.alarmPosition,
          dts.width
        );
        const subzoneName = await findSubzoneByDistance(
          alarm.alarmPosition,
          alarm.zoneId
        );
        const { Zone, ...alarmWithoutZone } = alarm.toJSON();
        return { ...alarmWithoutZone, subzoneName, point };
      })
    );

    return { coordinates: channelsWithCoordinates, alarmPositions };
  } catch (error) {
    console.error("Error in fetchCoordinates:", error);
    throw error;
  }
}

module.exports = {
  createChannel,
  updateChannel,
  removeChannel,
  listChannel,
  channelInfo,
  listFilterChannel,
  createChannelCoordinates,
  fetchChannelCoordinates,
};
