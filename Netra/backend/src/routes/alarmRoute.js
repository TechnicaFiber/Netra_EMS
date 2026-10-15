const express = require("express");
const router = express.Router();
const jwtAuthenticate = require("../middleware/jwtMiddleware");
const {
  addAlarm,
  getAlarm,
  addAlarmTimeline,
  getAlarmHistory,
  getsystemstatus,
  getuserlist,
  getAlarmDetails,
  getAlarmChart,
  getAllSensorAlarm,
} = require("../manager/alarmManager");
router.use("/alarm", jwtAuthenticate);
router.post("/alarm/add", addAlarm);
router.post("/alarm/list", getAlarm);
router.post("/alarm/history", getAlarmHistory);
router.post("/alarm/timeline/add", addAlarmTimeline);
router.post("/alarm/systemstates", getsystemstatus);
router.post("/alarm/esclateUserlist", getuserlist);
router.post("/alarm/details", getAlarmDetails);
router.post("/alarm/chart", getAlarmChart);
router.post("/alarm/dashboard", getAllSensorAlarm);

module.exports = router;
