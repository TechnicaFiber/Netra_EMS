const { Op, literal, fn, col } = require("sequelize");
const sequelize = require("../config/database");
const Temperature = require("../models/Temperature");
const { Dts, Channel, Zone, Subzone, Alarm } = require("../models/index");
const { SerialPort } = require("serialport");
const Registry = require("../models/registry.js");
const moment = require("moment-timezone");
const { dtsConnectionType, dtsVersion } = require("../enums/dtsEnums.js");
const { formatValue } = require("../utils/roomUtils.js");
const fs = require("fs");
const path = require("path");
const ExcelJS = require("exceljs");
const parquet = require("parquetjs-lite");

async function gettemperatureAverage(data) {
  try {
    const { date, channelID } = data;
    if (data.hasOwnProperty("Export") && data.Export === true) {
      const pastDates = [];
      const currentDate = new Date();
      for (let i = 1; i <= 7; i++) {
        const pastDate = new Date(currentDate);
        pastDate.setDate(currentDate.getDate() - i);
        pastDates.push(pastDate);
      }
      const averages = [];
      for (let i = 0; i < pastDates.length; i++) {
        const pastDate = pastDates[i];
        const zonesData = await fetchTemperatureData(channelID, pastDate);
        if (zonesData.length > 0) {
          const averagesForDate = calculateAverages(zonesData, pastDate);
          averages.push(...averagesForDate);
        } else {
          console.warn(`No temperature data found for ${pastDate}`);
        }
      }

      return averages;
    } else {
      const searchDate = new Date(date);
      const zonesData = await fetchTemperatureData(channelID, searchDate);
      if (zonesData.length > 0) {
        return calculateAverages(zonesData, searchDate);
      } else {
        throw new Error(`No temperature data found for date ${date}`);
      }
    }
  } catch (error) {
    console.error("Error:", error);
    throw new Error("Failed to Fetch Average Temperature", error);
  }
}

async function fetchTemperatureData(channelID, searchDate) {
  const searchDateObj = new Date(searchDate);
  const DtsType = await Channel.findOne({
    where: { id: channelID },
    include: {
      model: Dts,
      attributes: ["connectionType", "version"], // Get the relevant fields from Dts
    },
  });

  if (!DtsType) {
    throw new Error(`Channel with ID ${channelID} not found.`);
  }

  let DTSconnectionType;
  if (DtsType) {
    DTSconnectionType = DtsType.Dt.connectionType;
  }
  let temperatureAttributes = ["id"];
  console.log(DTSconnectionType, "DTSconnectionType--");

  if (DTSconnectionType === "Ethernet") {
    temperatureAttributes.push(
      "maximumvalue",
      "temperatureratevalue",
      "deviationvalue"
    );
  } else if (DTSconnectionType === "RTU") {
    temperatureAttributes.push(
      "maximumvalue",
      "temperatureratevalue",
      "minimumvalue"
    );
  }
  return await Zone.findAll({
    where: {
      channelId: channelID,
      isDeleted: false,
    },
    order: [["zoneNumber", "ASC"]],
    separate: true,
    include: [
      {
        model: Temperature,
        where: {
          createdAt: {
            [Op.between]: [
              `${searchDateObj.toISOString().split("T")[0]} 00:00:00`,
              `${searchDateObj.toISOString().split("T")[0]} 23:59:59`,
            ],
          },
        },
        attributes: temperatureAttributes,
      },
    ],
  });
}

function calculateAverages(zonesData, date) {
  return zonesData.map((zone) => {
    const maxValues = zone.Temperatures.map(
      (temperature) => temperature.maximumvalue
    );
    const maxAverage = parseFloat(
      (
        maxValues.reduce((sum, value) => sum + value, 0) / maxValues.length
      ).toFixed(2)
    );

    const rateValues = zone.Temperatures.map(
      (temperature) => temperature.temperatureratevalue
    );
    const rateofriseAverage = parseFloat(
      (
        rateValues.reduce((sum, value) => sum + value, 0) / rateValues.length
      ).toFixed(2)
    );

    const deviationValues = zone.Temperatures.map(
      (temperature) => temperature.deviationvalue
    );
    const deviationAverage = parseFloat(
      (
        deviationValues.reduce((sum, value) => sum + value, 0) /
        deviationValues.length
      ).toFixed(2)
    );
    const minimumValues = zone.Temperatures.map(
      (temperature) => temperature.minimumvalue
    );
    const minimumAverage = parseFloat(
      (
        minimumValues.reduce((sum, value) => sum + value, 0) /
        minimumValues.length
      ).toFixed(2)
    );

    const result = {
      zoneName: zone.zoneName,
      zoneStart: zone.zoneStart,
      zoneStop: zone.zoneStop,
      date: date.toISOString().split("T")[0],
    };

    if (maxAverage !== null && !isNaN(maxAverage)) {
      result.maxAverage = maxAverage;
    }
    if (rateofriseAverage !== null && !isNaN(rateofriseAverage)) {
      result.rateofriseAverage = rateofriseAverage;
    }
    if (deviationAverage !== null && !isNaN(deviationAverage)) {
      result.deviationAverage = deviationAverage;
    }
    if (minimumAverage !== null && !isNaN(minimumAverage)) {
      result.minimumAverage = minimumAverage;
    }
    console.log(result);

    return result;
  });
}

