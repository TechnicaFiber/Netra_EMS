const {
  Dts,
  Channel,
  Zone,
  Alarm,
  AlarmTimeline,
  Subzone,
  SmokeAlarm,
  HumidityAlarm,
} = require("../models/index");
const sequelize = require("../config/database");
const { AlarmType,DTSAlarmType,SmokeAlarmType,HumidityAlarmType } = require("../enums/alarmType");
const { AlarmStatus, DTSAlarmStatus, HumidityAlarmStatus, SmokeAlarmStatus } = require("../enums/alarmStatus");
const { Op,col, literal, fn ,QueryTypes} = require("sequelize");
const { logger } = require("handlebars/runtime");
const Temperature = require("../models/Temperature");
const ExcelJS = require("exceljs");
const path = require("path");
const fs = require("fs");
const { getDtsDetails } = require("../utils/reportUtils");
const parquet = require("parquetjs-lite");
const { log } = require("console");

async function dtsreport() {
  try {
    const dtsDetails = await Dts.findAll({
      where: { isDeleted: false },
      attributes: [
        "id",
        "dtsName",
        [
          sequelize.fn(
            "COUNT",
            sequelize.fn("DISTINCT", sequelize.col("Channels.id"))
          ),
          "channelCount",
        ],
        [
          sequelize.fn(
            "COUNT",
            sequelize.fn("DISTINCT", sequelize.col("Channels->Zones.id"))
          ),
          "zoneCount",
        ],
        [
          sequelize.fn(
            "COUNT",
            sequelize.fn(
              "DISTINCT",
              sequelize.col("Channels->Zones->Subzones.id")
            )
          ),
          "subzoneCount",
        ],
      ],
      include: [
        {
          model: Channel,
          where: { isDeleted: false },
          attributes: [],
          required: false,
          include: [
            {
              model: Zone,
              where: { isDeleted: false },
              attributes: [],
              required: false,
              include: [
                {
                  model: Subzone,
                  where: { isDeleted: false },
                  attributes: [],
                  required: false,
                },
              ],
            },
          ],
        },
      ],
      group: ["Dts.id"],
      raw: true,
    });

    return dtsDetails.map((detail) => ({
      ...detail,
      channelCount: parseInt(detail.channelCount, 10),
      zoneCount: parseInt(detail.zoneCount, 10),
      subzoneCount: parseInt(detail.subzoneCount, 10),
    }));
  } catch (error) {
    console.error("Error fetching DTS details:", error);
    throw error;
  }
}

async function getdtsalarmtype() {
  try {
    const allDtsWithAlarms = await Dts.findAll({
      where: { isDeleted: false },
      include: [
        {
          model: Channel,
          where: { isDeleted: false },
          order: [["id", "ASC"]],
          separate: true,
          include: [
            {
              model: Zone,
              where: { isDeleted: false },
              include: [
                {
                  model: Alarm,
                  attributes: ["alarmType"],
                },
              ],
            },
            {
              model: Alarm,
              attributes: ["alarmType"],
            },
          ],
        },
      ],
    });

    const allAlarmTypes = Object.values(AlarmType);
    const dtsAlarmCounts = [];

    allDtsWithAlarms.forEach((dts) => {
      const dtsName = dts.dtsName;
      const alarmCounts = {};

      allAlarmTypes.forEach((alarmType) => {
        alarmCounts[alarmType] = 0;
      });

      dts.Channels.forEach((channel) => {
        channel.Zones.forEach((zone) => {
          zone.Alarms.forEach((alarm) => {
            const alarmType = alarm.alarmType;
            if (alarmCounts[alarmType] !== undefined) {
              alarmCounts[alarmType]++;
            }
          });
        });

        if (channel.Alarms) {
          channel.Alarms.forEach((alarm) => {
            const alarmType = alarm.alarmType;
            if (alarmCounts[alarmType] !== undefined) {
              alarmCounts[alarmType]++;
            }
          });
        }
      });

      dtsAlarmCounts.push({
        dtsName: dtsName,
        ...alarmCounts,
      });
    });

    return dtsAlarmCounts;
  } catch (error) {
    throw new Error("Error retrieving alarm type counts: " + error.message);
  }
}

async function getchannelalarmtype(data) {
  try {
    const { deviceId } = data;
    const dtsWithAlarms = await Dts.findByPk(deviceId, {
      include: [
        {
          model: Channel,
          where: { isDeleted: false },
          order: [["id", "ASC"]],
          separate: true,
          include: [
            {
              model: Zone,
              where: { isDeleted: false },
              include: [{ model: Alarm, attributes: ["alarmType"] }],
            },
            {
              model: Alarm,
              attributes: ["alarmType"],
            },
          ],
        },
      ],
    });

    const allAlarmTypes = Object.values(AlarmType);
    const alarmCountsByChannel = [];

    dtsWithAlarms.Channels.forEach((channel) => {
      const channelName = channel.channelName;
      const alarmCounts = {};

      allAlarmTypes.forEach((alarmType) => {
        alarmCounts[alarmType] = 0;
      });

      channel.Zones.forEach((zone) => {
        zone.Alarms.forEach((alarm) => {
          const alarmType = alarm.alarmType;
          if (alarmCounts[alarmType] !== undefined) {
            alarmCounts[alarmType]++;
          }
        });
      });

      if (channel.Alarms) {
        channel.Alarms.forEach((alarm) => {
          const alarmType = alarm.alarmType;
          if (alarmCounts[alarmType] !== undefined) {
            alarmCounts[alarmType]++;
          }
        });
      }

      alarmCountsByChannel.push({
        channelName: channelName,
        ...alarmCounts,
      });
    });

    return alarmCountsByChannel;
  } catch (error) {
    throw new Error(
      "Error retrieving alarm type counts for DTS and channel: " + error.message
    );
  }
}

async function getzonealarmtype(data) {
  try {
    const { channelId } = data;
    const channelWithAlarms = await Channel.findByPk(channelId, {
      include: [
        {
          model: Zone,
          where: { isDeleted: false },
          include: [{ model: Alarm, attributes: ["alarmType"] }],
          order: [["id", "ASC"]],
          separate: true,
        },
      ],
    });

    const allAlarmTypes = Object.values(AlarmType);

    const alarmCountsByZone = [];

    channelWithAlarms.Zones.forEach((zone) => {
      const zoneName = zone.zoneName;
      const alarmCounts = {};

      allAlarmTypes.forEach((alarmType) => {
        alarmCounts[alarmType] = 0;
      });

      zone.Alarms.forEach((alarm) => {
        const alarmType = alarm.alarmType;
        alarmCounts[alarmType]++;
      });

      alarmCountsByZone.push({
        zoneName: zoneName,
        ...alarmCounts,
      });
    });

    return alarmCountsByZone;
  } catch (error) {
    throw new Error(
      "Error retrieving alarm type counts for channel by zone: " + error.message
    );
  }
}

async function getAlarmStatusByDTS() {
  try {
    const allDtsWithAlarms = await Dts.findAll({
      where: { isDeleted: false },
      include: [
        {
          model: Channel,
          where: { isDeleted: false },
          order: [["id", "ASC"]],
          separate: true,
          include: [
            {
              model: Zone,
              where: { isDeleted: false },
              include: [
                {
                  model: Alarm,
                  attributes: ["id", "alarmType"],
                  include: [
                    {
                      model: AlarmTimeline,
                      attributes: ["alarmStatus"],
                      order: [["createdAt", "DESC"]],
                      limit: 1,
                      separate: true,
                    },
                  ],
                },
              ],
            },
            {
              model: Alarm,
              attributes: ["id", "alarmType", "channelId"],
              include: [
                {
                  model: AlarmTimeline,
                  attributes: ["alarmStatus"],
                  order: [["createdAt", "DESC"]],
                  limit: 1,
                  separate: true,
                },
              ],
            },
          ],
        },
      ],
    });

    const alarmStatusCountsByDTS = [];

    const allAlarmStatuses = Object.values(AlarmStatus);

    allDtsWithAlarms.forEach((dts) => {
      const dtsName = dts.dtsName;
      const alarmStatusCounts = {};

      allAlarmStatuses.forEach((status) => {
        alarmStatusCounts[status] = 0;
      });
      alarmStatusCounts["Reset"] = 0;

      if (dts.Channels) {
        dts.Channels.forEach((channel) => {
          if (channel.Zones) {
            channel.Zones.forEach((zone) => {
              if (zone.Alarms) {
                zone.Alarms.forEach((alarm) => {
                  if (alarm.AlarmTimelines) {
                    alarm.AlarmTimelines.forEach((alarmTimeline) => {
                      const alarmStatus = alarmTimeline.alarmStatus;
                      if (
                        alarmStatus === AlarmStatus.RESETEDINDTS ||
                        alarmStatus === AlarmStatus.RESETEDINEMS
                      ) {
                        alarmStatusCounts["Reset"]++;
                      } else {
                        alarmStatusCounts[alarmStatus]++;
                      }
                    });
                  }
                });
              }
            });
          }

          if (channel.Alarms) {
            channel.Alarms.forEach((alarm) => {
              if (alarm.AlarmTimelines) {
                alarm.AlarmTimelines.forEach((alarmTimeline) => {
                  const alarmStatus = alarmTimeline.alarmStatus;
                  if (
                    alarmStatus === AlarmStatus.RESETEDINDTS ||
                    alarmStatus === AlarmStatus.RESETEDINEMS
                  ) {
                    alarmStatusCounts["Reset"]++;
                  } else {
                    alarmStatusCounts[alarmStatus]++;
                  }
                });
              }
            });
          }
        });
      }

      alarmStatusCountsByDTS.push({ dtsName, ...alarmStatusCounts });
    });

    return alarmStatusCountsByDTS;
  } catch (error) {
    throw new Error(
      "Error retrieving alarm status counts by DTS: " + error.message
    );
  }
}

async function getAlarmStatusByChannel(data) {
  try {
    const { deviceId } = data;

    const allChannelsWithAlarms = await Channel.findAll({
      where: { deviceId: deviceId, isDeleted: false },
      include: [
        {
          model: Zone,
          where: { isDeleted: false },
          order: [["id", "ASC"]],
          separate: true,
          include: [
            {
              model: Alarm,
              attributes: ["id", "alarmType"],
              include: [
                {
                  model: AlarmTimeline,
                  attributes: ["alarmStatus"],
                  order: [["createdAt", "DESC"]],
                  limit: 1,
                  separate: true,
                },
              ],
            },
          ],
        },
        {
          model: Alarm,
          attributes: ["id", "alarmType"],
          include: [
            {
              model: AlarmTimeline,
              attributes: ["alarmStatus"],
              order: [["createdAt", "DESC"]],
              limit: 1,
              separate: true,
            },
          ],
        },
      ],
    });

    const alarmStatusCountsByChannel = [];
    const allAlarmStatuses = Object.values(AlarmStatus);

    allChannelsWithAlarms.forEach((channel) => {
      const channelName = channel.channelName;
      const alarmStatusCounts = {};

      allAlarmStatuses.forEach((status) => {
        alarmStatusCounts[status] = 0;
      });
      alarmStatusCounts["Reset"] = 0;

      channel.Zones.forEach((zone) => {
        zone.Alarms.forEach((alarm) => {
          alarm.AlarmTimelines.forEach((alarmTimeline) => {
            const alarmStatus = alarmTimeline.alarmStatus;
            if (
              alarmStatus === AlarmStatus.RESETEDINDTS ||
              alarmStatus === AlarmStatus.RESETEDINEMS
            ) {
              alarmStatusCounts["Reset"]++;
            } else {
              alarmStatusCounts[alarmStatus]++;
            }
          });
        });
      });

      if (channel.Alarms) {
        channel.Alarms.forEach((alarm) => {
          alarm.AlarmTimelines.forEach((alarmTimeline) => {
            const alarmStatus = alarmTimeline.alarmStatus;
            if (
              alarmStatus === AlarmStatus.RESETEDINDTS ||
              alarmStatus === AlarmStatus.RESETEDINEMS
            ) {
              alarmStatusCounts["Reset"]++;
            } else {
              alarmStatusCounts[alarmStatus]++;
            }
          });
        });
      }

      alarmStatusCountsByChannel.push({ channelName, ...alarmStatusCounts });
    });

    return alarmStatusCountsByChannel;
  } catch (error) {
    throw new Error(
      "Error retrieving alarm status counts by device: " + error.message
    );
  }
}

