const Zone = require("../models/zone");
const Dts = require("../models/dts");
const Channel = require("../models/channel");
const Page = require("../models/page");
const sequelize = require("../config/database");
const Line = require("../models/line");
const {
  Alarm,
  SmokeSensor,
  HumiditySensor,
  Camera,
  loopCard,
  SmokePanel,
} = require("../models");
const { findSubzoneByDistance } = require("../utils/subzoneUtil");
const {
  findAlarmPoint,
  findNextAlarmChildPage,
  fetchLatestTemperatureForZone,
  fetchLatestTemperatureForChannel,
  deletePageImage,
  fetchLatestTemperatureForLineChannel,
} = require("../utils/pageUtils");
const SensorIcon = require("../models/sensorIcon");
const { SensorType } = require("../enums/sensorTypes");
const {
  getHumiditySensorData,
  getCameraData,
  getSmokeSensorData,
} = require("../utils/roomUtils");
const { Op } = require("sequelize");
const Label = require("../models/label");

async function createPage(data) {
  try {
    await pagenameUniqueness(data);
    const page = await Page.create(data);
    return page;
  } catch (error) {
    console.log(error);
    throw error;
  }
}
async function pagenameUniqueness(data) {
  const existingPage = await Page.findOne({
    where: {
      name: data.name,
      parentId: data.parentId || null,
    },
  });

  if (existingPage) {
    throw new Error(`Page with same name already exists.`);
  }
}
async function updatePage(pageId, updatedPageData) {
  try {
    const pageToUpdate = await Page.findByPk(pageId);
    if (!pageToUpdate) {
      throw new Error("Page not found");
    }
    if (pageToUpdate.name != updatedPageData.name) {
      // console.log(pageToUpdate.name,updatedPageData.name);
      await pagenameUniqueness(updatedPageData);
    }
    const updateData = {
      name: updatedPageData.name,
      backgroundColor: updatedPageData.backgroundColor,
      height: updatedPageData.height,
      width: updatedPageData.width,
    };
    await pageToUpdate.update(updateData);
    return pageToUpdate;
  } catch (error) {
    console.error("Failed to edit Page:", error);
    throw error;
  }
}

async function removePage(pageId) {
  try {
    const pageToDelete = await Page.findByPk(pageId);
    if (!pageToDelete) {
      throw new Error("Page not found");
    }
    await pageToDelete.destroy();
    await deletePageImage(pageToDelete.imageUrl);
    return pageToDelete;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to delete Page");
  }
}

async function listPage() {
  try {
    const excludedAttributes = {
      exclude: ["updatedAt"],
    };
    const includeAllChildren = (model, alias) => ({
      model,
      as: alias,
      separate: true,
      attributes: excludedAttributes,
      order: [["createdAt", "ASC"]],
      include: [
        {
          model,
          as: alias,
          separate: true,
          attributes: excludedAttributes,
          order: [["createdAt", "ASC"]],
          include: [
            {
              model,
              as: alias,
              separate: true,
              attributes: excludedAttributes,
              order: [["createdAt", "ASC"]],
            },
          ],
        },
      ],
    });
    const rootPages = await Page.findAll({
      where: { parentId: null },
      include: [includeAllChildren(Page, "children")],
      attributes: excludedAttributes,
      order: [["createdAt", "ASC"]],
    });
    return rootPages;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to fetch all Page");
  }
}



