const { Op } = require("sequelize");
const Line = require("../models/line");
const Page = require("../models/page");
const Temperature = require("../models/Temperature");
const { Zone, channelAlarmInfo } = require("../models");
const fs = require("fs").promises;
const path = require("path");

// Function to calculate total distance
// async function findAlarmPoint(data, distance) {
//   try {
//     if (data.length === 0) {
//       return null;
//     }
//     let totalDistance = data[0].in;
//     for (let i = 1; i < data.length; i++) {
//       const currentSegmentDistance = data[i].in - data[i - 1].out;
//       totalDistance += currentSegmentDistance;
//       if (totalDistance >= distance) {
//         const remainingDistance =
//           distance - (totalDistance - currentSegmentDistance);
//         const segmentStart = data[i - 1];
//         const segmentEnd = data[i];
//         const percentage = remainingDistance / currentSegmentDistance;
//         const point = {
//           x: segmentStart.x + (segmentEnd.x - segmentStart.x) * percentage,
//           y: segmentStart.y + (segmentEnd.y - segmentStart.y) * percentage,
//           // in: segmentStart.in + (segmentEnd.in - segmentStart.in) * percentage,
//           // out:
//           //   segmentStart.out + (segmentEnd.out - segmentStart.out) * percentage,
//           //   segmentStart: segmentStart.id,
//           //   segmentEnd: segmentEnd.id,
//         };
//         return point;
//       }
//       if (data[i].in !== data[i].out) {
//         totalDistance += Math.abs(data[i].out - data[i].in);
//         if (totalDistance >= distance) {
//           const remainingDistance =
//             distance - (totalDistance - Math.abs(data[i].out - data[i].in));
//           const point = {
//             x: data[i].x,
//             y: data[i].y,
//             // in: data[i].in + remainingDistance,
//             // out: data[i].out + remainingDistance,
//             // segmentStart: data[i].id,
//             // segmentEnd: data[i].id,
//           };
//           return point;
//         }
//       }
//     }
//     return null;
//   } catch (error) {
//     console.error(error);
//     throw error;
//   }
// }
async function findAlarmPoint(points, distance) {
  if (!points || points.length === 0) return null;

  let totalDistance = points[0].in;

  for (let i = 1; i < points.length; i++) {
    const currentSegmentDistance = points[i].in - points[i - 1].out;
    totalDistance += currentSegmentDistance;

    if (totalDistance >= distance) {
      const remainingDistance = distance - (totalDistance - currentSegmentDistance);
      const segmentStart = points[i - 1];
      const segmentEnd = points[i];
      const percentage = remainingDistance / currentSegmentDistance;

      return {
        x: segmentStart.x + (segmentEnd.x - segmentStart.x) * percentage,
        y: segmentStart.y + (segmentEnd.y - segmentStart.y) * percentage,
      };
    }

    if (points[i].in !== points[i].out) {
      totalDistance += Math.abs(points[i].out - points[i].in);
      if (totalDistance >= distance) return { x: points[i].x, y: points[i].y };
    }
  }

  return null;
}

async function findPageByZone(zoneId) {
  try {
    const page = await Page.findOne({
      include: [
        {
          model: Line,
          as: "lines",
          where: { zoneId },
          attributes: ["id", "name"],
        },
      ],
      attributes: ["id"],
    });
    if (page) {
      return page.id;
    }
    return "Zone is not connected to any of the page";
  } catch (error) {
    console.error(error);
    throw Error(error);
  }
}

// async function findNextAlarmChildPage(pageId, inValue, channelId, zoneId) {
//   try {
//     const pages = await Page.findAll({
//       where: {
//         parentId: pageId,
//       },
//       attributes: ["id"],
//       include: [
//         {
//           model: Line,
//           as: "lines",
//           attributes: ["id", "points", "channelId"],
//           where: {
//             [Op.or]: [{ channelId }, { zoneId }],
//           },
//         },
//       ],
//     });

//     // Filter pages based on whether the "inValue" is between the "in" and "out" values of any point within the "points" array
//     const filteredPages = pages.filter((page) => {
//       return page.lines.some((line) => {
//         // Check within each point
//         const pointMatch = line.points.some(
//           (point) => inValue >= point.in && inValue <= point.out
//         );

//         // Check between consecutive points
//         const betweenPointsMatch = line.points.some((point, index, points) => {
//           if (index === 0) return false;
//           const prevPoint = points[index - 1];
//           return inValue >= prevPoint.out && inValue <= point.in;
//         });

//         return pointMatch || betweenPointsMatch;
//       });
//     });

//     const filteredPagesIds = filteredPages.map((page) => page?.id);
//     return filteredPagesIds[0] || "Page is not connected with channel or zone";
//   } catch (error) {
//     console.error(error);
//     throw Error(error);
//   }
// }

async function findNextAlarmChildPage(pageId, inValue, channelId, zoneId) {
  try {
    const pages = await Page.findAll({
      where: { parentId: pageId },
      attributes: ["id"],
      include: [
        {
          model: Line,
          as: "lines",
          attributes: ["id", "forwardPoints", "reversePoints", "forwardChannelId", "reverseChannelId", "zoneId"],
          where: { [Op.or]: [{ forwardChannelId: channelId }, { reverseChannelId: channelId }, { zoneId }] },
        },
      ],
    });

    const filteredPages = pages.filter((page) =>
      page.lines.some((line) => {
        const allPoints = [...(line.forwardPoints || []), ...(line.reversePoints || [])];
        return allPoints.some((point, index, points) => {
          if (inValue >= point.in && inValue <= point.out) return true;
          if (index === 0) return false;
          const prevPoint = points[index - 1];
          return inValue >= prevPoint.out && inValue <= point.in;
        });
      })
    );

    const filteredPageIds = filteredPages.map((page) => page?.id);
    return filteredPageIds[0] || "Page is not connected with channel or zone";
  } catch (error) {
    console.error(error);
    throw new Error(error);
  }
}