async function getAlarmStatusByZone(data) {
  try {
    const { channelId } = data;
    const channelWithAlarms = await Channel.findByPk(channelId, {
      include: [
        {
          model: Zone,
          where: { isDeleted: false },
          order: [["id", "ASC"]],
          separate: true,
          include: [
            {
              model: Alarm,
              attributes: ["id", "alarmType"],
              include: [
                {
                  model: AlarmTimeline,
                  attributes: ["alarmStatus"],
                  order: [["createdAt", "DESC"]],
                  limit: 1,
                  separate: true,
                },
              ],
            },
          ],
        },
      ],
    });

    const alarmStatusCountsByZone = [];
    const allAlarmStatuses = Object.values(AlarmStatus);

    if (channelWithAlarms && channelWithAlarms.Zones) {
      channelWithAlarms.Zones.forEach((zone) => {
        const zoneName = zone.zoneName;
        const alarmStatusCounts = {};

        allAlarmStatuses.forEach((status) => {
          alarmStatusCounts[status] = 0;
        });
        alarmStatusCounts["Reset"] = 0;

        if (zone.Alarms) {
          zone.Alarms.forEach((alarm) => {
            if (alarm.AlarmTimelines) {
              alarm.AlarmTimelines.forEach((alarmTimeline) => {
                const alarmStatus = alarmTimeline.alarmStatus;
                if (
                  alarmStatus === AlarmStatus.RESETEDINDTS ||
                  alarmStatus === AlarmStatus.RESETEDINEMS
                ) {
                  alarmStatusCounts["Reset"]++;
                } else {
                  alarmStatusCounts[alarmStatus]++;
                }
              });
            }
          });
        }

        alarmStatusCountsByZone.push({ zoneName, ...alarmStatusCounts });
      });
    }

    return alarmStatusCountsByZone;
  } catch (error) {
    throw new Error(
      "Error retrieving alarm status counts by channel: " + error.message
    );
  }
}

async function getAlarmtypepiechart(data) {
  const { deviceId, channelId, zoneId, FromDate, ToDate } = data;

  try {
    const deviceIdcondition = deviceId ? { id: deviceId } : {};
    const channelIdcondition = channelId ? { id: channelId } : {};
    const zoneIdcondition = zoneId ? { id: zoneId } : {};
    const dateCondition = {
      createdAt: {
        [Op.between]: [`${FromDate} 00:00:00`, `${ToDate} 23:59:59`],
      },
    };

    // Query when zoneId is provided
    let alarmsWithZone = [];

    alarmsWithZone = await Alarm.findAll({
      include: [
        {
          model: Zone,
          required: true,
          where: { isDeleted: false, ...zoneIdcondition },
          include: [
            {
              model: Channel,
              required: true,
              where: { isDeleted: false, ...channelIdcondition },
              include: [
                {
                  model: Dts,
                  required: true,
                  where: { isDeleted: false, ...deviceIdcondition },
                },
              ],
            },
          ],
        },
      ],
      where: dateCondition,
    });
    console.log(alarmsWithZone);

    // Query when zoneId is not provided or directly related to channel
    let alarmsWithChannel = [];
    if (!zoneId) {
      alarmsWithChannel = await Alarm.findAll({
        include: [
          {
            model: Channel,
            required: true,
            where: { isDeleted: false, ...channelIdcondition },
            include: [
              {
                model: Dts,
                required: true,
                where: { isDeleted: false, ...deviceIdcondition },
              },
            ],
          },
        ],
        where: dateCondition, // Only apply date condition if zoneId is not provided
      });
    }
    // Merge results
    const alarms = [...alarmsWithZone, ...alarmsWithChannel];

    return calculateAlarmPercentages(alarms);
  } catch (error) {
    console.error("Failed to fetch data:", error);
    throw error;
  }
}

function calculateAlarmPercentages(alarms) {
  const data = {
    totalAlarms: alarms.length,
    maxtempcount: 0,
    prealarmcount: 0,
    ratealarmcount: 0,
    deviationalarmcount: 0,
    fibreBreakcount: 0,
    minimumtempcount: 0,
    percentages: {},
  };

  if (alarms.length === 0) {
    return data;
  }

  alarms.forEach((alarm) => {
    switch (alarm.alarmType) {
      case "Maximum Temperature Alarm":
        data.maxtempcount += 1;
        break;
      case "Pre Alarm":
        data.prealarmcount += 1;
        break;
      case "Deviation Alarm":
        data.deviationalarmcount += 1;
        break;
      case "Rate of Rise":
        data.ratealarmcount += 1;
        break;
      case "Fibre Break": // New alarm type
        data.fibreBreakcount += 1;
        break;
      case "Minimum Temperature Alarm": // New alarm type
        data.minimumtempcount += 1;
        break;
    }
  });

  if (data.maxtempcount > 0) {
    data.percentages["maxTemperatureAlarm"] = (
      (data.maxtempcount / data.totalAlarms) *
      100
    ).toFixed(2);
  }
  if (data.prealarmcount > 0) {
    data.percentages["preAlarm"] = (
      (data.prealarmcount / data.totalAlarms) *
      100
    ).toFixed(2);
  }
  if (data.deviationalarmcount > 0) {
    data.percentages["deviationAlarm"] = (
      (data.deviationalarmcount / data.totalAlarms) *
      100
    ).toFixed(2);
  }
  if (data.ratealarmcount > 0) {
    data.percentages["Rate of Rise"] = (
      (data.ratealarmcount / data.totalAlarms) *
      100
    ).toFixed(2);
  }
  if (data.fibreBreakcount > 0) {
    // New alarm type
    data.percentages["Fibre Break"] = (
      (data.fibreBreakcount / data.totalAlarms) *
      100
    ).toFixed(2);
  }
  if (data.minimumtempcount > 0) {
    // New alarm type
    data.percentages["miniumTemperatureAlarm"] = (
      (data.minimumtempcount / data.totalAlarms) *
      100
    ).toFixed(2);
  }

  return data;
}

async function alarmReport(smokeSensorId, filters = {}) {
  try {
    const {
      fromDate,
      toDate,
      fromTime,
      toTime,
      alarmTypes,
      currentStatus,
      alarmAction,
      escalatedTo
    } = filters;

    // Build SmokeAlarm where clause
    const smokeAlarmWhere = {
      smokeSensorId: smokeSensorId
    };

    // Date range filter
if (fromDate && toDate) {
  const start = new Date(fromDate);
  const end = new Date(toDate);

  // FROM TIME
  if (fromTime) {
    const [h, m, s] = fromTime.split(':').map(Number);
    start.setHours(h, m, s || 0, 0);
  } else {
    start.setHours(0, 0, 0, 0);
  }

  // TO TIME
  if (toTime) {
    const [h, m, s] = toTime.split(':').map(Number);
    end.setHours(h, m, s || 59, 999);
  } else {
    end.setHours(23, 59, 59, 999);
  }

  smokeAlarmWhere.createdAt = { [Op.between]: [start, end] };

} else if (fromDate) {
  const start = new Date(fromDate);
  const end = new Date(fromDate);

  if (fromTime) {
    const [h, m, s] = fromTime.split(':').map(Number);
    start.setHours(h, m, s || 0, 0);
  } else {
    start.setHours(0, 0, 0, 0);
  }

  if (toTime) {
    const [h, m, s] = toTime.split(':').map(Number);
    end.setHours(h, m, s || 59, 999);
  } else {
    end.setHours(23, 59, 59, 999);
  }

  smokeAlarmWhere.createdAt = { [Op.between]: [start, end] };

} else if (toDate) {
  const end = new Date(toDate);

  if (toTime) {
    const [h, m, s] = toTime.split(':').map(Number);
    end.setHours(h, m, s || 59, 999);
  } else {
    end.setHours(23, 59, 59, 999);
  }

  smokeAlarmWhere.createdAt = { [Op.lte]: end };
}

    // Alarm type filter
    if (alarmTypes && alarmTypes.length > 0) {
      smokeAlarmWhere.alarmType = { [Op.in]: alarmTypes };
    }

    // AlarmTimeline where clause
    const includeTimeline = {
  model: AlarmTimeline,
  attributes: [],
  required: true,
  where: {
    id: {
      [Op.eq]: sequelize.literal(`(
        SELECT at.id
        FROM "AlarmTimelines" as at
        WHERE at."smokealarmId" = "SmokeAlarm"."id"
        ORDER BY at."createdAt" DESC
        LIMIT 1
      )`)
    }
  }
};

const latestTimelineInclude = {
  model: AlarmTimeline,
  as: 'LatestTimeline',
  attributes: [],
  required: currentStatus?.length ? true : false,
  where: {
    id: {
      [Op.eq]: sequelize.literal(`(
        SELECT at.id
        FROM "AlarmTimelines" as at
        WHERE at."smokealarmId" = "SmokeAlarm"."id"
        ORDER BY at."createdAt" DESC
        LIMIT 1
      )`)
    },
    ...(currentStatus?.length && {
      alarmStatus: { [Op.in]: currentStatus }
    })
  }
};
const historyTimelineInclude = {
  model: AlarmTimeline,
  as: 'HistoryTimeline',
  attributes: [],
  required: (alarmAction?.length || escalatedTo?.length) ? true : false,
  where: (alarmAction?.length || escalatedTo?.length)
    ? {
        ...(alarmAction?.length && {
          alarmStatus: { [Op.in]: alarmAction }
        }),
        ...(escalatedTo?.length && {
          AssignedToId: { [Op.in]: escalatedTo }
        })
      }
    : undefined
};
    const timelineWhere = {};

  if (currentStatus?.length || alarmAction?.length) {
  includeTimeline.where.alarmStatus = {
    [Op.in]: [...(currentStatus || []), ...(alarmAction || [])]
  };
}

    if (Object.keys(timelineWhere).length > 0) {
      includeTimeline.where = timelineWhere;
      includeTimeline.required = true;
    }

    
 const includes = [];

if (currentStatus?.length) includes.push(latestTimelineInclude);
// if (alarmAction?.length) includes.push(historyTimelineInclude);
if (alarmAction?.length || escalatedTo?.length) {
  includes.push(historyTimelineInclude);
}
const alarmCount = await SmokeAlarm.findAll({
  attributes: [
    [col('SmokeAlarm.alarmType'), 'alarmType'],
    [fn('COUNT', fn('DISTINCT', col('SmokeAlarm.id'))), 'count']
  ],
  where: smokeAlarmWhere,
  include: includes,
  group: ['SmokeAlarm.alarmType'],
  raw: true
});
// Get total count (respecting filters)
const totalResult = await SmokeAlarm.findAll({
  attributes: [
    [fn('COUNT', fn('DISTINCT', col('SmokeAlarm.id'))), 'total']
  ],
  where: smokeAlarmWhere,
  include: includes,
  raw: true
});

const total = totalResult[0]?.total || 0;

// Add percentage to each alarm type
const resultWithPercentage = alarmCount.map(item => {
  const count = Number(item.count);
  const percentage = total > 0 ? ((count / total) * 100).toFixed(2) : 0;

  return {
    ...item,
    percentage: Number(percentage)
  };
});

return {
  total,
  data: resultWithPercentage
};

  } catch (error) {
    console.log(error);
    throw error;
  }
}

// Step 1: Normalize device type
const deviceTypeMap = {
  "dts": "dts",
  "dts device": "dts",

  "humidity": "humidity",
  "humidity sensor": "humidity",

  "smoke": "smoke",
  "smoke sensor": "smoke",
};

// Step 2: Status mapping
const statusMap = {
  dts: DTSAlarmStatus,
  humidity: HumidityAlarmStatus,
  smoke: SmokeAlarmStatus,
};

