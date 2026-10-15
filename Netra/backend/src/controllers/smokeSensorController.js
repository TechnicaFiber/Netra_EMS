const { SmokePanel, loopCard, AlarmTimeline, Role, User } = require("../models");
const SmokeSensor = require("../models/smokeSensor");
const sequelize = require("../config/database");
const SmokeAlarm = require("../models/smokeAlarm");
const { PannelsensorType, AllsensorType } = require("../enums/sensorTypes");
const { where } = require("sequelize");
const xlsx = require("xlsx");
const path = require("path");
const PannelVendor = require("../models/pannelVendor");
const { Op } = require("sequelize");

async function createPanel(data) {
  const t = await sequelize.transaction();
  try {
    const newSmokePanelData = {
      ...data,
      startingAddress: 513,
    };
    await pannelNameUnique(data);
    await pannelslaveIdUnique(data);
    console.log(newSmokePanelData, "newSmokePanelData---");
    const newSmokePanel = await SmokePanel.create(newSmokePanelData, {
      transaction: t,
    });
    const startingAddresses = [1, 129, 247, 385];
    const loopCards = [];
    for (let i = 1; i <= newSmokePanel.totalloopcard; i++) {
      loopCards.push({
        loopCardId: i,
        panelId: newSmokePanel.id,
        startingAddress: startingAddresses[i - 1],
      });
    }
    await loopCard.bulkCreate(loopCards, { transaction: t });
    await t.commit();
    return newSmokePanel;
  } catch (error) {
    await t.rollback();
    console.error(error);
    throw error;
  }
}
async function pannelNameUnique(data) {
  const { name } = data;
  const pannelName = await SmokePanel.findOne({
    where: { name, isDeleted: false },
  });
  if (pannelName) {
    throw new Error("Panel with this name already exists");
  }
}
async function pannelslaveIdUnique(data) {
  const { ipAddress, port, slaveId } = data;
  const ExistingslaveId = await SmokePanel.findOne({
    where: { ipAddress, port, slaveId, isDeleted: false },
  });
  if (ExistingslaveId) {
    throw new Error("Slave Id already exists for the same IP and Port");
  }
}
async function createSensor(data) {
  try {
    const newSensors = await SmokeSensor.bulkCreate(data);
    return newSensors;
  } catch (error) {
    console.error(error);
    throw error;
  }
}

async function updateSmokePanel(panelData) {
  const transaction = await sequelize.transaction();
  try {
    const {
      id,
      totalloopcard,
      name,
      ipAddress,
      port,
      slaveId,
      ...panelDetails
    } = panelData;
    const smokePanel = await SmokePanel.findOne(
      { where: { id, isDeleted: false } },
      { transaction }
    );
    if (!smokePanel) {
      throw new Error("Smoke Panel not found");
    }
    if (smokePanel.name != name) {
      await pannelNameUnique(panelData);
    }
    if (
      smokePanel.ipAddress != ipAddress ||
      smokePanel.port != port ||
      smokePanel.slaveId != slaveId
    ) {
      await pannelslaveIdUnique(panelData);
    }
    await smokePanel.update(panelData, { transaction });
    // Commit the transaction
    await transaction.commit();
    return "Panel and Loop Cards updated successfully";
  } catch (error) {
    // Rollback the transaction in case of error
    await transaction.rollback();
    console.error(error);
    throw error;
  }
}

async function updateSmokeSensor(sensorsData) {
  const transaction = await sequelize.transaction();

  try {
    const { panelId, sensors } = sensorsData;
    const existingLoopCards = await loopCard.findAll({
      where: { panelId },
      transaction,
    });
    // Collect all existing smoke sensors for the loop cards
    const existingSmokeSensors = await SmokeSensor.findAll({
      where: {
        loopCardId: existingLoopCards.map((loopCard) => loopCard.id),
      },
      transaction,
    });
    const existingSensorIds = existingSmokeSensors.map((sensor) => sensor.id);
    // Determine sensors to be added, updated, and deleted
    const sensorsToAdd = sensors.filter((sensor) => !sensor.id);
    const sensorsToUpdate = sensors.filter((sensor) =>
      existingSensorIds.includes(sensor.id)
    );
    const sensorsToDelete = existingSmokeSensors.filter(
      (sensor) => !sensors.some((s) => s.id === sensor.id)
    );
    // Add new sensors
    for (const newSensor of sensorsToAdd) {
      await SmokeSensor.create(
        {
          ...newSensor,
        },
        { transaction }
      );
    }
    // Update existing sensors
    for (const updateSensor of sensorsToUpdate) {
      const { id: sensorId, ...sensorDetails } = updateSensor;
      await SmokeSensor.update(sensorDetails, {
        where: { id: sensorId },
        transaction,
      });
    }
    // Delete sensors that are not in the new payload
    for (const deleteSensor of sensorsToDelete) {
      await SmokeSensor.update(
        { isDeleted: true, roomId: null },
        {
          where: { id: deleteSensor.id },
          transaction,
        }
      );
    }
    await transaction.commit();
    return "Smoke Sensors updated successfully";
  } catch (error) {
    await transaction.rollback();
    console.error(error);
    throw new Error("Failed to update Smoke Sensors");
  }
}