async function getMAxtemperature(data) {
  try {
    const { channelID } = data;
    const formatedDAte = new Date(data.date);
    if (data.hasOwnProperty("Export") && data.Export === true) {
      const pastDates = [];
      const currentDate = new Date();
      for (let i = 1; i <= 7; i++) {
        const pastDate = new Date(currentDate);
        pastDate.setDate(currentDate.getDate() - i);
        pastDates.push(pastDate);
      }
      const maxValues = [];
      for (let i = 0; i < pastDates.length; i++) {
        const pastDate = pastDates[i];
        const maxValuesForDate = await fetchMaxTemperatureForDate(
          channelID,
          pastDate
        );
        maxValues.push(...maxValuesForDate);
      }

      return maxValues;
    } else {
      return await fetchMaxTemperatureForDate(channelID, formatedDAte);
    }
  } catch (error) {
    console.error("Error:", error);
    throw new Error("Failed to fetch Maximum Temperature");
  }
}

async function fetchMaxTemperatureForDate(channelID, searchDate) {
  try {
    const DtsType = await Channel.findOne({
      where: { id: channelID },
      include: {
        model: Dts,
        attributes: ["connectionType", "version"],
      },
    });

    if (!DtsType) {
      throw new Error(`Channel with ID ${channelID} not found.`);
    }

    let DTSconnectionType;
    if (DtsType) {
      DTSconnectionType = DtsType.Dt.connectionType;
    }
    let temperatureAttributes = ["id", "createdAt"];
    console.log(DTSconnectionType, "DTSconnectionType--");

    if (DTSconnectionType === "Ethernet") {
      temperatureAttributes.push(
        "maximumvalue",
        "temperatureratevalue",
        "deviationvalue"
      );
    } else if (DTSconnectionType === "RTU") {
      temperatureAttributes.push(
        "maximumvalue",
        "temperatureratevalue",
        "minimumvalue"
      );
    }
    const zonesData = await Zone.findAll({
      where: {
        channelId: channelID,
        isDeleted: false,
      },
      order: [["zoneNumber", "ASC"]],
      separate: true,
      include: [
        {
          model: Temperature,
          where: {
            createdAt: {
              [Op.between]: [
                `${searchDate.toISOString().split("T")[0]} 00:00:00`,
                `${searchDate.toISOString().split("T")[0]} 23:59:59`,
              ],
            },
          },
          attributes: temperatureAttributes,
        },
      ],
    });

    if (zonesData.length > 0) {
      const maxValues = zonesData
        .map((zone) => {
          if (zone.Temperatures.length > 0) {
            let maxTemperature = -Infinity;
            let maxRateofrise = -Infinity;
            let maxDeviation = -Infinity;
            let maxMinimum = -Infinity;
            let timeOfMaxTemperature;
            let timeOfMaxRateofrise;
            let timeOfMaxDeviation;
            let timeOfMaxMinimum;

            // Iterate over temperature records in the zone
            zone.Temperatures.forEach((temperature) => {
              if (temperature.maximumvalue > maxTemperature) {
                maxTemperature = temperature.maximumvalue;
                timeOfMaxTemperature = new Date(
                  temperature.createdAt
                ).toLocaleTimeString("en-US", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                });
              }
              if (temperature.temperatureratevalue > maxRateofrise) {
                maxRateofrise = temperature.temperatureratevalue;
                timeOfMaxRateofrise = new Date(
                  temperature.createdAt
                ).toLocaleTimeString("en-US", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                });
              }
              if (temperature.deviationvalue > maxDeviation) {
                maxDeviation = temperature.deviationvalue;
                timeOfMaxDeviation = new Date(
                  temperature.createdAt
                ).toLocaleTimeString("en-US", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                });
              }
              if (temperature.minimumvalue > maxMinimum) {
                maxMinimum = temperature.minimumvalue;
                timeOfMaxMinimum = new Date(
                  temperature.createdAt
                ).toLocaleTimeString("en-US", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                });
              }
            });
            console.log(maxDeviation, "maxDeviation---");
            const result = {
              zoneName: zone.zoneName,
              zoneStart: zone.zoneStart,
              zoneStop: zone.zoneStop,
              highestMaximumValue:
                maxTemperature !== -Infinity ? maxTemperature : 0,
              timeOfMaxTemperature: timeOfMaxTemperature || null,
              highestRateofriseValue:
                maxRateofrise !== -Infinity ? maxRateofrise : 0,
              timeOfMaxRateofrise: timeOfMaxRateofrise || null,
              date: searchDate.toISOString().split("T")[0],
            };
            if (maxDeviation !== -Infinity) {
              (result.highestDeviationValue =
                maxDeviation !== -Infinity ? maxDeviation : 0),
                (result.timeOfMaxDeviation = timeOfMaxDeviation || null);
            }
            if (maxMinimum !== -Infinity) {
              (result.highestMimumValue  =
                maxMinimum !== -Infinity ? maxMinimum : 0)
                (result.timeOfMaxMinimum = timeOfMaxMinimum || null);
            }
            return result;
          }
          return null;
        })
        .filter((v) => v !== null);

      return maxValues;
    } else {
      console.warn(`No temperature data found for ${searchDate}`);
      return [];
    }
  } catch (error) {
    console.error("Error fetching temperature data:", error);
    throw error;
  }
}