const TypeMap = {
  dts: DTSAlarmType,
  humidity: HumidityAlarmType,
  smoke: SmokeAlarmType,
};
 async function listAlarmStatus(deviceType){
  try {


    if (!deviceType) {
      return res.status(400).json({
        success: false,
        message: "deviceType is required",
      });
    }

    // Normalize input (lowercase + trim)
    console.log("deviceType:", deviceType, typeof deviceType);
    const normalizedType = deviceType.toLowerCase().trim();

    const mappedType = deviceTypeMap[normalizedType];

    if (!mappedType) {
     throw new Error(" Unsupported deviceType:"+{deviceType});
    }

    const statusObj = statusMap[mappedType];

    const statusList = Object.values(statusObj);
    return statusList;
  } catch (error) {
    console.error("Error fetching alarm statuses:", error);
  }
};


 async function listAlarmType(deviceType){
  try {


    if (!deviceType) {
      return res.status(400).json({
        success: false,
        message: "deviceType is required",
      });
    }


    // Normalize input (lowercase + trim)
    console.log("deviceType:", deviceType, typeof deviceType);
    const normalizedType = deviceType.toLowerCase().trim();

    const mappedType = deviceTypeMap[normalizedType];

    if (!mappedType) {
     throw new Error(" Unsupported deviceType:"+{deviceType});
    }

    const statusObj = TypeMap[mappedType];

    const statusList = Object.values(statusObj);
    return statusList;
  } catch (error) {
    console.error("Error fetching alarm statuses:", error);
  }
};

async function alarmStatusReport(smokeSensorId, filters = {}) {
  try {
    const {
      fromDate,
      toDate,
      fromTime,
      toTime,
      alarmTypes,
      currentStatus,
      alarmAction,
      escalatedTo   // ✅ NEW
    } = filters;

    // -------------------------------
    // WHERE: SmokeAlarm
    // -------------------------------
    const smokeAlarmWhere = {
      smokeSensorId
    };

    // -------------------------------
    // DATE FILTER
    // -------------------------------
    if (fromDate && toDate) {
  const start = new Date(fromDate);
  const end = new Date(toDate);

  // FROM TIME
  if (fromTime) {
    const [h, m, s] = fromTime.split(':').map(Number);
    start.setHours(h, m, s || 0, 0);
  } else {
    start.setHours(0, 0, 0, 0);
  }

  // TO TIME
  if (toTime) {
    const [h, m, s] = toTime.split(':').map(Number);
    end.setHours(h, m, s || 59, 999);
  } else {
    end.setHours(23, 59, 59, 999);
  }

  smokeAlarmWhere.createdAt = { [Op.between]: [start, end] };

} else if (fromDate) {
  const start = new Date(fromDate);
  const end = new Date(fromDate);

  if (fromTime) {
    const [h, m, s] = fromTime.split(':').map(Number);
    start.setHours(h, m, s || 0, 0);
  } else {
    start.setHours(0, 0, 0, 0);
  }

  if (toTime) {
    const [h, m, s] = toTime.split(':').map(Number);
    end.setHours(h, m, s || 59, 999);
  } else {
    end.setHours(23, 59, 59, 999);
  }

  smokeAlarmWhere.createdAt = { [Op.between]: [start, end] };

} else if (toDate) {
  const end = new Date(toDate);

  if (toTime) {
    const [h, m, s] = toTime.split(':').map(Number);
    end.setHours(h, m, s || 59, 999);
  } else {
    end.setHours(23, 59, 59, 999);
  }

  smokeAlarmWhere.createdAt = { [Op.lte]: end };
}

    // -------------------------------
    // ALARM TYPE FILTER
    // -------------------------------
    if (alarmTypes?.length) {
      smokeAlarmWhere.alarmType = { [Op.in]: alarmTypes };
    }

    // -------------------------------
    // INCLUDE LOGIC
    // -------------------------------
    const includes = [];

    
    const latestTimelineInclude = {
      model: AlarmTimeline,
      as: 'LatestTimeline',
      attributes: [],
      required: true,
      where: {
        id: {
          [Op.eq]: sequelize.literal(`(
            SELECT at.id
            FROM "AlarmTimelines" as at
            WHERE at."smokealarmId" = "SmokeAlarm"."id"
            ORDER BY at."createdAt" DESC
            LIMIT 1
          )`)
        },
        ...(currentStatus?.length && {
          alarmStatus: { [Op.in]: currentStatus }
        })
      }
    };

    includes.push(latestTimelineInclude);

    // ✅ History Timeline (optional filter)
   if (alarmAction?.length || escalatedTo?.length) {
  includes.push({
    model: AlarmTimeline,
    as: 'HistoryTimeline',
    attributes: [],
    required: true,
    where: {
      ...(alarmAction?.length && {
        alarmStatus: { [Op.in]: alarmAction }
      }),
      ...(escalatedTo?.length && {
        AssignedToId: { [Op.in]: escalatedTo }
      })
    }
  });
}

    // -------------------------------
    // STATUS COUNT QUERY
    // -------------------------------
    const statusCount = await SmokeAlarm.findAll({
      attributes: [
        [col('LatestTimeline.alarmStatus'), 'alarmStatus'],
        [fn('COUNT', fn('DISTINCT', col('SmokeAlarm.id'))), 'count']
      ],
      where: smokeAlarmWhere,
      include: includes,
      group: [col('LatestTimeline.alarmStatus')],
      raw: true
    });

    // -------------------------------
    // TOTAL CALCULATION
    // -------------------------------
    const total = statusCount.reduce((sum, item) => {
      return sum + Number(item.count);
    }, 0);

    // -------------------------------
    // ADD PERCENTAGE
    // -------------------------------
    const resultWithPercentage = statusCount.map(item => {
      const count = Number(item.count);

      return {
        alarmStatus: item.alarmStatus || "No Status",
        count,
        percentage: total > 0
          ? Number(((count / total) * 100).toFixed(2))
          : 0
      };
    });

    // -------------------------------
    // FINAL RESPONSE
    // -------------------------------
    return {
      total,
      data: resultWithPercentage
    };

  } catch (error) {
    console.log(error);
    throw error;
  }
}

const buildDtsWhere = ({
  dtsId,
  channelId,
  zoneId,
  fromDate,
  toDate,
  fromTime,
  toTime,
  alarmTypes
}) => {

  const where = {};

  // ------------------------------------------------
  // DTS FILTER
  // ------------------------------------------------
  if (dtsId) {

    where[Op.or] = [
      { "$Channel.deviceId$": dtsId },
      { "$Zone.Channel.deviceId$": dtsId }
    ];
  }

  // ------------------------------------------------
  // CHANNEL FILTER
  // ------------------------------------------------
  if (channelId?.length) {

    where[Op.and] = [
      ...(where[Op.and] || []),
      {
        [Op.or]: [
          {
            channelId: {
              [Op.in]: channelId
            }
          },
          {
            "$Zone.channelId$": {
              [Op.in]: channelId
            }
          }
        ]
      }
    ];
  }

  // ------------------------------------------------
  // ZONE FILTER
  // ------------------------------------------------
  if (zoneId?.length) {

    where.zoneId = {
      [Op.in]: zoneId
    };
  }

  // ------------------------------------------------
  // DATE FILTER
  // ------------------------------------------------
  if (fromDate && toDate) {

    const start = new Date(fromDate);
    const end = new Date(toDate);

    if (fromTime) {

      const [h, m, s] =
        fromTime.split(":").map(Number);

      start.setHours(h, m, s || 0, 0);

    } else {

      start.setHours(0, 0, 0, 0);
    }

    if (toTime) {

      const [h, m, s] =
        toTime.split(":").map(Number);

      end.setHours(h, m, s || 59, 999);

    } else {

      end.setHours(23, 59, 59, 999);
    }

    where.createdAt = {
      [Op.between]: [start, end]
    };
  }

  // ------------------------------------------------
  // ALARM TYPE
  // ------------------------------------------------
  if (alarmTypes?.length) {

    where.alarmType = {
      [Op.in]: alarmTypes
    };
  }

  return where;
};

// ========================================================
// INCLUDE BUILDER
// ========================================================

const buildDtsIncludes = ({
  dtsId,
  currentStatus,
  alarmAction,
  escalatedTo
}) => {

  const includes = [];

  // ------------------------------------------------
  // DIRECT CHANNEL
  // ------------------------------------------------
  includes.push({
    model: Channel,
    as: "Channel",
    required: false,
    attributes: [],
    include: [
      {
        model: Dts,
        required: !!dtsId,
        attributes: [],
        where: dtsId
          ? { id: dtsId }
          : undefined
      }
    ]
  });

  // ------------------------------------------------
  // ZONE
  // ------------------------------------------------
  includes.push({
    model: Zone,
    as: "Zone",
    required: false,
    attributes: [],
    include: [
      {
        model: Channel,
        as: "Channel",
        required: false,
        attributes: [],
        include: [
          {
            model: Dts,
            required: !!dtsId,
            attributes: [],
            where: dtsId
              ? { id: dtsId }
              : undefined
          }
        ]
      }
    ]
  });

  // ------------------------------------------------
  // LATEST TIMELINE
  // ------------------------------------------------
  includes.push({
    model: AlarmTimeline,
    as: "LatestTimeline",
    attributes: [],
    required: true,
    where: {
      id: {
        [Op.eq]: sequelize.literal(`(
          SELECT at.id
          FROM "AlarmTimelines" as at
          WHERE at."alarmId" = "Alarm"."id"
          ORDER BY at."createdAt" DESC
          LIMIT 1
        )`)
      },

      ...(currentStatus?.length && {
        alarmStatus: {
          [Op.in]: currentStatus
        }
      })
    }
  });

  // ------------------------------------------------
  // HISTORY TIMELINE
  // ------------------------------------------------
  if (
    alarmAction?.length ||
    escalatedTo?.length
  ) {

    includes.push({
      model: AlarmTimeline,
      as: "HistoryTimeline",
      attributes: [],
      required: true,
      where: {

        ...(alarmAction?.length && {
          alarmStatus: {
            [Op.in]: alarmAction
          }
        }),

        ...(escalatedTo?.length && {
          AssignedToId: {
            [Op.in]: escalatedTo
          }
        })
      }
    });
  }

  return includes;
};


