const { Dts, Channel, Zone } = require("../models");
const Hooter = require("../models/hooter");
const HooterMapping = require("../models/hooterMapping");
const HumiditySensor = require("../models/humiditySensor");
const SmokeSensor = require("../models/smokeSensor");
const axios = require("axios");
const { Op, col, literal, fn } = require("sequelize");

async function createHooter(data) {
  try {
    const {
      name,
      ipAddress,
      humiditySensorIds,
      smokeSensorIds,
      dtsIds,
      channelIds,
      zoneIds
    } = data;

const existingName = await Hooter.findOne({
      where: { name }
    });

    if (existingName) {
      throw new Error("Hooter name already exists");
    }

    // check duplicate IP
    const existingIp = await Hooter.findOne({
      where: { ipAddress }
    });

    if (existingIp) {
      throw new Error("Hooter IP address already exists");
    }


    const hooter = await Hooter.create({
      name,
      ipAddress
    });

    const mappings = [];

    if (humiditySensorIds?.length) {
      humiditySensorIds.forEach(id => {
        mappings.push({
          hooterId: hooter.id,
          humiditySensorId: id
        });
      });
    }

    if (smokeSensorIds?.length) {
      smokeSensorIds.forEach(id => {
        mappings.push({
          hooterId: hooter.id,
          smokeSensorId: id
        });
      });
    }

    if (dtsIds?.length) {
      dtsIds.forEach(id => {
        mappings.push({
          hooterId: hooter.id,
          deviceId: id
        });
      });
    }

    if (channelIds?.length) {
      channelIds.forEach(id => {
        mappings.push({
          hooterId: hooter.id,
          channelId: id
        });
      });
    }

    if (zoneIds?.length) {
      zoneIds.forEach(id => {
        mappings.push({
          hooterId: hooter.id,
          zoneId: id
        });
      });
    }

    if (mappings.length > 0) {
      await HooterMapping.bulkCreate(mappings);
    }

    return hooter;

  } catch (error) {
    console.log(error);
    throw error
  }
}

async function updateHooter(data) {
  try {
    const {
      id,
      name,
      ipAddress,
      humiditySensorIds,
      smokeSensorIds,
      dtsIds,
      channelIds,
      zoneIds
    } = data;

    const hooter = await Hooter.findByPk(id);

    if (!hooter) {
      throw new Error("Hooter not found");
    }

    const existingName = await Hooter.findOne({
      where: {
        name,
        id: { [Op.ne]: id }
      }
    });

    if (existingName) {
      throw new Error("Hooter name already exists");
    }

    // check duplicate IP
    const existingIp = await Hooter.findOne({
      where: {
        ipAddress,
        id: { [Op.ne]: id }
      }
    });

    if (existingIp) {
      throw new Error("Hooter IP address already exists");
    }

    await hooter.update({
      name,
      ipAddress
    });

    // remove old mappings
    await HooterMapping.destroy({
      where: { hooterId: id }
    });

    const mappings = [];

    if (humiditySensorIds?.length) {
      humiditySensorIds.forEach(sensorId => {
        mappings.push({
          hooterId: id,
          humiditySensorId: sensorId
        });
      });
    }

    if (smokeSensorIds?.length) {
      smokeSensorIds.forEach(sensorId => {
        mappings.push({
          hooterId: id,
          smokeSensorId: sensorId
        });
      });
    }

    if (dtsIds?.length) {
      dtsIds.forEach(dtsId => {
        mappings.push({
          hooterId: id,
           deviceId:dtsId
        });
      });
    }

    if (channelIds?.length) {
      channelIds.forEach(channelId => {
        mappings.push({
          hooterId: id,
          channelId
        });
      });
    }

    if (zoneIds?.length) {
      zoneIds.forEach(zoneId => {
        mappings.push({
          hooterId: id,
          zoneId
        });
      });
    }

    if (mappings.length > 0) {
      await HooterMapping.bulkCreate(mappings);
    }

    return hooter;

  } catch (error) {
    console.log(error);
    throw error
  }
}

async function removeHooter(hooterId) {
  try {

    const hooter = await Hooter.findByPk(hooterId);

    if (!hooter) {
      throw new Error("Hooter not found");
    }

    await HooterMapping.destroy({
      where: { hooterId }
    });

    await hooter.destroy();

    return true;

  } catch (error) {
    console.log(error);
    throw new Error("Failed to delete hooter");
  }
}

async function listHooter() {
  try {

    const hooters = await Hooter.findAll({
      attributes: {
        exclude: ["createdAt", "updatedAt"]
      },
      include: [
        {
          model: HooterMapping,
          attributes: {
            exclude: ["createdAt", "updatedAt"]
          },
          include: [
            {
              model: HumiditySensor,
              attributes: ["id", "name"]
            },
            {
              model: SmokeSensor,
              attributes: ["id", "name"]
            },
            {
              model: Dts,
              attributes: ["id", "dtsName"]
            },
            {
              model: Channel,
              attributes: ["id", "channelName"],
              include: [
                {
                  model: Dts,
                  attributes: ["id", "dtsName"]
                }
              ]
            },
            {
              model: Zone,
              attributes: ["id", "zoneName"],
              include: [
                {
                  model: Channel,
                  attributes: ["id", "channelName"],
                  include: [
                    {
                      model: Dts,
                      attributes: ["id", "dtsName"]
                    }
                  ]
                }
              ]
            }
          ]
        }
      ],
      order: [["createdAt", "ASC"]] // Order by creation time
    });

    return hooters;

  } catch (error) {
    console.log(error);
    throw new Error("Failed to fetch hooters");
  }
}

async function hooterInfo(hooterId) {
  try {

    const hooter = await Hooter.findByPk(hooterId, {
      include: [
        {
          model: HooterMapping
        }
      ]
    });

    if (!hooter) {
      throw new Error("Hooter not found");
    }

    return hooter;

  } catch (error) {
    console.log(error);
    throw new Error("Failed to fetch hooter info");
  }
}

async function hooterMute(hooterId) {
  try {

    const hooter = await Hooter.findByPk(hooterId);

    if (!hooter) {
      throw new Error("Hooter not found");
    }
   const url = `http://${hooter.ipAddress}/HOOTER_OFF`;

    await axios.get(url, { timeout: 3000 });

  } catch (error) {
    console.log(error);
    throw new Error("Failed to Mute the Hooter")
  }
}

module.exports = {
  createHooter,
  updateHooter,
  removeHooter,
  listHooter,
  hooterInfo,
  hooterMute
};