async function moveDataToExcel(date) {
  try {
    console.log(" Starting Excel export for:", date);

    const backupDir = path.join(__dirname, "../../temperature_backups");

    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }

    const filePath = path.join(
      backupDir,
      `Temperature_${date}.xlsx`
    );

    const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
      filename: filePath,
    });

    let sheetCount = 1;
    let rowCount = 0;
    let headersAdded = false;

    let worksheet = workbook.addWorksheet(`Sheet_${sheetCount}`);

    const limit = 1000; // slightly bigger batch for speed
    let lastCreatedAt = null;
    let hasMore = true;
    let totalProcessed = 0;

    while (hasMore) {
      const whereCondition = {
        createdAt: {
          [Op.between]: [`${date} 00:00:00`, `${date} 23:59:59`],
        },
      };

      if (lastCreatedAt) {
        whereCondition.createdAt[Op.gt] = lastCreatedAt;
      }

      const batch = await Temperature.findAll({
        where: whereCondition,
        include: [
          {
            model: Zone,
            attributes: ["zoneName"],
            include: [
              {
                model: Channel,
                attributes: ["channelName"],
                include: [
                  {
                    model: Dts,
                    attributes: ["dtsName"],
                  },
                ],
              },
            ],
          },
        ],
        order: [["createdAt", "ASC"]],
        limit,
        raw: true,
        nest: true,
      });

      if (!batch.length) {
        if (totalProcessed === 0) {
          console.log(" No data found for:", date);
        }
        break;
      }

      // Add headers once per sheet
      if (!headersAdded) {
        const headers = Object.keys(batch[0]);
        worksheet.addRow(headers).commit();
        headersAdded = true;
      }

      for (const row of batch) {
        // Excel row limit check
        if (rowCount >= 1000000) {
          sheetCount++;
          worksheet = workbook.addWorksheet(`Sheet_${sheetCount}`);
          headersAdded = false;
          rowCount = 0;

          const headers = Object.keys(row);
          worksheet.addRow(headers).commit();
          headersAdded = true;
        }

        worksheet.addRow(Object.values(row)).commit();

        rowCount++;
        totalProcessed++;
      }

      lastCreatedAt = batch[batch.length - 1].createdAt;

      console.log(` Processed: ${totalProcessed}`);

      batch.length = 0; // free memory
    }

    await workbook.commit();

    console.log(" Excel export completed:", filePath);

  } catch (error) {
    console.error(" Error moving data to Excel:", error);
    throw error;
  }
}

async function deleteOldData(sevenDaysAgo) {
  try {
    const deletedRows = await Temperature.destroy({
      where: {
        createdAt: {
          [Op.between]: [
            `${sevenDaysAgo} 00:00:00`,
            `${sevenDaysAgo} 23:59:59`,
          ],
        },
      },
    });
    if (!deletedRows) {
      console.info(`No old records to delete`);
    }
    console.log("Data deleted successfully:", deletedRows);
    return deletedRows;
  } catch (error) {
    console.error("Error:", error);
    throw new Error("Failed to delete old data");
  }
}

async function getAllZoneId(channelId) {
  try {
    const zones = await Zone.findAll({
      where: {
        channelId: channelId,
        isDeleted: false,
      },
      order: [["channelId", "ASC"]],
      attributes: ["id"],
    });
    const zoneNumbers = zones.map((zone) => zone.zoneNumber);

    return zoneNumbers;
  } catch (error) {
    console.error("Error fetching zoneNumbers:", error);
    throw error;
  }
}

