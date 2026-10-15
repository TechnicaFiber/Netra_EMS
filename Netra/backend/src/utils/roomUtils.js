const {
  Alarm,
  Zone,
  Channel,
  SmokeAlarm,
  HumidityAlarm,
} = require("../models");
const { Op } = require("sequelize");
const Temperature = require("../models/Temperature");

const CONNECTION_LOST_MSG = "Connection Failure";

const formatValue = (value) => value?.toFixed(1) ?? "0";

const getHumiditySensorData = async (hs) => {
  if (!hs) return null;
  if (!hs.isOnline) {
    return {
      id: hs.id,
      name: hs.name,
      status: CONNECTION_LOST_MSG,
    };
  }
  let temperatureAlarmData = null;
  let humidityAlarmData = null;

  if (hs.isOnline && hs.temperatureAlarm) {
    temperatureAlarmData = await HumidityAlarm.findOne({
      where: {
        humiditysensorId: hs.id,
        alarmType: "temperature",
      },
      order: [["createdAt", "DESC"]],
    });
  }
  if (hs.isOnline && hs.humidityAlarm) {
    humidityAlarmData = await HumidityAlarm.findOne({
      where: {
        humiditysensorId: hs.id,
        alarmType: "humidity",
      },
      order: [["createdAt", "DESC"]],
    });
  }

  return {
    id: hs.id,
    name: hs.name,
    latestTemperature: formatValue(hs.latestTemperature),
    temperatureThreshold: formatValue(hs.temperatureThreshold),
    temperatureCompare: hs.temperatureCompare,
    latestHumidity: formatValue(hs.latestHumidity),
    humidityThreshold: formatValue(hs.humidityThreshold),
    humidityCompare: hs.humidityCompare,
    temperatureAlarm: hs.temperatureAlarm ? "Alarm" : "Normal",
    humidityAlarm: hs.humidityAlarm ? "Alarm" : "Normal",
    status: hs.temperatureAlarm || hs.humidityAlarm ? "Alarm" : "Available",
    alarm: {
      temperature: temperatureAlarmData,
      humidity: humidityAlarmData,
    },
  };
};

const getCameraData = (camera) => {
  if (!camera.isOnline) {
    return {
      id: camera.id,
      name: camera.name,
      status: CONNECTION_LOST_MSG,
    };
  }

  return {
    id: camera.id,
    name: camera.name,
    status: "Available",
    Type: camera.type,
    AverageTemp: camera.averageTemp,
    MaxTemp: camera.maxTemp,
    MinTemp: camera.minTemp,
  };
};

const getSmokePanelData = (smokeSensors) => {
  const smokePanelsMap = new Map();

  smokeSensors.forEach((smoke) => {
    const panel = smoke.loopCard?.SmokePannel;
    if (panel) {
      if (!smokePanelsMap.has(panel.id)) {
        smokePanelsMap.set(panel.id, {
          ...(panel.isOnline
            ? panel.toJSON()
            : { id: panel.id, name: panel.name, status: CONNECTION_LOST_MSG }),
          smokeSensors: [],
        });
      }
      smokePanelsMap.get(panel.id).smokeSensors.push({
        id: smoke.id,
        name: smoke.name,
        status: panel.isOnline
          ? smoke.status || CONNECTION_LOST_MSG
          : CONNECTION_LOST_MSG,
        loop: smoke.loopCard?.loopCardId,
      });
    }
  });

  return Array.from(smokePanelsMap.values());
};

async function fetchAlarmsForZone(zoneId,startDistance, endDistance) {
  try {
    const alarms = await Alarm.findAll({
      where: { isCleared: false, zoneId ,
        alarmPosition: {
          [Op.between]: [startDistance, endDistance],
        },
      },
      attributes: ["alarmType", "alarmPosition"],
    });
    if (alarms.length) {
      return alarms.map((alarm) => ({
        alarmType: alarm.alarmType,
        alarmPosition: alarm.alarmPosition,
      }));
    }
    return "Normal";
  } catch (error) {
    console.error(error);
    throw new Error("Failed to fetch alarms for zone ", zoneId);
  }
}

