const { AlarmStatus } = require("../enums/alarmStatus");
const { AlarmType } = require("../enums/alarmType");
const {
  Zone,
  Alarm,
  AlarmTimeline,
  User,
  Role,
  Channel,
  Dts,
  ZoneAlarmInfo,
  channelAlarmInfo,
  SmokeSensor,
  HumiditySensor,
} = require("../models/index");

const { Op, col, literal, fn } = require("sequelize");
const { updateFibreAlarmStatus } = require("../utils/channelUtils");
const { log } = require("handlebars/runtime");
const SmokeAlarm = require("../models/smokeAlarm");
const HumidityAlarm = require("../models/humidityAlarm");
const Line = require("../models/line");
const { sendEmail } = require("../utils/emailUtils");

async function createAlarm(data) {
  try {
    const { zoneId } = data;
    const zone = await Zone.findByPk(zoneId);
    if (!zone || zone.isDeleted) {
      throw new Error("Zone not found");
    }
    const alarm = await Alarm.create(data);
    return alarm;
  } catch (error) {
    console.log(error);
    throw error;
  }
}


async function listAlarms(data) {
  try {
    const { channelId, deviceId } = data;
    let whereConditionChannel = { isDeleted: false };
    if (channelId) {
      whereConditionChannel.id = channelId;
    }
    if (deviceId) {
      whereConditionChannel.deviceId = deviceId;
    }

    // 🔹 Preload Lines once and create a channelId → direction map
    const lines = await Line.findAll({
      attributes: ["forwardChannelId", "reverseChannelId"],
    });

    const channelToDirectionMap = {};
    lines.forEach((line) => {
      if (line.forwardChannelId) {
        channelToDirectionMap[line.forwardChannelId] = "Forward";
      }
      if (line.reverseChannelId) {
        channelToDirectionMap[line.reverseChannelId] = "Reverse";
      }
    });

    // 🔹 Fetch alarms via Zone → Channel
    const alarms = await Alarm.findAll({
      where: { isCleared: false },
      order: [["createdAt", "DESC"]],
      include: [
        {
          model: Zone,
          where: channelId ? { channelId ,isDeleted: false} : {isDeleted: false},
          attributes: ["zoneName"],
          include: {
            model: Channel,
            attributes: ["id", "channelName"], // include id for mapping
            where: deviceId ? { deviceId ,isDeleted: false} : {isDeleted: false},
          },
        },
        {
          model: AlarmTimeline,
          attributes: [
            "alarmStatus",
            "comment",
            "AssignedToId",
            "ActionTakenById",
          ],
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
      attributes: [
        "id",
        "alarmType",
        "alarmPosition",
        "alarmValue",
        "createdAt",
      ],
    });

    // 🔹 Fetch alarms directly linked to Channel
    const alarmsByChannel = await Alarm.findAll({
      where: { isCleared: false },
      order: [["createdAt", "DESC"]],
      include: [
        {
          model: Channel,
          attributes: ["id", "channelName"], // include id for mapping
          where: whereConditionChannel,
        },
        {
          model: AlarmTimeline,
          attributes: [
            "alarmStatus",
            "comment",
            "AssignedToId",
            "ActionTakenById",
          ],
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
      attributes: [
        "id",
        "alarmType",
        "alarmPosition",
        "alarmValue",
        "createdAt",
      ],
    });

    // 🔹 Merge alarms and attach channelDirection
    const combinedAlarms = alarms.concat(alarmsByChannel);

    const modifiedAlarms = combinedAlarms.map((alarm) => {
      const alarmType = alarm.alarmType;
      const alarmValue = alarm.alarmValue;
      const alarmPosition = alarm.alarmPosition;
      const dateTime = alarm.createdAt;
      const latestTimelineEntry = alarm.AlarmTimelines[0];
      const ActionTakenBy = latestTimelineEntry
        ? latestTimelineEntry.ActionTakenBy
        : null;
      const TaskAssignedTo = latestTimelineEntry
        ? latestTimelineEntry.TaskAssignedTo
        : null;
      const roleName = ActionTakenBy ? ActionTakenBy.Role.roleName : null;

      let zoneName = null;
      let channelName = null;
      let channelDirection = null;

      if (alarm.Zone) {
        zoneName = alarm.Zone?.zoneName;
        channelName = alarm.Zone?.Channel?.channelName;
        if (alarm.Zone?.Channel) {
          channelDirection =
            channelToDirectionMap[alarm.Zone.Channel.id] || null;
        }
      } else if (alarm.Channel) {
        channelName = alarm.Channel?.channelName;
        channelDirection = channelToDirectionMap[alarm.Channel.id] || null;
      }

      if (latestTimelineEntry?.alarmStatus === "Reset") {
        return null;
      }

      return {
        id: alarm.id,
        alarmType,
        alarmPosition,
        alarmValue,
        dateTime,
        alarmStatus: latestTimelineEntry
          ? latestTimelineEntry.alarmStatus
          : "Pending",
        ActionTakenBy: ActionTakenBy ? ActionTakenBy.userName : null,
        personRole: roleName,
        TaskAssignedTo: TaskAssignedTo ? TaskAssignedTo.userName : null,
        TaskAssignedToId: latestTimelineEntry
          ? latestTimelineEntry.AssignedToId
          : null,
        comment: latestTimelineEntry ? latestTimelineEntry.comment : null,
        zoneName,
        channelName,
        channelDirection, // ✅ added
      };
    });

    return modifiedAlarms.filter(Boolean);
  } catch (error) {
    console.error(error);
    throw error;
  }
}



async function createAlarmTimeline(data, userId) {
  try {
    const { alarmId, alarmStatus, endTime, device, comment,AssignedToId } = data;
    let alarmModel;
    let dtsAlarmId;
    let humidityAalrmId;
    let smokeAlarmId;
    // Decide which model to use
    switch (device) {
      case "dts":
        alarmModel = Alarm;
        dtsAlarmId = data.alarmId;
        break;
      case "humidity":
        alarmModel = HumidityAlarm;
        humidityAalrmId = data.alarmId;
        break;
      case "smoke":
        alarmModel = SmokeAlarm;
        smokeAlarmId = data.alarmId;
        break;
      default:
        alarmModel = Alarm; // default fallback
    }
    const alarm = await alarmModel.findByPk(alarmId);
    if (!alarm) {
      throw new Error("Alarm not found");
    }
    const { alarmType, zoneId } = alarm.toJSON();
    const alarmTimelineData = {
      alarmId: dtsAlarmId,
      humidityalarmId: humidityAalrmId,
      smokealarmId: smokeAlarmId,
      alarmStatus,
      ActionTakenById: userId,
      comment,
      AssignedToId
    };

    if (alarmStatus === "Reset") {
      const updateData = {};
      switch (alarmType) {
        case AlarmType.PRE_ALARM:
          updateData.preAlarmTriggered = false;
          updateData.preAlarmValue = 0;
          updateData.preAlarmPosition = 0;
          break;
        case AlarmType.MAX_TEMPERATURE_ALARM:
          updateData.maxTemperatureAlarmTriggered = false;
          updateData.maxTemperatureAlarmValue = 0;
          updateData.maxTemperatureAlarmPosition = 0;
          break;
        case AlarmType.RATE_ALARM:
          updateData.rateAlarmTriggered = false;
          updateData.rateAlarmValue = 0;
          updateData.rateAlarmPosition = 0;
          break;
        case AlarmType.DEVIATION_ALARM:
          updateData.deviationAlarmTriggered = false;
          updateData.deviationAlarmValue = 0;
          updateData.deviationAlarmPosition = 0;
          break;
        default:
          throw new Error("Unknown alarm type");
      }

      // Update ZoneAlarmInfo records related to this alarm's zone
      await ZoneAlarmInfo.update(updateData, {
        where: { zoneId },
      });

      // Mark the alarm as cleared
      await Alarm.update({ isCleared: true }, { where: { id: alarmId } });
      const activeAlarmsCount = await Alarm.count({
        where: {
          zoneId,
          isCleared: false,
        },
      });

      // Update zone's alarmStatus to false if no active alarms exist for the zone
      if (activeAlarmsCount === 0) {
        await Zone.update({ alarmStatus: false }, { where: { id: zoneId } });
      }

      await updateFibreAlarmStatus(zoneId);
    }
    if (alarmStatus === "Cleared") {
      alarm.isDisabled = true;
      alarm.endTime = endTime;
      await alarm.save();
    }

    if (alarmStatus === "Escalate") {
      const assignedUser = await User.findByPk(AssignedToId);
  const actionUser = await User.findByPk(userId);
  if (assignedUser && actionUser) {
    let alarmDetails;

    if (device === "dts") {
      alarmDetails = await Alarm.findByPk(alarmId, {
        include: [
          { 
            model: Zone,
             include: {
               model: Channel,
               include: {
                 model : Dts
                }  
              }
             },
          { model: Channel, include:{model : Dts} },
        ],
      });
    }
    if (device === "humidity") {
      alarmDetails = await HumidityAlarm.findByPk(alarmId, { include: [HumiditySensor] });
    }

    if (device === "smoke") {
      alarmDetails = await SmokeAlarm.findByPk(alarmId, { include: [SmokeSensor] });
    }

    const html = buildEscalationEmail({
      alarm: alarmDetails,
      device,
      escalatedBy: actionUser.userName,
      toUser: assignedUser.userName,
    });

    await sendEmail(
      assignedUser.email,
      html,
      `Alarm Escalated to You - ${device.toUpperCase()}`
    );
  }
     
    }
    if(alarmStatus === "UnAcknowledge"){
       
let alarm;

  switch (device) {
    case "dts":
       alarm = await Alarm.findOne({
      where: { id: alarmId , isCleared: false },
      order: [["createdAt", "DESC"]],
      include: [
        {
          model: Zone,
          include: {
            model: Channel,
            include: {
            model: Dts,
          }
          },
        },
        {
            model: Channel,
            include: {
            model: Dts,
          }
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
            },
          ],
        },
      ],
    });
      break;

    case "humidity":
      alarm = await HumidityAlarm.findOne({
        where: { id: alarmId },
        include: [
          { model: HumiditySensor },
          { model: AlarmTimeline, limit: 1, order: [["createdAt", "DESC"]], separate: true,
            include: [
              { model: User, as: "ActionTakenBy", attributes: ["userName","email"] },
              { model: User, as: "TaskAssignedTo", attributes: ["userName","email"] }
            ]
          }
        ]
      });
      break;

    case "smoke":
      alarm = await SmokeAlarm.findOne({
        where: { id: alarmId },
        include: [
          { model: SmokeSensor },
          { model: AlarmTimeline, limit: 1, order: [["createdAt", "DESC"]], separate: true,
            include: [
              { model: User, as: "ActionTakenBy", attributes: ["userName","email"] },
              { model: User, as: "TaskAssignedTo", attributes: ["userName","email"] }
            ]
          }
        ]
      });
      break;

    default:
      throw new Error("Invalid device type");
  }

  if (!alarm || !alarm.AlarmTimelines.length) return;

  const timeline = alarm.AlarmTimelines[0];
  const assignedUser = timeline.TaskAssignedTo;
  const escalatedBy = timeline.ActionTakenBy;

  if (!assignedUser) return;

  const html = buildUnacknowledgedEmail({
    alarm,
    device,
    toUser: escalatedBy.userName,
    escalatedBy: assignedUser?.userName || "System"
  });

  await sendEmail(
    escalatedBy.email,
    html,
    ` Unacknowledged Alarm `
  );

    }
    //  if (alarmStatus === "Locate"){
    //   alarm.isDisabled = false;
    //   alarm.endTime = null
    //   await alarm.save();
    //  }
    // Create the alarm timeline entry
    await AlarmTimeline.create(alarmTimelineData);
    if (alarmStatus === "Cleared") {
      return "Alarm cleared successfully";
    } else if (alarmStatus === "Acknowledge") {
      return "Alarm Acknowledged successfully";
    }
    else if (alarmStatus === "Escalate") {
      return "Alarm Escalated successfully";
    }
    else if (alarmStatus === "UnAcknowledge") {
      return "Alarm Escalated successfully";
    }
  } catch (error) {
    console.error("Error creating alarm timeline:", error);
    throw error;
  }
}

function buildUnacknowledgedEmail({ alarm, device, toUser, escalatedBy }) {
  let content = `
    <h2> Unacknowledged Alarm</h2>
    <p>Hello <b>${toUser}</b>,</p>
    <p>This alarm has not been acknowledged by: <b>${escalatedBy}</b>.</p>
    <h3>Alarm Details:</h3>
  `;

  if (device === "dts") {
    
    content += `
    <b>Type:</b> ${alarm.alarmType}<br/>
    <b>Value:</b> ${alarm.alarmValue || "N/A"} °C<br/>
    <b>Position:</b> ${alarm.alarmPosition || "N/A"} m<br/>
    <b>Zone:</b> ${alarm.Zone?.zoneName || "N/A"}<br/>
    <b>Channel:</b> ${alarm.Zone?.Channel?.channelName || alarm.Channel?.channelName || "N/A"}<br/>
    <b>DTS:</b> ${alarm.Zone?.Channel?.Dt?.dtsName || alarm.Channel?.Dt?.dtsName || "N/A"}<br/>`;
  }

  if (device === "humidity") {
    content += `<b>Alarm Type:</b> ${alarm.alarmType}<br/>
      <b>Value:</b> ${alarm.alarmValue} °C<br/>
      <b>Sensor:</b> ${alarm.HumiditySensor?.name || "N/A"}<br/>`;
  }

  if (device === "smoke") {
    content += `<b>AlarmType:</b> ${alarm.alarmType}<br/>
      <b>Sensor:</b> ${alarm.SmokeSensor?.name || "N/A"}<br/>`;
  }

  return content;
}

function buildEscalationEmail({ alarm, device, escalatedBy, toUser }) {
  let content = `<h2> Alarm Escalated</h2>
  <p>Hello <b>${toUser}</b>,</p>
  <p>This alarm has been escalated by <b>${escalatedBy}</b>.</p>`;
console.log(alarm,"alarm-------------------");

  if (device === "dts") {
    content += `<h3>DTS Alarm</h3>
      <b>Type:</b> ${alarm.alarmType}<br/>
      <b>Value:</b> ${alarm.alarmValue} °C<br/>
      <b>Position:</b> ${alarm.alarmPosition} m<br/>
      <b>Zone:</b> ${alarm.Zone?.zoneName || "N/A"}<br/>
      <b>Channel:</b> ${alarm.Zone?.Channel?.channelName|| alarm.Channel?.channelName || "N/A"}<br/>
      <b>DTS Device:</b> ${alarm.Zone?.Channel?.Dt?.dtsName ||alarm.Channel?.Dt?.dtsName || "N/A"}<br/>`;
  }

  if (device === "humidity") {
    content += `<h3>Humidity Sensor Alarm</h3>
      <b>Alarm Type:</b> ${alarm.alarmType}<br/>
      <b>Value:</b> ${alarm.alarmValue} °C<br/>
      <b>Sensor:</b> ${alarm.HumiditySensor?.name || "N/A"}<br/>`;
  }

  if (device === "smoke") {
    content += `<h3>Smoke Sensor Alarm</h3>
      <b>AlarmType:</b> ${alarm.alarmType}<br/>
      <b>Sensor:</b> ${alarm.SmokeSensor?.name || "N/A"}<br/>`;
  }

  content += `<p>Please take immediate action.</p>`;
  return content;
}

async function listAlarmHistory(data) {
  try {
    //needs optimization
    const { deviceId, startDate, endDate } = data;
    let whereCondition = { isCleared: true };
    let dtsWhereCondition = {};

    if (startDate && endDate) {
      const adjustedStartDate = new Date(startDate);
      const adjustedEndDate = new Date(
        new Date(endDate).setHours(23, 59, 59, 999)
      );
      whereCondition = {
        ...whereCondition,
        createdAt: {
          [Op.between]: [adjustedStartDate, adjustedEndDate],
        },
      };
    }
    if (deviceId) {
      dtsWhereCondition = { deviceId };
    }
    const alarms = await Alarm.findAll({
      include: [
        {
          model: Zone,
          attributes: ["zoneName"],
          include: {
            model: Channel,
            attributes: ["channelName"],
            where: dtsWhereCondition,
          },
          required: true,
        },
        {
          model: AlarmTimeline,
          attributes: [],
        },
      ],
      where: whereCondition,
      order: [[AlarmTimeline, "createdAt", "DESC"]],
    });
    const alarmsByChannel = await Alarm.findAll({
      include: [
        {
          model: Channel,
          attributes: ["id", "channelName"],
          where: dtsWhereCondition,
          required: true,
        },
        {
          model: AlarmTimeline,
          attributes: [],
        },
      ],
      where: whereCondition,
      order: [[AlarmTimeline, "createdAt", "DESC"]],
    });
    const combinedAlarms = alarms.concat(alarmsByChannel);
    const flattenedAlarmsData = await Promise.all(
      combinedAlarms.map(async (alarm) => {
        const alarmTimeline = await AlarmTimeline.findAll({
          where: {
            alarmId: alarm.id,
          },
          include: [
            {
              model: User,
              as: "ActionTakenBy",
              attributes: ["userName"],
              foreignKey: "ActionTakenById",
            },
            {
              model: User,
              as: "TaskAssignedTo",
              attributes: ["userName"],
              foreignKey: "AssignedToId",
            },
          ],
          attributes: {
            exclude: [
              "id",
              "updatedAt",
              "AssignedToId",
              "ActionTakenById",
              "alarmId",
            ],
            include: [["createdAt", "date"]],
          },
          order: ["createdAt"],
        });
        let zoneName = null;
        let channelName = null;
        if (alarm.Zone) {
          zoneName = alarm.Zone?.zoneName;
          channelName = alarm.Zone?.Channel?.channelName;
        } else if (alarm.Channel) {
          channelName = alarm.Channel?.channelName;
        }
        return {
          id: alarm.id,
          alarmType: alarm.alarmType,
          alarmValue: alarm.alarmValue,
          alarmposition: alarm.alarmPosition,
          zoneId: alarm.zoneId,
          dateTime: alarm.createdAt,
          zoneName,
          channelName,
          alarmTimeline,
        };
      })
    );
    return flattenedAlarmsData;
  } catch (error) {
    console.error(error);
    throw error;
  }
}

async function systemstate(data) {
  try {
    const { channelId } = data;
    const result = await Channel.findOne({
      where: { id: channelId },
      include: [
        {
          model: Dts,
          attributes: ["status"],
        },
        {
          model: channelAlarmInfo,
          attributes: ["fault", "FiberBreak"],
        },
      ],
    });
    if (result) {
      const systemstatus = result.Dt ? result.Dt.status : null;
      const fibreAlarmStatus = result.fibreAlarmStatus;
      const alarmInfo =
        result.channelAlarmInfos.length > 0
          ? result.channelAlarmInfos[0]
          : null;
      console.log(fibreAlarmStatus);
      return {
        systemstatus,
        fibreAlarmStatus,
        faultStatus: alarmInfo ? alarmInfo.fault : null,
        fiberBrokeStatus: alarmInfo ? alarmInfo.FiberBreak : null,
      };
    }
  } catch (error) {
    console.error("Error fetching data:", error);
  }
}

async function userlist(data) {
  try {
    const { id } = data;
    const users = await User.findAll({
      where: {
        isActive: true,
        roleId: [1, 2],
        id: {
          [Op.notIn]: id,
        },
      },
    });
    return users;
  } catch (error) {
    console.log(error);
    throw error;
  }
}

async function listAlarmDetails() {
  try {
    const [zoneBasedDtsAlarms, channelBasedDtsAlarms,humidityAlarm, smokeSensors] = await Promise.all([
      // Alarm.count({
      //   where: { isDisabled: false, isCleared: false },
      // }),
      Alarm.count({
    where: { isDisabled: false, isCleared: false },
    include: [
      {
        model: Zone,
        where: { isDeleted: false },
        include: {
          model: Channel,
          where: { isDeleted: false },
          include: {
            model: Dts,
            where: { isDeleted: false },
          },
        },
        required: true,
      },
    ],
  }),

  // Alarms coming directly from Channel → DTS
  Alarm.count({
    where: { isDisabled: false, isCleared: false },
    include: [
      {
        model: Channel,
        where: { isDeleted: false },
        include: {
          model: Dts,
          where: { isDeleted: false },
        },
        required: true,
      },
    ],
  }),

      HumiditySensor.findAll({
        where: {
          isDeleted: false,
          [Op.or]: [{ temperatureAlarm: true }, { humidityAlarm: true }],
        },
        attributes: ["id", "temperatureAlarm", "humidityAlarm"],
      }),
      SmokeSensor.findAll({
        where: {
          isDeleted: false,
          status: {
            [Op.in]: ["Fire", "Pre Alarm"],
          },
        },
        attributes: ["id", "status"],
      }),
    ]);
    const dtsalarmCount = zoneBasedDtsAlarms + channelBasedDtsAlarms;
    const alarmConditions = [];

    for (const sensor of humidityAlarm) {
      if (sensor.temperatureAlarm) {
        alarmConditions.push({
          humiditysensorId: sensor.id,
          alarmType: "temperature",
          isDisabled: false,
        });
      }
      if (sensor.humidityAlarm) {
        alarmConditions.push({
          humiditysensorId: sensor.id,
          alarmType: "humidity",
          isDisabled: false,
        });
      }
    }
  
// Step 1: Get latest alarms per sensor and type
const latestAlarms = await HumidityAlarm.findAll({
  attributes: [
    [fn("MAX", col("HumidityAlarm.id")), "id"],
    "humiditysensorId",
    "alarmType",
  ],
  include: [
    {
      model: HumiditySensor,
      where: { isDeleted: false },
      attributes: ["id", "temperatureAlarm", "humidityAlarm"],
    },
  ],
  group: ["humiditysensorId", "alarmType", "HumiditySensor.id", "HumiditySensor.temperatureAlarm", "HumiditySensor.humidityAlarm"],
  raw: true,
});

// Step 2: Get the actual alarm records
const alarmIds = latestAlarms.map((a) => a.id);

const latestHumidityAlarms = await HumidityAlarm.findAll({
  where: { id: alarmIds },
  attributes: ["id", "humiditysensorId", "alarmType", "isDisabled", "createdAt"],
  include: [
    {
      model: HumiditySensor,
      where: { isDeleted: false },
      attributes: ["temperatureAlarm", "humidityAlarm"],
    },
  ],
  raw: true,
});

// Step 3: Filter based on isDisabled + respective alarm type condition
const validHumidityAlarms = latestHumidityAlarms.filter((alarm) => {
  if (alarm.isDisabled) return false;

  if (alarm.alarmType === "temperature") {
    return alarm["HumiditySensor.temperatureAlarm"] === true;
  }
  if (alarm.alarmType === "humidity") {
    return alarm["HumiditySensor.humidityAlarm"] === true;
  }

  return false;
});

// Step 4: Count
const humidityAlarmCount = validHumidityAlarms.length;


    const smokeSensorIds = smokeSensors.map((sensor) => sensor.id);

    const smokeAlarms = await Promise.all(
      smokeSensorIds.map(async (sensorId) => {
        const latestAlarm = await SmokeAlarm.findOne({
          where: {
            smokeSensorId: sensorId,
          },
          order: [["createdAt", "DESC"]],
        });
        if (latestAlarm && !latestAlarm.isDisabled) {
          return latestAlarm;
        }

        return null;
      })
    );

    // Filter non-null alarms (sensors may not have any alarms)
    const validAlarms = smokeAlarms.filter((alarm) => alarm !== null);
    const smokeAlarmCount = validAlarms.length;
    const totalAlarmsCount =
      dtsalarmCount + humidityAlarmCount + smokeAlarmCount;
    return {
      totalAlarmsCount,
      dtsalarmCount,
      humidityAlarmCount,
      smokeAlarmCount,
    };
  } catch (error) {
    console.error(error);
    throw error;
  }
}

async function listAlarmChart() {
  try {
    const alarms = await Alarm.findAll({
      attributes: [
        [col("Zone.Channel.Dt.id"), "DtsId"],
        [
          fn(
            "SUM",
            literal(`CASE WHEN "alarmType" = 'preAlarm' THEN 1 ELSE 0 END`)
          ),
          "preAlarm",
        ],
        [
          fn(
            "SUM",
            literal(`CASE WHEN "alarmType" = 'RateAlarm' THEN 1 ELSE 0 END`)
          ),
          "RateAlarm",
        ],
      ],
      include: [
        {
          model: Zone,
          attributes: [],
          include: [
            {
              model: Channel,
              attributes: [],
              include: [
                {
                  model: Dts,
                  attributes: [],
                },
              ],
            },
          ],
        },
      ],
      group: [col("Zone.Channel.Dt.id")],
    });

    // Transform the result into the desired format
    const alarmChartData = alarms.map((alarm) => ({
      DtsId: alarm.dataValues.DtsId,
      preAlarm: alarm.dataValues.preAlarm || 0,
      RateAlarm: alarm.dataValues.RateAlarm || 0,
    }));

    return alarmChartData;
  } catch (error) {
    console.warn(error);
    throw error;
  }
}



async function listsensorAlarm(data) {
  try {
    const alarmValue = {};
    let whereConditionChannel = { isDeleted: false };
    let whereConditionhumidity = { isDeleted: false, isOnline: true };
    let whereConditionsmoke = { isDeleted: false };

    const totalDtsCount = await Dts.count({
      where: { isDeleted: false } // exclude deleted DTS
    });

    // Fetch all Line mappings for forward/reverse channel check
    const lines = await Line.findAll({
      attributes: ["id", "name", "forwardChannelId", "reverseChannelId"],
    });

    const channelToDirectionMap = {};
    lines.forEach((line) => {
      if (line.forwardChannelId) {
        channelToDirectionMap[line.forwardChannelId] = "Forward";
      }
      if (line.reverseChannelId) {
        channelToDirectionMap[line.reverseChannelId] = "Reverse";
      }
    });

    // Fetch alarms from the database
    const alarms = await Alarm.findAll({
      where: { isCleared: false },
      order: [["createdAt", "DESC"]],
      include: [
        {
          model: Zone,
          where: whereConditionChannel,
          attributes: ["zoneName"],
          include: {
            model: Channel,
            attributes: ["id", "channelName"],
            where: whereConditionChannel,
            include: {
              model: Dts,
              attributes: ["dtsName"],
              where: whereConditionChannel,
            },
          },
        },
        {
          model: AlarmTimeline,
          attributes: [
            "alarmStatus",
            "comment",
            "AssignedToId",
            "ActionTakenById",
          ],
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
      attributes: [
        "id",
        "alarmType",
        "alarmPosition",
        "alarmValue",
        "createdAt",
        "endTime",
        "isDisabled",
      ],
    });

    const alarmsByChannel = await Alarm.findAll({
      where: { isCleared: false },
      order: [["createdAt", "DESC"]],
      include: [
        {
          model: Channel,
          attributes: ["id", "channelName"],
          where: whereConditionChannel,
          include: {
            model: Dts,
            attributes: ["dtsName"],
            where: whereConditionChannel,
          },
        },
        {
          model: AlarmTimeline,
          attributes: [
            "alarmStatus",
            "comment",
            "AssignedToId",
            "ActionTakenById",
          ],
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
      attributes: [
        "id",
        "alarmType",
        "alarmPosition",
        "alarmValue",
        "createdAt",
        "endTime",
        "isDisabled",
      ],
    });

    const combinedAlarms = alarms.concat(alarmsByChannel);

    // Process the combined alarms
    const modifiedAlarms = combinedAlarms.map((alarm) => {
      const alarmType = alarm.alarmType;
      const alarmValue = alarm.alarmValue;
      const alarmPosition = alarm.alarmPosition;
      const alarmTime = alarm.createdAt;
      const endTime = alarm.endTime ? alarm.endTime : null;
      const isDisabled = alarm.isDisabled;
      const latestTimelineEntry = alarm.AlarmTimelines[0];
      const actionTakenBy = latestTimelineEntry
        ? latestTimelineEntry.ActionTakenBy
        : null;
      const TaskAssignedTo = latestTimelineEntry
        ? latestTimelineEntry.TaskAssignedTo
        : null;
      const roleName = actionTakenBy ? actionTakenBy.Role.roleName : null;

      let zoneName = null;
      let channelName = null;
      let dtsName = null;
      let channelDirection = null;

      if (alarm.Zone) {
        zoneName = alarm.Zone?.zoneName;
        channelName = alarm.Zone?.Channel?.channelName;
        dtsName = alarm.Zone?.Channel?.Dt?.dtsName;
        if (alarm.Zone?.Channel) {
          channelDirection =
            channelToDirectionMap[alarm.Zone.Channel.id] || null;
        }
      } else if (alarm.Channel) {
        channelName = alarm.Channel?.channelName;
        dtsName = alarm.Channel?.Dt?.dtsName;
        channelDirection = channelToDirectionMap[alarm.Channel.id] || null;
      }

      if (latestTimelineEntry?.alarmStatus === "Reset") {
        return null;
      }

      return {
        id: alarm.id,
        alarmType,
        alarmPosition,
        alarmValue,
        alarmTime,
        alarmStatus: latestTimelineEntry
          ? latestTimelineEntry.alarmStatus
          : "Pending",
        actionTakenBy: actionTakenBy ? actionTakenBy.userName : null,
        personRole: roleName,
        TaskAssignedTo: TaskAssignedTo ? TaskAssignedTo.userName : null,
        TaskAssignedToId: latestTimelineEntry
          ? latestTimelineEntry.AssignedToId
          : null,
        comment: latestTimelineEntry ? latestTimelineEntry.comment : null,
        zoneName,
        channelName,
        dtsName,
        channelDirection, 
        endTime,
        isDisabled,
      };
    });

    alarmValue.dtsAlarm = modifiedAlarms.filter(Boolean);


    // Fetch smoke alarms
    const smokeAlarm = await SmokeAlarm.findAll({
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

        latestAlarms.push({
          id: alarm.id,
          alarmType: alarm.alarmType,
          smokeSensor: alarm.SmokeSensor?.name,
          isDisabled: alarm.isDisabled,
          alarmTime: alarm.createdAt,
          endTime: alarm.endTime ? alarm.endTime : null,
          alarmStatus: latestTimeline ? latestTimeline.alarmStatus : "Pending",
          actionTakenBy: latestTimeline?.ActionTakenBy?.userName || null,
          personRole: latestTimeline?.ActionTakenBy?.Role?.roleName || null,
          comment: latestTimeline?.comment || null,
        });
      }
    }

    alarmValue.smokeAlarm = latestAlarms;

    // Fetch humidity alarms
    const humidityAalrm = await HumidityAlarm.findAll({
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
        actionTakenBy: user?.userName || null,
        personRole: role?.roleName || null,
      };
    });

    alarmValue.humidityAlarm = formattedAlarms;

    // Combine all alarms for count calculation
    const allAlarms = [
      ...alarmValue.dtsAlarm,
      ...alarmValue.smokeAlarm,
      ...alarmValue.humidityAlarm,
    ];

    // Calculate total alarms
    const totalAlarms = allAlarms.length;

    // Calculate cleared alarms (isDisabled = true means cleared)
    const clearedAlarmsCount = allAlarms.filter((alarm) => alarm.isDisabled).length;

    // Calculate pending alarms (isDisabled = false means pending)
    const pendingAlarmsCount = allAlarms.filter((alarm) => !alarm.isDisabled).length;

    // Return the structured data with counts
    return {
      success: true,
      data: {
        totalDtsCount,
        totalAlarms,
        clearedAlarmsCount,
        pendingAlarmsCount,
        alarmValue,
      },
    };
  } catch (error) {
    console.error(error);
    throw new Error("Failed to fetch all Alarm");
  }
}


module.exports = {
  createAlarm,
  listAlarms,
  createAlarmTimeline,
  listAlarmHistory,
  systemstate,
  userlist,
  listAlarmDetails,
  listAlarmChart,
  listsensorAlarm,
};