async function createDts(data) {
  try {
    validateConnection(data);
    await validateDtsUniqueness(data);
    const dts = await Dts.create(data);
    if (dts.connectionType === dtsConnectionType.ETHERNET) {
      if (dts.version == dtsVersion.VERSION_2_0) {
        await saveRegistry2_0(dts);
      } else {
        await saveRegistry2_2(dts);
      }
    } else if (dts.connectionType === dtsConnectionType.RTU) {
      await saveRegistryRTU(dts);
    }
    return dts;
  } catch (error) {
    console.log(error);
    throw error;
  }
}

const saveRegistry2_0 = async (dtsData) => {
  try {
    const { id: deviceId, channelCount, totalZoneCount } = dtsData;
    const fibreBrokenAddress = 1;
    const fibreAlarmAddress = fibreBrokenAddress + channelCount;
    const zoneAlarmAddress = fibreAlarmAddress + channelCount;
    const fibreBrokenPositionAddress = 5;
    const zoneAlarmValueAddress = fibreBrokenPositionAddress + channelCount;
    const channelEventTimeAddress = zoneAlarmValueAddress + totalZoneCount * 8;
    const zoneRealTimeAddress = channelEventTimeAddress + channelCount * 3;
    const registry = await Registry.upsert({
      deviceId,
      fibreBrokenAddress,
      fibreAlarmAddress,
      zoneAlarmAddress,
      fibreBrokenPositionAddress,
      zoneAlarmValueAddress,
      channelEventTimeAddress,
      zoneRealTimeAddress,
    });
    return registry;
  } catch (error) {
    console.error("Error creating DtsData instance:", error);
    throw error;
  }
};

const saveRegistry2_2 = async (dtsData) => {
  try {
    const { id: deviceId, channelCount, totalZoneCount } = dtsData;
    const fibreBrokenAddress = 2;
    const fibreAlarmAddress = fibreBrokenAddress + channelCount;
    const zoneAlarmAddress = fibreAlarmAddress + channelCount;
    const fibreBrokenPositionAddress = 5;
    const zoneRealTimeAddress = fibreBrokenPositionAddress + channelCount;
    const channelEventTimeAddress = zoneRealTimeAddress + totalZoneCount * 5;
    const zoneAlarmValueAddress = channelEventTimeAddress + channelCount * 3;

    const registry = await Registry.upsert({
      deviceId,
      fibreBrokenAddress,
      fibreAlarmAddress,
      zoneAlarmAddress,
      fibreBrokenPositionAddress,
      zoneAlarmValueAddress,
      channelEventTimeAddress,
      zoneRealTimeAddress,
    });
    return registry;
  } catch (error) {
    console.error("Error creating DtsData instance:", error);
    throw error;
  }
};

const saveRegistryRTU = async (dtsData) => {
  try {
    const { id: deviceId } = dtsData;
    const fibreAlarmAddress = 1;
    const fibreBrokenAddress = 3;
    const zoneAlarmAddress = 13;
    const zoneAlarmValueAddress = 19;
    const resetcontrol = 5;
    const fibreBrokenPositionAddress = 0;
    const zoneRealTimeAddress = 0;
    const channelEventTimeAddress = 0;

    const registry = await Registry.upsert({
      deviceId,
      fibreBrokenAddress,
      fibreAlarmAddress,
      zoneAlarmAddress,
      fibreBrokenPositionAddress,
      zoneAlarmValueAddress,
      channelEventTimeAddress,
      zoneRealTimeAddress,
      resetcontrol,
    });
    return registry;
  } catch (error) {
    console.error("Error creating DtsData instance:", error);
    throw error;
  }
};

async function updateDts(dtsId, updatedDtsData) {
  try {
    const dtsToUpdate = await Dts.findByPk(dtsId);
    if (!dtsToUpdate || dtsToUpdate.isDeleted) {
      throw new Error("DTS not found");
    }
    validateConnection(updatedDtsData);
    await validateDtsUniqueness(updatedDtsData, dtsToUpdate);
    const updateData = {
      dtsName: updatedDtsData.dtsName,
      channelCount: updatedDtsData.channelCount,
      totalZoneCount: updatedDtsData.totalZoneCount,
      connectionType: updatedDtsData.connectionType,
      ipAddress: updatedDtsData.ipAddress,
      port: updatedDtsData.port,
      com: updatedDtsData.com,
      slaveId: updatedDtsData.slaveId,
      version: updatedDtsData.version,
    };
    const updatedDts = await dtsToUpdate.update(updateData);
    if (updatedDts) {
      if (updatedDts.version == "2.0") {
        await saveRegistry2_0(updatedDts);
      } else if (updatedDts.version == "2.2") {
        await saveRegistry2_2(updatedDts);
      } else if (updatedDts.connectionType == "RTU") {
        await saveRegistryRTU(updatedDts);
      }
    }
    return updatedDts;
  } catch (error) {
    console.log(error);
    throw error;
  }
}