async function dtsAlarmReport (dtsId, filters = {}) {

  try {

    const where = buildDtsWhere({
      dtsId,
      ...filters
    });

    const include = buildDtsIncludes({
      dtsId,
      ...filters
    });

    let attributes = [];
    let group = [];
    let level = "overall";

    if (
      dtsId &&
      !filters.channelId?.length
    ) {

      level = "channel";

      attributes = [

        [
          sequelize.literal(`
            COALESCE(
              "Alarm"."channelId",
              "Zone"."channelId"
            )
          `),
          "channelId"
        ],

        [
          sequelize.literal(`
            COALESCE(
              "Channel"."channelName",
              "Zone->Channel"."channelName"
            )
          `),
          "channelName"
        ],

        ["alarmType", "alarmType"],

        [
          fn(
            "COUNT",
            fn("DISTINCT", col("Alarm.id"))
          ),
          "count"
        ]
      ];

      group = [

        sequelize.literal(`
          COALESCE(
            "Alarm"."channelId",
            "Zone"."channelId"
          )
        `),

        sequelize.literal(`
          COALESCE(
            "Channel"."channelName",
            "Zone->Channel"."channelName"
          )
        `),

        "Alarm.alarmType"
      ];
    }

    else if (
      filters.channelId?.length
    ) {

      level = "zone";

      attributes = [

        [
          sequelize.literal(`
            COALESCE(
              "Alarm"."zoneId",

              (
                SELECT z.id
                FROM "Zones" z
                WHERE
                  z."channelId" =
                  "Alarm"."channelId"

                  AND

                  "Alarm"."alarmPosition"
                  BETWEEN z."zoneStart"
                  AND z."zoneStop"

                LIMIT 1
              )
            )
          `),
          "zoneId"
        ],

        [
          sequelize.literal(`
            COALESCE(
              "Zone"."zoneName",

              (
                SELECT z."zoneName"
                FROM "Zones" z
                WHERE
                  z."channelId" =
                  "Alarm"."channelId"

                  AND

                  "Alarm"."alarmPosition"
                  BETWEEN z."zoneStart"
                  AND z."zoneStop"

                LIMIT 1
              )
            )
          `),
          "zoneName"
        ],

        ["alarmType", "alarmType"],

        [
          fn(
            "COUNT",
            fn("DISTINCT", col("Alarm.id"))
          ),
          "count"
        ]
      ];

      group = [

        sequelize.literal(`
          COALESCE(
            "Alarm"."zoneId",

            (
              SELECT z.id
              FROM "Zones" z
              WHERE
                z."channelId" =
                "Alarm"."channelId"

                AND

                "Alarm"."alarmPosition"
                BETWEEN z."zoneStart"
                AND z."zoneStop"

              LIMIT 1
            )
          )
        `),

        sequelize.literal(`
          COALESCE(
            "Zone"."zoneName",

            (
              SELECT z."zoneName"
              FROM "Zones" z
              WHERE
                z."channelId" =
                "Alarm"."channelId"

                AND

                "Alarm"."alarmPosition"
                BETWEEN z."zoneStart"
                AND z."zoneStop"

              LIMIT 1
            )
          )
        `),

        "Alarm.alarmType"
      ];
    }

    else {

      attributes = [

        ["alarmType", "alarmType"],

        [
          fn(
            "COUNT",
            fn("DISTINCT", col("Alarm.id"))
          ),
          "count"
        ]
      ];

      group = ["Alarm.alarmType"];
    }

    const rows = await Alarm.findAll({
      attributes,
      where,
      include,
      group,
      raw: true
    });

    let overallTotal = 0;

    const pieMap = {};
    const groupedData = {};

    rows.forEach(row => {

      const count = Number(row.count);

      overallTotal += count;


      if (!pieMap[row.alarmType]) {
        pieMap[row.alarmType] = 0;
      }

      pieMap[row.alarmType] += count;

      if (level === "channel") {

        const key = row.channelId;

        if (!groupedData[key]) {

          groupedData[key] = {
            channelId: row.channelId,
            channelName: row.channelName,
            alarms: []
          };
        }

        groupedData[key].alarms.push({
          alarmType: row.alarmType,
          count
        });
      }

      else if (level === "zone") {

        const key = row.zoneId;

        if (!groupedData[key]) {

          groupedData[key] = {
            zoneId: row.zoneId,
            zoneName: row.zoneName,
            alarms: []
          };
        }

        groupedData[key].alarms.push({
          alarmType: row.alarmType,
          count
        });
      }
    });

    const pieChart = Object.entries(
      pieMap
    ).map(([alarmType, count]) => ({

      alarmType,

      count,

      percentage: overallTotal
        ? Number(
            (
              (count / overallTotal) * 100
            ).toFixed(2)
          )
        : 0
    }));

    return {

      overallTotal,

      pieChart,

      barChart:
        level === "overall"
          ? []
          : Object.values(groupedData)
    };

  } catch (err) {

    console.log(err);
    throw err;
  }
};


async function dtsAlarmStatusReport (dtsId,filters = {})  {

  try {

    const where = buildDtsWhere({
      dtsId,
      ...filters
    });

    const include = buildDtsIncludes({
      dtsId,
      ...filters
    });

    let attributes = [];
    let group = [];
    let level = "overall";

    // ====================================================
    // DTS -> CHANNEL WISE
    // ====================================================
    if (
      dtsId &&
      !filters.channelId?.length
    ) {

      level = "channel";

      attributes = [

        // --------------------------------------------
        // CHANNEL ID
        // --------------------------------------------
        [
          sequelize.literal(`
            COALESCE(
              "Alarm"."channelId",
              "Zone"."channelId"
            )
          `),
          "channelId"
        ],

        [
          sequelize.literal(`
            COALESCE(
              "Channel"."channelName",
              "Zone->Channel"."channelName"
            )
          `),
          "channelName"
        ],

        [
          col("LatestTimeline.alarmStatus"),
          "alarmStatus"
        ],

        [
          fn(
            "COUNT",
            fn("DISTINCT", col("Alarm.id"))
          ),
          "count"
        ]
      ];

      group = [

        sequelize.literal(`
          COALESCE(
            "Alarm"."channelId",
            "Zone"."channelId"
          )
        `),

        sequelize.literal(`
          COALESCE(
            "Channel"."channelName",
            "Zone->Channel"."channelName"
          )
        `),

        col("LatestTimeline.alarmStatus")
      ];
    }

    else if (
      filters.channelId?.length
    ) {

      level = "zone";

      attributes = [

        [
          sequelize.literal(`
            COALESCE(
              "Alarm"."zoneId",

              (
                SELECT z.id
                FROM "Zones" z
                WHERE
                  z."channelId" =
                  "Alarm"."channelId"

                  AND

                  "Alarm"."alarmPosition"
                  BETWEEN z."zoneStart"
                  AND z."zoneStop"

                LIMIT 1
              )
            )
          `),
          "zoneId"
        ],

        [
          sequelize.literal(`
            COALESCE(
              "Zone"."zoneName",

              (
                SELECT z."zoneName"
                FROM "Zones" z
                WHERE
                  z."channelId" =
                  "Alarm"."channelId"

                  AND

                  "Alarm"."alarmPosition"
                  BETWEEN z."zoneStart"
                  AND z."zoneStop"

                LIMIT 1
              )
            )
          `),
          "zoneName"
        ],

        [
          col("LatestTimeline.alarmStatus"),
          "alarmStatus"
        ],

        [
          fn(
            "COUNT",
            fn("DISTINCT", col("Alarm.id"))
          ),
          "count"
        ]
      ];

      group = [

        sequelize.literal(`
          COALESCE(
            "Alarm"."zoneId",

            (
              SELECT z.id
              FROM "Zones" z
              WHERE
                z."channelId" =
                "Alarm"."channelId"

                AND

                "Alarm"."alarmPosition"
                BETWEEN z."zoneStart"
                AND z."zoneStop"

              LIMIT 1
            )
          )
        `),

        sequelize.literal(`
          COALESCE(
            "Zone"."zoneName",

            (
              SELECT z."zoneName"
              FROM "Zones" z
              WHERE
                z."channelId" =
                "Alarm"."channelId"

                AND

                "Alarm"."alarmPosition"
                BETWEEN z."zoneStart"
                AND z."zoneStop"

              LIMIT 1
            )
          )
        `),

        col("LatestTimeline.alarmStatus")
      ];
    }

    else {

      attributes = [

        [
          col("LatestTimeline.alarmStatus"),
          "alarmStatus"
        ],

        [
          fn(
            "COUNT",
            fn("DISTINCT", col("Alarm.id"))
          ),
          "count"
        ]
      ];

      group = [
        col("LatestTimeline.alarmStatus")
      ];
    }

    const rows = await Alarm.findAll({
      attributes,
      where,
      include,
      group,
      raw: true
    });

    let overallTotal = 0;

    const pieMap = {};
    const groupedData = {};

    rows.forEach(row => {

      const count = Number(row.count);

      const status =
        row.alarmStatus || "No Status";

      overallTotal += count;

      if (!pieMap[status]) {
        pieMap[status] = 0;
      }

      pieMap[status] += count;

      if (level === "channel") {

        const key = row.channelId;

        if (!groupedData[key]) {

          groupedData[key] = {
            channelId: row.channelId,
            channelName: row.channelName,
            statuses: []
          };
        }

        groupedData[key].statuses.push({
          alarmStatus: status,
          count
        });
      }

      else if (level === "zone") {

        const key = row.zoneId;

        if (!groupedData[key]) {

          groupedData[key] = {
            zoneId: row.zoneId,
            zoneName: row.zoneName,
            statuses: []
          };
        }

        groupedData[key].statuses.push({
          alarmStatus: status,
          count
        });
      }
    });

    const pieChart = Object.entries(
      pieMap
    ).map(([alarmStatus, count]) => ({

      alarmStatus,

      count,

      percentage: overallTotal
        ? Number(
            (
              (count / overallTotal) * 100
            ).toFixed(2)
          )
        : 0
    }));

    return {

      overallTotal,

      pieChart,

      barChart:
        level === "overall"
          ? []
          : Object.values(groupedData)
    };

  } catch (err) {
    console.log(err);
    throw err;
  }
};

async function humidityAlarmReport(humiditysensorId, filters = {}) {
  try {
    const {
      fromDate,
      toDate,
      fromTime,
      toTime,
      alarmTypes,
      currentStatus,
      alarmAction,
      escalatedTo
    } = filters;

    const where = {
      humiditysensorId
    };

    // -------------------------------
    // DATE + TIME FILTER
    // -------------------------------
    if (fromDate && toDate) {
      const start = new Date(fromDate);
      const end = new Date(toDate);

      if (fromTime) {
        const [h, m, s] = fromTime.split(':').map(Number);
        start.setHours(h, m, s || 0, 0);
      } else start.setHours(0, 0, 0, 0);

      if (toTime) {
        const [h, m, s] = toTime.split(':').map(Number);
        end.setHours(h, m, s || 59, 999);
      } else end.setHours(23, 59, 59, 999);

      where.createdAt = { [Op.between]: [start, end] };
    }

    // Alarm type filter
    if (alarmTypes?.length) {
      where.alarmType = { [Op.in]: alarmTypes };
    }

    const includes = [];

    // -------------------------------
    // LATEST TIMELINE
    // -------------------------------
    includes.push({
      model: AlarmTimeline,
      as: "LatestTimeline",
      attributes: [],
      required: true,
      where: {
        id: {
          [Op.eq]: sequelize.literal(`(
            SELECT at.id
            FROM "AlarmTimelines" as at
            WHERE at."humidityalarmId" = "HumidityAlarm"."id"
            ORDER BY at."createdAt" DESC
            LIMIT 1
          )`)
        },
        ...(currentStatus?.length && {
          alarmStatus: { [Op.in]: currentStatus }
        })
      }
    });

    // -------------------------------
    // HISTORY FILTER
    // -------------------------------
    if (alarmAction?.length || escalatedTo?.length) {
      includes.push({
        model: AlarmTimeline,
        as: "HistoryTimeline",
        attributes: [],
        required: true,
        where: {
          ...(alarmAction?.length && {
            alarmStatus: { [Op.in]: alarmAction }
          }),
          ...(escalatedTo?.length && {
            AssignedToId: { [Op.in]: escalatedTo }
          })
        }
      });
    }

    // -------------------------------
    // QUERY
    // -------------------------------
    const alarmCount = await HumidityAlarm.findAll({
      attributes: [
        ['alarmType', 'alarmType'],
        [fn('COUNT', fn('DISTINCT', col('HumidityAlarm.id'))), 'count']
      ],
      where,
      include: includes,
      group: ['HumidityAlarm.alarmType'],
      raw: true
    });

    const total = alarmCount.reduce((sum, i) => sum + Number(i.count), 0);

    return {
      total,
      data: alarmCount.map(i => ({
        ...i,
        percentage: total
          ? Number(((i.count / total) * 100).toFixed(2))
          : 0
      }))
    };

  } catch (err) {
    console.log(err);
    throw err;
  }
}