async function removeSmokePanel(smokePanelId) {
  const transaction = await sequelize.transaction();
  try {
    const [smokePanelToDelete, loopCardsToDelete] = await Promise.all([
      SmokePanel.findByPk(smokePanelId, { transaction }),
      loopCard.findAll({
        where: { panelId: smokePanelId, isDeleted: false },
        attributes: ["id"],
        transaction,
      }),
    ]);

    if (!smokePanelToDelete || smokePanelToDelete.isDeleted) {
      throw new Error("Smoke Panel not found");
    }

    const loopCardIds = loopCardsToDelete.map((card) => card.id);

    await Promise.all([
      smokePanelToDelete.update({ isDeleted: true }, { transaction }),
      loopCard.update(
        { isDeleted: true },
        {
          where: { id: loopCardIds },
          transaction,
        }
      ),
      SmokeSensor.update(
        { isDeleted: true },
        {
          where: { loopCardId: loopCardIds, isDeleted: false },
          transaction,
        }
      ),
    ]);

    await transaction.commit();
    return smokePanelToDelete;
  } catch (error) {
    await transaction.rollback();
    console.error(error);
    throw new Error("Failed to delete Smoke Panel");
  }
}

async function listSmokePanel(data) {
  try {
    const { pannelId } = data;
    const pannelwherecondition = {
      isDeleted: false,
    };
    const whereCondition = {
      isDeleted: false,
    };
    if (pannelId) {
      pannelwherecondition.id = pannelId;
    }
    const allSmokePanels = await SmokePanel.findAll({
      where: pannelwherecondition,
      order: [["createdAt", "DESC"]],
      attributes: {
        exclude: ["isDeleted", "createdAt", "updatedAt"],
      },
      include: [
        {
          model: loopCard,
          required: false,
          where: whereCondition,
          attributes: {
            exclude: ["isDeleted", "createdAt", "updatedAt"],
          },
          include: [
            {
              model: SmokeSensor,
              required: false,
              where: whereCondition,
              attributes: {
                exclude: ["isDeleted", "createdAt", "updatedAt"],
              },
            },
          ],
        },
      ],
    });

    const transformedPanels = allSmokePanels.map((panel) => {
      const { loopCards, ...panelDetails } = panel.toJSON();
      const smokeSensors = loopCards.reduce((sensors, loopCard) => {
        return sensors.concat(
          loopCard.SmokeSensors.map((sensor) => ({
            ...sensor,
            loopId: loopCard.loopCardId,
          }))
        );
      }, []);
      return { ...panelDetails, sensors: smokeSensors };
    });

    return transformedPanels;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to fetch all Smoke Sensor");
  }
}

async function listSmokeSensor(payload, roleId) {
  try {
    const { room } = payload;
    const whereCondition = {
      isDeleted: false,
    };
    let excludeAttributes = ["isDeleted", "createdAt", "updatedAt"];
    if (room) {
      whereCondition.roomId = null;
    }
    if (roleId === 5) {
      excludeAttributes = ["isDeleted", "createdAt", "updatedAt", "loopCardId"];
    }
    const allSmokeSensor = await SmokeSensor.findAll({
      where: whereCondition,
      order: [["createdAt", "DESC"]],
      attributes: {
        exclude: excludeAttributes,
      },
    });
    return allSmokeSensor;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to fetch all Smoke Sensor");
  }
}

async function listloopCard(data) {
  const { id } = data;
  try {
    const whereCondition = {
      isDeleted: false,
      panelId: id,
    };
    const loopcard = await loopCard.findAll({
      where: whereCondition,
      order: [["createdAt", "ASC"]],
      attributes: {
        exclude: ["isDeleted", "createdAt", "updatedAt"],
      },
    });
    return loopcard;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to fetch Loop card");
  }
}