async function infoPage(pageId) {
  try {
    const specificpage = await Page.findByPk(pageId, {
      include: [
        {
          model: Line,
          as: "lines",
          attributes: { exclude: ["createdAt", "updatedAt"] },
          include: [
            {
              model: Zone,
              as: "zone",
              attributes: ["id", "zoneName"],
              required: false,
              where: { isDeleted: false },
              include: [
                {
                  model: Channel,
                  attributes: ["id", "channelName"],
                  where: { isDeleted: false },
                  include: [
                    {
                      model: Dts,
                      attributes: ["id", "dtsName"],
                      where: { isDeleted: false },
                    },
                  ],
                },
              ],
            },
            {
              model: Channel,
              as: "forwardChannel",
              attributes: ["id", "channelName"],
              required: false,
              where: { isDeleted: false },
              include: [
                {
                  model: Dts,
                  attributes: ["id", "dtsName"],
                  where: { isDeleted: false },
                },
              ],
            },
            {
              model: Channel,
              as: "reverseChannel",
              attributes: ["id", "channelName"],
              required: false,
              where: { isDeleted: false },
              include: [
                {
                  model: Dts,
                  attributes: ["id", "dtsName"],
                  where: { isDeleted: false },
                },
              ],
            },
          ],
        },
        {
          model: SensorIcon,
          as: "sensors",
          attributes: { exclude: ["createdAt", "updatedAt"] },
        },
        {
          model: Label,
          as: "labels",
          attributes: { exclude: ["createdAt", "updatedAt"] },
        },
      ],
      attributes: { exclude: ["createdAt", "updatedAt"] },
      order: [
        [{ model: Line, as: "lines" }, "id", "DESC"],
        [{ model: SensorIcon, as: "sensors" }, "id", "DESC"],
        [{ model: Label, as: "labels" }, "id", "DESC"],
      ],
    });

    if (!specificpage) {
      throw new Error("Page not found");
    }

    const allPages = await Page.findAll({
      include: [
        {
          model: Line,
          as: "lines",
          attributes: ["id", "forwardChannelId", "reverseChannelId"],
        },
      ],
      attributes: ["id"],
    });

    // Transform specific page lines
    const transformedLines = specificpage.lines.map((line) => {
      let zoneId = null,
    zoneName = null,
    forwardChannelName = null,
    forwardtsName = null,
    forwardDtsId = null,
    forwardChannelId = null,
    reverseChannelName = null,
    reversedtsName = null,
    reverseDtsId = null,
    reverseChannelId = null;

      // Zone mapping
     if (line.zone) {
    zoneId = line.zone.id;
    zoneName = line.zone.zoneName;
  }

  // Forward channel mapping
  if (line.forwardChannel) {
    forwardChannelId = line.forwardChannel.id;
    forwardChannelName = line.forwardChannel.channelName;
    if (line.forwardChannel.Dt) {
      forwardDtsId = line.forwardChannel.Dt.id;
      forwardtsName = line.forwardChannel.Dt.dtsName;
    }
  }

  // Reverse channel mapping
  if (line.reverseChannel) {
    reverseChannelId = line.reverseChannel.id;
    reverseChannelName = line.reverseChannel.channelName;
    if (line.reverseChannel.Dt) {
      reverseDtsId = line.reverseChannel.Dt.id;
      reversedtsName = line.reverseChannel.Dt.dtsName;
    }
  }

  const { zone, forwardChannel, reverseChannel, ...restLine } = line.toJSON();

  return {
    ...restLine,
    zoneId,
    zoneName,
    forwardChannelId,
    forwardChannelName,
    forwardDtsId,
    forwardtsName,
    reverseChannelId,
    reverseChannelName,
    reverseDtsId,
    reversedtsName,
  };
});


    // Transform all pages
    const transformedAllPages = allPages.map((page) => ({
      pageId: page.id,
      lines: page.lines.map((line) => ({
        lineId: line.id,
        forwardChannel: line.forwardChannelId,
        reverseChannel: line.reverseChannelId,
      })),
    }));

    return {
      specificpage: { ...specificpage.toJSON(), lines: transformedLines },
      allPages: transformedAllPages,
    };
  } catch (error) {
    console.error(error);
    throw new Error("Failed to get Page info");
  }
}


