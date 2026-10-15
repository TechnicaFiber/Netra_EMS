async function findPointAlongLines(distance, lines, width) {
  try {
    let cumulativeLength = 0;
    const scale = 1100 / width / 100;

    // Calculate the total length of all lines
    lines.forEach((line) => {
      const startX = line.zoneStartX;
      const startY = line.zoneStartY;
      const stopX = line.zoneStopX;
      const stopY = line.zoneStopY;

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
      const startX = line.zoneStartX;
      const startY = line.zoneStartY;
      const stopX = line.zoneStopX;
      const stopY = line.zoneStopY;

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

module.exports = {
  findPointAlongLines,
};