async function humidityAlarmStatusReport(humiditysensorId, filters = {}) {
  try {
    const {
      fromDate,
      toDate,
      fromTime,
      toTime,
      alarmTypes,
      currentStatus,
      alarmAction,
      escalatedTo
    } = filters;

    const where = {
      humiditysensorId
    };

    // Date + Time
    if (fromDate && toDate) {
      const start = new Date(fromDate);
      const end = new Date(toDate);

      if (fromTime) {
        const [h, m, s] = fromTime.split(':').map(Number);
        start.setHours(h, m, s || 0, 0);
      } else start.setHours(0, 0, 0, 0);

      if (toTime) {
        const [h, m, s] = toTime.split(':').map(Number);
        end.setHours(h, m, s || 59, 999);
      } else end.setHours(23, 59, 59, 999);

      where.createdAt = { [Op.between]: [start, end] };
    }

    if (alarmTypes?.length) {
      where.alarmType = { [Op.in]: alarmTypes };
    }

    const includes = [];

    // Latest Timeline
    includes.push({
      model: AlarmTimeline,
      as: "LatestTimeline",
      attributes: [],
      required: true,
      where: {
        id: {
          [Op.eq]: sequelize.literal(`(
            SELECT at.id
            FROM "AlarmTimelines" as at
            WHERE at."humidityalarmId" = "HumidityAlarm"."id"
            ORDER BY at."createdAt" DESC
            LIMIT 1
          )`)
        },
        ...(currentStatus?.length && {
          alarmStatus: { [Op.in]: currentStatus }
        })
      }
    });

    // History filter
    if (alarmAction?.length || escalatedTo?.length) {
      includes.push({
        model: AlarmTimeline,
        as: "HistoryTimeline",
        attributes: [],
        required: true,
        where: {
          ...(alarmAction?.length && {
            alarmStatus: { [Op.in]: alarmAction }
          }),
          ...(escalatedTo?.length && {
            AssignedToId: { [Op.in]: escalatedTo }
          })
        }
      });
    }

    const statusCount = await HumidityAlarm.findAll({
      attributes: [
        [col('LatestTimeline.alarmStatus'), 'alarmStatus'],
        [fn('COUNT', fn('DISTINCT', col('HumidityAlarm.id'))), 'count']
      ],
      where,
      include: includes,
      group: [col('LatestTimeline.alarmStatus')],
      raw: true
    });

    const total = statusCount.reduce((sum, i) => sum + Number(i.count), 0);

    return {
      total,
      data: statusCount.map(i => ({
        alarmStatus: i.alarmStatus || "No Status",
        count: Number(i.count),
        percentage: total
          ? Number(((i.count / total) * 100).toFixed(2))
          : 0
      }))
    };

  } catch (err) {
    console.log(err);
    throw err;
  }
}


const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000; // 19800000 ms


function parseDateSafe(dateInput) {
  if (dateInput instanceof Date) return dateInput;
  const str = String(dateInput).trim();

  // Offset like +0530 (no colon) → normalize to +05:30
  if (/[+-]\d{4}$/.test(str)) {
    const normalized = str.replace(/([+-])(\d{2})(\d{2})$/, "$1$2:$3");
    return new Date(normalized.replace(" ", "T"));
  }

  // Offset like +05:30 (with colon)
  if (/[+-]\d{2}:\d{2}$/.test(str)) {
    return new Date(str.replace(" ", "T"));
  }

  // Explicit UTC
  if (str.endsWith("Z")) {
    return new Date(str);
  }

  // No offset — assume UTC (parquet timestamps)
  return new Date(str.replace(" ", "T") + "Z");
}


function parseISTAsUTC(dateInput) {
  if (dateInput instanceof Date) return dateInput;
  const str = String(dateInput).trim().replace(" ", "T");
  if (!str.endsWith("Z") && !/[+-]\d{2}:?\d{2}$/.test(str)) {
    return new Date(str + "+05:30");
  }
  return new Date(str);
}


function floorToISTHour(dateOrMs) {
  const utcMs =
    dateOrMs instanceof Date ? dateOrMs.getTime() : Number(dateOrMs);
  const istMs = utcMs + IST_OFFSET_MS;
  const istHourMs = Math.floor(istMs / 3_600_000) * 3_600_000;
  return istHourMs - IST_OFFSET_MS; // back to UTC epoch
}


function utcToISTDateString(utcMs) {
  const istMs = utcMs + IST_OFFSET_MS;
  const d = new Date(istMs);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}


function getDatesBetween(startUTC, endUTC) {
  const dates = new Set();

  const current = new Date(startUTC);
  current.setUTCHours(0, 0, 0, 0);

  while (current <= endUTC) {
    dates.add(utcToISTDateString(current.getTime()));
    current.setUTCDate(current.getUTCDate() + 1);
  }

  // Always include IST date of exact end timestamp
  dates.add(utcToISTDateString(endUTC.getTime()));

  return [...dates];
}



function toISTLocaleString(dateInput) {
  if (!dateInput) return null;
  const d = dateInput instanceof Date ? dateInput : parseDateSafe(dateInput);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour12: false,
  });
}


async function getHourlyFromParquetRange(zoneId, startTime, endTime) {
  console.log("getHourlyFromParquetRange Payload:", { zoneId, startTime, endTime });

  const { connectionType, version } = await getDtsDetails(zoneId);
  const temperatureFields = getTemperatureFields(connectionType, version);

  const backupDir = path.join(__dirname, "../../temperature_backups");

  const start = startTime instanceof Date ? startTime : parseDateSafe(startTime);
  const end = endTime instanceof Date ? endTime : parseDateSafe(endTime);
  start.setMilliseconds(0);
  end.setMilliseconds(0);

  console.log("Parquet START :", start.toISOString());
  console.log("Parquet END   :", end.toISOString());

  const dates = getDatesBetween(start, end);
  console.log("IST dates to scan:", dates);

  const hourlyMap = {};

  for (const date of dates) {
    const filePath = path.join(backupDir, `Temperature_${date}.parquet`);
    console.log("Reading:", filePath);

    if (!fs.existsSync(filePath)) {
      console.log("File not found:", filePath);
      continue;
    }

    const reader = await parquet.ParquetReader.openFile(filePath);
    const cursor = reader.getCursor();
    let record = null;

    while ((record = await cursor.next())) {
      try {
        if (record.zoneId != zoneId) continue;

        // Parquet timestamps have no tz info → parseDateSafe treats as UTC
        let createdAt = parseDateSafe(record.createdAt);
        if (isNaN(createdAt.getTime())) continue;
        createdAt.setMilliseconds(0);

        if (createdAt >= start && createdAt < end) {
          const key = floorToISTHour(createdAt);

          if (!hourlyMap[key]) {
            hourlyMap[key] = {
              zoneName: record.zoneName ?? null,
            };

            temperatureFields.forEach((field) => {
              hourlyMap[key][field] = -Infinity;
              hourlyMap[key][`${field}time`] = null;
            });
          }

          temperatureFields.forEach((field) => {
            const val = record[field];
            const num =
              val !== undefined && val !== null ? parseFloat(val) : -Infinity;

            if (num > hourlyMap[key][field]) {
              hourlyMap[key][field] = num;
              hourlyMap[key][`${field}time`] = createdAt;
            }
          });
        }
      } catch (err) {
        console.log("Row processing failed:", err);
      }
    }

    await reader.close();
  }

  return Object.entries(hourlyMap)
    .map(([key, value]) => ({ hourKey: Number(key), ...value }))
    .sort((a, b) => a.hourKey - b.hourKey);
}


// ─────────────────────────────────────────────
// Read from DB and return hourly max data
// createdAt in DB: "2026-06-04 23:17:50.235 +0530"
// parseDateSafe handles +0530 offset correctly
// ─────────────────────────────────────────────
async function getHourlyFromDB(zoneId, startTime, endTime) {
  console.log("getHourlyFromDB Payload:", { zoneId, startTime, endTime });

  const { connectionType, version } = await getDtsDetails(zoneId);
  const temperatureFields = getTemperatureFields(connectionType, version);

  const selectParts = temperatureFields.map(
    (field) => `
    MAX(t."${field}") as "${field}",
    (ARRAY_AGG(t."createdAt" ORDER BY t."${field}" DESC))[1] as "${field}time"
  `
  );

  // Double AT TIME ZONE: truncate to IST hour, return as UTC timestamptz
  // Node.js new Date() parses it correctly as UTC — no manual offset needed
  const query = `
    SELECT 
      (DATE_TRUNC('hour', t."createdAt" AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata') as "hour_group",
      z."zoneName",
      ${selectParts.join(",")}
    FROM "Temperatures" t
    LEFT JOIN "Zones" z ON z.id = t."zoneId"
    WHERE t."zoneId" = :zoneId
      AND t."createdAt" >= :startTime
      AND t."createdAt" < :endTime
    GROUP BY "hour_group", z."zoneName"
    ORDER BY "hour_group";
  `;

  const results = await sequelize.query(query, {
    replacements: { zoneId, startTime, endTime },
    type: QueryTypes.SELECT,
  });

  return results.map((r) => ({
    // hour_group is UTC timestamptz — getTime() is correct directly
    hourKey: new Date(r.hour_group).getTime(),
    zoneName: r.zoneName,
    ...temperatureFields.reduce((acc, field) => {
      acc[field] = r[field] ? parseFloat(r[field]) : null;
      // DB returns "2026-06-04 23:17:50.235 +0530" — parseDateSafe handles it
      acc[`${field}time`] = r[`${field}time`]
        ? parseDateSafe(r[`${field}time`])
        : null;
      return acc;
    }, {}),
  }));
}


async function getHourlyCombined(zoneId, startTime, endTime) {
  try {
    // Frontend sends IST wall-clock with no offset → parseISTAsUTC
    const start = parseISTAsUTC(startTime);
    const end = parseISTAsUTC(endTime);

    console.log("Combined START (UTC):", start.toISOString());
    console.log("Combined END   (UTC):", end.toISOString());

    const oldestDbRecord = await Temperature.min("createdAt");
    // oldestDbRecord from DB has +0530 → parseDateSafe handles correctly
    const cutoff = oldestDbRecord ? parseDateSafe(oldestDbRecord) : new Date();
    console.log("DB cutoff (UTC):", cutoff.toISOString());

    let parquetData = [];
    let dbData = [];

    if (start >= cutoff) {
      // Entire range within DB
      dbData = await getHourlyFromDB(zoneId, start, end);

    } else if (end <= cutoff) {
      // Entire range within parquet
      parquetData = await getHourlyFromParquetRange(zoneId, start, end);

    } else {
      // Spans both — overlap by 1 hour at boundary to avoid gaps
      const parquetEnd = new Date(cutoff.getTime() + 3_600_000);
      const dbStart = new Date(cutoff.getTime() - 3_600_000);

      parquetData = await getHourlyFromParquetRange(zoneId, start, parquetEnd);
      dbData = await getHourlyFromDB(zoneId, dbStart, end);
    }

    // Merge: parquet base, DB wins on overlap
    const combinedMap = {};

    parquetData.forEach((item) => {
      combinedMap[item.hourKey] = { ...item };
    });

    dbData.forEach((item) => {
      if (!combinedMap[item.hourKey]) {
        combinedMap[item.hourKey] = { ...item };
      } else {
        combinedMap[item.hourKey] = {
          ...combinedMap[item.hourKey],
          ...item,
        };
      }
    });

    return Object.values(combinedMap)
      .sort((a, b) => a.hourKey - b.hourKey)
      .map((data) => {
        // Derive IST hour/date from hourKey using UTC math
        const istHourMs = data.hourKey + IST_OFFSET_MS;
        const istDate = new Date(istHourMs);

        const hour = String(istDate.getUTCHours()).padStart(2, "0");
        const date = [
          istDate.getUTCFullYear(),
          String(istDate.getUTCMonth() + 1).padStart(2, "0"),
          String(istDate.getUTCDate()).padStart(2, "0"),
        ].join("-");

        const obj = { hour, date, zoneName: data.zoneName };

        Object.keys(data).forEach((key) => {
          if (key === "zoneName" || key === "hourKey") return;

          if (key.endsWith("time")) {
            obj[key] = data[key] ? toISTLocaleString(data[key]) : null;
          } else {
            obj[key] = data[key] === -Infinity ? null : data[key];
          }
        });

        return obj;
      })
      // Final safety filter: only rows within the requested IST range
      .filter((row) => {
           const bucketStart = new Date(
       `${row.date}T${row.hour}:00:00+05:30`
       ).getTime();

      const bucketEnd = bucketStart + 60 * 60 * 1000;

  // Keep the bucket if it overlaps the requested interval
      return bucketEnd > start.getTime() &&
         bucketStart < end.getTime();
});

  } catch (error) {
    console.error("Error in getHourlyCombined:", error);
    throw error;
  }
}