async function fetchFibreBreakForChannels(channelMap) {
  try {
    if (!channelMap || Object.keys(channelMap).length === 0) {
      return [];
    }
    const activeChannelIds = Object.entries(channelMap)
      .filter(([_, channel]) => channel.dtsStatus)
      .map(([channelId, _]) => channelId);

    if (activeChannelIds.length === 0) {
      return [];
    }

    const fibreBreaks = await Alarm.findAll({
      where: {
        isCleared: false,
        channelId: {
          [Op.in]: activeChannelIds,
        },
      },
      attributes: ["channelId", "alarmPosition"],
      order: [["id", "DESC"]],
    });

    const processedFibreBreaks = fibreBreaks
      .filter((alarm) => {
        const channel = channelMap[alarm.channelId];

        return (
          alarm.alarmPosition >= channel.startDistance &&
          alarm.alarmPosition <= channel.endDistance
        );
      })
      .map((alarm) => {
        const channel = channelMap[alarm.channelId];

        return {
          channelName: channel.channelName,
          dtsName: channel.dtsName,
          status: alarm.alarmPosition === 0 ? "Fault" : "Fibre Break",
          alarmPosition: alarm.alarmPosition,
        };
      });
    return processedFibreBreaks;
  } catch (error) {
    console.error("Failed to fetch fibre breaks for channels:", error);
    throw new Error("Failed to fetch fibre breaks for channels");
  }
}

async function findZonesFromLines(lines) {
  try {
    const channelsMap = mapChannels(lines);
    const channelIds = Object.keys(channelsMap);
    const fibreBreaks = await fetchFibreBreakForChannels(channelsMap);

    const zonePromises = channelIds.map(async (channelId) => {
      const {
        startDistance,
        endDistance,
        dtsStatus,
        dtsName,
        channelName,
        connectionType,
        dtsVersion
      } = channelsMap[channelId];

      const zones = await Zone.findAll({
        where: {
          isDeleted: false,
          channelId,
          [Op.or]: [
            {
              [Op.and]: [
                { zoneStart: { [Op.gte]: startDistance } },
                { zoneStart: { [Op.lte]: endDistance } },
              ],
            },
            {
              [Op.and]: [
                { zoneStop: { [Op.gte]: startDistance } },
                { zoneStop: { [Op.lte]: endDistance } },
              ],
            },
            {
              [Op.and]: [
                { zoneStart: { [Op.lte]: startDistance } },
                { zoneStop: { [Op.gte]: endDistance } },
              ],
            },
          ],
        },
        include: [
          {
            model: Temperature,
            attributes: {
              exclude: ["createdAt", "updatedAt"],
            },
            order: [["id", "DESC"]],
            limit: 1,
          },
        ],
        attributes: [
          "id",
          "zoneName",
          "maxTempValue",
          "tempRateValue",
          "deviationAlarmValue",
          "minTempValue",
          "prealarmValue",
        ],
        order: [["id", "ASC"]],
      });

      return await Promise.all(
        zones.map(async (zone) => {
          const {
            id,
            zoneName,
            maxTempValue,
            tempRateValue,
            deviationAlarmValue,
            minTempValue,
            prealarmValue,
            Temperatures,
          } = zone;

          if (!dtsStatus) {
            return {
              id,
              zoneName,
              channelName,
              dtsName,
              connectionType,
              status: CONNECTION_LOST_MSG,
            };
          }

          const {
            maximumvalue = 0,
            temperatureratevalue = 0,
            deviationvalue = 0,
            minimumvalue = 0,
            AverageValue = 0  
          } = Temperatures[0] || {};

          return {
            id,
            zoneName,
            channelName,
            dtsName,
            connectionType,
            maximumTemperature: formatValue(maximumvalue),
            maximumTemperatureThreshold: formatValue(maxTempValue),
            rateValue: formatValue(temperatureratevalue),
            rateThreshold: formatValue(tempRateValue),
            deviationValue: formatValue(deviationvalue),
            deviationThreshold: formatValue(deviationAlarmValue),
            minimumValue: formatValue(minimumvalue),
            minimumThershold: formatValue(minTempValue),
            PreAlarmThreshold: formatValue(prealarmValue),
            ...(dtsVersion !== "2.0" && {
               AverageTemperatureValue: formatValue(AverageValue),
               }),
            status: await fetchAlarmsForZone(id, startDistance,endDistance),
          };
        })
      );
    });
    const zonesResults = (await Promise.all(zonePromises)).flat();
    return { zones: zonesResults, fibreBreaks };
  } catch (error) {
    console.error("Error finding zones:", error);
    return [];
  }
}