async function removeDts(dtsId) {
  try {
    const dtsToDelete = await Dts.findByPk(dtsId);
    if (!dtsToDelete || dtsToDelete.isDeleted) {
      throw new Error("DTS not found");
    }
    await dtsToDelete.update({ isDeleted: true });
    return { success: true, message: "DTS deleted successfully" };
  } catch (error) {
    console.log(error);
    throw new Error("Failed to delete DTS");
  }
}

async function listDts() {
  try {
    const whereCondition = {
      isDeleted: false,
    };
    const allDts = await Dts.findAll({
      where: whereCondition,
      order: [["createdAt", "ASC"]],
      attributes: {
        exclude: ["isDeleted", "createdAt", "updatedAt"],
      },
    });
    return allDts;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to fetch all DTS");
  }
}

async function dtsInfo(dtsId) {
  try {
    const dtsInfo = await Dts.findByPk(dtsId, {
      attributes: {
        exclude: ["createdAt", "updatedAt"],
      },
    });
    if (!dtsInfo) {
      throw new Error("DTS not found");
    }
    return dtsInfo;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to get DTS info");
  }
}

async function listSerialPorts() {
  try {
    const ports = await SerialPort.list();
    const coms = ports.map((port) => port.path);
    return coms;
  } catch (error) {
    console.error("Error listing serial ports:", error);
    throw error;
  }
}

function validateConnection(data) {
  if (data.connectionType === dtsConnectionType.ETHERNET) {
    if (!data.ipAddress || !data.port) {
      throw new Error(
        "IP address and port are required for Ethernet connection"
      );
    }
  } else if (data.connectionType === dtsConnectionType.RTU) {
    if (!data.com || !data.slaveId) {
      throw new Error("COM port and slave ID are required for RTU connection");
    }
  } else {
    throw new Error("Invalid connection type");
  }
}

async function listFilterDts(dtsData) {
  try {
    const { dtsNames } = dtsData;
    const whereCondition = {
      isDeleted: false,
    };
    if (dtsNames && dtsNames.length > 0) {
      whereCondition.dtsName = {
        [Op.in]: dtsNames,
      };
    }
    const allDts = await Dts.findAll({
      where: whereCondition,
      order: [["createdAt", "DESC"]],
      attributes: {
        exclude: ["isDeleted", "createdAt", "updatedAt"],
      },
    });
    return allDts;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to fetch all DTS");
  }
}

async function listAllDtsDashboard(dtsData) {
  try {
    const whereCondition = {
      isDeleted: false,
    };

    const dtsList = await Dts.findAll({
      where: whereCondition,
      attributes: [
        "id",
        "dtsName",
        "totalZoneCount",
        "channelCount",
        "isOnline",
        "status",
        [
          literal(
            '(SELECT CAST(COALESCE(SUM("subzoneCount"), 0) AS INTEGER) FROM "Channels" INNER JOIN "Zones" ON "Channels"."id" = "Zones"."channelId" WHERE "Channels"."deviceId" = "Dts"."id" AND "Zones"."isDeleted" = false)'
          ),
          "totalSubzoneCount",
        ],
      ],
      include: [
        {
          model: Channel,
          where: whereCondition,
          required: false,
          attributes: [
            "id",
            "channelName",
            "zoneCount",
            "channelLength",
            "fibreAlarmStatus",
            [
              literal(`(
                SELECT CAST(COALESCE(SUM("subzoneCount"), 0) AS INTEGER) 
                FROM "Zones" 
                WHERE "Zones"."channelId" = "Channels"."id" AND "Zones"."isDeleted" = false
              )`),
              "totalSubzoneCount",
            ],
          ],
          include: [
            {
              model: Zone,
              where: whereCondition,
              required: false,
              attributes: [
                "id",
                "zoneName",
                "subzoneCount",
                "alarmStatus",
                [
                  literal(
                    `("Channels->Zones"."zoneStop" - "Channels->Zones"."zoneStart")`
                  ),
                  "zoneLength",
                ],
                [
                  literal(`(
                    SELECT "alarmPosition" 
                    FROM "Alarms" 
                    WHERE "Alarms"."zoneId" = "Channels->Zones"."id" 
                      AND "Alarms"."isCleared" = false 
                    ORDER BY "createdAt" DESC 
                    LIMIT 1
                  )`),
                  "latestAlarmPosition",
                ],
              ],
              include: [
                {
                  model: Subzone,
                  where: whereCondition,
                  required: false,
                  attributes: [
                    "subzoneName",
                    [
                      literal(
                        `("Channels->Zones->Subzones"."subzoneStop" - "Channels->Zones->Subzones"."subzoneStart")`
                      ),
                      "subzoneLength",
                    ],
                  ],
                },
              ],
            },
          ],
        },
      ],
      // limit: limit || 5,
      // offset: offset || 0,
    });

    return dtsList;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to fetch all DTS");
  }
}

