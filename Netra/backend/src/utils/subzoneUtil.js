const { Op } = require("sequelize");
const { Subzone } = require("../models");

async function findSubzoneByDistance(distance, zoneId) {
  try {
    const subzone = await Subzone.findOne({
      where: {
        zoneId,
        subzoneStart: {
          [Op.lte]: distance,
        },
        subzoneStop: {
          [Op.gte]: distance,
        },
      },
    });
    if (!subzone) {
      return "N/A";
    }
    return subzone.subzoneName;
  } catch (error) {
    console.error("Subzone not found");
    throw error;
  }
}

module.exports = {
  findSubzoneByDistance,
};
