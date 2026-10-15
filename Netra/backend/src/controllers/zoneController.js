const { Zone, ZoneAlarmInfo, Alarm, Subzone } = require("../models/index");
const Dts = require("../models/dts");
const Channel = require("../models/channel");
const { Op } = require("sequelize");
const sequelize = require("../config/database");
const ZoneCoordinate = require("../models/zoneCoordinates");
const { findPointAlongLines } = require("../utils/zoneUtils");
const { findSubzoneByDistance } = require("../utils/subzoneUtil");

async function createZone(data) {
  try {
    const { channelId, cordinates, zoneStart, zoneStop } = data;
    const channel = await Channel.findByPk(channelId);
    if (!channel || channel.isDeleted) {
      throw new Error("Channel not found");
    }

    const numberOfZones = await Zone.count({
      where: { channelId, isDeleted: false },
    });
    if (numberOfZones >= channel.zoneCount) {
      throw new Error("Maximum number of zones reached for this channel");
    }
    if (
      zoneStart < 0 ||
      zoneStop > channel.channelLength ||
      zoneStop <= zoneStart
    ) {
      throw new Error("ZoneStart or ZoneStop values are not correct");
    }
    validateEnableFields(data);
    await validateZoneUniqueness(data);
    const zoneNumber = await getZoneNumber(channelId);
    const zone = await Zone.create({ ...data, zoneNumber });
    if (cordinates && cordinates.length > 0) {
      await Promise.all(
        cordinates.map(async (coord) => {
          await ZoneCoordinate.create({
            zoneId: zone.id,
            zoneStartX: coord.zoneStartX,
            zoneStartY: coord.zoneStartY,
            zoneStopX: coord.zoneStopX,
            zoneStopY: coord.zoneStopY,
          });
        })
      );
    }

    return zone;
  } catch (error) {
    console.error(error);
    throw error;
  }
}
async function validateZoneUniqueness(data) {
  const { channelId, zoneName } = data;
  const whereCondition = {
    channelId,
    isDeleted: false,
  };

  if (zoneName !== undefined && zoneName !== null) {
    whereCondition.zoneName = zoneName;
  }
  if(data.zoneName){
  const existingzoneName = await Zone.findOne({ where: whereCondition });
  if (existingzoneName) {
    throw new Error("Zone with same Name already exists");
  }
}
const orConditions = [];

if (data.zoneStart) {
  orConditions.push({ zoneStart: data.zoneStart });
}

if (data.zoneStop) {
  orConditions.push({ zoneStop: data.zoneStop });
}
  const overlappingZone = await Zone.findOne({
  where: {
    channelId,
    isDeleted: false,
    [Op.or]: orConditions
  }
});

if (overlappingZone) {
  throw new Error("Zone with the same start or stop value already exists for this channel");
}
}

async function updateZone(zoneId, updatedZoneData, data) {
  try {
    const { zoneStart, zoneStop } = updatedZoneData;
    const zoneToUpdate = await Zone.findByPk(zoneId);
    if (!zoneToUpdate || zoneToUpdate.isDeleted) {
      throw new Error("Zone not found");
    }
    const channel = await Channel.findByPk(zoneToUpdate.channelId);
    if (
      zoneStart < 0 ||
      zoneStop > channel.channelLength ||
      zoneStop <= zoneStart
    ) {
      throw new Error("ZoneStart or ZoneStop values are not correct");
    }
    validateEnableFields(updatedZoneData);

    if (
  data.hasOwnProperty("zoneName") ||
  data.hasOwnProperty("zoneStart") ||
  data.hasOwnProperty("zoneStop")
){
      await validateZoneUniqueness(data);
    }
    const updateData = {
      zoneName: updatedZoneData.zoneName,
      zoneStart: updatedZoneData.zoneStart,
      zoneStop: updatedZoneData.zoneStop,
      subzoneCount: updatedZoneData.subzoneCount,
      relay: updatedZoneData.relay,
      maxTempEnable: updatedZoneData.maxTempEnable,
      maxTempValue: updatedZoneData.maxTempValue,
      minTempEnable: updatedZoneData.minTempEnable,
      minTempValue: updatedZoneData.minTempValue,
      tempRateEnable: updatedZoneData.tempRateEnable,
      tempRateValue: updatedZoneData.tempRateValue,
      prealarmEnable: updatedZoneData.prealarmEnable,
      prealarmValue: updatedZoneData.prealarmValue,
      deviationAlarmEnable: updatedZoneData.deviationAlarmEnable,
      deviationAlarmValue: updatedZoneData.deviationAlarmValue,
      width: updatedZoneData.width,
      height: updatedZoneData.height,
    };
    await zoneToUpdate.update(updateData);

    if (updatedZoneData.cordinates && updatedZoneData.cordinates.length > 0) {
      await ZoneCoordinate.destroy({ where: { zoneId } });
      await Promise.all(
        updatedZoneData.cordinates.map(async (coord) => {
          await ZoneCoordinate.create({
            zoneId,
            zoneStartX: coord.zoneStartX,
            zoneStartY: coord.zoneStartY,
            zoneStopX: coord.zoneStopX,
            zoneStopY: coord.zoneStopY,
          });
        })
      );
    }

    return zoneToUpdate;
  } catch (error) {
    console.error("Failed to update Zone:", error);
    throw error;
  }
}