async function listDtsPublic() {
  try {
    const whereCondition = {
      isDeleted: false,
    };
    const allDts = await Dts.findAll({
      where: whereCondition,
      order: [["createdAt", "DESC"]],
      attributes: ["id", "dtsName"],
      include: [
        {
          model: Channel,
          attributes: ["id", "channelName"],
          where: whereCondition,
          include: [
            {
              model: Zone,
              attributes: ["id", "zoneName"],
              where: whereCondition,
            },
          ],
        },
      ],
    });
    return allDts;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to fetch all DTS");
  }
}

async function listTemperatureByDts(payload) {
  try {
    const { deviceId: dtsId } = payload;
    const result = await Dts.findOne({
      attributes: [],
      where: {
        id: dtsId,
        isDeleted: false,
      },
      include: [
        {
          model: Channel,
          attributes: ["channelName"],
          where: { isDeleted: false },
          include: [
            {
              model: Zone,
              attributes: ["id", "zoneName"],
              where: { isDeleted: false },
              include: [
                {
                  model: Temperature,
                  limit: 1,
                  order: [["id", "DESC"]],
                  required: false,
                },
              ],
            },
          ],
        },
      ],
    });

    if (!result) {
      throw new Error("DTS not found");
    }
    const allZoneTemperatures = result.Channels.flatMap((channel) =>
      channel.Zones.map((zone) => {
        const latestTemperature =
          Array.isArray(zone.Temperatures) && zone.Temperatures.length > 0
            ? zone.Temperatures[0]
            : null;

        return {
          maxTemperature: latestTemperature
            ? formatValue(latestTemperature.maximumvalue)
            : null,
          averageTemperature: latestTemperature
            ? formatValue(latestTemperature.AverageValue)
            : null,
          temperatureRate: latestTemperature
            ? formatValue(latestTemperature.temperatureratevalue)
            : null,
          deviation: latestTemperature
            ? formatValue(latestTemperature.deviationvalue)
            : null,
          maxTempPosition: latestTemperature
            ? formatValue(latestTemperature.MaxTempPosition)
            : null,
          timestamp: latestTemperature ? latestTemperature.createdAt : null,
          zoneName: zone.zoneName,
          channelName: channel.channelName,
        };
      })
    );

    return allZoneTemperatures;
  } catch (error) {
    console.error("Error fetching latest DTS temperatures:", error);
    throw error;
  }
}

async function listTemperatureByChannelOrZone(payload) {
  try {
    const { channelId, zoneId } = payload;

    if (!channelId && !zoneId) {
      throw new Error("Either channelId or zoneId must be provided");
    }

    let queryOptions = {
      attributes: ["channelName"],
      where: { isDeleted: false },
      include: [
        {
          model: Dts,
          attributes: ["dtsName"],
          where: { isDeleted: false },
        },
        {
          model: Zone,
          attributes: ["id", "zoneName"],
          where: { isDeleted: false },
          include: [
            {
              model: Temperature,
              limit: 1,
              order: [["createdAt", "DESC"]],
              required: false,
            },
          ],
        },
      ],
    };

    if (channelId) {
      queryOptions.where.id = channelId;
    } else {
      queryOptions.include[1].where.id = zoneId;
    }

    const result = await Channel.findAll(queryOptions);

    if (!result || result.length === 0) {
      throw new Error(channelId ? "Channel not found" : "Zone not found");
    }

    const formattedResults = result.flatMap((channel) =>
      channel.Zones.map((zone) => {
        const latestTemperature =
          zone.Temperatures && zone.Temperatures.length > 0
            ? zone.Temperatures[0]
            : null;
        return {
          maxTemperature: latestTemperature
            ? formatValue(latestTemperature.maximumvalue)
            : null,
          averageTemperature: latestTemperature
            ? formatValue(latestTemperature.AverageValue)
            : null,
          temperatureRate: latestTemperature
            ? formatValue(latestTemperature.temperatureratevalue)
            : null,
          deviation: latestTemperature
            ? formatValue(latestTemperature.deviationvalue)
            : null,
          maxTempPosition: latestTemperature
            ? formatValue(latestTemperature.MaxTempPosition)
            : null,
          timestamp: latestTemperature ? latestTemperature.createdAt : null,
          dtsName: channel.Dt.dtsName,
          channelName: channel.channelName,
          zoneName: zone.zoneName,
        };
      })
    );

    return formattedResults;
  } catch (error) {
    console.error("Error fetching temperatures:", error);
    throw error;
  }
}
async function validateDtsUniqueness(data, existingDtsID = null) {
  const whereExclude = existingDtsID
    ? { id: { [Op.ne]: existingDtsID.id } }
    : {};
  const existingDts = await Dts.findOne({
    where: { dtsName: data.dtsName, isDeleted: false, ...whereExclude },
  });
  if (existingDts) {
    throw new Error("DTS with this name already exists");
  }

  if (data.ipAddress && data.port) {
    const existingDtsByIpPort = await Dts.findOne({
      where: {
        ipAddress: data.ipAddress,
        port: data.port,
        isDeleted: false,
        ...whereExclude,
      },
    });
    if (existingDtsByIpPort) {
      throw new Error("DTS with this IP and Port already exists");
    }
  }

  if (data.com) {
    const existingDtsByCom = await Dts.findOne({
      where: {
        com: data.com,
        slaveId: data.slaveId,
        isDeleted: false,
        ...whereExclude,
      },
    });
    if (existingDtsByCom) {
      throw new Error("DTS with this COM and Slave ID already exists");
    }
  }
}


