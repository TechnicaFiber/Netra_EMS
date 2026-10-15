const Zone = require("../models/zone");
const Dts = require("../models/dts");
const Channel = require("../models/channel");
const Subzone = require("../models/subzone");
const { Op } = require("sequelize");

async function createSubzone(data) {
  try {
    const { zoneId, subzoneStart, subzoneStop } = data;
    const zone = await Zone.findByPk(zoneId);
    if (!zone || zone.isDeleted) {
      throw new Error("Zone not found");
    }
    if (
      subzoneStart < 0 ||
      subzoneStart < zone.zoneStart ||
      subzoneStop > zone.zoneStop ||
      subzoneStop <= subzoneStart
    ) {
      throw new Error("SubzoneStart or SubzoneStop values are not correct");
    }
    const numberOfSubzones = await Subzone.count({
      where: { zoneId, isDeleted: false },
    });
    if (numberOfSubzones >= zone.subzoneCount) {
      throw new Error("Maximum subzones reached for this zone");
    }
    await validatesubZoneUniqueness(data);
    const subzone = await Subzone.create(data);
    return subzone;
  } catch (error) {
    console.log(error);
    throw error;
  }
}
async function validatesubZoneUniqueness(data) {
  const { zoneId, subzoneName } = data;
  const whereCondition = {
    zoneId,
    isDeleted: false,
  };

  if (subzoneName !== undefined && subzoneName !== null) {
    whereCondition.subzoneName = subzoneName;
  }
  if(data.subzoneName){
  const existingsubzoneName = await Subzone.findOne({ where: whereCondition });
  if (existingsubzoneName) {
    throw new Error("Subzone with same Name already exists");
  }
}
const orConditions = [];

if (data.subzoneStart) {
  orConditions.push({ subzoneStart: data.subzoneStart });
}

if (data.subzoneStop) {
  orConditions.push({ subzoneStop: data.subzoneStop });
}
  const overlappingsubZone = await Subzone.findOne({
  where: {
    zoneId,
    isDeleted: false,
    [Op.or]: orConditions
  }
});

if (overlappingsubZone) {
  throw new Error("SubZone with the same start or stop value already exists for this Zone");
}
}
async function updateSubzone(subzoneId, updatedSubzoneData, data) {
  try {
    const subzoneToUpdate = await Subzone.findByPk(subzoneId);
    if (!subzoneToUpdate || subzoneToUpdate.isDeleted) {
      throw new Error("Subzone not found");
    }
    const { subzoneStart, subzoneStop } = updatedSubzoneData;
    const zone = await Zone.findByPk(subzoneToUpdate.zoneId);
    if (
      subzoneStart < 0 ||
      subzoneStart < zone.zoneStart ||
      subzoneStop > zone.zoneStop ||
      subzoneStop <= subzoneStart
    ) {
      throw new Error("SubzoneStart or SubzoneStop values are not correct");
    }
    if (data.hasOwnProperty("subzoneName")|| data.hasOwnProperty("subzoneStart") || data.hasOwnProperty("subzoneStop")) {
      await validatesubZoneUniqueness(data);
    }
    const updateData = {
      subzoneName: updatedSubzoneData.subzoneName,
      subzoneStart: updatedSubzoneData.subzoneStart,
      subzoneStop: updatedSubzoneData.subzoneStop,
    };
    await subzoneToUpdate.update(updateData);
    return subzoneToUpdate;
  } catch (error) {
    console.error("Failed to edit Subzone:", error);
    throw error;
  }
}

async function removeSubzone(subzoneId) {
  try {
    const subzoneToDelete = await Subzone.findByPk(subzoneId);
    if (!subzoneToDelete || subzoneToDelete.isDeleted) {
      throw new Error("Subzone not found");
    }
    await subzoneToDelete.update({ isDeleted: true });
    return { success: true, message: "Subzone deleted successfully" };
  } catch (error) {
    console.log(error);
    throw new Error("Failed to delete Subzone");
  }
}

async function listSubzone(subzoneData) {
  try {
    const { zoneId } = subzoneData;
    const whereCondition = {
      isDeleted: false,
    };
    if (zoneId) {
      whereCondition.zoneId = zoneId;
    }
    const allSubzone = await Subzone.findAll({
      where: whereCondition,
      order: [["createdAt", "ASC"]],
      include: [
        {
          model: Zone,
          attributes: ["zoneName"],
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
        exclude: ["isDeleted", "createdAt", "updatedAt"],
      },
    });

    const restructuredSubzones = allSubzone.map((subzone) => {
      const {
        Zone: {
          zoneName,
          Channel: {
            channelName,
            Dt: { dtsName },
          },
        },
        ...restSubzoneInfo
      } = subzone.toJSON();

      delete restSubzoneInfo.Zone;
      restSubzoneInfo.zoneName = zoneName;
      restSubzoneInfo.channelName = channelName;
      restSubzoneInfo.dtsName = dtsName;

      return restSubzoneInfo;
    });

    return restructuredSubzones;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to fetch all Subzone");
  }
}

async function subzoneInfo(subzoneId) {
  try {
    const subzoneInfo = await Subzone.findByPk(subzoneId, {
      include: [
        {
          model: Zone,
          attributes: ["zoneName"],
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
        exclude: ["createdAt", "updatedAt"],
      },
    });
    if (!subzoneInfo || subzoneInfo.isDeleted) {
      throw new Error("Subzone not found");
    }
    const {
      Zone: {
        zoneName,
        Channel: {
          channelName,
          Dt: { dtsName },
        },
      },
      ...restSubzoneInfo
    } = subzoneInfo.toJSON();
    delete restSubzoneInfo.Zone;
    restSubzoneInfo.zoneName = zoneName;
    restSubzoneInfo.channelName = channelName;
    restSubzoneInfo.dtsName = dtsName;
    return restSubzoneInfo;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to get Subzone info");
  }
}

async function listFilterSubzone(subzoneData) {
  try {
    const { zoneId, subzoneNames } = subzoneData;
    const whereCondition = {
      isDeleted: false,
    };
    if (zoneId) {
      whereCondition.zoneId = zoneId;
    }
    if (subzoneNames && subzoneNames.length > 0) {
      whereCondition.subzoneName = {
        [Op.in]: subzoneNames,
      };
    }
    const allSubzone = await Subzone.findAll({
      where: whereCondition,
      order: [["createdAt", "DESC"]],
      include: [
        {
          model: Zone,
          attributes: ["zoneName"],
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
        exclude: ["isDeleted", "createdAt", "updatedAt"],
      },
    });

    const restructuredSubzones = allSubzone.map((subzone) => {
      const {
        Zone: {
          zoneName,
          Channel: {
            channelName,
            Dt: { dtsName },
          },
        },
        ...restSubzoneInfo
      } = subzone.toJSON();

      delete restSubzoneInfo.Zone;
      restSubzoneInfo.zoneName = zoneName;
      restSubzoneInfo.channelName = channelName;
      restSubzoneInfo.dtsName = dtsName;

      return restSubzoneInfo;
    });

    return restructuredSubzones;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to fetch all Subzone");
  }
}

module.exports = {
  createSubzone,
  updateSubzone,
  removeSubzone,
  listSubzone,
  subzoneInfo,
  listFilterSubzone,
};
