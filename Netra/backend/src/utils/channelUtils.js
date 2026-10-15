const { Zone, Channel } = require("../models");
const ChannelCoordinate = require("../models/channelCordinates");

async function fetchChannelCoordinates(channelId) {
  try {
    const coordinates = await ChannelCoordinate.findAll({
      where: { channelId },
      attributes: ["startX", "startY", "endX", "endY"],
      order: [["createdAt", "ASC"]],
    });
    if (coordinates.length === 0) {
      throw new Error("No coordinates found for channel: " + channelId);
    }
    return coordinates;
  } catch (error) {
    throw error;
  }
}

async function findPointAlongLines(channelId, distance, width) {
  try {
    const scale = 1100 / width / 100;
    const lines = await fetchChannelCoordinates(channelId);
    let cumulativeLength = 0;

    // Calculate the total length of all lines, considering the scale factor
    lines.forEach((line) => {
      const startX = line.startX;
      const startY = line.startY;
      const stopX = line.endX;
      const stopY = line.endY;

      const length =
        Math.sqrt((stopX - startX) ** 2 + (stopY - startY) ** 2) * scale;
      cumulativeLength += length;
    });

    // Check if the given distance is valid
    if (distance > cumulativeLength) {
      return `Error: Distance (${distance}) is greater than the cumulative length of all lines (${cumulativeLength})`;
    }

    // Find the point along the lines
    let currentDistance = 0;
    let point = null;

    lines.some((line) => {
      const startX = line.startX;
      const startY = line.startY;
      const stopX = line.endX;
      const stopY = line.endY;

      const length =
        Math.sqrt((stopX - startX) ** 2 + (stopY - startY) ** 2) * scale;

      // Check if the current line contributes to the given distance
      if (currentDistance + length >= distance) {
        const remainingDistance = distance - currentDistance;
        const ratio = remainingDistance / length;

        const pointX = startX + (stopX - startX) * ratio;
        const pointY = startY + (stopY - startY) * ratio;

        point = [pointX, pointY];
        return true; // Stop iterating through lines
      }

      // Update the current distance
      currentDistance += length;
      return false; // Continue iterating through lines
    });

    return point;
  } catch (error) {
    console.error(error);
    throw error;
  }
}

async function updateFibreAlarmStatus(zoneId) {
  try {
    // Find the Zone with the given zoneId
    const zone = await Zone.findByPk(zoneId);
    if (!zone) {
      throw new Error("Zone not found");
    }

    // Get the channelId from the found zone
    const { channelId } = zone;

    // Find all zones with the same channelId and check their alarmStatus
    const zonesWithAlarm = await Zone.findAll({
      where: {
        channelId,
        alarmStatus: true,
      },
    });

    // If no zones have alarmStatus set to true, update the channel's fibreAlarmStatus to false
    if (zonesWithAlarm.length === 0) {
      await Channel.update(
        { fibreAlarmStatus: false },
        { where: { id: channelId } }
      );
    }
  } catch (error) {
    console.error("Error updating fibreAlarmStatus:", error);
    throw error;
  }
}

module.exports = {
  findPointAlongLines,
  updateFibreAlarmStatus,
};
