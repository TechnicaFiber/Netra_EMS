const {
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
  getDailyAverageCombined,
} = require("../controllers/reportController");

const getreportdts = async (req, res) => {
  try {
    const report = await dtsreport();
    res.status(200).json({ success: true, data: report });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getdtsalarmreport = async (req, res) => {
  try {
    const report = await getdtsalarmtype();
    res.status(200).json({ success: true, data: report });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getchannelalarmreport = async (req, res) => {
  try {
    const report = await getchannelalarmtype(req.body);
    res.status(200).json({ success: true, data: report });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getzonealarmreport = async (req, res) => {
  try {
    const report = await getzonealarmtype(req.body);
    res.status(200).json({ success: true, data: report });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getdtsalarmstatus = async (req, res) => {
  try {
    const report = await getAlarmStatusByDTS();
    res.status(200).json({ success: true, data: report });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getchannelalarmstatus = async (req, res) => {
  try {
    const report = await getAlarmStatusByChannel(req.body);
    res.status(200).json({ success: true, data: report });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getzonealarmstatus = async (req, res) => {
  try {
    const report = await getAlarmStatusByZone(req.body);
    res.status(200).json({ success: true, data: report });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getpiechart = async (req, res) => {
  try {
    const report = await getAlarmtypepiechart(req.body);
    res.status(200).json({ success: true, data: report });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getalarmreport = async (req, res) => {
  try {
    const {
      deviceType,
      reportType,
      smokeSensorId,
      dtsId,
      fromDate,
      toDate,
      fromTime,
      toTime,
      alarmTypes,
      currentStatus,
      alarmAction,
      escalatedTo,
      channelId,
      zoneId,
      humiditysensorId
    } = req.body;

    // -------------------------------
    // COMMON FILTERS
    // -------------------------------
    const filters = {
      fromDate,
      toDate,
      fromTime,
      toTime,
      alarmTypes: alarmTypes || [],
      currentStatus: currentStatus || [],
      alarmAction: alarmAction || [],
      escalatedTo: escalatedTo || [],
      channelId: channelId || [],
      zoneId: zoneId || []
    };

    let result;

    // Normalize
    const type = deviceType?.toUpperCase();
    const report = reportType?.toUpperCase();

    // -------------------------------
    // SWITCH LOGIC
    // -------------------------------
    switch (type) {

      // ===============================
      // SMOKE
      // ===============================
      case "SMOKE":
        if (!smokeSensorId) {
          throw new Error("smokeSensorId is required");
        }

        if (reportType === "alarmType") {
          result = await alarmReport(smokeSensorId, filters);
        } else if (reportType === "alarmStatus") {
          result = await alarmStatusReport(smokeSensorId, filters);
        } else {
          throw new Error("Invalid reportType for SMOKE");
        }
        break;

      // ===============================
      // DTS
      // ===============================
      case "DTS":
        if (!dtsId) {
          throw new Error("dtsId is required");
        }

        if (reportType === "alarmType") {
          result = await dtsAlarmReport(dtsId, filters);
        } else if (reportType === "alarmStatus") {
           result = await dtsAlarmStatusReport(dtsId, filters);
        } else {
          throw new Error("Invalid reportType for DTS");
        }
        break;

        case "HUMIDITY":
  if (!humiditysensorId) {
    throw new Error("humiditysensorId is required");
  }

  if (reportType === "alarmType") {
    result = await humidityAlarmReport(humiditysensorId, filters);
  } else if (reportType === "alarmStatus") {
     result = await humidityAlarmStatusReport(humiditysensorId, filters);
  } else {
    throw new Error("Invalid reportType for HUMIDITY");
  }
  break;
      // ===============================
      // INVALID
      // ===============================
      default:
        throw new Error("Invalid deviceType");
    }

    // -------------------------------
    // RESPONSE
    // -------------------------------
    return res.status(200).json({
      success: true,
      data: result
    });

  } catch (error) {
    console.log(error);
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

const getAlarmStatus = async (req, res) => {
  try {
    const alarmstatuslist = await listAlarmStatus(req.body.deviceType);
    res.status(200).json({ success: true, data: alarmstatuslist });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAlarmType = async (req, res) => {
  try {
    const alarmstatuslist = await listAlarmType(req.body.deviceType);
    res.status(200).json({ success: true, data: alarmstatuslist });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getDailyMaxAlarmReport = async (req, res) => {
  try {
    const { zoneId, startTime, endTime, type } = req.body;

    let data; 

    if (type === "hourly") {
      data = await getHourlyCombined(zoneId, startTime, endTime);
    }  
    else if (type === "daily") {
      data = await getDailyCombined(zoneId, startTime, endTime);
    } 
    else if (type === "monthly") {
      data = await getMonthlyCombined(zoneId, startTime, endTime);
    } else {
      return res.status(400).json({
        success: false,
        message: "Invalid type. Use hourly, daily or monthly",
      });
    }

    res.status(200).json({ success: true, data });

  } catch (error) {
    console.error("getDailyMaxAlarmReport error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

const getDailyAverageAlarmReport = async (req, res) => {
  try {
    const { zoneId, startTime, endTime, type } = req.body;

    let data; 

    if (type === "hourly") {
      data = await getHourlyAverageCombined(zoneId, startTime, endTime);
    }  
    else if (type === "daily") {
      data = await getDailyAverageCombined(zoneId, startTime, endTime);
    } 
    else if (type === "monthly") {
      data = await getMonthlyAverageCombined(zoneId, startTime, endTime);
    } else {
      return res.status(400).json({
        success: false,
        message: "Invalid type. Use hourly, daily or monthly",
      });
    }

    res.status(200).json({ success: true, data });

  } catch (error) {
    console.error("getDailyMaxAlarmReport error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};
module.exports = {
  getreportdts,
  getdtsalarmreport,
  getchannelalarmreport,
  getzonealarmreport,
  getdtsalarmstatus,
  getchannelalarmstatus,
  getzonealarmstatus,
  getpiechart,
  getalarmreport,
  getAlarmStatus,
  getAlarmType,
  getDailyMaxAlarmReport,
  getDailyAverageAlarmReport
};