async function getMonthlyFromParquetRange(
  zoneId,
  startTime,
  endTime
) {

  const { connectionType, version } =
    await getDtsDetails(zoneId);

  const temperatureFields =
    getTemperatureFields(
      connectionType,
      version
    );

  const backupDir = path.join(
    __dirname,
    "../../temperature_backups"
  );

  const dates =
    getDatesBetween(
      startTime,
      endTime
    );

  const start =
    new Date(startTime).getTime();

  const end =
    new Date(endTime).getTime();

  const monthlyMap = {};

  /*
    PROCESS FILES IN PARALLEL
  */

  await Promise.all(

    dates.map(async (date) => {

      const filePath = path.join(
        backupDir,
        `Temperature_${date}.parquet`
      );

      if (!fs.existsSync(filePath)) {
        return;
      }

      const reader =
        await parquet.ParquetReader.openFile(
          filePath
        );

      /*
        READ ONLY NEEDED COLUMNS
      */

      const cursor =
        reader.getCursor([
          "zoneId",
          "createdAt",
          "zoneName",
          ...temperatureFields
        ]);

      let record;

      while (
        (record = await cursor.next())
      ) {

        if (
          record.zoneId != zoneId
        ) {
          continue;
        }

        const ts =
          new Date(
            record.createdAt
          ).getTime();

        if (
          ts < start ||
          ts >= end
        ) {
          continue;
        }

        /*
          IST MONTH
        */

        const dt =
          new Date(ts);

        const year =
          dt.getFullYear();

        const month =
          String(
            dt.getMonth() + 1
          ).padStart(2, "0");

        const monthKey =
          `${year}-${month}`;

        /*
          INIT
        */

      if (!monthlyMap[monthKey]) {

  const zoneName =
    record.zoneName || null;

  monthlyMap[monthKey] = {
    monthKey,
    zoneName
  };

  for (const field of temperatureFields) {

    monthlyMap[monthKey][field] =
      -Infinity;

    monthlyMap[monthKey][`${field}time`] =
      null;
  }
}

        /*
          MAX CHECK
        */

        const bucket =
          monthlyMap[monthKey];

        for (const field of temperatureFields) {

          const val =
            Number(record[field]);

          if (
            !isNaN(val) &&
            val > bucket[field]
          ) {

            bucket[field] =
              val;

            bucket[
              `${field}time`
            ] = record.createdAt;
          }
        }
      }

      await reader.close();
    })
  );

  return monthlyMap;
}

async function getMonthlyFromDB(
  zoneId,
  startTime,
  endTime
) {

  const {
    connectionType,
    version
  } =
    await getDtsDetails(
      zoneId
    );

  const temperatureFields =
    getTemperatureFields(
      connectionType,
      version
    );

  const selectFields =
    temperatureFields.map(
      (field) => `

        MAX(
          t."${field}"
        ) as "${field}",

        (
          ARRAY_AGG(
            t."createdAt"
            ORDER BY
            t."${field}" DESC
          )
        )[1] as "${field}time"
      `
    );

  const query = `

    SELECT

      DATE_TRUNC(
        'month',
        t."createdAt"
      ) as "month",

      z."zoneName",

      ${selectFields.join(",")}

    FROM "Temperatures" t

    LEFT JOIN "Zones" z
    ON z.id = t."zoneId"

    WHERE
      t."zoneId" = :zoneId
      AND t."createdAt" >= :startTime
      AND t."createdAt" < :endTime

    GROUP BY
      "month",
      z."zoneName"

    ORDER BY "month"
  `;

  const results =
    await sequelize.query(
      query,
      {
        replacements: {
          zoneId,
          startTime,
          endTime
        },

        type:
          QueryTypes.SELECT
      }
    );

  const dbMap = {};

  results.forEach((r) => {

    /*
      IST MONTH KEY
    */

    const dt =
      new Date(
        new Date(r.month)
        .toLocaleString(
          "en-US",
          {
            timeZone:
              "Asia/Kolkata"
          }
        )
      );

    const monthKey =
      `${dt.getFullYear()}-${String(
        dt.getMonth() + 1
      ).padStart(2, "0")}`;

    dbMap[monthKey] = {

      monthKey,

      zoneName:
        r.zoneName
    };

    temperatureFields.forEach(
      (field) => {

        dbMap[monthKey][field] =
          r[field] != null
            ? Number(r[field])
            : null;

        dbMap[monthKey][
          `${field}time`
        ] =
          r[`${field}time`];
      }
    );
  });

  return dbMap;
}

async function getMonthlyCombined(
  zoneId,
  startTime,
  endTime
) {

  try {

    const start =
      new Date(startTime);

    const end =
      new Date(endTime);

    const oldestDbRecord =
      await Temperature.min(
        "createdAt"
      );

    const cutoff =
      oldestDbRecord
        ? new Date(
            oldestDbRecord
          )
        : null;

    let parquetMap = {};
    let dbMap = {};

    /*
      PARQUET
    */

    if (
      cutoff &&
      start < cutoff
    ) {

      parquetMap =
        await getMonthlyFromParquetRange(
          zoneId,
          start,
          new Date(
            Math.min(
              end.getTime(),
              cutoff.getTime()
            )
          )
        );
    }

    /*
      DB
    */

    if (
      !cutoff ||
      end >= cutoff
    ) {

      dbMap =
        await getMonthlyFromDB(
          zoneId,
          cutoff
            ? new Date(
                Math.max(
                  start.getTime(),
                  cutoff.getTime()
                )
              )
            : start,
          end
        );
    }

    /*
      MERGE
    */

    const combined = {
      ...parquetMap
    };

    Object.keys(dbMap)
      .forEach((monthKey) => {

        if (
          !combined[monthKey]
        ) {

          combined[monthKey] =
            dbMap[monthKey];

          return;
        }

        const existing =
          combined[monthKey];

        const incoming =
          dbMap[monthKey];

        Object.keys(incoming)
          .forEach((field) => {

            if (
              field === "monthKey" ||
              field === "zoneName" ||
              field.endsWith("time")
            ) {
              return;
            }

            const oldVal =
              existing[field];

            const newVal =
              incoming[field];

            if (
              newVal != null &&
              (
                oldVal == null ||
                newVal > oldVal
              )
            ) {

              existing[field] =
                newVal;

              existing[
                `${field}time`
              ] =
                incoming[
                  `${field}time`
                ];
            }
          });
      });

    /*
      RESPONSE
    */

    return Object.values(
      combined
    )

    .sort((a, b) =>
      a.monthKey.localeCompare(
        b.monthKey
      )
    )

    .map((data) => {

      const [
        year,
        month
      ] =
        data.monthKey.split("-");

      const obj = {

        month,

        year:
          Number(year),

        label:
          new Date(
            `${year}-${month}-01`
          ).toLocaleString(
            "en-IN",
            {
              month: "short",
              year: "numeric"
            }
          ),

        zoneName:
          data.zoneName
      };

      Object.keys(data)
        .forEach((key) => {

          if (
            key === "monthKey" ||
            key === "zoneName"
          ) {
            return;
          }

          if (
            key.endsWith("time")
          ) {

            obj[key] =
              data[key]
                ? new Date(
                    data[key]
                  ).toLocaleString(
                    "en-IN",
                    {
                      timeZone:
                        "Asia/Kolkata",

                      hour12: false
                    }
                  )
                : null;
          }

          else {

            obj[key] =
              data[key] === -Infinity
                ? null
                : data[key];
          }
        });

      return obj;
    });

  } catch (error) {

    console.error(
      "Monthly Error:",
      error
    );

    throw error;
  }
}

async function getDailyFromParquetRange(
  zoneId,
  startTime,
  endTime
) {
console.log(startTime,
  endTime,"daily----");

  const { connectionType, version } =
    await getDtsDetails(zoneId);

  const temperatureFields =
    getTemperatureFields(
      connectionType,
      version
    );

  const backupDir = path.join(
    __dirname,
    "../../temperature_backups"
  );

  const dates = getDatesBetween(
    startTime,
    endTime
  );

  const start = new Date(startTime);
  const end = new Date(endTime);

  start.setMilliseconds(0);
  end.setMilliseconds(0);

  const dailyMap = {};

  for (const date of dates) {

    const filePath = path.join(
      backupDir,
      `Temperature_${date}.parquet`
    );

    console.log(filePath, "filePath----");

    if (!fs.existsSync(filePath)) {

      console.log(
        "File not found:",
        filePath
      );

      continue;
    }

    // OPEN PARQUET FILE
    const reader =
      await parquet.ParquetReader.openFile(
        filePath
      );

    const cursor =
      reader.getCursor();

    let record = null;

    while (
      (record = await cursor.next())
    ) {

      try {

        const rowZoneId =
          record.zoneId;

        let createdAt =
          new Date(record.createdAt);

        createdAt.setMilliseconds(0);

        if (
          rowZoneId == zoneId &&
          createdAt >= start &&
          createdAt < end
        ) {

          const dayKey =
            new Date(createdAt);

          dayKey.setUTCHours(
            0,
            0,
            0,
            0
          );

          const key =
            dayKey.getTime();

          if (!dailyMap[key]) {

   if (!dailyMap[key]) {
            dailyMap[key] = {
              // FIX: zoneName is a flat field in parquet, not nested under Zone
              zoneName: record.zoneName ?? null,
            }
          }
  temperatureFields.forEach(
    (field) => {

      dailyMap[key][field] =
        -Infinity;

      dailyMap[key][
        `${field}Time`
      ] = null;
    }
  );
}

          temperatureFields.forEach(
            (field) => {

              const val =
                record[field];

              const num =
                val !== undefined &&
                val !== null
                  ? parseFloat(val)
                  : -Infinity;

              if (
                num >
                dailyMap[key][field]
              ) {

                dailyMap[key][field] =
                  num;

                dailyMap[key][
                  `${field}Time`
                ] = createdAt;
              }
            }
          );
        }

      } catch (err) {

        console.log(
          "Row processing failed:",
          err
        );
      }
    }

    await reader.close();
  }

  return Object.values(dailyMap);
}
async function getDailyFromDB(zoneId, startTime, endTime) {
  const { connectionType, version } = await getDtsDetails(zoneId);
  const temperatureFields = getTemperatureFields(connectionType, version);

  const results = await Temperature.findAll({
    where: {
      zoneId,
      createdAt: {
        [Op.gte]: startTime,
        [Op.lt]: endTime
      }
    },
    include: [{ model: Zone, attributes: ["zoneName"] }],
    order: [["createdAt", "ASC"]],
    raw: true
  });

  const dailyMap = {};

  results.forEach(r => {
    const createdAt = new Date(r.createdAt);

    const dayKey = new Date(createdAt);
    dayKey.setHours(0, 0, 0, 0);
    const key = dayKey.getTime();

    if (!dailyMap[key]) {
      dailyMap[key] = {
        zoneName: r["Zone.zoneName"]
      };

      temperatureFields.forEach(field => {
        dailyMap[key][field] = -Infinity;
        dailyMap[key][`${field}Time`] = null;
      });
    }

    temperatureFields.forEach(field => {
      const val = r[field];
      const num = val != null ? parseFloat(val) : -Infinity;

      if (num > dailyMap[key][field]) {
        dailyMap[key][field] = num;
        dailyMap[key][`${field}Time`] = createdAt; //  per field time
      }
    });
  });

  return Object.values(dailyMap);
}