// async function moveDataToParquet(date) {

//   try {

//     console.log(
//       "Starting Parquet export for:",
//       date
//     );

//     const backupDir = path.join(
//       __dirname,
//       "../../temperature_backups"
//     );

//     if (!fs.existsSync(backupDir)) {

//       fs.mkdirSync(
//         backupDir,
//         { recursive: true }
//       );
//     }

//     const filePath = path.join(
//       backupDir,
//       `Temperature_${date}.parquet`
//     );

//     const limit = 5000;

//     let lastCreatedAt = null;

//     let totalProcessed = 0;

//     let writer = null;

//     let schemaInitialized = false;

//     while (true) {

//       const whereCondition = {
//         createdAt: {
//           [Op.between]: [
//             `${date} 00:00:00`,
//             `${date} 23:59:59`
//           ]
//         }
//       };

//       if (lastCreatedAt) {

//         whereCondition.createdAt[Op.gt] =
//           lastCreatedAt;
//       }

//       const batch =
//         await Temperature.findAll({

//           where: whereCondition,

//           include: [
//             {
//               model: Zone,
//               attributes: ["zoneName"],

//               include: [
//                 {
//                   model: Channel,
//                   attributes: ["channelName"],

//                   include: [
//                     {
//                       model: Dts,
//                       attributes: ["dtsName"]
//                     }
//                   ]
//                 }
//               ]
//             }
//           ],

//           order: [["createdAt", "ASC"]],

//           limit,

//           raw: true,

//           nest: true
//         });

//       if (!batch.length) {

//         if (totalProcessed === 0) {

//           console.log(
//             "No data found for:",
//             date
//           );
//         }

//         break;
//       }

//       // CREATE SCHEMA FROM FIRST ROW
//       if (!schemaInitialized) {

//         const sampleRow = batch[0];

//         const schemaDefinition = {};

//         Object.keys(sampleRow).forEach(
//           (key) => {

//             const value =
//               sampleRow[key];

//             // NUMBER
//             if (
//               typeof value === "number"
//             ) {

//               schemaDefinition[key] = {

//                 type:
//                   Number.isInteger(value)
//                     ? "INT64"
//                     : "DOUBLE",

//                 optional: true,

//                 compression: "SNAPPY"
//               };
//             }

//             // DATE
//           else if (value instanceof Date) {

//   schemaDefinition[key] = {

//     type: "UTF8",

//     optional: true,

//     compression: "SNAPPY"
//   };
// }

//             // OBJECT
//             else if (
//               typeof value === "object" &&
//               value !== null
//             ) {

//               schemaDefinition[key] = {

//                 type: "UTF8",

//                 optional: true,

//                 compression: "SNAPPY"
//               };
//             }

//             // STRING
//             else {

//               schemaDefinition[key] = {

//                 type: "UTF8",

//                 optional: true,

//                 compression: "SNAPPY"
//               };
//             }
//           }
//         );

//         const schema =
//           new parquet.ParquetSchema(
//             schemaDefinition
//           );

//         writer =
//           await parquet.ParquetWriter
//             .openFile(
//               schema,
//               filePath
//             );

//         schemaInitialized = true;
//       }

//       // WRITE ROWS
//       for (const row of batch) {

//         const cleanRow = {};

//         Object.keys(row).forEach(
//           (key) => {

//             const value = row[key];

//             // NULL
//             if (
//               value === undefined ||
//               value === null
//             ) {

//               cleanRow[key] = null;
//             }

//             // DATE
//             else if (
//               value instanceof Date
//             ) {

//               cleanRow[key] = value;
//             }

//             // OBJECT
//             else if (
//               typeof value === "object"
//             ) {

//               cleanRow[key] =
//                 JSON.stringify(value);
//             }

//             // NORMAL
//             else {

//               cleanRow[key] = value;
//             }
//           }
//         );