async function infoSmokeSensor(smokeSensorId) {
  try {
    const smokeSensorInfo = await SmokeSensor.findOne({
      where: {
        id: smokeSensorId,
        isDeleted: false,
      },
      attributes: {
        exclude: ["isDeleted", "createdAt", "updatedAt"],
      },
    });

    if (!smokeSensorInfo) {
      throw new Error("Smoke Sensor not found");
    }

    return smokeSensorInfo;
  } catch (error) {
    console.error(error);
    throw new Error("Failed to get Smoke Sensor info");
  }
}

async function getAllAlarm(data) {
  try {
    const { id } = data;
    const whereCondition = {};
    if (id) {
      whereCondition.smokeSensorId = id;
    }
    const smokeAlarm = await SmokeAlarm.findAll({
      where: whereCondition,
      attributes: {
        exclude: ["id"],
      },
    });

    if (!smokeAlarm) {
      throw new Error("Smoke Alarm Not found");
    }

    return smokeAlarm;
  } catch (error) {
    console.error(error);
    throw new Error("Failed to get Smoke Sensor info");
  }
}

async function listAllsensorsType() {
  try {
    const sensorTypeValues = Object.values(PannelsensorType);
    return sensorTypeValues;
  } catch (error) {
    console.error("Failed to get sensors", error);
    throw error;
  }
}

async function listsensorType() {
  try {
    const sensorTypeValues = Object.values(AllsensorType);
    return sensorTypeValues;
  } catch (error) {
    console.error("Failed to get sensors", error);
    throw error;
  }
}

async function getPanelsWithSensorsByType() {
  try {
    const panelsWithSensors = await SmokePanel.findAll({
      where: { isDeleted: false },
      include: [
        {
          model: loopCard,
          where: { isDeleted: false },
          required: false,
          include: [
            {
              model: SmokeSensor,
              where: { isDeleted: false },
              required: false,
              attributes: ["id", "name", "sensorType", "status"],
            },
          ],
        },
      ],
    });

    function groupSensorsByType(sensors) {
      return sensors.reduce((grouped, sensor) => {
        const type = sensor.sensorType;
        if (!grouped[type]) {
          grouped[type] = [];
        }
        grouped[type].push({
          id: sensor.id,
          name: sensor.name,
          status: sensor.status,
        });
        return grouped;
      }, {});
    }

    const formattedOutput = panelsWithSensors.map((panel) => {
      return {
        panelId: panel.id,
        panelName: panel.name,
        ip: panel.ipAddress,
        port: panel.port,
        slaveId: panel.slaveId,
        totalloopcard: panel.totalloopcard,
        loopCards: panel.loopCards.map((loopCard) => {
          return {
            loopCardId: loopCard.id,
            sensorsGroupedByType: groupSensorsByType(loopCard.SmokeSensors),
          };
        }),
      };
    });

    return formattedOutput;
  } catch (error) {
    console.error("Error fetching panels with sensors:", error);
    throw error;
  }
}

async function createVandorConfig(req) {
  try {
     const { vendorName, model } = JSON.parse(req.body.data);
     
    const existingVendor = await validateUniquVendor(vendorName, model);
    if (existingVendor) {
      throw new Error("This vendor and model combination already exists.");
    }
      let configData = null;  
    if (req.file) {
      const exceldata = await parseVerticalExcel(req.file.path);
      configData = exceldata;
    }
     await PannelVendor.create({
      vendorName,
      model,
      configData,
    });
  } catch (error) {
    console.error("Error processing XLSX:", error);
    throw error;
  }
}
async function parseVerticalExcel(filePath) {
  const workbook = xlsx.readFile(filePath);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const data = xlsx.utils.sheet_to_json(sheet, { header: 1 });

  const result = {};
  for (const [key, value] of data) {
    if (!key) continue;

    if (key === "codeStatus") {
      const statusMap = {};
      const lines = String(value).split("\n");
      for (const line of lines) {
        const match = line.trim().match(/^"?([^:"]+)"?\s*:\s*"?([^"]+)"?$/);
        if (match) {
          const code = match[1].trim();
          const status = match[2].trim();
          statusMap[code] = status;
        }
      }
      result[key] = statusMap;
    } else {
      result[key] = value;
    }
  }

  return result;
}
async function validateUniquVendor(vendorName, model) {
  try {
    const existingVendor = await PannelVendor.findOne({
      where: { vendorName, model },
    });

    return existingVendor;
  } catch (error) {
    console.error(error);
    throw error;
  }
}