async function dashboardPage(pageId) {
  try {
    const page = await Page.findByPk(pageId, {
      include: [
        { model: Line, as: "lines", attributes: { exclude: ["createdAt", "updatedAt"] } },
        { model: SensorIcon, as: "sensors", attributes: { exclude: ["createdAt", "updatedAt"] } },
        { model: Label, as: "labels", attributes: { exclude: ["createdAt", "updatedAt"] } },
      ],
      attributes: { exclude: ["createdAt", "updatedAt"] },
    });

    if (!page) throw new Error("Page not found");

    const { lines, sensors, ...remainingPage } = page.toJSON();

    const data = await Promise.all(
      lines.map(async (line) => {
        const { forwardPoints, reversePoints, forwardChannelId, reverseChannelId } = line;

        // Fetch forward alarms
        const forwardAlarms = await fetchAlarmsForChannel(line, forwardChannelId, forwardPoints, "Forward");

        // Fetch reverse alarms
        const reverseAlarms = await fetchAlarmsForChannel(line, reverseChannelId, reversePoints, "Reverse");

        return { forwardAlarms, reverseAlarms };
      })
    );

    // Process sensors
    const associatedSensors = await Promise.all(
      sensors.map(async (sensor) => {
        let associatedSensor = null;

        if (!sensor.sensorId) return { ...sensor, associatedSensor };

        const sensorWhereCondition = { id: sensor.sensorId, isDeleted: false };

        switch (sensor.type) {
          case SensorType.Smoke:
            associatedSensor = await SmokeSensor.findOne({
              where: sensorWhereCondition,
              attributes: { exclude: ["createdAt", "updatedAt"] },
              include: [
                {
                  model: loopCard,
                  where: { isDeleted: false },
                  attributes: ["loopCardId", "panelId"],
                  include: [
                    {
                      model: SmokePanel,
                      where: { isDeleted: false },
                      attributes: { exclude: ["createdAt", "updatedAt", "isDeleted", "ipAddress", "port"] },
                    },
                  ],
                },
              ],
            });
            associatedSensor = await getSmokeSensorData(associatedSensor);
            break;
          case SensorType.Humidity:
            associatedSensor = await HumiditySensor.findOne({
              where: sensorWhereCondition,
              attributes: { exclude: ["createdAt", "updatedAt"] },
            });
            associatedSensor = await getHumiditySensorData(associatedSensor);
            break;
          case SensorType.Camera:
            associatedSensor = await Camera.findOne({
              where: sensorWhereCondition,
              attributes: { exclude: ["createdAt", "updatedAt"] },
            });
            associatedSensor = getCameraData(associatedSensor);
            break;
          default:
            console.log("Unknown sensor type:", sensor.type);
        }

        return { ...sensor, associatedSensor: associatedSensor || null };
      })
    );

    return {
      page: { ...remainingPage, lines, sensors: associatedSensors },
      data,
    };
  } catch (error) {
    console.error(error);
    throw new Error("Failed to get Page Dashboard");
  }
}
async function fetchAlarmsForChannel(line, channelId, points, direction) {
  if (!channelId || !points || points.length === 0) return [];

  // Sort points ascending by 'in'
  const sortedPoints = [...points].sort((a, b) => a.in - b.in);

  const startDistance = sortedPoints[0].in;
  const endDistance = sortedPoints[sortedPoints.length - 1].out;

  const pointsRangeCondition = { alarmPosition: { [Op.between]: [startDistance, endDistance] } };

  // ----------------------------
  // 1. Zone-related alarms
  // ----------------------------
  const zoneAlarms = await Alarm.findAll({
    where: { isCleared: false, ...pointsRangeCondition },
    include: [
      {
        model: Zone,
        attributes: ["zoneName", "channelId"],
        where: line.zoneId ? { id: line.zoneId ,isDeleted : false} : {isDeleted : false},
        include: [
          {
            model: Channel,
            attributes: ["channelName"],
            where: { id: channelId,isDeleted:false },
            include: [{ model: Dts, attributes: ["dtsName"] }],
          },
        ],
      },
    ],
    attributes: {
      exclude: ["createdAt", "updatedAt", "isCleared"],
      include: [
        ["createdAt", "dateTime"],
        [sequelize.literal('"Zone"."zoneName"'), "zoneName"],
        [sequelize.literal('"Zone->Channel"."channelName"'), "channelName"],
        [sequelize.literal('"Zone->Channel->Dt"."dtsName"'), "dtsName"],
      ],
    },
  });

  // ----------------------------
  // 2. Channel-related alarms (no zone)
  // ----------------------------
  const channelAlarms = await Alarm.findAll({
    where: { isCleared: false, channelId, zoneId: null, ...pointsRangeCondition },
    include: [
      {
        model: Channel,
        where : {isDeleted : false},
        attributes: ["channelName"],
        include: [{ model: Dts, attributes: ["dtsName"] }],
      },
    ],
    attributes: {
      exclude: ["createdAt", "updatedAt", "isCleared"],
      include: [
        ["createdAt", "dateTime"],
        [sequelize.literal('"Channel"."channelName"'), "channelName"],
        [sequelize.literal('"Channel->Dt"."dtsName"'), "dtsName"],
      ],
    },
  });

  // ----------------------------
  // Process and normalize both
  // ----------------------------
  const processAlarms = async (alarms, isZoneAlarm = true) => {
    return Promise.all(
      alarms.map(async (alarm) => {
        const alarmPoint = await findAlarmPoint(sortedPoints, alarm.alarmPosition);
        if (!alarmPoint) return null;

        const childPageId = await findNextAlarmChildPage(
          line.pageId,
          alarm.alarmPosition,
          channelId,
          isZoneAlarm ? alarm.zoneId : null
        );

        const { Zone, Channel, alarmValue, ...alarmData } = alarm.toJSON();

        return {
          ...alarmData,
          alarmValue: Number(alarmValue.toFixed(1)),
          alarmPoint,
          childPageId,
          direction,
          zoneName: Zone ? Zone.zoneName : null,
          channelName: Zone?.Channel?.channelName || Channel?.channelName || null,
          dtsName: Zone?.Channel?.Dt?.dtsName || Channel?.Dt?.dtsName || null,
        };
      })
    );
  };

  const processedZoneAlarms = await processAlarms(zoneAlarms, true);
  const processedChannelAlarms = await processAlarms(channelAlarms, false);

  return [...processedZoneAlarms, ...processedChannelAlarms].filter((a) => a !== null);
}