//         await writer.appendRow(
//           cleanRow
//         );

//         totalProcessed++;
//       }

//       lastCreatedAt =
//         batch[batch.length - 1]
//           .createdAt;

//       console.log(
//         `Processed: ${totalProcessed}`
//       );

//       // FREE MEMORY
//       batch.length = 0;
//     }

//     if (writer) {

//       await writer.close();
//     }

//     console.log(
//       "Parquet export completed:",
//       filePath
//     );

//   } catch (error) {

//     console.error(
//       "Error moving data to Parquet:",
//       error
//     );

//     throw error;
//   }
// }

async function moveDataToParquet(date) {
  try {
    console.log("Starting Parquet export for:", date);

    const backupDir = path.join(
      __dirname,
      "../../temperature_backups"
    );

    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }

    const filePath = path.join(
      backupDir,
      `Temperature_${date}.parquet`
    );

    const limit = 5000;
    let lastCreatedAt = null;
    let totalProcessed = 0;

    // Build schema from Sequelize model
    const schemaDefinition = {};

    Object.entries(Temperature.rawAttributes).forEach(
      ([fieldName, attribute]) => {
        const dataType =
          attribute.type.constructor.name;

        let parquetType = "UTF8";

        switch (dataType) {
          case "INTEGER":
          case "BIGINT":
            parquetType = "INT64";
            break;

          case "FLOAT":
          case "DOUBLE":
          case "REAL":
          case "DECIMAL":
            parquetType = "DOUBLE";
            break;

          case "BOOLEAN":
            parquetType = "BOOLEAN";
            break;

          case "DATE":
            parquetType = "UTF8";
            break;

          default:
            parquetType = "UTF8";
        }

        schemaDefinition[fieldName] = {
          type: parquetType,
          optional: true,
          compression: "SNAPPY",
        };
      }
    );

    // Additional fields from includes
    schemaDefinition.zoneName = {
      type: "UTF8",
      optional: true,
      compression: "SNAPPY",
    };

    schemaDefinition.channelName = {
      type: "UTF8",
      optional: true,
      compression: "SNAPPY",
    };

    schemaDefinition.dtsName = {
      type: "UTF8",
      optional: true,
      compression: "SNAPPY",
    };

    const schema = new parquet.ParquetSchema(
      schemaDefinition
    );

    const writer =
      await parquet.ParquetWriter.openFile(
        schema,
        filePath
      );

    while (true) {
      const whereCondition = {
        createdAt: {
          [Op.between]: [
            `${date} 00:00:00`,
            `${date} 23:59:59`,
          ],
        },
      };

      if (lastCreatedAt) {
        whereCondition.createdAt[Op.gt] =
          lastCreatedAt;
      }

      const batch =
        await Temperature.findAll({
          where: whereCondition,

          include: [
            {
              model: Zone,
              attributes: ["zoneName"],

              include: [
                {
                  model: Channel,
                  attributes: ["channelName"],

                  include: [
                    {
                      model: Dts,
                      attributes: ["dtsName"],
                    },
                  ],
                },
              ],
            },
          ],

          order: [["createdAt", "ASC"]],

          limit,

          raw: true,
          nest: true,
        });

      if (!batch.length) {
        break;
      }

      for (const row of batch) {
        const cleanRow = {};

        // Temperature table columns
        Object.keys(
          Temperature.rawAttributes
        ).forEach((field) => {
          let value = row[field];

          if (
            value instanceof Date
          ) {
            value = value.toISOString();
          }

          cleanRow[field] =
            value ?? null;
        });

        // Flatten include values
        cleanRow.zoneName =
          row.Zone?.zoneName ?? null;

        cleanRow.channelName =
          row.Zone?.Channel
            ?.channelName ?? null;

        cleanRow.dtsName =
          row.Zone?.Channel?.Dt
            ?.dtsName ?? null;

        await writer.appendRow(
          cleanRow
        );

        totalProcessed++;
      }

      lastCreatedAt =
        batch[batch.length - 1]
          .createdAt;

      console.log(
        `Processed: ${totalProcessed}`
      );
    }

    await writer.close();

    console.log(
      "Parquet export completed:",
      filePath
    );

    return {
      success: true,
      filePath,
      totalProcessed,
    };
  } catch (error) {
    console.error(
      "Error moving data to Parquet:",
      error
    );
    throw error;
  }
}
module.exports = {
  createDts,
  updateDts,
  removeDts,
  listDts,
  dtsInfo,
  listSerialPorts,
  gettemperatureAverage,
  deleteOldData,
  listFilterDts,
  listAllDtsDashboard,
  getMAxtemperature,
  listDtsPublic,
  listTemperatureByDts,
  listTemperatureByChannelOrZone,
  moveDataToExcel,
  moveDataToParquet
};