async function getDailyCombined(zoneId, startTime, endTime) {
  try {
    const start = new Date(startTime);
    const end = new Date(endTime);

    const oldestDbRecord = await Temperature.min("createdAt");
    const cutoff = oldestDbRecord ? new Date(oldestDbRecord) : new Date();
console.log(cutoff,'cutoff---');

    let excelData = [];
    let dbData = [];

    if (start < cutoff) {
      excelData = await getDailyFromParquetRange(
        zoneId,
        start,
        new Date(Math.min(end, cutoff))
      );
    }

    if (end >= cutoff) {
      dbData = await getDailyFromDB(
        zoneId,
        new Date(Math.max(start, cutoff)),
        end
      );
    }

    const combinedMap = {};

    const process = (item, source = "excel") => {
      const anyTime =
        item[Object.keys(item).find(k => k.endsWith("Time"))];

      const dayKey = new Date(anyTime);
      dayKey.setHours(0, 0, 0, 0);
      const key = dayKey.getTime();

      if (!combinedMap[key]) {
        combinedMap[key] = { ...item };
      } else {
        if (source === "db") {
          combinedMap[key] = { ...combinedMap[key], ...item };
        }
      }
    };

    excelData.forEach(d => process(d, "excel"));
    dbData.forEach(d => process(d, "db"));

    return Object.values(combinedMap)
      .sort((a, b) => {
        const t1 = new Date(
          a[Object.keys(a).find(k => k.endsWith("Time"))]
        );
        const t2 = new Date(
          b[Object.keys(b).find(k => k.endsWith("Time"))]
        );
        return t1 - t2;
      })
      .map(data => {
        const sampleTime =
          data[Object.keys(data).find(k => k.endsWith("Time"))];

        const istDate = new Date(
          new Date(sampleTime).toLocaleString("en-US", {
            timeZone: "Asia/Kolkata"
          })
        );

        const obj = {
          date: istDate.toLocaleDateString("en-IN"),
          zoneName: data.zoneName
        };

        Object.keys(data).forEach(key => {
          if (key.endsWith("Time")) {
            const field = key.replace("Time", "");

            obj[`${field}time`] = data[key]
              ? new Date(data[key]).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                  hour12: false
                })
              : null;
          } else if (key !== "zoneName") {
            obj[key] =
              data[key] === -Infinity ? null : data[key];
          }
        });

        return obj;
      });

  } catch (error) {
    console.error("Daily Error:", error);
    throw error;
  }
}
function getTemperatureFields(connectionType, version) {
  if (connectionType === "Ethernet") {
    if (version === "2.2") {
      return [
        "maximumvalue",
        "temperatureratevalue",
        "deviationvalue",
        "AverageValue"
      ];
    }
    // default Ethernet (2.0)
    return [
      "maximumvalue",
      "temperatureratevalue",
      "deviationvalue"
    ];
  }

  if (connectionType === "RTU") {
    return [
      "maximumvalue",
      "temperatureratevalue",
      "minimumvalue"
    ];
  }

}


const buildAverageFields = (
  target,
  temperatureFields
) => {

  temperatureFields.forEach(
    (field) => {

      target[field] = 0;

      target[
        `${field}count`
      ] = 0;
    }
  );
};

function finalizeAverageFields(
  map,
  temperatureFields
) {

  Object.values(map)
    .forEach((item) => {

      temperatureFields.forEach(
        (field) => {

          const count =
            item[
              `${field}count`
            ];

          item[field] =
            count > 0
              ? Number(
                  (
                    item[field] /
                    count
                  ).toFixed(2)
                )
              : null;

          delete item[
            `${field}count`
          ];
        }
      );
    });
}

async function getHourlyAvgFromParquetRange(zoneId, startTime, endTime) {
  console.log("getHourlyAvgFromParquetRange Payload:", { zoneId, startTime, endTime });

  const { connectionType, version } = await getDtsDetails(zoneId);
  const temperatureFields = getTemperatureFields(connectionType, version);

  const backupDir = path.join(__dirname, "../../temperature_backups");

  const start = startTime instanceof Date ? startTime : parseDateSafe(startTime);
  const end   = endTime   instanceof Date ? endTime   : parseDateSafe(endTime);
  start.setMilliseconds(0);
  end.setMilliseconds(0);

  const dates = getDatesBetween(start, end);
  console.log("IST dates to scan:", dates);

  // Store { zoneName, _count, field1_sum, field2_sum, ... }
  const hourlyMap = {};

  for (const date of dates) {
    const filePath = path.join(backupDir, `Temperature_${date}.parquet`);
    if (!fs.existsSync(filePath)) { console.log("File not found:", filePath); continue; }

    const reader = await parquet.ParquetReader.openFile(filePath);
    const cursor = reader.getCursor();
    let record = null;

    while ((record = await cursor.next())) {
      try {
        if (record.zoneId != zoneId) continue;

        let createdAt = parseDateSafe(record.createdAt);
        if (isNaN(createdAt.getTime())) continue;
        createdAt.setMilliseconds(0);

        if (createdAt >= start && createdAt < end) {
          const key = floorToISTHour(createdAt);

          if (!hourlyMap[key]) {
            hourlyMap[key] = { zoneName: record.zoneName ?? null, _count: 0 };
            temperatureFields.forEach((field) => { hourlyMap[key][`${field}_sum`] = 0; });
          }

          hourlyMap[key]._count += 1;

          temperatureFields.forEach((field) => {
            const val = record[field];
            const num = val !== undefined && val !== null ? parseFloat(val) : null;
            if (num !== null && !isNaN(num)) {
              hourlyMap[key][`${field}_sum`] += num;
            }
          });
        }
      } catch (err) {
        console.log("Row processing failed:", err);
      }
    }

    await reader.close();
  }

  return Object.entries(hourlyMap)
    .map(([key, value]) => {
      const obj = { hourKey: Number(key), zoneName: value.zoneName };
      temperatureFields.forEach((field) => {
        obj[field] = value._count > 0
          ? parseFloat((value[`${field}_sum`] / value._count).toFixed(2))
          : null;
      });
      return obj;
    })
    .sort((a, b) => a.hourKey - b.hourKey);
}


async function getHourlyAvgFromDB(zoneId, startTime, endTime) {
  console.log("getHourlyAvgFromDB Payload:", { zoneId, startTime, endTime });

  const { connectionType, version } = await getDtsDetails(zoneId);
  const temperatureFields = getTemperatureFields(connectionType, version);

  // AVG only — no time tracking needed
  const selectParts = temperatureFields.map(
    (field) => `AVG(t."${field}") as "${field}"`
  );

  const query = `
    SELECT 
      (DATE_TRUNC('hour', t."createdAt" AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata') as "hour_group",
      z."zoneName",
      ${selectParts.join(",")}
    FROM "Temperatures" t
    LEFT JOIN "Zones" z ON z.id = t."zoneId"
    WHERE t."zoneId" = :zoneId
      AND t."createdAt" >= :startTime
      AND t."createdAt" < :endTime
    GROUP BY "hour_group", z."zoneName"
    ORDER BY "hour_group";
  `;

  const results = await sequelize.query(query, {
    replacements: { zoneId, startTime, endTime },
    type: QueryTypes.SELECT,
  });

  return results.map((r) => ({
    hourKey: new Date(r.hour_group).getTime(),
    zoneName: r.zoneName,
    ...temperatureFields.reduce((acc, field) => {
      acc[field] = r[field] !== null && r[field] !== undefined
        ? parseFloat(parseFloat(r[field]).toFixed(2))
        : null;
      return acc;
    }, {}),
  }));
}


async function getHourlyAverageCombined(zoneId, startTime, endTime) {
  try {
    const start = parseISTAsUTC(startTime);
    const end   = parseISTAsUTC(endTime);

    console.log("Avg Combined START (UTC):", start.toISOString());
    console.log("Avg Combined END   (UTC):", end.toISOString());

    const oldestDbRecord = await Temperature.min("createdAt");
    const cutoff = oldestDbRecord ? parseDateSafe(oldestDbRecord) : new Date();
    console.log("DB cutoff (UTC):", cutoff.toISOString());

    let parquetData = [];
    let dbData = [];

    if (start >= cutoff) {
      dbData = await getHourlyAvgFromDB(zoneId, start, end);

    } else if (end <= cutoff) {
      parquetData = await getHourlyAvgFromParquetRange(zoneId, start, end);

    } else {
      const parquetEnd = new Date(cutoff.getTime() + 3_600_000);
      const dbStart    = new Date(cutoff.getTime() - 3_600_000);

      parquetData = await getHourlyAvgFromParquetRange(zoneId, start, parquetEnd);
      dbData      = await getHourlyAvgFromDB(zoneId, dbStart, end);
    }

    // Merge: parquet base, DB wins on overlap
    const combinedMap = {};
    parquetData.forEach((item) => { combinedMap[item.hourKey] = { ...item }; });
    dbData.forEach((item) => {
      combinedMap[item.hourKey] = combinedMap[item.hourKey]
        ? { ...combinedMap[item.hourKey], ...item }
        : { ...item };
    });

    const { connectionType, version } = await getDtsDetails(zoneId);
    const temperatureFields = getTemperatureFields(connectionType, version);

    return Object.values(combinedMap)
      .sort((a, b) => a.hourKey - b.hourKey)
      .map((data) => {
        const istHourMs = data.hourKey + IST_OFFSET_MS;
        const istDate   = new Date(istHourMs);

        const hour = String(istDate.getUTCHours()).padStart(2, "0");
        const date = [
          istDate.getUTCFullYear(),
          String(istDate.getUTCMonth() + 1).padStart(2, "0"),
          String(istDate.getUTCDate()).padStart(2, "0"),
        ].join("-");

        const obj = { hour, date, zoneName: data.zoneName };

        temperatureFields.forEach((field) => {
          obj[field] = data[field] ?? null; // no *time fields
        });

        return obj;
      })
      .filter((row) => {
         const bucketStart = new Date(
    `${row.date}T${row.hour}:00:00+05:30`
        ).getTime();

  const bucketEnd = bucketStart + 60 * 60 * 1000;

  // Keep the bucket if it overlaps the requested interval
    return bucketEnd > start.getTime() &&
         bucketStart < end.getTime();
    });

  } catch (error) {
    console.error("Error in getHourlyAvgCombined:", error);
    throw error;
  }
}

async function getAvgDailyFromParquetRange(zoneId, startTime, endTime) {
  console.log(startTime, endTime, "avgDaily parquet----");

  const { connectionType, version } = await getDtsDetails(zoneId);
  const temperatureFields = getTemperatureFields(connectionType, version);

  const backupDir = path.join(__dirname, "../../temperature_backups");
  const dates = getDatesBetween(startTime, endTime);

  const start = new Date(startTime);
  const end = new Date(endTime);
  start.setMilliseconds(0);
  end.setMilliseconds(0);

  const dailyMap = {};

  for (const date of dates) {
    const filePath = path.join(backupDir, `Temperature_${date}.parquet`);
    console.log(filePath, "filePath----");

    if (!fs.existsSync(filePath)) {
      console.log("File not found:", filePath);
      continue;
    }

    const reader = await parquet.ParquetReader.openFile(filePath);
    const cursor = reader.getCursor();
    let record = null;

    while ((record = await cursor.next())) {
      try {
        const rowZoneId = record.zoneId;
        let createdAt = new Date(record.createdAt);
        createdAt.setMilliseconds(0);

        if (rowZoneId == zoneId && createdAt >= start && createdAt < end) {
          const dayKey = new Date(createdAt);
          dayKey.setUTCHours(0, 0, 0, 0);
          const key = dayKey.getTime();

          if (!dailyMap[key]) {
            dailyMap[key] = {
              _dayKey: key,
              zoneName: record.zoneName ?? null,
              _counts: {}
            };

            temperatureFields.forEach((field) => {
              dailyMap[key][field] = 0;
              dailyMap[key]._counts[field] = 0;
            });
          }

          temperatureFields.forEach((field) => {
            const val = record[field];
            const num =
              val !== undefined && val !== null ? parseFloat(val) : null;

            if (num !== null && !isNaN(num)) {
              dailyMap[key][field] += num;
              dailyMap[key]._counts[field] += 1;
            }
          });
        }
      } catch (err) {
        console.log("Row processing failed:", err);
      }
    }

    await reader.close();
  }

  // Convert sums to averages
  return Object.values(dailyMap).map(({ _counts, ...item }) => {
    temperatureFields.forEach((field) => {
      item[field] =
        _counts[field] > 0
          ? parseFloat((item[field] / _counts[field]).toFixed(2))
          : null;
    });
    return item;
  });
}