async function removeZone(zoneId) {
  try {
    const zoneToDelete = await Zone.findByPk(zoneId);
    if (!zoneToDelete || zoneToDelete.isDeleted) {
      throw new Error("Zone not found");
    }
    await updateZoneNumberOnSoftDelete(
      zoneToDelete.zoneNumber,
      zoneToDelete.channelId
    );
    await zoneToDelete.update({ isDeleted: true });
    await ZoneCoordinate.destroy({ where: { zoneId } });
    return { success: true, message: "Zone deleted successfully" };
  } catch (error) {
    console.log(error);
    throw new Error("Failed to delete Zone");
  }
}

async function listZone(zoneData) {
  try {
    const { channelId, } = zoneData;
    const whereCondition = {
      isDeleted: false,
    };
    if (channelId) {
      whereCondition.channelId = channelId;
    }
    const allZones = await Zone.findAll({
      where: whereCondition,
      order: [["createdAt", "ASC"]],
      // sort ? [["createdAt", "ASC"]] : [["createdAt", "DESC"]],
      include: [
        {
          model: Channel,
          attributes: ["channelName"],
          include: [
            {
              model: Dts,
              attributes: ["dtsName"],
            },
          ],
        },
        {
          model: ZoneCoordinate,
          attributes: ["zoneStartX", "zoneStartY", "zoneStopX", "zoneStopY"],
        },
      ],
      attributes: {
        exclude: ["isDeleted", "createdAt", "updatedAt"],
      },
    });
    const restructuredZones = allZones.map((zone) => {
      const {
        Channel: {
          channelName,
          Dt: { dtsName },
        },
        ZoneCoordinates,
        ...restZoneInfo
      } = zone.toJSON();

      const coordinates = ZoneCoordinates.map((coordinate) => ({
        zoneStartX: coordinate.zoneStartX,
        zoneStartY: coordinate.zoneStartY,
        zoneStopX: coordinate.zoneStopX,
        zoneStopY: coordinate.zoneStopY,
      }));

      delete restZoneInfo.Channel;
      delete restZoneInfo.ZoneCoordinates;

      return {
        ...restZoneInfo,
        channelName,
        dtsName,
        coordinates,
      };
    });

    return restructuredZones;
  } catch (error) {
    console.error("Failed to fetch all Zone:", error);
    throw new Error("Failed to fetch all Zone");
  }
}

async function zoneInfo(zoneId) {
  try {
    const zoneInfo = await Zone.findByPk(zoneId, {
      include: [
        {
          model: Channel,
          attributes: ["channelName"],
          include: [
            {
              model: Dts,
              attributes: ["dtsName"],
            },
          ],
        },
        {
          model: ZoneCoordinate,
          attributes: ["zoneStartX", "zoneStartY", "zoneStopX", "zoneStopY"],
        },
      ],
      attributes: {
        exclude: ["createdAt", "updatedAt"],
      },
    });
    if (!zoneInfo || zoneInfo.isDeleted) {
      throw new Error("Zone not found");
    }
    const {
      Channel: {
        channelName,
        Dt: { dtsName },
      },
      ZoneCoordinates,
      ...restZoneInfo
    } = zoneInfo.toJSON();

    const coordinates = ZoneCoordinates.map((coordinate) => ({
      zoneStartX: coordinate.zoneStartX,
      zoneStartY: coordinate.zoneStartY,
      zoneStopX: coordinate.zoneStopX,
      zoneStopY: coordinate.zoneStopY,
    }));

    delete restZoneInfo.Channel;
    delete restZoneInfo.ZoneCoordinates;

    return {
      ...restZoneInfo,
      channelName,
      dtsName,
      coordinates,
    };
  } catch (error) {
    console.error("Failed to get Zone info:", error);
    throw new Error("Failed to get Zone info");
  }
}