async function createLines(pageId, data) {
  try {
    const { lineName, existingPoints = [], newPoints = [] } = data;

    // --- Handle existing lines (Edit) ---
    const pointsByLineId = existingPoints.reduce((acc, point) => {
      if (!acc[point.id]) {
        acc[point.id] = [];
      }
      acc[point.id].push(point);
      return acc;
    }, {});

    for (const lineId in pointsByLineId) {
      const points = pointsByLineId[lineId];
      const newName = points[0]?.name;
      const { fiberThickness, fiberColour } = points[0] || {};

      const line = await Line.findByPk(lineId);
      if (line) {
        // Separate forward & reverse
        const forwardPoints = points
          .filter(p => p.direction === "forward")
          .map(({ id, name, direction, ...rest }) => rest);

        const reversePoints = points
          .filter(p => p.direction === "reverse")
          .map(({ id, name, direction, ...rest }) => rest);

        line.forwardPoints = forwardPoints;
        line.reversePoints = reversePoints;

        if (newName) line.name = newName;
        line.fiberThickness = fiberThickness ?? line.fiberThickness;
        line.fiberColour = fiberColour ?? line.fiberColour;

        await line.save();
      }
    }

    // --- Handle new lines (Create) ---
    for (const np of newPoints) {
      await Line.create({
        name: np.lineName || lineName,
        forwardPoints: np.forwardPoints || [],
        reversePoints: np.reversePoints || [],
        pageId,
        fiberColour: np.properties?.fiberColour ?? null,
        fiberThickness: np.properties?.fiberThickness ?? null,
        channelId: np.channelId ?? null,
        zoneId: np.zoneId ?? null,
      });
    }

    return true;
  } catch (error) {
    console.error(error);
    throw new Error("Failed to add or update lines");
  }
}

async function updateLines(updateRequests) {
  const transaction = await sequelize.transaction();
  try {
    if (!Array.isArray(updateRequests)) {
      throw new Error("Invalid input: updateRequests should be an array");
    }

    for (const data of updateRequests) {
      const { lineId, forwardChannelId, reverseChannelId } = data;

      const line = await Line.findByPk(lineId, { transaction });
      if (!line) {
        throw new Error(`Line with ID ${lineId} not found`);
      }

      // Build update payload
      const updatePayload = {};
      if (forwardChannelId !== undefined) updatePayload.forwardChannelId = forwardChannelId;
      if (reverseChannelId !== undefined) updatePayload.reverseChannelId = reverseChannelId;

      if (Object.keys(updatePayload).length === 0) continue; // nothing to update

      // ---- Channel length validation ----
      let forwardChannel = null;
      let reverseChannel = null;

      // If new forwardChannelId is given, fetch it
      if (typeof forwardChannelId === "number") {
        forwardChannel = await Channel.findByPk(forwardChannelId, { transaction });
        if (!forwardChannel) {
          throw new Error(`Forward channel with ID ${forwardChannelId} not found`);
        }
      } else if (forwardChannelId === undefined && line.forwardChannelId) {
        forwardChannel = await Channel.findByPk(line.forwardChannelId, { transaction });
      }

      // If new reverseChannelId is given, fetch it
     if (typeof reverseChannelId === "number") {
        reverseChannel = await Channel.findByPk(reverseChannelId, { transaction });
        if (!reverseChannel) {
          throw new Error(`Reverse channel with ID ${reverseChannelId} not found`);
        }
      } else if (reverseChannelId === undefined && line.reverseChannelId) {
        reverseChannel = await Channel.findByPk(line.reverseChannelId, { transaction });
      }

      // If both channels exist, check length
      if (forwardChannel && reverseChannel) {
        if (forwardChannel.channelLength !== reverseChannel.channelLength) {
          throw new Error(
            `Channel length mismatch for line ${line.name}: ` +
            `forward=${forwardChannel.channelLength}, reverse=${reverseChannel.channelLength}`
          );
        }
      }

      // ---- Proceed with update ----
      await line.update(updatePayload, { transaction });
    }

    await transaction.commit();
    return true;
  } catch (error) {
    await transaction.rollback();
    console.error("Error updating lines:", error);
    throw new Error(error.message || "Failed to update lines");
  }
}



