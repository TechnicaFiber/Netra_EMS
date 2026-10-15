const express = require("express");
const router = express.Router();
const jwtAuthenticate = require("../middleware/jwtMiddleware");
const {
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
  getDailyAverageAlarmReport,
} = require("../manager/reportManager");

router.use("/report", jwtAuthenticate);
router.post("/report/dtsdetailcount", getreportdts);
router.post("/report/dtsalarmtype", getdtsalarmreport);
router.post("/report/channelalarmtype", getchannelalarmreport);
router.post("/report/zonealarmtype", getzonealarmreport);
router.post("/report/dtsalarmstatus", getdtsalarmstatus);
router.post("/report/channelalarmstatus", getchannelalarmstatus);
router.post("/report/zonealarmstatus", getzonealarmstatus);
router.post("/report/alarmtypepiechart", getpiechart);
router.post("/report/alarmCount", getalarmreport);
router.post("/report/filter/alarmStatus", getAlarmStatus);
router.post("/report/filter/alarmType", getAlarmType);
router.post("/report/maximumtemperature", getDailyMaxAlarmReport);
router.post("/report/averagetemperature", getDailyAverageAlarmReport);
module.exports = router;