async function getAvgDailyFromDB(zoneId, startTime, endTime) {
  const { connectionType, version } = await getDtsDetails(zoneId);
  const temperatureFields = getTemperatureFields(connectionType, version);

  const results = await Temperature.findAll({
    where: {
      zoneId,
      createdAt: {
        [Op.gte]: startTime,
        [Op.lt]: endTime
      }
    },
    include: [{ model: Zone, attributes: ["zoneName"] }],
    order: [["createdAt", "ASC"]],
    raw: true
  });

  const dailyMap = {};

  results.forEach((r) => {
    const createdAt = new Date(r.createdAt);
    const dayKey = new Date(createdAt);
    dayKey.setHours(0, 0, 0, 0);
    const key = dayKey.getTime();

    if (!dailyMap[key]) {
      dailyMap[key] = {
        _dayKey: key,
        zoneName: r["Zone.zoneName"],
        _counts: {}
      };

      temperatureFields.forEach((field) => {
        dailyMap[key][field] = 0;
        dailyMap[key]._counts[field] = 0;
      });
    }

    temperatureFields.forEach((field) => {
      const val = r[field];
      const num = val != null ? parseFloat(val) : null;

      if (num !== null && !isNaN(num)) {
        dailyMap[key][field] += num;
        dailyMap[key]._counts[field] += 1;
      }
    });
  });

  // Convert sums to averages
  return Object.values(dailyMap).map(({ _counts, ...item }) => {
    temperatureFields.forEach((field) => {
      item[field] =
        _counts[field] > 0
          ? parseFloat((item[field] / _counts[field]).toFixed(2))
          : null;
    });
    return item;
  });
}


async function getDailyAverageCombined(zoneId, startTime, endTime) {
  try {
    const start = new Date(startTime);
    const end = new Date(endTime);

    const oldestDbRecord = await Temperature.min("createdAt");
    const cutoff = oldestDbRecord ? new Date(oldestDbRecord) : new Date();
    console.log(cutoff, "cutoff---");

    let parquetData = [];
    let dbData = [];

    if (start < cutoff) {
      parquetData = await getAvgDailyFromParquetRange(
        zoneId,
        start,
        new Date(Math.min(end.getTime(), cutoff.getTime()))
      );
    }

    if (end >= cutoff) {
      dbData = await getAvgDailyFromDB(
        zoneId,
        new Date(Math.max(start.getTime(), cutoff.getTime())),
        end
      );
    }

    // Clean merge: db overwrites parquet on same day
    const finalMap = {};

    parquetData.forEach((item) => {
      finalMap[item._dayKey] = item;
    });

    dbData.forEach((item) => {
      finalMap[item._dayKey] = item;
    });

    return Object.values(finalMap)
      .sort((a, b) => a._dayKey - b._dayKey)
      .map(({ _dayKey, ...data }) => {
        const istDate = new Date(
          new Date(_dayKey).toLocaleString("en-US", {
            timeZone: "Asia/Kolkata"
          })
        );

        const obj = {
          date: istDate.toLocaleDateString("en-IN"),
          zoneName: data.zoneName
        };

        Object.keys(data).forEach((key) => {
          if (key !== "zoneName") {
            obj[key] = data[key];
          }
        });

        return obj;
      });

  } catch (error) {
    console.error("AvgDaily Error:", error);
    throw error;
  }
}

async function getMonthlyAverageFromParquetRange(
  zoneId,
  startTime,
  endTime
) {

  const { connectionType, version } =
    await getDtsDetails(zoneId);

  const temperatureFields =
    getTemperatureFields(
      connectionType,
      version
    );

  const backupDir = path.join(
    __dirname,
    "../../temperature_backups"
  );

  const dates = getDatesBetween(
    startTime,
    endTime
  );

  const startTs =
    new Date(startTime).getTime();

  const endTs =
    new Date(endTime).getTime();

  const monthlyMap = {};

  for (const date of dates) {

    const filePath = path.join(
      backupDir,
      `Temperature_${date}.parquet`
    );

    if (!fs.existsSync(filePath)) {
      continue;
    }

    console.log(
      "READING:",
      filePath
    );

    /*
      READ ONLY REQUIRED COLUMNS
    */

    const reader =
      await parquet.ParquetReader.openFile(
        filePath
      );

    const cursor =
      reader.getCursor([
        "zoneId",
        "createdAt",
        "Zone",
        ...temperatureFields
      ]);

    let record;

    while (
      (record = await cursor.next())
    ) {

      try {

        /*
          FAST ZONE CHECK
        */

        if (
          record.zoneId != zoneId
        ) {
          continue;
        }

        /*
          FAST DATE CHECK
        */

        const createdTs =
          new Date(
            record.createdAt
          ).getTime();

        if (
          createdTs < startTs ||
          createdTs >= endTs
        ) {
          continue;
        }

        /*
          MONTH KEY
          MUCH FASTER
        */

        const dt =
          new Date(createdTs);

        const monthKey =
          `${dt.getFullYear()}-${String(
            dt.getMonth() + 1
          ).padStart(2, "0")}`;

        /*
          CREATE MONTH
        */

        if (
          !monthlyMap[monthKey]
        ) {

          let zoneName = null;

          try {

            const zoneData =
              typeof record.Zone === "string"
                ? JSON.parse(
                    record.Zone
                  )
                : record.Zone;

            zoneName =
              zoneData?.zoneName ||
              null;

          } catch {}

          monthlyMap[monthKey] = {

            monthKey,
            zoneName
          };

          temperatureFields.forEach(
            (field) => {

              monthlyMap[monthKey][
                `${field}_sum`
              ] = 0;

              monthlyMap[monthKey][
                `${field}_count`
              ] = 0;
            }
          );
        }

        /*
          SUM
        */

        const monthObj =
          monthlyMap[monthKey];

        for (const field of temperatureFields) {

          const value =
            record[field];

          if (
            value == null
          ) {
            continue;
          }

          const num =
            +value;

          if (
            Number.isNaN(num)
          ) {
            continue;
          }

          monthObj[
            `${field}_sum`
          ] += num;

          monthObj[
            `${field}_count`
          ]++;
        }

      } catch (err) {

        console.log(
          "ROW ERROR:",
          err
        );
      }
    }

    await reader.close();
  }

  /*
    FINALIZE AVERAGES
  */

  return Object.values(monthlyMap)
    .map((item) => {

      const obj = {

        monthKey:
          item.monthKey,

        zoneName:
          item.zoneName
      };

      for (const field of temperatureFields) {

        const sum =
          item[
            `${field}_sum`
          ];

        const count =
          item[
            `${field}_count`
          ];

        obj[field] =
          count > 0
            ? Number(
                (
                  sum / count
                ).toFixed(2)
              )
            : null;
      }

      return obj;
    });
}


async function getMonthlyAverageFromDB(
  zoneId,
  startTime,
  endTime
) {

  const {
    connectionType,
    version
  } = await getDtsDetails(zoneId);

  const temperatureFields =
    getTemperatureFields(
      connectionType,
      version
    );

  const selectParts =
    temperatureFields.map(
      (field) => `
        AVG(t."${field}") as "${field}"
      `
    );

  const query = `
    SELECT

      TO_CHAR(
        t."createdAt" AT TIME ZONE 'Asia/Kolkata',
        'YYYY-MM'
      ) as "monthKey",

      z."zoneName",

      ${selectParts.join(",")}

    FROM "Temperatures" t

    LEFT JOIN "Zones" z
    ON z.id = t."zoneId"

    WHERE t."zoneId" = :zoneId
      AND t."createdAt" >= :startTime
      AND t."createdAt" < :endTime

    GROUP BY
      "monthKey",
      z."zoneName"

    ORDER BY "monthKey";
  `;

  const results =
    await sequelize.query(query, {

      replacements: {
        zoneId,
        startTime,
        endTime
      },

      type:
        QueryTypes.SELECT
    });

  return results.map((r) => {

    const obj = {

      monthKey:
        r.monthKey,

      zoneName:
        r.zoneName
    };

    temperatureFields.forEach(
      (field) => {

        obj[field] =
          r[field] != null
            ? Number(
                parseFloat(
                  r[field]
                ).toFixed(2)
              )
            : null;
      }
    );

    return obj;
  });
}


async function getMonthlyAverageCombined(
  zoneId,
  startTime,
  endTime
) {

  try {

    const start =
      new Date(startTime);

    const end =
      new Date(endTime);

    const oldestDbRecord =
      await Temperature.min(
        "createdAt"
      );

    const cutoff =
      oldestDbRecord
        ? new Date(oldestDbRecord)
        : null;

    console.log(
      "CUTOFF :",
      cutoff
    );

    let parquetData = [];
    let dbData = [];

    /*
      PARQUET
    */

    if (
      cutoff &&
      start < cutoff
    ) {

      const parquetEnd =
        new Date(
          Math.min(
            end.getTime(),
            cutoff.getTime()
          )
        );

      console.log(
        "PARQUET RANGE:",
        start,
        parquetEnd
      );

      parquetData =
        await getMonthlyAverageFromParquetRange(
          zoneId,
          start,
          parquetEnd
        );
    }

    /*
      DB
    */

    if (
      !cutoff ||
      end >= cutoff
    ) {

      const dbStart =
        cutoff
          ? new Date(
              Math.max(
                start.getTime(),
                cutoff.getTime()
              )
            )
          : start;

      console.log(
        "DB RANGE:",
        dbStart,
        end
      );

      dbData =
        await getMonthlyAverageFromDB(
          zoneId,
          dbStart,
          end
        );
    }

    /*
      MERGE
    */

    const combinedMap = {};

    [
      ...parquetData,
      ...dbData
    ].forEach((item) => {

      const key =
        item.monthKey;

      if (
        !combinedMap[key]
      ) {

        combinedMap[key] = {
          ...item
        };

        return;
      }

      /*
        MERGE AVERAGE
      */

      Object.keys(item).forEach(
        (field) => {

          if (
            field === "monthKey" ||
            field === "zoneName"
          ) {
            return;
          }

          const oldVal =
            combinedMap[key][field];

          const newVal =
            item[field];

          /*
            IF DB EXISTS,
            REPLACE PARQUET
          */

          if (
            newVal != null
          ) {

            combinedMap[key][field] =
              newVal;
          }
        }
      );
    });

    /*
      FINAL RESPONSE
    */

    return Object.values(combinedMap)

      .sort((a, b) =>
        a.monthKey.localeCompare(
          b.monthKey
        )
      )

      .map((data) => {

        const [
          year,
          month
        ] =
          data.monthKey.split("-");

        const dt =
          new Date(
            Number(year),
            Number(month) - 1,
            1
          );

        const obj = {

          month,

          year:
            Number(year),

          label:
            dt.toLocaleString(
              "en-IN",
              {
                month: "short",
                year: "numeric"
              }
            ),

          zoneName:
            data.zoneName
        };

        Object.keys(data)
          .forEach((key) => {

            if (
              ![
                "monthKey",
                "zoneName"
              ].includes(key)
            ) {

              obj[key] =
                data[key];
            }
          });

        return obj;
      });

  } catch (error) {

    console.error(
      "Monthly Average Error:",
      error
    );

    throw error;
  }
}
module.exports = {
  dtsreport,
  getdtsalarmtype,
  getchannelalarmtype,
  getzonealarmtype,
  getAlarmStatusByDTS,
  getAlarmStatusByChannel,
  getAlarmStatusByZone,
  getAlarmtypepiechart,
  alarmReport,
  listAlarmStatus,
  listAlarmType,
  alarmStatusReport,
  dtsAlarmReport,
  dtsAlarmStatusReport,
  humidityAlarmReport,
  humidityAlarmStatusReport,
  getHourlyCombined,
  getMonthlyCombined,
  getDailyCombined,
  getHourlyAverageCombined,
  getMonthlyAverageCombined,
  getDailyAverageCombined
};