async function listPagesForRoom(payload) {
  try {
    const { pageId } = payload;
    const pages = await Page.findAll({
      where: { parentId: pageId || null },
      attributes: ["id", "name", "imageUrl"],
    });
    return pages;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to fetch all Page");
  }
}

async function getRealTimeTemperatureLine(data) {
  try {
    const { lineId, x, y } = data;
    const line = await Line.findByPk(lineId);
    if (!line) {
      throw new Error("Line not found!");
    }
    if (line.zoneId) {
      const latestTemp = await fetchLatestTemperatureForZone(line.zoneId);
      return latestTemp;
    } else if (line.forwardChannelId || line.reverseChannelId) {
      
      const latestTemp = await fetchLatestTemperatureForLineChannel(line, x, y);
      return latestTemp;
    } else {
      throw new Error("Line is not mapped to channel or zone");
    }
  } catch (error) {
    console.log(error);
    throw new Error("Failed to fetch realtime data");
  }
}

async function removeLine(lineId) {
  try {
    const lineToDelete = await Line.findByPk(lineId);
    if (!lineToDelete) {
      throw new Error("line not found");
    }
    await lineToDelete.destroy();
    return lineToDelete;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to delete line");
  }
}

async function createSensorIcons(data) {
  try {
    const { pageId, Existingsensors, newsensors } = data;
    if (Existingsensors && Existingsensors.length > 0) {
      for (const sensor of Existingsensors) {
        await SensorIcon.update(
          {
            name: sensor.name,
            x: sensor.x,
            y: sensor.y,
            type: sensor.type,
            // pageId,
          },
          {
            where: { id: sensor.id },
          }
        );
      }
    }

    if (newsensors && newsensors.length > 0) {
      const newSensorsWithPageId = newsensors.map((sensor) => ({
        ...sensor,
        pageId,
      }));
      await SensorIcon.bulkCreate(newSensorsWithPageId);
    }
    return true;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to add sensors");
  }
}

async function removeSensorIcon(sensorIconId) {
  try {
    const sensorIconToDelete = await SensorIcon.findByPk(sensorIconId);
    if (!sensorIconToDelete) {
      throw new Error("sensorIcon not found");
    }
    await sensorIconToDelete.destroy();
    return sensorIconToDelete;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to delete sensorIcon");
  }
}

async function connectSensorIcons(payload) {
  const transaction = await sequelize.transaction();

  try {
    await Promise.all(
      payload.map(async (item) => {
        const { id, sensorId } = item;
        const sensorIcon = await SensorIcon.findByPk(id, { transaction });
        if (!sensorIcon) {
          throw new Error(`SensorIcon with id ${id} not found.`);
        }
      //  CASE 1: sensorId is NULL → Disconnect only
        if (sensorId === null) {
          const [updated] = await SensorIcon.update(
            { sensorId: null },
            { where: { id }, transaction }
          );

          if (updated === 0) {
            throw new Error(`Failed to disconnect SensorIcon with id ${id}.`);
          }

          return updated;
        }

        //  CASE 2: sensorId is UNDEFINED → Do nothing
        if (sensorId === undefined) {
          return 1; // skip safely
        }

        // CASE 3: sensorId is a NUMBER → Validate & connect
        const { type } = sensorIcon;
        let sensorExists = false;
        const existingSensorCondition = {
          id: sensorId,
          isDeleted: false,
        };
        switch (type) {
          case SensorType.Smoke:
            sensorExists = await SmokeSensor.findOne({
              where: existingSensorCondition,
              transaction,
            });
            break;
          case SensorType.Humidity:
            sensorExists = await HumiditySensor.findOne({
              where: existingSensorCondition,
              transaction,
            });
            break;
          case SensorType.Camera:
            sensorExists = await Camera.findOne({
              where: existingSensorCondition,
              transaction,
            });
            break;
          default:
            throw new Error(`Unknown sensor type: ${type}`);
        }

        if (!sensorExists) {
          throw new Error(`${type} sensor with id ${sensorId} is not found.`);
        }
        const [updated] = await SensorIcon.update(
          { sensorId },
          { where: { id }, transaction }
        );
        if (updated === 0) {
          throw new Error(`Failed to update SensorIcon with id ${id}.`);
        }
        return updated;
      })
    );

    await transaction.commit();
    return true;
  } catch (error) {
    await transaction.rollback();
    console.error("Failed to connect sensors:", error);
    throw new Error("Failed to connect sensor icons with sensors");
  }
}

