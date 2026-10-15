const axios = require("axios");
const { Op } = require("sequelize");
const { Hooter, Zone, Channel } = require("../models");
const HooterMapping = require("../models/hooterMapping");

async function triggerHooter({
  zoneId = null,
  channelId = null,
  deviceId = null,
  humiditySensorId = null,
  smokeSensorId = null,
}) {
  try {
    let conditions = [];

    // If alarm from zone
    if (zoneId) {
      const zone = await Zone.findOne({
        where: { id: zoneId },
        include: {
          model: Channel,
          attributes: ["id", "deviceId"],
        },
      });

      if (!zone) return;

      conditions.push({ zoneId });
      conditions.push({ channelId: zone.channelId });
      conditions.push({ deviceId: zone.Channel.deviceId });
    }

    // If alarm from channel
    if (channelId) {
      const channel = await Channel.findOne({
        where: { id: channelId },
        attributes: ["id", "deviceId"],
      });

      if (!channel) return;

      conditions.push({ channelId });
      conditions.push({ deviceId: channel.deviceId });
    }

    // Direct DTS alarm
    if (deviceId) conditions.push({ deviceId });

    // Sensors
    if (humiditySensorId) conditions.push({ humiditySensorId });
    if (smokeSensorId) conditions.push({ smokeSensorId });

    const mappings = await HooterMapping.findAll({
      where: {
        [Op.or]: conditions,
      },
      include: [
        {
          model: Hooter,
          attributes: ["id", "name", "ipAddress"],
        },
      ],
    });

    if (!mappings.length) return;

    // Remove duplicate hooters
    const uniqueHooters = new Map();

    mappings.forEach((map) => {
      if (map.Hooter) {
        uniqueHooters.set(map.Hooter.id, map.Hooter);
      }
    });

    for (const hooter of uniqueHooters.values()) {
      try {
        console.log("--------------------------------------------Hooter triggering-----------------------------------------------");
        
        await axios.get(`http://${hooter.ipAddress}/HOOTER_ON`, {
          timeout: 3000,
        });

        console.log(`Hooter ${hooter.name} triggered`);
      } catch (err) {
        console.log(`Failed to trigger hooter ${hooter.name}`);
      }
    }
  } catch (error) {
    console.error("Hooter trigger error:", error);
  }
}

module.exports = {
  triggerHooter,
};