function validateEnableFields(data) {
  const enableFields = [
    "maxTempEnable",
    "minTempEnable",
    "tempRateEnable",
    "prealarmEnable",
    "deviationAlarmEnable",
  ];
  const valueFields = [
    "maxTempValue",
    "minTempValue",
    "tempRateValue",
    "prealarmValue",
    "deviationAlarmValue",
  ];

  // Check if any enable field is true and its corresponding value field is null
  for (let i = 0; i < enableFields.length; i++) {
    const enableField = enableFields[i];
    const valueField = valueFields[i];

    if (data[enableField] && data[valueField] === null) {
      throw new Error(
        `If ${enableField} is true, ${valueField} must have a value`
      );
    }
  }
}

async function getZoneNumber(channelId) {
  try {
    const maxZoneNumber = await Zone.max("zoneNumber", {
      where: {
        channelId,
        isDeleted: false,
      },
    });
    return maxZoneNumber ? maxZoneNumber + 1 : 1;
  } catch (error) {
    console.error("Error getting maximum zoneNumber:", error);
    throw error;
  }
}

async function updateZoneNumberOnSoftDelete(deletedZoneNumber, channelId) {
  try {
    await Zone.update(
      { zoneNumber: sequelize.literal('"zoneNumber" - 1') },
      {
        where: {
          zoneNumber: { [Op.gt]: deletedZoneNumber },
          channelId,
          isDeleted: false,
        },
      }
    );
  } catch (error) {
    console.error("Error updating zone numbers on soft delete:", error);
    throw error;
  }
}

async function getTemperatureZoneDistance(zoneData) {
  try {
    const { channelId } = zoneData;
    const whereCondition = {
      isDeleted: false,
    };
    if (channelId) {
      whereCondition.channelId = channelId;
    }
    const allZone = await Zone.findAll({
      where: whereCondition,
      order: [["zoneNumber", "ASC"]],
      attributes: ["zoneName", "zoneStart"],
    });
  
    return allZone;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to fetch Zone Distances");
  }
}

async function listFilterZone(zoneData) {
  try {
    const { channelId, zoneNames } = zoneData;
    const whereCondition = {
      isDeleted: false,
    };
    if (channelId) {
      whereCondition.channelId = channelId;
    }
    if (zoneNames && zoneNames.length > 0) {
      whereCondition.zoneName = {
        [Op.in]: zoneNames,
      };
    }
    const allZones = await Zone.findAll({
      where: whereCondition,
      order: [["createdAt", "DESC"]],
      include: [
        {
          model: Channel,
          attributes: ["channelName"],
          include: [
            {
              model: Dts,
              attributes: ["dtsName"],
            },
          ],
        },
        {
          model: ZoneCoordinate,
          attributes: ["zoneStartX", "zoneStartY", "zoneStopX", "zoneStopY"],
        },
      ],
      attributes: {
        exclude: ["isDeleted", "createdAt", "updatedAt"],
      },
    });
    const restructuredZones = allZones.map((zone) => {
      const {
        Channel: {
          channelName,
          Dt: { dtsName },
        },
        ZoneCoordinates,
        ...restZoneInfo
      } = zone.toJSON();

      const coordinates = ZoneCoordinates.map((coordinate) => ({
        zoneStartX: coordinate.zoneStartX,
        zoneStartY: coordinate.zoneStartY,
        zoneStopX: coordinate.zoneStopX,
        zoneStopY: coordinate.zoneStopY,
      }));

      delete restZoneInfo.Channel;
      delete restZoneInfo.ZoneCoordinates;

      return {
        ...restZoneInfo,
        channelName,
        dtsName,
        coordinates,
      };
    });

    return restructuredZones;
  } catch (error) {
    console.error("Failed to fetch all Zone:", error);
    throw new Error("Failed to fetch all Zone");
  }
}