async function createLabel(data) {
  try {
     let labels;
    if (Array.isArray(data)) {
      labels = await Label.bulkCreate(data, { returning: true });
    } else {
      labels = await Label.create(data);
    }
    return labels;
  } catch (error) {
    console.log(error);
    throw error;
  }
}
async function updateLabel(labelId, updatedLabelData) {
  try {
    const labelToUpdate = await Label.findByPk(labelId);
    if (!labelToUpdate) {
      throw new Error("Label not found");
    }
    await labelToUpdate.update(updatedLabelData);
    return labelToUpdate;
  } catch (error) {
    console.error("Failed to edit Label:", error);
    throw error;
  }
}

async function removeLabel(labelId) {
  try {
    const labelToDelete = await Label.findByPk(labelId);
    if (!labelToDelete) {
      throw new Error("Label not found");
    }
    await labelToDelete.destroy();
    return labelToDelete;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to delete Label");
  }
}

async function importMultiplePages (pages) {
  const createdPages = [];
  for (const payload of pages) {
    const page = await createPageWithChildren(payload, null); // parentId = null for root
    createdPages.push(page);
  }
  return createdPages;
}


async function createPageWithChildren(payload, parentId = null) {
  // 1️⃣ Create the Page
  const page = await Page.create({
    name: payload.name,
    imageUrl: payload.imageUrl || null,
    backgroundColor: payload.backgroundColor || null,
    height: payload.height,
    width: payload.width,
    parentId: parentId,
  });

  const pageId = page.id;

  // 2️⃣ Insert Lines
  if (payload.lines && payload.lines.length > 0) {
    for (const line of payload.lines) {
      await Line.create({
        name: line.name,
        forwardPoints: line.forwardPoints  || null,
        reversePoints:line.reversePoints || null,
        pageId: pageId,
        forwardChannelId: line.forwardChannelId || null,
        reverseChannelId : line.reverseChannelId || null,
        zoneId: line.zoneId || null,
        fiberColour: line.fiberColour || null,
        fiberThickness: line.fiberThickness || null,
      });
    }
  }

  // 3️⃣ Insert Labels
  if (payload.labels && payload.labels.length > 0) {
    for (const label of payload.labels) {
      await Label.create({
        name: label.name,
        width: label.width,
        height: label.height,
        top: label.top,
        bottom: label.bottom,
        right: label.right,
        left: label.left,
        fontsize: label.fontsize,
        colour: label.colour,
        pageId: pageId,
        parentId: label.parentId || null,
      });
    }
  }

  // 4️⃣ Insert Sensor Icons
  if (payload.sensorIcons && payload.sensorIcons.length > 0) {
    for (const sensor of payload.sensorIcons) {
      await SensorIcon.create({
        name: sensor.name,
        x: sensor.x,
        y: sensor.y,
        type: sensor.type,
        sensorId: sensor.sensorId || null,
        pageId: pageId,
      });
    }
  }

  // 5️⃣ Handle Children (recursive call)
  if (payload.children && payload.children.length > 0) {
    for (const child of payload.children) {
      await createPageWithChildren(child, pageId);
    }
  }

  return page;
}



module.exports = {
  createPage,
  updatePage,
  removePage,
  listPage,
  infoPage,
  createLines,
  dashboardPage,
  updateLines,
  listPagesForRoom,
  getRealTimeTemperatureLine,
  removeLine,
  createSensorIcons,
  removeSensorIcon,
  connectSensorIcons,
  createLabel,
  updateLabel,
  removeLabel,
  createPageWithChildren,
  importMultiplePages
};
