const { AlarmTimeline, User, Role } = require("../models");
const HumidityAlarm = require("../models/humidityAlarm");
const HumiditySensor = require("../models/humiditySensor");
const { Op, where } = require("sequelize");

async function createHumiditySensor(data) {
  try {
    await validateDtsUniqueness(data);
    const humiditySensor = await HumiditySensor.create(data);
    return humiditySensor;
  } catch (error) {
    console.log(error);
    throw error;
  }
}

async function updateHumiditySensor(
  humiditySensorId,
  updatedHumiditySensorData
) {
  try {
    const humiditySensorToUpdate = await HumiditySensor.findByPk(
      humiditySensorId
    );
    if (!humiditySensorToUpdate || humiditySensorToUpdate.isDeleted) {
      throw new Error("Humidity Sensor not found");
    }
    await validateDtsUniqueness(
      updatedHumiditySensorData,
      humiditySensorToUpdate
    );
    const updateData = {
      name: updatedHumiditySensorData.name,
      ip: updatedHumiditySensorData.ip,
      port: updatedHumiditySensorData.port,
      temperatureThreshold: updatedHumiditySensorData.temperatureThreshold,
      humidityThreshold: updatedHumiditySensorData.humidityThreshold,
      temperatureCompare: updatedHumiditySensorData.temperatureCompare,
      humidityCompare: updatedHumiditySensorData.humidityCompare,
    };
    await humiditySensorToUpdate.update(updateData);
    return humiditySensorToUpdate;
  } catch (error) {
    console.error("Failed to edit Humidity Sensor:", error);
    throw error;
  }
}

async function removeHumiditySensor(humiditySensorId) {
  try {
    const humiditySensorToDelete = await HumiditySensor.findByPk(
      humiditySensorId
    );
    if (!humiditySensorToDelete || humiditySensorToDelete.isDeleted) {
      throw new Error("Humidity Sensor not found");
    }
    await humiditySensorToDelete.update({ isDeleted: true, roomId: null });
    return humiditySensorToDelete;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to delete Humidity Sensor");
  }
}

async function listHumiditySensor(payload) {
  try {
    const { room } = payload;
    const whereCondition = {
      isDeleted: false,
    };
    if (room) {
      whereCondition.roomId = null;
    }
    const allHumiditySensor = await HumiditySensor.findAll({
      where: whereCondition,
      order: [["createdAt", "DESC"]],
      attributes: {
        exclude: ["isDeleted", "createdAt", "updatedAt"],
      },
    });
    return allHumiditySensor;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to fetch all Humidity Sensor");
  }
}

async function infoHumiditySensor(humiditySensorId) {
  try {
    const humiditySensorInfo = await HumiditySensor.findOne({
      where: {
        id: humiditySensorId,
        isDeleted: false,
      },
      attributes: {
        exclude: ["isDeleted", "createdAt", "updatedAt"],
      },
    });

    if (!humiditySensorInfo) {
      throw new Error("Humidity Sensor not found");
    }

    return humiditySensorInfo;
  } catch (error) {
    console.error(error);
    throw new Error("Failed to get Humidity Sensor info");
  }
}

async function fetchAlarm(data) {
  try {
    const { id } = data;
    const whereCondition = {};
    if (id) {
      whereCondition.humiditysensorId = id;
    }

    const humidityalarm = await HumidityAlarm.findAll({
      where: whereCondition,
      attributes: {
        exclude: ["id"],
      },
    });

    if (!humidityalarm) {
      throw new Error("Humidity Sensor not found");
    }

    return humidityalarm;
  } catch (error) {
    console.error(error);
    throw new Error("Failed to get Humidity Sensor info");
  }
}

async function validateDtsUniqueness(data, existingSensorID = null) {
  const whereExclude = existingSensorID
    ? { id: { [Op.ne]: existingSensorID.id } }
    : {};
  const existingSensor = await HumiditySensor.findOne({
    where: { name: data.name, isDeleted: false, ...whereExclude },
  });
  if (existingSensor) {
    throw new Error("A humidity sensor with the same name already exists");
  }

  if (data.ip && data.port) {
    const existingSensorByIpPort = await HumiditySensor.findOne({
      where: {
        ip: data.ip,
        port: data.port,
        isDeleted: false,
        ...whereExclude,
      },
    });
    if (existingSensorByIpPort) {
      throw new Error(
        "A humidity sensor with the same IP and port already exists."
      );
    }
  }
}

async function listHumidityAlarm(id) {
  try{
  let whereConditionhumidity = { isDeleted: false};
const humidityAalrm = await HumidityAlarm.findAll({
     where :{humiditysensorId:id},
      order: [["createdAt", "DESC"]],
      include: [
        {
          model: HumiditySensor,
          where: { ...whereConditionhumidity },
          required: true,
        },
        {
          model: AlarmTimeline,
          order: [["createdAt", "DESC"]],
          limit: 1,
          separate: true,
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

    const alarmMap = new Map();

    for (const alarm of humidityAalrm) {
      const sensor = alarm.HumiditySensor;
      const key = `${alarm.humiditysensorId}_${alarm.alarmType}`;

      const isValidTemp = alarm.alarmType === "temperature" && sensor.temperatureAlarm;
      const isValidHumidity = alarm.alarmType === "humidity" && sensor.humidityAlarm;

      if ((isValidTemp || isValidHumidity) && !alarmMap.has(key)) {
        alarmMap.set(key, alarm);
      }
    }

    const filteredResults = Array.from(alarmMap.values());

    const formattedAlarms = filteredResults.map((alarm) => {
      const sensor = alarm.HumiditySensor;
      const timeline = alarm.AlarmTimelines?.[0];
      const user = timeline?.ActionTakenBy;
      const role = user?.Role;
      const TaskAssignedTo = timeline
        ? timeline.TaskAssignedTo
        : null;
     const TaskAssignedToId =  timeline
          ? timeline.AssignedToId
          : null;
      return {
        id: alarm.id,
        alarmType: alarm.alarmType,
        alarmValue: alarm.alarmValue,
        huditySensor: sensor?.name || null,
        isDisabled: alarm.isDisabled,
        endTime: alarm.endTime,
        alarmTime: alarm.createdAt,
        alarmStatus: timeline?.alarmStatus || null,
        comment: timeline?.comment || null,
        ActionTakenBy: user?.userName || null,
        personRole: role?.roleName || null,
        TaskAssignedTo: TaskAssignedTo ? TaskAssignedTo.userName : null,
        TaskAssignedToId
      };
    });
    return formattedAlarms
  }
  catch (error) {
    console.error(error);
    throw new Error("Failed to get Humidity Sensor Alarm");
  }
  }

module.exports = {
  createHumiditySensor,
  updateHumiditySensor,
  removeHumiditySensor,
  listHumiditySensor,
  infoHumiditySensor,
  fetchAlarm,
  listHumidityAlarm
};