async function getAlarmZoneDetail(zoneData) {
  try {
    const { channelId } = zoneData;
    const whereCondition = {
      isDeleted: false,
    };
    let zoneAttributes = [];
    let zoneAlarmAttributes = [];
    if (channelId) {
      whereCondition.channelId = channelId;
      const DtsType = await Channel.findOne({
        where: { id: channelId },
        include: {
          model: Dts,
          attributes: ["connectionType", "version"], // Get the relevant fields from Dts
        },
      });
      if (DtsType) {
         DTSconnectionType = DtsType.Dt.connectionType;
      }
      if (DTSconnectionType === "Ethernet") {
        zoneAttributes.push(
          "id",
          "zoneName",
          "maxTempEnable",
          "maxTempValue",
          "tempRateEnable",
          "tempRateValue",
          "deviationAlarmEnable",
          "deviationAlarmValue",
          "prealarmEnable",
          "prealarmValue",
          "zoneStart",
          "zoneStop"
        );
        zoneAlarmAttributes.push(
          "id",
          "maxTemperatureAlarmTriggered",
          "maxTemperatureAlarmValue",
          "rateAlarmTriggered",
          "rateAlarmValue",
          "preAlarmTriggered",
          "preAlarmValue",
          "deviationAlarmTriggered",
          "deviationAlarmValue"
        );
      } else if (DTSconnectionType === "RTU") {
        zoneAttributes.push(
          "id",
          "zoneName",
          "maxTempEnable",
          "maxTempValue",
          "minTempEnable",
          "minTempValue",
          "tempRateEnable",
          "tempRateValue",
          "zoneStart",
          "zoneStop"
        );
        zoneAlarmAttributes.push(
          "id",
          "id",
          "maxTemperatureAlarmTriggered",
          "maxTemperatureAlarmValue",
          "minTemperatureAlarmTriggered",
          "minTemperatureAlarmValue",
          "rateAlarmTriggered",
          "rateAlarmValue"
        );
      }
    }
    const AlarmZoneDetail = await Zone.findAll({
      where: whereCondition,
      order: [["zoneNumber", "ASC"]],
      attributes: zoneAttributes,
      include: [
        {
          model: ZoneAlarmInfo,
          attributes: zoneAlarmAttributes,
        },
        {
          model: Channel,
          attributes: ["channelName"],
        },
      ],
    });

    return AlarmZoneDetail;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to fetch Zone Detail");
  }
}

async function fetchCoordinates(data) {
  try {
    const { zoneId } = data;
    const zone = await Zone.findByPk(zoneId);
    if (!zone) {
      throw new Error("Zone not found");
    }
    // Fetch zones with coordinates
    const zonesWithCoordinates = await ZoneCoordinate.findAll({
      where: { zoneId },
      attributes: ["zoneStartX", "zoneStartY", "zoneStopX", "zoneStopY"],
      order: [["createdAt", "ASC"]],
    });

    if (zonesWithCoordinates.length === 0) {
      return {
        coordinates: zonesWithCoordinates,
        alarmPositions: [],
        imageUrl: zone.imageUrl,
      };
    }
    const alarms = await Alarm.findAll({
      where: { isCleared: false, zoneId },
      include: [
        {
          attributes: ["zoneName"],
          model: Zone,
          include: [
            {
              model: Channel,
              attributes: ["channelName"],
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
          alarm.alarmPosition,
          zonesWithCoordinates,
          zone.width
        );
        const subzoneName = await findSubzoneByDistance(
          alarm.alarmPosition,
          zoneId
        );
        const { Zone, ...alarmWithoutZone } = alarm.toJSON();
        return { ...alarmWithoutZone, subzoneName, point };
      })
    );

    return {
      coordinates: zonesWithCoordinates,
      alarmPositions,
      imageUrl: zone.imageUrl,
    };
  } catch (error) {
    console.error("Error in fetchCoordinates:", error);
    throw error;
  }
}

async function createZoneCoordinates(data) {
  try {
    const { zoneId, coordinates } = data;
    if (coordinates && coordinates.length > 0) {
      await deleteCoordinatesForZone(zoneId);
      await Promise.all(
        coordinates.map(async (coord) => {
          // Create new coordinates
          await ZoneCoordinate.create({
            zoneId,
            zoneStartX: coord.zoneStartX,
            zoneStartY: coord.zoneStartY,
            zoneStopX: coord.zoneStopX,
            zoneStopY: coord.zoneStopY,
          });
        })
      );
    }
  } catch (error) {
    console.log(error);
    throw new Error("Failed to create zone coordinates");
  }
}

async function deleteCoordinatesForZone(zoneId) {
  try {
    // Assuming ZoneCoordinate model has a method `deleteMany` to delete coordinates based on zoneId
    await ZoneCoordinate.destroy({ where: { zoneId } });
    console.log(`Coordinates for zone ${zoneId} deleted successfully.`);
  } catch (error) {
    console.log(error);
    throw new Error(`Failed to delete coordinates for zone ${zoneId}`);
  }
}

module.exports = {
  createZone,
  updateZone,
  removeZone,
  listZone,
  zoneInfo,
  getTemperatureZoneDistance,
  listFilterZone,
  getAlarmZoneDetail,
  fetchCoordinates,
  createZoneCoordinates,
};