async function fetchLatestTemperatureForZone(zoneId) {
  try {
    const temperature = await Temperature.findOne({
      where: { zoneId },
      order: [["id", "DESC"]],
    });
    if (!temperature) {
      return null;
    }
    return temperature;
  } catch (error) {
    console.error(error);
    throw new Error("Failed to fetch latest temperature for zone ", zoneId);
  }
}

async function fetchLatestTemperatureForLineChannel(line, targetX, targetY) {
  try {
    // Step 1: compute position on forward line
    const forwardResult = findInOut(line.forwardPoints || [], targetX, targetY);
    if ("error" in forwardResult) {
      console.error(forwardResult.error);
      return null;
    }

    let { inValue, outValue } = forwardResult;
    let channelId = line.forwardChannelId;
    let points = line.forwardPoints;

    // Step 2: check latest fiber break alarm on forward channel
    if (line.forwardChannelId) {
      const channelAlarm = await channelAlarmInfo.findOne({
        where: { channelId: line.forwardChannelId },
        order: [["createdAt", "DESC"]],
      });

      if (channelAlarm && channelAlarm.FiberBreak) {
        const breakPos = channelAlarm.fiberBreakPosition || 0;

        // Step 3: if point is AFTER the break, switch to reverse
        if (inValue >= breakPos && line.reverseChannelId) {
          channelId = line.reverseChannelId;
          points = line.reversePoints;

          const reverseResult = findInOut(points || [], targetX, targetY);
          if (!("error" in reverseResult)) {
            inValue = reverseResult.inValue;
            outValue = reverseResult.outValue;
          }
        }
      }
    }

    // Step 4: fetch temperature with resolved channel + position
    return await fetchLatestTemperatureForChannel(channelId, points, targetX, targetY);
  } catch (error) {
    console.error("Error in fetchLatestTemperatureForLineChannel:", error);
    throw new Error("Failed to fetch latest temperature for line");
  }
}

async function fetchLatestTemperatureForChannel(
  channelId,
  lines,
  targetX,
  targetY
) {
  try {
    const result = findInOut(lines, targetX, targetY);
    if ("error" in result) {
      console.error(result.error);
      return null;
    }
    const { inValue, outValue } = result;
    const zone = await Zone.findOne({
      where: {
        channelId: channelId,
        isDeleted: false,
        zoneStart: { [Op.lte]: inValue },
        zoneStop: { [Op.gte]: outValue },
      },
      attributes: ["id", "zoneStart", "zoneStop"],
    });

    if (!zone) {
      console.log("No matching zone found for in:", inValue, "out:", outValue);
      return "No matching zone found";
    }
    const temperature = await Temperature.findOne({
      where: { zoneId: zone.id },
      order: [["createdAt", "DESC"]],
    });
    if (!temperature) {
      console.log("No temperature record found for zone:", zone.id);
      return "No temperature record found";
    }
    return temperature;
  } catch (error) {
    console.error("Error in fetchLatestTemperatureForChannel:", error);
    throw new Error("Failed to fetch latest temperature for zone");
  }
}

function distanceSquared(x1, y1, x2, y2) {
  return (x1 - x2) ** 2 + (y1 - y2) ** 2;
}

function closestPointOnLineSegment(x1, y1, x2, y2, px, py) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSquared = dx * dx + dy * dy;

  if (lengthSquared === 0) return { x: x1, y: y1 };

  let t = ((px - x1) * dx + (py - y1) * dy) / lengthSquared;
  t = Math.max(0, Math.min(1, t));

  return {
    x: x1 + t * dx,
    y: y1 + t * dy,
    t: t,
  };
}

function findInOut(lines, targetX, targetY, tolerance = 5) {
  let closestDistance = Infinity;
  let closestPoint = null;
  let closestSegment = null;

  for (let i = 0; i < lines.length - 1; i++) {
    const p1 = lines[i];
    const p2 = lines[i + 1];
    const closest = closestPointOnLineSegment(
      p1.x,
      p1.y,
      p2.x,
      p2.y,
      targetX,
      targetY
    );
    const distance = Math.sqrt(
      distanceSquared(closest.x, closest.y, targetX, targetY)
    );
    if (distance < closestDistance) {
      closestDistance = distance;
      closestPoint = closest;
      closestSegment = { p1, p2 };
    }
  }

  if (closestDistance <= tolerance) {
    const { p1, p2 } = closestSegment;
    const inValue = p1.in + closestPoint.t * (p2.in - p1.in);
    const outValue = p1.out + closestPoint.t * (p2.out - p1.out);
    return { inValue, outValue };
  }

  return { error: `No matching point found within tolerance of ${tolerance}` };
}

async function deletePageImage(imageUrl) {
  try {
    if (!imageUrl) {
      console.error("ImageUrl is Empty!");
      return false;
    }
    const imagePath = path.join(__dirname, "..", "..", imageUrl);
    await fs.unlink(imagePath);
    console.log("Image deleted successfully");
    return true;
  } catch (error) {
    if (error.code === "ENOENT") {
      console.error("Image not found");
      return false;
    } else {
      console.error("Page Image is not deleted", error);
      throw error;
    }
  }
}

module.exports = {
  findAlarmPoint,
  findPageByZone,
  findNextAlarmChildPage,
  fetchLatestTemperatureForZone,
  fetchLatestTemperatureForChannel,
  deletePageImage,
  fetchLatestTemperatureForLineChannel
};