async function listVendors() {
  try {
    const vendors = await PannelVendor.findAll({
      attributes: {
        exclude: ["createdAt", "updatedAt"],
      },
    });
    return vendors;
  } catch (error) {
    console.error("Failed to get vendors", error);
    throw error;
  }
}

async function updateVendor(req) {
  try {
    const { vendorName,model,id } = JSON.parse(req.body.data);
    const vendor = await PannelVendor.findByPk(id);
    if (!vendor) {
      throw new Error("Vendor not found");
    }
const existingVendor = await PannelVendor.findOne({
      where: { vendorName, model ,id: { [Op.ne]: id }},
      
    });
    if (existingVendor) {
      throw new Error("This vendor and model combination already exists.");
    }
    const updatePayload = { vendorName, model };

    if (req.file) {
      const exceldata = await parseVerticalExcel(req.file.path);
      updatePayload.configData = exceldata;
    }
    await vendor.update(updatePayload);

    // Exclude timestamps from result if needed
    const { createdAt, updatedAt, ...result } = vendor.get({ plain: true });
    return result;
  } catch (error) {
    console.error("Failed to update vendor:", error);
    throw error;
  }
}

async function removeVendor(id) {
  try {
    const vendor = await PannelVendor.findByPk(id);
    if (!vendor) {
      throw new Error("Vendor not found");
    }

    await vendor.destroy();
    return vendor;
  } catch (error) {
    console.error("Failed to delete vendor:", error);
    throw error;
  }
}

async function listSmokeAlarm(id) {
  try {
    let whereConditionsmoke = { isDeleted: false };
    const smokeAlarm = await SmokeAlarm.findAll({
      where:{smokeSensorId:id},
      order: [["createdAt", "DESC"]],
      include: [
        {
          model: SmokeSensor,
          where: {
            ...whereConditionsmoke,
            status: {
              [Op.in]: ["Fire", "Pre Alarm"],
            },
          },
        },
        {
          model: AlarmTimeline,
          separate: true,
          order: [["createdAt", "DESC"]],
          limit: 1,
          include: [
            {
              model: User,
              as: "ActionTakenBy",
              attributes: ["userName"],
              include: [
                {
                  model: Role,
                  attributes: ["roleName"],
                },
              ],
            },
            {
              model: User,
              as: "TaskAssignedTo",
              attributes: ["userName"],
            },
          ],
        },
      ],
    });

    const seen = new Set();
    const latestAlarms = [];

    for (const alarm of smokeAlarm) {
      const sensorId = alarm.smokeSensorId;
      if (!seen.has(sensorId)) {
        seen.add(sensorId);

        const latestTimeline = alarm.AlarmTimelines?.[0];
        const TaskAssignedTo = latestTimeline
        ? latestTimeline.TaskAssignedTo
        : null;
       const TaskAssignedToId =  latestTimeline
          ? latestTimeline.AssignedToId
          : null;
        latestAlarms.push({
          id: alarm.id,
          alarmType: alarm.alarmType,
          smokeSensor: alarm.SmokeSensor?.name,
          isDisabled: alarm.isDisabled,
          alarmTime: alarm.createdAt,
          endTime: alarm.endTime ? alarm.endTime : null,
          alarmStatus: latestTimeline ? latestTimeline.alarmStatus : "Pending",
          ActionTakenBy: latestTimeline?.ActionTakenBy?.userName || null,
          personRole: latestTimeline?.ActionTakenBy?.Role?.roleName || null,
          comment: latestTimeline?.comment || null,
          TaskAssignedTo: TaskAssignedTo ? TaskAssignedTo.userName : null,
          TaskAssignedToId
        });
      }
    }
    return latestAlarms;
  } catch (error) {

    console.error(error,"Failed to list Alarm");
    throw error;
  }
}
module.exports = {
  createPanel,
  createSensor,
  updateSmokePanel,
  updateSmokeSensor,
  removeSmokePanel,
  listSmokePanel,
  listSmokeSensor,
  infoSmokeSensor,
  listloopCard,
  getAllAlarm,
  listAllsensorsType,
  listsensorType,
  getPanelsWithSensorsByType,
  createVandorConfig,
  listVendors,
  updateVendor,
  removeVendor,
  listSmokeAlarm
};