const getSmokeSensorData = async (smokeSensor) => {
  const panel = smokeSensor.loopCard?.SmokePannel;

  if (!panel) {
    return null;
  }
  let latestAlarm = null;
  const shouldFetchAlarm =
    panel.isOnline && ["Fire", "Pre Alarm"].includes(smokeSensor.status);

  if (shouldFetchAlarm) {
    latestAlarm = await SmokeAlarm.findOne({
      where: { smokeSensorId: smokeSensor.id },
      order: [["createdAt", "DESC"]],
    });
  }

  const transformedSmokeSensor = {
    id: smokeSensor.id,
    name: smokeSensor.name,
    status: panel.isOnline
      ? smokeSensor.status || CONNECTION_LOST_MSG
      : CONNECTION_LOST_MSG,
    loop: smokeSensor.loopCard?.loopCardId,
    panel,
    alarm: latestAlarm
      ? {
          id: latestAlarm.id,
          alarmType: latestAlarm.alarmType,
          isDisabled: latestAlarm.isDisabled,
          createdAt: latestAlarm.createdAt,
        }
      : null,
  };
  return transformedSmokeSensor;
};

// const mapChannels = (lines) => {
//   return lines.reduce((channelMap, line) => {
//     const dtsStatus = line?.Channel?.Dt?.isOnline;
//     const dtsName = line?.Channel?.Dt?.dtsName;
//     const connectionType = line?.Channel?.Dt?.connectionType;
//     const channelId = line?.Channel?.id;
//     const channelName = line?.Channel?.channelName;
//     const startDistance = Math.min(...line.points.map((point) => point.in));
//     const endDistance = Math.max(...line.points.map((point) => point.out));

//     if (!channelMap[channelId]) {
//       channelMap[channelId] = {
//         dtsStatus,
//         dtsName,
//         connectionType,
//         channelName,
//         startDistance,
//         endDistance,
//       };
//     } else {
//       channelMap[channelId].startDistance = Math.min(
//         startDistance,
//         channelMap[channelId].startDistance
//       );
//       channelMap[channelId].endDistance = Math.max(
//         endDistance,
//         channelMap[channelId].endDistance
//       );
//     }

//     return channelMap;
//   }, {});
// };

function mapChannels(lines) {
  const channelsMap = {};

  lines.forEach((line) => {
    if (line.forwardChannel) {
      const fc = line.forwardChannel;
      const dts = fc.Dt;
      channelsMap[fc.id] = {
        startDistance: line.forwardPoints?.[0]?.in ?? 0,
        endDistance: line.forwardPoints?.[line.forwardPoints.length - 1]?.out ?? 0,
        dtsStatus: dts?.isOnline,
        dtsName: dts?.dtsName,
        dtsVersion: dts?.version,
        channelName: fc.channelName,
        connectionType: dts?.connectionType,
      };
    }

    if (line.reverseChannel) {
      const rc = line.reverseChannel;
      const dts = rc.Dt;
      channelsMap[rc.id] = {
        startDistance: line.reversePoints?.[0]?.in ?? 0,
        endDistance: line.reversePoints?.[line.reversePoints.length - 1]?.out ?? 0,
        dtsStatus: dts?.isOnline,
        dtsName: dts?.dtsName,
        dtsVersion: dts?.version,
        channelName: rc.channelName,
        connectionType: dts?.connectionType,
      };
    }
  });

  return channelsMap;
}


module.exports = {
  formatValue,
  getHumiditySensorData,
  getCameraData,
  getSmokePanelData,
  findZonesFromLines,
  getSmokeSensorData,
};
